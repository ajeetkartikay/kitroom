import { Equipment } from '../models/Equipment.js';
import { Loan } from '../models/Loan.js';
import { AppError, conflict, notFound } from '../utils/errors.js';
import { paginate } from '../utils/paginate.js';

/*
 * Loan life cycle:
 *
 *   requested -> issued -> returned
 *       |-> rejected (by a manager)
 *       |-> cancelled (by the borrower)
 *
 * Stock leaves the shelf on `issued` and comes back on `returned`. Nothing else touches it.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const POPULATE = [
  { path: 'borrower', select: 'name email phone address' },
  { path: 'equipment', select: 'name category location archived' },
  { path: 'history.by', select: 'name phone' },
];

const overdueFilter = () => ({ status: 'issued', dueAt: { $lt: new Date() } });

export function listLoans(user, { view, page, limit }) {
  const filter = {};
  if (view === 'overdue') Object.assign(filter, overdueFilter());
  else if (view === 'closed') filter.open = false;
  else if (view) filter.status = view;

  // Members only ever see their own loans, whatever they ask for.
  if (user.role !== 'manager') filter.borrower = user._id;

  const sort =
    view === 'requested' ? { createdAt: 1, _id: 1 } // oldest request first: a queue
    : view === 'issued' || view === 'overdue' ? { dueAt: 1, _id: 1 }
    : { updatedAt: -1, _id: -1 };
  return paginate(Loan, filter, { page, limit, sort, populate: POPULATE });
}

export async function requestLoan(user, { equipment, qty, days, purpose }) {
  const item = await Equipment.findOne({ _id: equipment, archived: false });
  if (!item) throw notFound('Equipment');
  if (qty > item.maxPerLoan) {
    throw new AppError(422, 'OVER_LIMIT', `You can borrow at most ${item.maxPerLoan} of this item`);
  }
  if (days > item.maxDays) {
    throw new AppError(422, 'OVER_LIMIT', `You can keep this item for at most ${item.maxDays} days`);
  }
  if (await Loan.exists({ borrower: user._id, ...overdueFilter() })) {
    throw conflict('HAS_OVERDUE', 'Return your overdue equipment before requesting more');
  }
  // Early, friendly check only. The one that counts happens in issueLoan.
  if (qty > item.available) {
    throw conflict('OUT_OF_STOCK', `Only ${item.available} available right now`);
  }

  const loan = await Loan.create({
    borrower: user._id,
    equipment,
    qty,
    days,
    purpose,
    history: [{ status: 'requested', by: user._id, note: purpose }],
  });
  return loan.populate(POPULATE);
}

/**
 * Moves a loan from one status to the next in a single atomic update. The current status is
 * part of the filter, so if two managers act at the same moment only one of them succeeds.
 */
async function moveLoan(filter, from, to, { by, note = '', set = {} }) {
  const loan = await Loan.findOneAndUpdate(
    { ...filter, status: from },
    {
      $set: { ...set, status: to, open: to === 'issued' },
      $push: { history: { status: to, by, note, at: new Date() } },
    },
    { returnDocument: 'after' },
  ).populate(POPULATE);
  if (loan) return loan;

  const current = await Loan.findOne(filter);
  if (!current) throw notFound('Loan');
  throw conflict('WRONG_STATUS', `This loan is already ${current.status}`);
}

export async function issueLoan(id, manager, { note }) {
  const loan = await Loan.findById(id);
  if (!loan) throw notFound('Loan');
  if (loan.status !== 'requested') throw conflict('WRONG_STATUS', `This loan is already ${loan.status}`);

  // Check and take stock in one step. With a separate read and write, two managers could both
  // see "1 left" and both hand it out.
  const item = await Equipment.findOneAndUpdate(
    { _id: loan.equipment, archived: false, available: { $gte: loan.qty } },
    { $inc: { available: -loan.qty } },
  );
  if (!item) throw conflict('OUT_OF_STOCK', 'Not enough units on the shelf to issue this');

  try {
    // The clock starts at handover, not when the request was made.
    const dueAt = new Date(Date.now() + loan.days * DAY_MS);
    return await moveLoan({ _id: id }, 'requested', 'issued', { by: manager._id, note, set: { dueAt } });
  } catch (err) {
    // Someone else issued, rejected or cancelled it first: put the units back.
    await Equipment.updateOne({ _id: loan.equipment }, { $inc: { available: loan.qty } });
    throw err;
  }
}

export async function returnLoan(id, manager, { damaged, note }) {
  const loan = await Loan.findById(id);
  if (!loan) throw notFound('Loan');
  if (damaged > loan.qty) {
    throw new AppError(422, 'OVER_LIMIT', `Only ${loan.qty} units were on this loan`);
  }

  // Close the loan first. If the process died between these two writes, stock would read too
  // low (nothing gets over-lent), and `npm run check-stock` would report it.
  const returned = await moveLoan({ _id: id }, 'issued', 'returned', {
    by: manager._id,
    note,
    set: { damaged },
  });
  // Damaged or lost units leave the inventory; the rest go back on the shelf.
  await Equipment.updateOne(
    { _id: loan.equipment },
    { $inc: { available: loan.qty - damaged, total: -damaged } },
  );
  return returned;
}

export const rejectLoan = (id, manager, { note }) =>
  moveLoan({ _id: id }, 'requested', 'rejected', { by: manager._id, note });

// The borrower is part of the filter, so someone else's loan looks like it does not exist.
export const cancelLoan = (id, user) =>
  moveLoan({ _id: id, borrower: user._id }, 'requested', 'cancelled', { by: user._id });
