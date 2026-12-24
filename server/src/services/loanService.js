import { Equipment } from '../models/Equipment.js';
import { Loan } from '../models/Loan.js';
import { AppError, conflict, notFound } from '../utils/errors.js';
import { paginate } from '../utils/paginate.js';
import { moveLoan, POPULATE, putBackStock, takeStock, wasNotMoved } from './loanMoves.js';
import { queuePosition, serveQueue } from './waitlistService.js';

/*
 * Loan life cycle:
 *
 *   requested ------------> issued -> returned
 *   waiting --> held ----/
 *
 * Before `issued`, a manager can reject a loan and the borrower can cancel it.
 * Stock leaves the shelf on `held` or `issued`, and comes back when the loan is returned or a
 * hold ends. The waitlist part is in waitlistService.js.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

const overdueFilter = () => ({ status: 'issued', dueAt: { $lt: new Date() } });

/** Which loans a view shows, and in what order. The list and the export share it, so they match. */
function loansInView(user, view) {
  const filter = {};
  if (view === 'overdue') Object.assign(filter, overdueFilter());
  else if (view === 'waitlist') filter.status = { $in: ['held', 'waiting'] };
  else if (view === 'closed') filter.open = false;
  else if (view) filter.status = view;

  // Members only ever see their own loans, whatever they ask for.
  if (user.role !== 'manager') filter.borrower = user._id;

  const sort =
    view === 'requested' ? { createdAt: 1, _id: 1 } // oldest request first: a queue
    : view === 'waitlist' ? { status: 1, createdAt: 1, _id: 1 } // held before waiting
    : view === 'issued' || view === 'overdue' ? { dueAt: 1, _id: 1 }
    : { updatedAt: -1, _id: -1 };
  return { filter, sort };
}

export async function listLoans(user, { view, page, limit }) {
  const { filter, sort } = loansInView(user, view);
  const result = await paginate(Loan, filter, { page, limit, sort, populate: POPULATE });
  return { ...result, items: await Promise.all(result.items.map(withPosition)) };
}

const EXPORT_HEADER = [
  'Borrower name', 'Email', 'Item', 'Quantity', 'Status',
  'Requested date (IST)', 'Due date (IST)', 'Returned date (IST)',
];
// The Swedish format is year-month-day, which spreadsheets read and sort correctly.
const istFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata', dateStyle: 'short', timeStyle: 'short' });
const istDate = (date) => (date ? istFormat.format(date) : '');

/** Every loan in a view, not one page, as rows for a spreadsheet. The first row is the header. */
export async function exportLoans(user, { view }) {
  const { filter, sort } = loansInView(user, view);
  const loans = await Loan.find(filter).sort(sort).populate([
    { path: 'borrower', select: 'name email' },
    { path: 'equipment', select: 'name' },
  ]);
  return [EXPORT_HEADER, ...loans.map((loan) => [
    loan.borrower?.name ?? 'Removed account',
    loan.borrower?.email,
    loan.equipment?.name,
    loan.qty,
    loan.status,
    istDate(loan.createdAt),
    istDate(loan.dueAt),
    istDate(loan.history.find((h) => h.status === 'returned')?.at),
  ])];
}

/** Adds the place in line to a waiting loan. It is counted when asked, so it is never out of date. */
const withPosition = async (loan) =>
  loan.status === 'waiting' ? { ...loan.toJSON(), position: await queuePosition(loan) } : loan;

export async function requestLoan(user, { equipment, qty, days, purpose, waitlist }) {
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
  // Nobody can wait for more than there will ever be.
  if (waitlist && qty > item.total) throw new AppError(422, 'OVER_LIMIT', `The club owns only ${item.total} of this item`);

  // Early, friendly check only. The one that counts happens in takeStock.
  const someoneWaiting = await Loan.exists({ equipment, status: 'waiting' });
  const mustWait = qty > item.available || someoneWaiting;
  if (mustWait && !waitlist) {
    throw conflict('OUT_OF_STOCK', someoneWaiting
      ? 'Other members are waiting for this item. Join the waitlist instead'
      : `Only ${item.available} available right now`);
  }

  const status = mustWait ? 'waiting' : 'requested';
  const loan = await Loan.create({
    borrower: user._id, equipment, qty, days, purpose, status,
    history: [{ status, by: user._id, note: purpose }],
  });
  // Units may have come back between the check above and joining the line.
  if (mustWait) await serveQueue(equipment);
  return withPosition(await Loan.findById(loan._id).populate(POPULATE));
}

export async function issueLoan(id, manager, { note }) {
  const loan = await Loan.findById(id);
  if (!loan) throw notFound('Loan');
  // The clock starts at handover, not when the request was made.
  const issue = (from) =>
    moveLoan({ _id: id }, from, 'issued', { by: manager._id, note, set: { dueAt: new Date(Date.now() + loan.days * DAY_MS) } });

  if (loan.status === 'held') return issue('held'); // its units were already taken off the shelf
  if (loan.status !== 'requested') throw conflict('WRONG_STATUS', `This loan is already ${loan.status}`);

  if (!(await takeStock(loan))) throw conflict('OUT_OF_STOCK', 'Not enough units on the shelf to issue this');
  try {
    return await issue('requested');
  } catch (err) {
    // Someone else issued, rejected or cancelled it first: put the units back.
    if (wasNotMoved(err)) {
      await putBackStock(loan.equipment, loan.qty);
      await serveQueue(loan.equipment);
    }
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
  await serveQueue(loan.equipment);
  return returned;
}

/** Closes a loan that was not handed over yet, and frees its units if some were held. */
async function closeEarly(filter, to, options) {
  const loan = await Loan.findOne(filter);
  if (!loan) throw notFound('Loan');
  if (!['requested', 'waiting', 'held'].includes(loan.status)) {
    throw conflict('WRONG_STATUS', `This loan is already ${loan.status}`);
  }
  const closed = await moveLoan(filter, loan.status, to, options);
  if (loan.status === 'held') await putBackStock(loan.equipment, loan.qty);
  await serveQueue(loan.equipment);
  return closed;
}

export const rejectLoan = (id, manager, { note }) =>
  closeEarly({ _id: id }, 'rejected', { by: manager._id, note });

// The borrower is part of the filter, so someone else's loan looks like it does not exist.
export const cancelLoan = (id, user) =>
  closeEarly({ _id: id, borrower: user._id }, 'cancelled', { by: user._id });
