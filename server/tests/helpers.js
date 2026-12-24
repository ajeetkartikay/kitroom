import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { Activity } from '../src/models/Activity.js';
import { Equipment } from '../src/models/Equipment.js';
import { Loan } from '../src/models/Loan.js';
import { Signup } from '../src/models/Signup.js';
import { User } from '../src/models/User.js';

export const JWT_SECRET = 'test-secret-that-is-at-least-32-characters';
export const PASSWORD = 'password123';
/** Emails that would have been sent, newest last. */
export const outbox = [];
export const sendCode = async (mail) => { outbox.push(mail); };
export const app = createApp({ jwtSecret: JWT_SECRET, nodeEnv: 'test', authLimit: 1000, sendCode });
export const lastCode = (email) => outbox.findLast((m) => m.email === email).code;

/** Each test file gets its own real MongoDB, and each test starts with it empty. */
export function useDatabase() {
  let mongo;
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await connectDb(mongo.getUri());
  });
  beforeEach(() => Promise.all([User.deleteMany(), Equipment.deleteMany(), Loan.deleteMany(), Signup.deleteMany(), Activity.deleteMany()]));
  afterAll(async () => {
    await disconnectDb();
    await mongo?.stop();
  });
}

let n = 0;
/** Registers through the API and returns an agent that keeps the session cookie. */
export async function signUp(role = 'member') {
  const agent = request.agent(app);
  const email = `user${++n}@test.com`;
  const form = { name: `User ${n}`, email, phone: '9876543210', address: `Room ${n + 100}`, password: PASSWORD, as: 'member', rollNumber: `ROLL${n}` };
  const { body } = await agent.post('/api/auth/register').send(form);
  const res = await agent.post('/api/auth/verify').send({ signupId: body.signupId, code: lastCode(email) });
  if (role === 'manager') await User.updateOne({ email }, { role });
  return Object.assign(agent, { id: res.body.user.id, email });
}

export const addItem = (fields = {}) => {
  const total = fields.total ?? 5;
  return Equipment.create({
    name: `Item ${++n}`, category: 'Football', total, available: total, maxPerLoan: 5, maxDays: 7, ...fields,
  });
};

export const ask = (member, item, fields = {}) =>
  member.post('/api/loans').send({ equipment: item.id, qty: 1, days: 2, ...fields });

export const stock = async (item) => {
  const { total, available } = await Equipment.findById(item.id);
  return { total, available };
};
