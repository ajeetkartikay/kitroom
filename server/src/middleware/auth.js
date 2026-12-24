import { User } from '../models/User.js';
import { readToken, SESSION_COOKIE } from '../services/authService.js';
import { forbidden, unauthorized } from '../utils/errors.js';

// The user is loaded on every request, so a role change or deleted account applies at once
// instead of when the token expires.
export const requireAuth = (jwtSecret) => async (req, _res, next) => {
  const userId = readToken(req.cookies[SESSION_COOKIE], jwtSecret);
  const user = userId && (await User.findById(userId));
  if (!user) throw unauthorized();
  req.user = user;
  next();
};

export const requireRole = (...roles) => (req, _res, next) => {
  if (!roles.includes(req.user.role)) throw forbidden();
  next();
};
