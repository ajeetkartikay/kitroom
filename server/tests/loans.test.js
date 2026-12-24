import { describe, expect, it, vi } from 'vitest';
import { Equipment } from '../src/models/Equipment.js';
import { Loan } from '../src/models/Loan.js';
import { User } from '../src/models/User.js';
import { cancelLoan, issueLoan, requestLoan, returnLoan } from '../src/services/loanService.js';
import { findStockDrift } from '../src/services/statsService.js';
import { addItem, ask, signUp, stock, useDatabase } from './helpers.js';

useDatabase();
const act = (user, loan, action, body) => user.post(`/api/loans/${loan.id}/${action}`).send(body);
const makeOverdue = (loan) => Loan.updateOne({ _id: loan.id }, { dueAt: new Date(Date.now() - 1000) });

describe('the normal workflow', () => {
  it('request, issue, return: stock and history follow', async () => {
    const [manager, member] = [await signUp('manager'), await signUp()];
    const item = await addItem({ total: 5 });

    const { body: loan } = await ask(member, item, { qty: 3, days: 2, purpose: 'Practice' }).expect(201);
    expect(loan.status).toBe('requested');
    expect(await stock(item)).toEqual({ total: 5, available: 5 }); // asking does not take stock

    const { body: issued } = await act(manager, loan, 'issue').expect(200);
    expect(await stock(item)).toEqual({ total: 5, available: 2 });
    const days = (new Date(issued.dueAt) - Date.now()) / 86_400_000;
    expect(days).toBeCloseTo(2, 2);

    const { body: returned } = await act(manager, loan, 'return').expect(200);
    expect(await stock(item)).toEqual({ total: 5, available: 5 });
    expect(returned.history.map((h) => h.status)).toEqual(['requested', 'issued', 'returned']);
  });

  it('removes damaged units from the inventory', async () => {
    const [manager, member] = [await signUp('manager'), await signUp()];
    const item = await addItem({ total: 5 });
    const { body: loan } = await ask(member, item, { qty: 3 });
    await act(manager, loan, 'issue');
    await act(manager, loan, 'return', { damaged: 4 }).expect(422);
    await act(manager, loan, 'return', { damaged: 1, note: 'Burst' }).expect(200);
    expect(await stock(item)).toEqual({ total: 4, available: 4 });
  });

  it('lets a member cancel and a manager reject, without touching stock', async () => {
    const [manager, member] = [await signUp('manager'), await signUp()];
    const item = await addItem();
    const first = (await ask(member, item)).body;
    await act(member, first, 'cancel').expect(200);
    const second = (await ask(member, item).expect(201)).body; // a closed loan does not block a new one
    const res = await act(manager, second, 'reject', { note: 'Match day' }).expect(200);
    expect(res.body.history.at(-1)).toMatchObject({ status: 'rejected', note: 'Match day' });
    expect(await stock(item)).toEqual({ total: 5, available: 5 });
  });
});

describe('rules', () => {
  it('enforces the per-item limits and the stock on the shelf', async () => {
    const member = await signUp();
    const item = await addItem({ total: 2, maxPerLoan: 3, maxDays: 3 });
    expect((await ask(member, item, { qty: 4 }).expect(422)).body.error.code).toBe('OVER_LIMIT');
    expect((await ask(member, item, { days: 4 }).expect(422)).body.error.code).toBe('OVER_LIMIT');
    expect((await ask(member, item, { qty: 3 }).expect(409)).body.error.code).toBe('OUT_OF_STOCK');
    await ask(member, item, { qty: 0 }).expect(400);
    await ask(member, item, { qty: 1.5 }).expect(400);
  });

  it('blocks new requests while something is overdue', async () => {
    const [manager, member] = [await signUp('manager'), await signUp()];
    const [late, other] = [await addItem(), await addItem()];
    const { body: loan } = await ask(member, late);
    await act(manager, loan, 'issue');
    await makeOverdue(loan);
    expect((await ask(member, other).expect(409)).body.error.code).toBe('HAS_OVERDUE');
    await act(manager, loan, 'return');
    await ask(member, other).expect(201);
  });

  it('only allows the steps in the life cycle', async () => {
    const [manager, member] = [await signUp('manager'), await signUp()];
    const { body: loan } = await ask(member, await addItem());
    await act(manager, loan, 'return').expect(409);
    await act(manager, loan, 'issue').expect(200);
    for (const action of ['issue', 'reject']) await act(manager, loan, action).expect(409);
    await act(member, loan, 'cancel').expect(409);
  });
});

describe('who can do what', () => {
  it('keeps members out of manager actions and out of each other\'s loans', async () => {
    const [asha, rohan] = [await signUp(), await signUp()];
    const { body: loan } = await ask(asha, await addItem());
    for (const action of ['issue', 'reject', 'return']) await act(asha, loan, action).expect(403);
    await act(rohan, loan, 'cancel').expect(404);
    expect((await rohan.get('/api/loans')).body.total).toBe(0);
    expect((await asha.get('/api/loans')).body.total).toBe(1);
  });

  it('shares contact details only between the borrower and managers', async () => {
    const [manager, asha, rohan] = [await signUp('manager'), await signUp(), await signUp()];
    const item = await addItem();
    const { body: loan } = await ask(asha, item);
    const { body: issued } = await act(manager, loan, 'issue');
    expect(issued.borrower).toMatchObject({ phone: '9876543210', address: expect.stringContaining('Room') });

    const mine = (await asha.get('/api/loans')).body.items[0];
    expect(mine.history.at(-1).by).toMatchObject({ phone: '9876543210' }); // the manager to call
    expect(mine.history.at(-1).by.address).toBeUndefined();
    const others = await Promise.all(['/api/loans', '/api/equipment'].map((url) => rohan.get(url)));
    expect(JSON.stringify(others.map((r) => r.body))).not.toContain('9876543210');
  });

  it('shows managers every loan, filtered by view', async () => {
    const [manager, asha, rohan] = [await signUp('manager'), await signUp(), await signUp()];
    const item = await addItem();
    const { body: late } = await ask(asha, item);
    await ask(rohan, item);
    await act(manager, late, 'issue');
    await makeOverdue(late);
    const count = async (view) => (await manager.get('/api/loans').query({ view })).body.total;
    expect([await count('requested'), await count('issued'), await count('overdue'), await count('closed')]).toEqual([1, 1, 1, 0]);

    const { body } = await manager.get('/api/stats').expect(200);
    expect(body).toMatchObject({ units: { total: 5, available: 4, out: 1 }, requested: 1, issued: 1, overdue: 1 });
    expect(body.topItems).toEqual([expect.objectContaining({ name: item.name, loans: 1, units: 1 })]);
  });
});

/*
 * These call the services directly. Through the HTTP test client the requests arrive a few
 * milliseconds apart and run one after another, so a race would never show up.
 */
describe('simultaneous actions', () => {
  const by = (agent) => ({ _id: agent.id });
  const times = (n, fn) => Promise.all(Array.from({ length: n }, (_, i) => outcome(fn(i))));
  const outcome = (promise) => promise.then(() => 'ok', (err) => err.code);
  const tally = (outcomes) => Object.fromEntries([...new Set(outcomes)].map((o) => [o, outcomes.filter((x) => x === o).length]));

  it('never lends more than the shelf holds when many requests are issued at once', async () => {
    const manager = await signUp('manager');
    const item = await addItem({ total: 3 });
    const members = await Promise.all(Array.from({ length: 10 }, () => signUp()));
    const loans = await Promise.all(members.map(async (m) => (await ask(m, item)).body));

    const results = await times(10, (i) => issueLoan(loans[i].id, by(manager), {}));
    expect(tally(results)).toEqual({ ok: 3, OUT_OF_STOCK: 7 });
    expect(await stock(item)).toEqual({ total: 3, available: 0 });
    expect(await findStockDrift()).toEqual([]);
  });

  it('issues and returns a loan once, even if clicked many times', async () => {
    const [manager, member] = [await signUp('manager'), await signUp()];
    const item = await addItem({ total: 20 });
    const { body: loan } = await ask(member, item, { qty: 2 });

    expect(tally(await times(5, () => issueLoan(loan.id, by(manager), {})))).toEqual({ ok: 1, WRONG_STATUS: 4 });
    expect(await stock(item)).toEqual({ total: 20, available: 18 });

    expect(tally(await times(5, () => returnLoan(loan.id, by(manager), { damaged: 1 })))).toEqual({ ok: 1, WRONG_STATUS: 4 });
    expect(await stock(item)).toEqual({ total: 19, available: 19 });
  });

  it('keeps stock right when a cancel and an issue collide', async () => {
    const [manager, member] = [await signUp('manager'), await signUp()];
    const item = await addItem();
    const { body: loan } = await ask(member, item, { qty: 2 });
    const results = await Promise.all([
      outcome(issueLoan(loan.id, by(manager), {})),
      outcome(cancelLoan(loan.id, by(member))),
    ]);
    expect(tally(results)).toEqual({ ok: 1, WRONG_STATUS: 1 });
    expect(await findStockDrift()).toEqual([]);
  });

  it('creates one request from a double click', async () => {
    const member = await signUp();
    const item = await addItem();
    const body = { equipment: item.id, qty: 1, days: 1, purpose: '' };
    expect(tally(await times(3, () => requestLoan(by(member), body)))).toEqual({ ok: 1, 11000: 2 });
    // The same database error reaches the member as a clear message.
    const res = await ask(member, item).expect(409);
    expect(res.body.error).toMatchObject({ code: 'DUPLICATE', message: expect.stringContaining('already have an open') });
  });
});

it('keeps the units off the shelf if an error comes after the loan was issued', async () => {
  const [manager, member] = [await signUp('manager'), await signUp()];
  const item = await addItem({ total: 1 });
  const { body: loan } = await ask(member, item);
  // Loading the borrower is the first thing that happens after the loan is saved.
  const find = vi.spyOn(User, 'find').mockImplementationOnce(() => { throw new Error('connection lost'); });
  try {
    await expect(issueLoan(loan.id, { _id: manager.id }, {})).rejects.toThrow('connection lost');
  } finally {
    find.mockRestore();
  }
  expect((await Loan.findById(loan.id)).status).toBe('issued');
  expect(await stock(item)).toEqual({ total: 1, available: 0 });
  expect(await findStockDrift()).toEqual([]);
});

it('the stock check finds a count that does not match the loans', async () => {
  const item = await addItem({ total: 5 });
  expect(await findStockDrift()).toEqual([]);
  await Equipment.updateOne({ _id: item.id }, { available: 4 });
  expect(await findStockDrift()).toEqual([{ id: item.id, name: item.name, available: 4, expected: 5 }]);
});
