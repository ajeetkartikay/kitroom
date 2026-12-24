import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { Equipment } from '../src/models/Equipment.js';
import { Loan } from '../src/models/Loan.js';
import { User } from '../src/models/User.js';
import { addItem, app, ask, signUp, useDatabase } from './helpers.js';

useDatabase();

const URL = '/api/loans/export';
const HEADER = '"Borrower name","Email","Item","Quantity","Status","Requested date (IST)","Due date (IST)","Returned date (IST)"';
const download = (user, view) => user.get(URL).query({ view });
/** The lines after the header. Only for files without new lines inside a cell. */
const rows = (res) => res.text.split('\r\n').slice(1, -1);

describe('who can export', () => {
  it('refuses members and people who are not signed in', async () => {
    const member = await signUp();
    await ask(member, await addItem()).expect(201);
    const res = await download(member, 'requested').expect(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(res.text).not.toContain(member.email);
    await request(app).get(URL).query({ view: 'requested' }).expect(401);
  });
});

describe('what is in the file', () => {
  it('has the agreed columns, with dates in Indian time', async () => {
    const [manager, member] = [await signUp('manager'), await signUp()];
    const item = await addItem({ name: 'Cricket bat' });
    await User.updateOne({ _id: member.id }, { name: 'आशा Rao' });
    await Loan.create({
      borrower: member.id, equipment: item.id, qty: 2, days: 2, status: 'returned', open: false,
      createdAt: new Date('2026-01-09T20:00:00Z'), // already the 10th in India
      dueAt: new Date('2026-01-12T04:30:00Z'),
      history: [
        { status: 'requested', at: new Date('2026-01-09T20:00:00Z') },
        { status: 'issued', at: new Date('2026-01-10T04:30:00Z') },
        { status: 'returned', at: new Date('2026-01-11T18:30:00Z') }, // midnight in India
      ],
    });

    const res = await download(manager, 'closed').expect(200);
    expect(res.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(res.headers['content-disposition']).toBe('attachment; filename=loans-closed.csv');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.text).toBe(
      `\uFEFF${HEADER}\r\n"आशा Rao","${member.email}","Cricket bat","2","returned","2026-01-10 01:30","2026-01-12 10:00","2026-01-12 00:00"\r\n`,
    );
  });

  it('exports only the chosen tab, and leaves dates that do not exist blank', async () => {
    const [manager, asha, rohan] = [await signUp('manager'), await signUp(), await signUp()];
    const item = await addItem();
    const { body: refused } = await ask(asha, item);
    await manager.post(`/api/loans/${refused.id}/reject`).send({ note: 'Match day' }).expect(200);
    await ask(rohan, item).expect(201);

    const closed = rows(await download(manager, 'closed').expect(200));
    expect(closed).toHaveLength(1);
    expect(closed[0]).toContain(asha.email);
    expect(closed[0]).toMatch(/"rejected","[^"]+","",""$/);
    expect(closed[0]).not.toContain('Match day');

    const requested = rows(await download(manager, 'requested').expect(200));
    expect(requested).toHaveLength(1);
    expect(requested[0]).toContain(rohan.email);
    expect(rows(await download(manager, 'overdue').expect(200))).toEqual([]);
    await download(manager, 'nonsense').expect(400);
  });

  it('exports every page', async () => {
    const [manager, member] = [await signUp('manager'), await signUp()];
    const item = await addItem();
    await Loan.insertMany(Array.from({ length: 101 }, () => ({
      borrower: member.id, equipment: item.id, qty: 1, days: 1, status: 'cancelled', open: false,
    })));
    expect(rows(await download(manager, 'closed').expect(200))).toHaveLength(101);
  });

  it('still lists a loan whose borrower was deleted', async () => {
    const [manager, member] = [await signUp('manager'), await signUp()];
    await ask(member, await addItem()).expect(201);
    await User.deleteOne({ _id: member.id });
    expect(rows(await download(manager, 'requested').expect(200))[0]).toMatch(/^"Removed account","",/);
  });
});

describe('text typed by users', () => {
  it.each(['=', '+', '-', '@', ' =', '\t', '\r', '\n'])('does not let a cell starting with %j run as a formula', async (start) => {
    const [manager, member] = [await signUp('manager'), await signUp()];
    const item = await addItem();
    await ask(member, item).expect(201);
    // Written straight to the database, so the export is tested without help from the form checks.
    await User.collection.updateOne({ email: member.email }, { $set: { name: `${start}SUM(1)` } });
    await Equipment.collection.updateOne({ _id: item._id }, { $set: { name: `${start}CMD()` } });
    const res = await download(manager, 'requested').expect(200);
    expect(res.text).toContain(`\r\n"'${start}SUM(1)","${member.email}","'${start}CMD()","1",`);
  });

  it('keeps commas, quotes and new lines inside one cell', async () => {
    const [manager, member] = [await signUp('manager'), await signUp()];
    await ask(member, await addItem({ name: 'Bat, size 6' })).expect(201);
    await User.updateOne({ _id: member.id }, { name: 'Asha "Ace", Rao\nRoom 4' });
    const res = await download(manager, 'requested').expect(200);
    expect(res.text).toContain(`\r\n"Asha ""Ace"", Rao\nRoom 4","${member.email}","Bat, size 6","1","requested",`);
  });
});
