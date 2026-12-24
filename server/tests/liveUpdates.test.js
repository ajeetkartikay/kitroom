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
});
