import { Equipment } from '../models/Equipment.js';
import { CLOSED_STATUSES, Loan } from '../models/Loan.js';
import { AppError, conflict, notFound } from '../utils/errors.js';

/* The two small steps that every change to a loan is made of: move the loan, move the stock. */

export const POPULATE = [
  { path: 'borrower', select: 'name email phone address rollNumber' },
  { path: 'equipment', select: 'name category location archived' },
  { path: 'history.by', select: 'name phone' },
];

/**
 * Moves a loan from one status to the next in a single atomic update. The current status is
 * part of the filter, so if two people act at the same moment only one of them succeeds.
 */
export async function moveLoan(filter, from, to, { by, note = '', set = {} } = {}) {
  const loan = await Loan.findOneAndUpdate(
    { ...filter, status: from },
    {
      $set: { ...set, status: to, open: !CLOSED_STATUSES.includes(to) },
      $push: { history: { status: to, by, note, at: new Date() } },
    },
    { returnDocument: 'after' },
  ).populate(POPULATE);
  if (loan) return loan;

  const current = await Loan.findOne(filter);
  if (!current) throw notFound('Loan');
  throw conflict('WRONG_STATUS', `This loan is already ${current.status}`);
}

/**
 * True only if moveLoan is sure it changed nothing. Any other error, such as a lost connection,
 * may come after the loan was moved, so its units must not go back on the shelf.
 */
export const wasNotMoved = (err) => err instanceof AppError;

/**
 * Checks and takes stock in one step, and says whether it worked. With a separate read and
 * write, two managers could both see "1 left" and both hand it out.
 */
export async function takeStock(loan) {
  const item = await Equipment.findOneAndUpdate(
    { _id: loan.equipment, archived: false, available: { $gte: loan.qty } },
    { $inc: { available: -loan.qty } },
  );
  return Boolean(item);
}

export const putBackStock = (equipment, qty) =>
  Equipment.updateOne({ _id: equipment }, { $inc: { available: qty } });
