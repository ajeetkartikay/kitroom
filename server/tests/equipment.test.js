import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { addItem, app, ask, signUp, stock, useDatabase } from './helpers.js';

useDatabase();
const ball = { name: 'Match ball', category: 'Football', total: 6, maxPerLoan: 2, maxDays: 3 };

describe('access', () => {
  it('needs a session to read and a manager to change', async () => {
    await request(app).get('/api/equipment').expect(401);
    const member = await signUp();
    const item = await addItem();
    await member.get('/api/equipment').expect(200);
    await member.post('/api/equipment').send(ball).expect(403);
    await member.patch(`/api/equipment/${item.id}`).send({ total: 1 }).expect(403);
    await member.delete(`/api/equipment/${item.id}`).expect(403);
  });
});

describe('managing equipment', () => {
  it('creates an item with everything on the shelf', async () => {
    const manager = await signUp('manager');
    const res = await manager.post('/api/equipment').send(ball).expect(201);
    expect(res.body).toMatchObject({ ...ball, available: 6 });
  });

  it('does not let a client set the available count', async () => {
    const manager = await signUp('manager');
    await manager.post('/api/equipment').send({ ...ball, available: 99 }).expect(400);
  });

  it('refuses a duplicate name in any letter case, but allows it after archiving', async () => {
    const manager = await signUp('manager');
    const { body } = await manager.post('/api/equipment').send(ball);
    await manager.post('/api/equipment').send({ ...ball, name: 'MATCH BALL' }).expect(409);
    await manager.delete(`/api/equipment/${body.id}`).expect(204);
    await manager.post('/api/equipment').send(ball).expect(201);
  });

  it('moves available together with total, and never below what is on loan', async () => {
    const [manager, member] = [await signUp('manager'), await signUp()];
    const item = await addItem({ total: 5 });
    const { body: loan } = await ask(member, item, { qty: 3 });
    await manager.post(`/api/loans/${loan.id}/issue`).expect(200);

    await manager.patch(`/api/equipment/${item.id}`).send({ total: 8 }).expect(200);
    expect(await stock(item)).toEqual({ total: 8, available: 5 });
    await manager.patch(`/api/equipment/${item.id}`).send({ total: 3 }).expect(200);
    expect(await stock(item)).toEqual({ total: 3, available: 0 });
    const res = await manager.patch(`/api/equipment/${item.id}`).send({ total: 2 }).expect(409);
    expect(res.body.error.code).toBe('STOCK_IN_USE');
  });

  it('will not archive an item with a pending request or units on loan', async () => {
    const [manager, member] = [await signUp('manager'), await signUp()];
    const item = await addItem();
    const { body: loan } = await ask(member, item);
    expect((await manager.delete(`/api/equipment/${item.id}`).expect(409)).body.error.code).toBe('HAS_REQUESTS');
    await manager.post(`/api/loans/${loan.id}/issue`);
    expect((await manager.delete(`/api/equipment/${item.id}`).expect(409)).body.error.code).toBe('STOCK_IN_USE');
    await manager.post(`/api/loans/${loan.id}/return`);
    await manager.delete(`/api/equipment/${item.id}`).expect(204);
  });

  it('answers 404 for a missing item and 400 for a malformed id', async () => {
    const manager = await signUp('manager');
    await manager.patch('/api/equipment/64b000000000000000000000').send({ total: 1 }).expect(404);
    await manager.patch('/api/equipment/123').send({ total: 1 }).expect(400);
  });
});

describe('browsing', () => {
  it('searches, filters and pages', async () => {
    const member = await signUp();
    await addItem({ name: 'Ball (size 5)' });
    await addItem({ name: 'Ball pump', available: 0 });
    await addItem({ name: 'Bat', category: 'Cricket' });
    const names = async (query) => (await member.get('/api/equipment').query(query).expect(200)).body.items.map((i) => i.name);

    expect(await names({ search: 'ball' })).toEqual(['Ball (size 5)', 'Ball pump']);
    expect(await names({ search: '(size' })).toEqual(['Ball (size 5)']); // special characters are plain text
    expect(await names({ search: 'ball', inStock: 'true' })).toEqual(['Ball (size 5)']);
    expect(await names({ category: 'Cricket' })).toEqual(['Bat']);

    const { body } = await member.get('/api/equipment').query({ limit: 2, page: 2 });
    expect(body).toMatchObject({ total: 3, page: 2, pages: 2 });
    expect(body.items).toHaveLength(1);
  });
});
