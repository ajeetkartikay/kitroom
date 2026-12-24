import { expect, it } from 'vitest';
import { Activity } from '../src/models/Activity.js';
import { ask, signUp, useDatabase } from './helpers.js';

useDatabase();
const ball = { name: 'Match ball', category: 'Football', total: 6, maxPerLoan: 2, maxDays: 3 };

it('records who did what, with the values before and after', async () => {
  const [manager, member] = [await signUp('manager'), await signUp()];
  const { body: item } = await manager.post('/api/equipment').send(ball).expect(201);
  await manager.patch(`/api/equipment/${item.id}`).send({ total: 8, maxDays: 3 }).expect(200);
  const { body: loan } = await ask(member, item, { qty: 2 });
  await manager.post(`/api/loans/${loan.id}/issue`).expect(200);
  await manager.post(`/api/loans/${loan.id}/return`).send({ damaged: 1 }).expect(200);
  await manager.post(`/api/loans/${loan.id}/return`).expect(409); // a failed action leaves no line

  const { body } = await manager.get('/api/activity').expect(200);
  expect(body.items.map((a) => a.action)).toEqual([
    'loan.returned', 'loan.issued', 'loan.requested', 'equipment.updated', 'equipment.added',
  ]);
  expect(body.items[0].summary).toMatch(/^2 × Match ball returned by .*, 1 damaged or lost$/);
  expect(body.items[0].by.name).toMatch(/User/);
  expect(body.items[3].changes).toEqual([{ field: 'total', before: 6, after: 8 }]);
});

it('filters by group, text and date', async () => {
  const manager = await signUp('manager');
  const at = (day) => new Date(2026, 0, day);
  await Activity.create([
    { action: 'loan.issued', summary: 'Bat (new) issued to Asha', at: at(1) },
    { action: 'loan.returned', summary: 'Ball returned by Rohan', at: at(5) },
    { action: 'equipment.added', summary: 'Bat added', at: at(9) },
  ]);
  const find = async (query) => (await manager.get('/api/activity').query(query).expect(200)).body.items.map((a) => a.action);
  expect(await find({ group: 'loan' })).toEqual(['loan.returned', 'loan.issued']);
  expect(await find({ search: 'bat (' })).toEqual(['loan.issued']);
  expect(await find({ from: at(4).toISOString(), to: at(9).toISOString() })).toEqual(['loan.returned']);
  await manager.get('/api/activity').query({ from: 'nonsense' }).expect(400);
});

it('is for managers only and cannot be changed', async () => {
  const [manager, member] = [await signUp('manager'), await signUp()];
  await member.get('/api/activity').expect(403);
  const line = await Activity.create({ action: 'loan.issued', summary: 'Original' });
  await manager.delete(`/api/activity/${line.id}`).expect(404);
  line.summary = 'Edited';
  await line.save();
  expect((await Activity.findById(line.id)).summary).toBe('Original');
});
