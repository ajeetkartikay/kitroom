/** An error we expect and want to show to the client. Anything else becomes a generic 500. */
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const unauthorized = (msg = 'Please sign in') => new AppError(401, 'UNAUTHORIZED', msg);
export const forbidden = (msg = 'You do not have access to this') => new AppError(403, 'FORBIDDEN', msg);
export const notFound = (what) => new AppError(404, 'NOT_FOUND', `${what} not found`);
export const conflict = (code, msg) => new AppError(409, code, msg);
