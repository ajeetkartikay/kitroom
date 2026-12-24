import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { unauthorized } from '../utils/errors.js';

export const SESSION_COOKIE = 'kitroom_session';
export const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const ROUNDS = 10;

export const hashPassword = (password) => bcrypt.hash(password, ROUNDS);

// Compared against when the email is unknown, so both failures take about the same time.
const dummyHash = hashPassword('no-such-user');

export async function register({ name, email, password }) {
  // Role is never read from the request. New accounts are always members.
  return User.create({ name, email, passwordHash: await hashPassword(password) });
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = await bcrypt.compare(password, user?.passwordHash ?? (await dummyHash));
  if (!user || !ok) throw unauthorized('Wrong email or password');
  return user;
}

export const createToken = (user, secret) =>
  jwt.sign({}, secret, { subject: user.id, expiresIn: SESSION_MS / 1000, algorithm: 'HS256' });

export function readToken(token, secret) {
  try {
    return jwt.verify(token, secret, { algorithms: ['HS256'] }).sub;
  } catch {
    return null;
  }
}
