import { describe, expect, it, vi } from 'vitest';
import { Equipment } from '../src/models/Equipment.js';
import { Loan } from '../src/models/Loan.js';
import { User } from '../src/models/User.js';
import { cancelLoan, issueLoan } from '../src/services/loanService.js';
import { findStockDrift } from '../src/services/statsService.js';
import { serveQueue, sweepHolds } from '../src/services/waitlistService.js';
import { addItem, ask, signUp, stock, useDatabase } from './helpers.js';

useDatabase();
const act = (user, loan, action, body) => user.post(`/api/loans/${loan.id}/${action}`).send(body);
const join = async (member, item, qty = 1) => (await ask(member, item, { qty, waitlist: true }).expect(201)).body;
const statusOf = async (loan) => (await Loan.findById(loan.id)).status;
const by = (agent) => ({ _id: agent.id });

/** An item that is completely out on loan, and the people involved. */
async function allOut(total = 1, people = 2) {
  const manager = await signUp('manager');
  const owner = await signUp();
  const item = await addItem({ total });
  const { body: loan } = await ask(owner, item, { qty: total });
  await act(manager, loan, 'issue').expect(200);
  const members = [];
  for (let i = 0; i < people; i++) members.push(await signUp());
  return { manager, item, loan, members };
}

describe('the waitlist', () => {
  it('is joined only on purpose, and shows the place in line', async () => {
    const { item, members: [first, second] } = await allOut();
    await ask(first, item).expect(409); // without asking for it, still a plain "out of stock"
    expect(await join(first, item)).toMatchObject({ status: 'waiting', position: 1 });
    expect(await join(second, item)).toMatchObject({ status: 'waiting', position: 2 });
    await ask(first, item, { waitlist: true }).expect(409); // only once per person

    const list = (await first.get('/api/equipment')).body.items;
    expect(list[0]).toMatchObject({ available: 0, waiting: 2 });
  });

  it('makes a normal request when there is stock and nobody is waiting', async () => {
    const member = await signUp();
    expect((await join(member, await addItem())).status).toBe('requested');
  });

  it('puts a returned unit aside for the first in line, who then collects it', async () => {
    const { manager, item, loan, members: [first, second] } = await allOut();
    const [a, b] = [await join(first, item), await join(second, item)];
    await act(manager, loan, 'return').expect(200);

    expect([await statusOf(a), await statusOf(b)]).toEqual(['held', 'waiting']);
    expect(await stock(item)).toEqual({ total: 1, available: 0 }); // off the shelf while held
    expect((await second.get('/api/loans')).body.items[0].position).toBe(1);

    await act(manager, b, 'issue').expect(409); // cannot jump the line
    await act(manager, a, 'issue').expect(200);
    expect(await stock(item)).toEqual({ total: 1, available: 0 });
    expect(await findStockDrift()).toEqual([]);
  });

  it('does not let anyone overtake a person who needs more units', async () => {
    const { manager, item, loan, members: [first, second] } = await allOut(3);
    const [a, b] = [await join(first, item, 3), await join(second, item, 1)];
    await act(manager, loan, 'return', { damaged: 1 }).expect(200); // 2 come back, 3 are needed
    expect([await statusOf(a), await statusOf(b)]).toEqual(['waiting', 'waiting']);
    await ask(await signUp(), item).expect(409); // nor can a new request take them

    await manager.patch(`/api/equipment/${item.id}`).send({ total: 4 }).expect(200);
    expect([await statusOf(a), await statusOf(b)]).toEqual(['held', 'held']);
  });

  it('passes the unit on when a hold is cancelled, rejected or runs out', async () => {
    const { manager, item, loan, members } = await allOut(1, 4);
    const loans = [];
    for (const m of members) loans.push(await join(m, item));
    await act(manager, loan, 'return');

    await act(members[0], loans[0], 'cancel').expect(200);
    expect(await statusOf(loans[1])).toBe('held');
    await act(manager, loans[1], 'reject').expect(200);
    expect(await statusOf(loans[2])).toBe('held');

    await sweepHolds();
    expect(await statusOf(loans[2])).toBe('held'); // still in time
    await Loan.updateOne({ _id: loans[2].id }, { holdUntil: new Date(Date.now() - 1) });
    await sweepHolds();
    expect([await statusOf(loans[2]), await statusOf(loans[3])]).toEqual(['expired', 'held']);
    expect(await findStockDrift()).toEqual([]);
    await ask(members[2], item, { waitlist: true }).expect(201); // may join again
  });
});

it('keeps the units off the shelf if an error comes after the loan was held', async () => {
  const { item, loan, members: [first] } = await allOut(1, 1);
  const waiting = await join(first, item);
  // Bring the unit back without serving the queue, so that the call below does it.
  await Loan.updateOne({ _id: loan.id }, { status: 'returned', open: false });
  await Equipment.updateOne({ _id: item.id }, { available: 1 });
  // Loading the borrower is the first thing that happens after the loan is saved.
  const find = vi.spyOn(User, 'find').mockImplementationOnce(() => { throw new Error('connection lost'); });
  try {
    await expect(serveQueue(item.id)).rejects.toThrow('connection lost');
  } finally {
    find.mockRestore();
  }
  expect(await statusOf(waiting)).toBe('held');
  expect(await stock(item)).toEqual({ total: 1, available: 0 });
  expect(await findStockDrift()).toEqual([]);
});

describe('the waitlist when things happen at once', () => {
  it('gives each unit to one person, in order, however many requests serve the queue', async () => {
    const { item, loan, members } = await allOut(4, 6);
    const loans = [];
    for (const m of members) loans.push(await join(m, item));
    // Bring all four units back without serving the queue, so that every call below starts
    // from the same moment and reaches for the same first person.
    await Loan.updateOne({ _id: loan.id }, { status: 'returned', open: false });
    await Equipment.updateOne({ _id: item.id }, { available: 4 });

    await Promise.all(Array.from({ length: 8 }, () => serveQueue(item.id)));
    expect(await Promise.all(loans.map(statusOf))).toEqual(['held', 'held', 'held', 'held', 'waiting', 'waiting']);
    expect(await stock(item)).toEqual({ total: 4, available: 0 });
    expect(await findStockDrift()).toEqual([]);
  });

  it('keeps stock right when collecting, cancelling and expiry collide', async () => {
    const { manager, item, loan, members: [first] } = await allOut(1, 1);
    const held = await join(first, item);
    await act(manager, loan, 'return');
    await Loan.updateOne({ _id: held.id }, { holdUntil: new Date(Date.now() - 1) });
    await Promise.allSettled([
      issueLoan(held.id, by(manager), {}), cancelLoan(held.id, by(first)), sweepHolds(), sweepHolds(),
    ]);
    expect(['issued', 'cancelled', 'expired']).toContain(await statusOf(held));
    expect(await findStockDrift()).toEqual([]);
  });
});
