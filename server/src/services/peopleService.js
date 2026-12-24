import { User } from '../models/User.js';
import { conflict, notFound } from '../utils/errors.js';

/** People who asked to be a manager and are waiting for an answer, oldest first. */
export const listApplicants = () => User.find({ role: 'pending' }).sort({ createdAt: 1, _id: 1 });

/** The role is part of the filter, so an application can be answered only once. */
export async function answerApplicant(id, role) {
  const user = await User.findOneAndUpdate({ _id: id, role: 'pending' }, { role }, { returnDocument: 'after' });
  if (user) return user;
  if (await User.exists({ _id: id })) throw conflict('ALREADY_ANSWERED', 'This application was already answered');
  throw notFound('Application');
}
