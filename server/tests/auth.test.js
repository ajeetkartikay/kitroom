import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { Signup } from '../src/models/Signup.js';
import { User } from '../src/models/User.js';
import { app, JWT_SECRET, lastCode, PASSWORD, signUp, useDatabase } from './helpers.js';

useDatabase();
const person = {
  name: 'Asha', email: 'Asha@Test.com ', phone: '+91 98765-43210', address: 'Hostel A, room 112', password: PASSWORD,
  as: 'member', rollNumber: '2023bcs0177',
};
const register = (body = person) => request(app).post('/api/auth/register').send(body);
const verify = (signupId, code) => request(app).post('/api/auth/verify').send({ signupId, code });
const wrong = (code) => (code === '000000' ? '111111' : '000000');

describe('creating an account', () => {
  it('needs the emailed code, then signs in with an httpOnly cookie', async () => {
    const { body, headers } = await register().expect(202);
    expect(headers['set-cookie']).toBeUndefined();
    expect(body).toEqual({ signupId: expect.any(String), email: 'asha@test.com' }); // the code is not in the answer
    expect(await User.countDocuments()).toBe(0);

    const res = await verify(body.signupId, lastCode('asha@test.com')).expect(201);
    expect(res.body.user).toEqual({
      id: expect.any(String), name: 'Asha', email: 'asha@test.com', role: 'member',
      phone: '+919876543210', address: 'Hostel A, room 112', rollNumber: '2023BCS0177',
    });
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly.*SameSite=Strict/i);
  });

  it('stops after five wrong codes, even with the right one', async () => {
    const { body } = await register();
    const code = lastCode('asha@test.com');
    const tries = await Promise.all(Array.from({ length: 8 }, () => verify(body.signupId, wrong(code))));
    expect(tries.map((r) => r.status).sort()).toEqual([410, 410, 410, 422, 422, 422, 422, 422]);
    await verify(body.signupId, code).expect(410);
  });

  it('refuses an expired code', async () => {
    const { body } = await register();
    await Signup.updateOne({ _id: body.signupId }, { expiresAt: new Date(Date.now() - 1) });
    await verify(body.signupId, lastCode('asha@test.com')).expect(410);
  });

  it('does not let a stranger use my code to confirm their password', async () => {
    const mine = (await register()).body;
    const myCode = lastCode('asha@test.com');
    const theirs = (await register({ ...person, password: 'stranger-pass' })).body;
    const theirCode = lastCode('asha@test.com');
    if (myCode !== theirCode) await verify(theirs.signupId, myCode).expect(422);
    await verify(mine.signupId, myCode).expect(201);
    await request(app).post('/api/auth/login').send({ email: 'asha@test.com', password: PASSWORD }).expect(200);
    await verify(theirs.signupId, theirCode).expect(410);
  });

  it('ignores a role sent at registration', async () => {
    const { body } = await register({ ...person, role: 'manager' });
    const res = await verify(body.signupId, lastCode('asha@test.com')).expect(201);
    expect(res.body.user.role).toBe('member');
  });

  it('refuses a second account with the same email', async () => {
    const { email } = await signUp();
    const res = await register({ ...person, email }).expect(409);
    expect(res.body.error.code).toBe('DUPLICATE');
  });

  it('reports every invalid field', async () => {
    const res = await register({ as: 'member', name: 'A', email: 'nope', phone: '12', address: '', password: 'short' }).expect(400);
    expect(res.body.error.details.map((d) => d.field)).toEqual(['name', 'email', 'phone', 'address', 'password', 'rollNumber']);
  });

  it('says so when the email cannot be sent', async () => {
    const broken = createApp({ jwtSecret: JWT_SECRET, nodeEnv: 'test', sendCode: () => Promise.reject(new Error('no route')) });
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(broken).post('/api/auth/register').send(person).expect(502);
    expect(res.body.error.code).toBe('MAIL_FAILED');
    quiet.mockRestore();
  });
});

describe('signing in', () => {
  it('gives the same answer for a wrong password and an unknown email', async () => {
    const { email } = await signUp();
    const wrong = await request(app).post('/api/auth/login').send({ email, password: 'wrong-pass' }).expect(401);
    const unknown = await request(app).post('/api/auth/login').send({ email: 'x@y.com', password: 'wrong-pass' }).expect(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('rejects query operators in place of text', async () => {
    await signUp();
    await request(app).post('/api/auth/login').send({ email: { $ne: null }, password: { $ne: null } }).expect(400);
  });
});

describe('sessions', () => {
  it('ends the session on logout', async () => {
    const user = await signUp();
    await user.get('/api/auth/me').expect(200);
    await user.post('/api/auth/logout').expect(204);
    await user.get('/api/auth/me').expect(401);
  });

  it('rejects a tampered token', async () => {
    await request(app).get('/api/auth/me').set('Cookie', 'kitroom_session=abc.def.ghi').expect(401);
  });

  it('applies a role change to a session that is already open', async () => {
    const user = await signUp('manager');
    await user.get('/api/stats').expect(200);
    await User.updateOne({ _id: user.id }, { role: 'member' });
    await user.get('/api/stats').expect(403);
  });

  it('limits repeated sign-in attempts', async () => {
    const strict = createApp({ jwtSecret: JWT_SECRET, nodeEnv: 'test', authLimit: 2 });
    const attempt = () => request(strict).post('/api/auth/login').send({ email: 'a@b.com', password: 'x' });
    await attempt().expect(401);
    await attempt().expect(401);
    const res = await attempt().expect(429);
    expect(res.body.error.code).toBe('TOO_MANY_ATTEMPTS');
  });
});

describe('app basics', () => {
  it('answers unknown routes and broken JSON with the standard error shape', async () => {
    expect((await request(app).get('/api/nope').expect(404)).body.error.code).toBe('NOT_FOUND');
    const broken = await request(app).post('/api/auth/login').type('json').send('{"email":').expect(400);
    expect(broken.body.error.code).toBe('BAD_JSON');
  });

  it('refuses to start with a weak secret, or in production without email', () => {
    expect(() => loadEnv({ MONGODB_URI: 'x', JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
    const live = { MONGODB_URI: 'x', JWT_SECRET, NODE_ENV: 'production' };
    expect(() => loadEnv(live)).toThrow(/SMTP_URL/);
    expect(loadEnv({ ...live, DEMO_MODE: 'true' }).DEMO_MODE).toBe(true); // the demo shows codes on screen
    expect(loadEnv({ ...live, SMTP_URL: 'smtp://x' }).DEMO_MODE).toBe(false);
  });
});
