import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Signup } from '../models/Signup.js';
import { User } from '../models/User.js';
import { AppError, conflict, unauthorized } from '../utils/errors.js';

export const SESSION_COOKIE = 'kitroom_session';
export const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const ROUNDS = 10;

export const hashPassword = (password) => bcrypt.hash(password, ROUNDS);

// Compared against when the email is unknown, so both failures take about the same time.
const dummyHash = hashPassword('no-such-user');

const CODE_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

// There are only a million codes, so a plain hash could be reversed. This one needs our secret.
const hashCode = (code, secret) => createHmac('sha256', secret).update(code).digest('hex');

/** Step 1: keep the details aside and create a code to email. No account exists yet. */
export async function startSignup({ password, ...details }, secret) {
  if (await User.exists({ email: details.email })) {
    throw conflict('DUPLICATE', 'An account with this email already exists');
  }
  const code = String(randomInt(1_000_000)).padStart(6, '0');
  const signup = await Signup.create({
    ...details,
    passwordHash: await hashPassword(password),
    codeHash: hashCode(code, secret),
    expiresAt: new Date(Date.now() + CODE_MS),
  });
  return { signup, code };
}

/**
 * Step 2: the right code turns the details into an account. The id was given only to the
 * browser that filled in the form, so a stranger using your email cannot get your code to
 * confirm their password.
 */
export async function finishSignup({ signupId, code }, secret) {
  // Counting and checking the limit in one step means parallel guesses cannot get extra tries.
  const signup = await Signup.findOneAndUpdate(
    { _id: signupId, attempts: { $lt: MAX_ATTEMPTS }, expiresAt: { $gt: new Date() } },
    { $inc: { attempts: 1 } },
  );
  if (!signup) throw new AppError(410, 'CODE_EXPIRED', 'This code no longer works. Ask for a new one');
  if (!timingSafeEqual(Buffer.from(hashCode(code, secret)), Buffer.from(signup.codeHash))) {
    throw new AppError(422, 'WRONG_CODE', 'That code is not right. Check the email and try again');
  }

  // Asking to be a manager only creates an application. If the form could grant the role, any
  // student could approve their own requests.
  const { name, email, phone, address, rollNumber, staffId, position, passwordHash } = signup;
  const role = signup.as === 'manager' ? 'pending' : 'member';
  const user = await User.create({ name, email, phone, address, rollNumber, staffId, position, passwordHash, role });
  await Signup.deleteMany({ email });
  return user;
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
