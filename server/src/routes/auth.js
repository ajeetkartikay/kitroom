import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { validate } from '../middleware/validate.js';
import { record } from '../services/activityService.js';
import { createToken, finishSignup, login, SESSION_COOKIE, SESSION_MS, startSignup } from '../services/authService.js';
import { announce } from '../services/liveUpdates.js';
import { AppError } from '../utils/errors.js';
import { loginBody, registerBody, verifyBody } from '../validation/schemas.js';

export function authRoutes({ auth, jwtSecret, secureCookie, authLimit, sendCode, demo }) {
  const router = Router();
  // httpOnly keeps the token away from scripts. SameSite=strict stops other sites from using it.
  const cookie = { httpOnly: true, sameSite: 'strict', secure: secureCookie };
  const signIn = (res, user) =>
    res.cookie(SESSION_COOKIE, createToken(user, jwtSecret), { ...cookie, maxAge: SESSION_MS });

  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: authLimit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many attempts. Try again in a few minutes')),
  });

  router.post('/register', limiter, validate({ body: registerBody }), async (req, res) => {
    const { signup, code } = await startSignup(req.valid.body, jwtSecret);
    try {
      await sendCode({ name: signup.name, email: signup.email, code });
    } catch (err) {
      console.error(err);
      throw new AppError(502, 'MAIL_FAILED', 'We could not send the email. Check the address and try again');
    }
    // The demo has no email service, so there the code is shown on screen.
    res.status(202).json({ signupId: signup.id, email: signup.email, ...(demo && { demoCode: code }) });
  });

  router.post('/verify', limiter, validate({ body: verifyBody }), async (req, res) => {
    const user = await finishSignup(req.valid.body, jwtSecret);
    if (user.role === 'pending') {
      await record({ action: 'people.applied', by: user._id, summary: `${user.name} asked to be a manager (${user.position})` });
      announce({ to: 'manager', message: `${user.name} asked to be a manager` });
    }
    signIn(res, user).status(201).json({ user });
  });

  router.post('/login', limiter, validate({ body: loginBody }), async (req, res) => {
    const user = await login(req.valid.body);
    signIn(res, user).json({ user });
  });

  router.post('/logout', (_req, res) => res.clearCookie(SESSION_COOKIE, cookie).status(204).end());
  router.get('/me', auth, (req, res) => res.json({ user: req.user }));

  return router;
}
