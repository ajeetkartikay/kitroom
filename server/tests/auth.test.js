import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { User } from '../src/models/User.js';
import { app, JWT_SECRET, PASSWORD, signUp, useDatabase } from './helpers.js';

useDatabase();
const person = { name: 'Asha', email: 'Asha@Test.com ', password: PASSWORD };

describe('accounts', () => {
  it('registers, signs in with an httpOnly cookie and never returns the password hash', async () => {
    const res = await request(app).post('/api/auth/register').send(person).expect(201);
    expect(res.body.user).toEqual({ id: expect.any(String), name: 'Asha', email: 'asha@test.com', role: 'member' });
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly.*SameSite=Strict/i);
  });

  it('ignores a role sent at registration', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...person, role: 'manager' }).expect(201);
    expect(res.body.user.role).toBe('member');
  });

  it('refuses a second account with the same email', async () => {
    await request(app).post('/api/auth/register').send(person);
    const res = await request(app).post('/api/auth/register').send(person).expect(409);
    expect(res.body.error.code).toBe('DUPLICATE');
  });

  it('reports every invalid field', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'A', email: 'nope', password: 'short' }).expect(400);
    expect(res.body.error.details.map((d) => d.field)).toEqual(['name', 'email', 'password']);
  });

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

  it('refuses to start with a weak secret', () => {
    expect(() => loadEnv({ MONGODB_URI: 'x', JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
  });
});
