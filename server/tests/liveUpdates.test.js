import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { addItem, app, ask, PASSWORD, signUp, useDatabase } from './helpers.js';

useDatabase();
let server;
beforeAll(() => new Promise((done) => { server = app.listen(0, done); }));
afterAll(() => { server.closeAllConnections(); server.close(); });

/** Opens the live stream as a user, and collects everything the server sends. */
async function listen({ email }) {
  const login = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/events`, {
    headers: { Cookie: login.headers['set-cookie'][0].split(';')[0] },
  });
  const stream = { res, text: '' };
  const decoder = new TextDecoder();
  (async () => { for await (const part of res.body) stream.text += decoder.decode(part, { stream: true }); })().catch(() => {});
  await expect.poll(() => stream.text).toContain('connected');
  return stream;
}

describe('live updates', () => {
  it('needs a session', () => request(app).get('/api/events').expect(401));

  it('tells everyone that something changed, but sends the message only to the right person', async () => {
    const [manager, asha, rohan] = [await signUp('manager'), await signUp(), await signUp()];
    const [desk, ashaScreen, rohanScreen] = [await listen(manager), await listen(asha), await listen(rohan)];
    expect(desk.res.headers.get('content-type')).toContain('text/event-stream');

    const { body: loan } = await ask(asha, await addItem({ name: 'Volleyball' }), { qty: 2 });
    await expect.poll(() => desk.text).toContain('asked for 2 × Volleyball');
    await expect.poll(() => rohanScreen.text).toContain('event: change');

    await manager.post(`/api/loans/${loan.id}/issue`).expect(200);
    await expect.poll(() => ashaScreen.text).toContain('Approved: 2 × Volleyball');
    expect(rohanScreen.text).not.toContain('Volleyball');
  });

  it('tells a member that their place in line was closed, and nobody else', async () => {
    const [manager, owner, asha, rohan] = [await signUp('manager'), await signUp(), await signUp(), await signUp()];
    const item = await addItem({ name: 'Volleyball', total: 3 });
    const { body: loan } = await ask(owner, item, { qty: 3 });
    await manager.post(`/api/loans/${loan.id}/issue`).expect(200);
    await ask(asha, item, { qty: 3, waitlist: true }).expect(201);
    await ask(rohan, item, { qty: 1, waitlist: true }).expect(201);
    const [ashaScreen, rohanScreen] = [await listen(asha), await listen(rohan)];

    await manager.post(`/api/loans/${loan.id}/return`).send({ damaged: 1 }).expect(200);
    await expect.poll(() => ashaScreen.text)
      .toContain('Your place in line for 3 × Volleyball was closed: the club now owns only 2');
    await expect.poll(() => rohanScreen.text).toContain('Your turn: 1 × Volleyball');
    expect(rohanScreen.text).not.toContain('was closed');
  });
});
