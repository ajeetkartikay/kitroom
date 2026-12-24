import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';

const DUPLICATE_MESSAGES = {
  email: 'An account with this email already exists',
  name: 'Equipment with this name already exists',
  borrower: 'You already have an open request or loan for this item',
};

function toAppError(err) {
  if (err instanceof AppError) return err;
  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return new AppError(400, 'VALIDATION', 'Please check the highlighted fields', details);
  }
  if (err.type === 'entity.parse.failed') return new AppError(400, 'BAD_JSON', 'Request body is not valid JSON');
  if (err.type === 'entity.too.large') return new AppError(413, 'TOO_LARGE', 'Request body is too large');
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern ?? {})[0];
    return new AppError(409, 'DUPLICATE', DUPLICATE_MESSAGES[field] ?? 'This already exists');
  }
  return null;
}

export const notFoundHandler = (req, _res, next) =>
  next(new AppError(404, 'NOT_FOUND', `No route for ${req.method} ${req.path}`));

// Express recognises an error handler by its four arguments, so `_next` has to stay.
export function errorHandler(err, _req, res, _next) {
  const known = toAppError(err);
  if (!known) console.error(err);
  const { status, code, message, details } =
    known ?? new AppError(500, 'INTERNAL', 'Something went wrong on our side');
  res.status(status).json({ error: { code, message, details } });
}
