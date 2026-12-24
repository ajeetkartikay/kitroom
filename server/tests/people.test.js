import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app, lastCode, PASSWORD, signUp, useDatabase } from './helpers.js';

useDatabase();
const form = {
  as: 'manager', name: 'Dev', email: 'dev@test.com', phone: '9876543210', address: 'Sports office',
  password: PASSWORD, staffId: 'sp-07', position: 'Cricket captain',
};

async function apply() {
  const agent = request.agent(app);
  const { body } = await agent.post('/api/auth/register').send(form).expect(202);
  const res = await agent.post('/api/auth/verify').send({ signupId: body.signupId, code: lastCode(form.email) }).expect(201);
  return Object.assign(agent, { user: res.body.user });
}

describe('manager applications', () => {
  it('asks managers for different details than members', async () => {
    const send = async (body) => (await request(app).post('/api/auth/register').send(body).expect(400)).body.error.details.map((d) => d.field);
    expect(await send({ ...form, staffId: '', position: '' })).toEqual(['staffId', 'position']);
    expect(await send({ ...form, as: 'member' })).toEqual(['rollNumber']);
    expect(await send({ ...form, as: 'admin' })).toEqual(['as']);
  });

  it('gives an applicant no access until a manager approves', async () => {
    const [manager, dev] = [await signUp('manager'), await apply()];
    expect(dev.user).toMatchObject({ role: 'pending', staffId: 'SP-07', position: 'Cricket captain' });
    for (const url of ['equipment', 'loans', 'stats', 'people/applicants', 'activity']) await dev.get(`/api/${url}`).expect(403);
    await dev.post(`/api/people/${dev.user.id}/approve`).expect(403); // not even their own

    expect((await manager.get('/api/people/applicants')).body.items).toHaveLength(1);
    await manager.post(`/api/people/${dev.user.id}/approve`).expect(200);
    await dev.get('/api/stats').expect(200); // at once, without signing in again
    await manager.post(`/api/people/${dev.user.id}/decline`).expect(409); // answered only once
  });

  it('turns a declined applicant into a member', async () => {
    const [manager, dev] = [await signUp('manager'), await apply()];
    await manager.post(`/api/people/${dev.user.id}/decline`).expect(200);
    await dev.get('/api/equipment').expect(200);
    await dev.get('/api/stats').expect(403);
  });

  it('keeps members out', async () => {
    const [member, dev] = [await signUp(), await apply()];
    await member.get('/api/people/applicants').expect(403);
    await member.post(`/api/people/${dev.user.id}/approve`).expect(403);
  });
});
