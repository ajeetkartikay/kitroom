import { Equipment } from '../models/Equipment.js';
import { Loan } from '../models/Loan.js';
import { AppError } from '../utils/errors.js';
import { record } from './activityService.js';
import { announce } from './liveUpdates.js';
import { moveLoan, putBackStock, takeStock, wasNotMoved } from './loanMoves.js';

/*
 * The waitlist is not a separate list. A loan with the status `waiting` is in line, ordered by
 * the time it was made. When units come back, the first in line gets them put aside:
 *
 *   waiting -> held -> issued     (collected in time)
 *                  \-> expired    (not collected: the units go to the next person)
 *   waiting -> rejected           (the club no longer owns that many units)
 */

const HOUR_MS = 60 * 60 * 1000;
const SWEEP_MS = 60 * 1000;
export const holdHours = () => Number(process.env.HOLD_HOURS) || 24;

const QUEUE_ORDER = { createdAt: 1, _id: 1 };
const what = (loan) => `${loan.qty} × ${loan.equipment.name}`;

const isWrongStatus = (err) => err instanceof AppError && err.code === 'WRONG_STATUS';

/** 1 for the first in line. */
export async function queuePosition(loan) {
  const equipment = loan.equipment._id ?? loan.equipment;
  const ahead = await Loan.countDocuments({
    equipment,
    status: 'waiting',
    $or: [{ createdAt: { $lt: loan.createdAt } }, { createdAt: loan.createdAt, _id: { $lt: loan._id } }],
  });
  return ahead + 1;
}

/**
 * Closes waiting loans that ask for more units than the club now owns. They could never be
 * served, and would block everyone behind them.
 */
async function closeImpossible(equipment) {
  // The loans are read before the total. The other way round, someone who joins just after the
  // total was raised could be closed because of the old total.
  const waiting = await Loan.find({ equipment, status: 'waiting' }).sort(QUEUE_ORDER);
  if (!waiting.length) return;
  const item = await Equipment.findById(equipment);
  if (!item) return;
  const reason = `the club now owns only ${item.total}`;

  for (const { _id, qty } of waiting.filter((loan) => loan.qty > item.total)) {
    try {
      const note = `Closed automatically: ${qty} were requested, but ${reason}`;
      const loan = await moveLoan({ _id }, 'waiting', 'rejected', { note });
      await record({ action: 'loan.rejected', summary: `${what(loan)} for ${loan.borrower?.name} closed on the waitlist: ${reason}` });
      announce({ to: String(loan.borrower?._id), message: `Your place in line for ${what(loan)} was closed: ${reason}` });
    } catch (err) {
      if (!isWrongStatus(err)) throw err; // closed or cancelled a moment ago: nothing to do
    }
  }
}

/**
 * Gives returned units to the people in line, first come first served. Called whenever units
 * may have become free or the total has changed. It is safe to call at any time, and by several
 * requests at once.
 */
export async function serveQueue(equipment) {
  await closeImpossible(equipment);
  for (;;) {
    const first = await Loan.findOne({ equipment, status: 'waiting' }).sort(QUEUE_ORDER);
    // If there are too few units for the first person, nobody behind them may overtake.
    if (!first || !(await takeStock(first))) return;
    try {
      const holdUntil = new Date(Date.now() + holdHours() * HOUR_MS);
      const held = await moveLoan({ _id: first._id }, 'waiting', 'held', { set: { holdUntil } });
      await record({ action: 'loan.held', summary: `${what(held)} put aside for ${held.borrower?.name}, next in line` });
      announce({ to: String(held.borrower?._id), message: `Your turn: ${what(held)} is held for you for ${holdHours()} hours` });
    } catch (err) {
      // Someone else served or cancelled this loan first. Put the units back and look again.
      if (wasNotMoved(err)) await putBackStock(equipment, first.qty);
      if (!isWrongStatus(err)) throw err;
    }
  }
}

/** Ends holds that nobody collected, then makes sure no queue is stuck. */
export async function sweepHolds() {
  const late = await Loan.find({ status: 'held', holdUntil: { $lt: new Date() } });
  for (const { _id, equipment, qty } of late) {
    try {
      const loan = await moveLoan({ _id }, 'held', 'expired', { note: 'Not collected in time' });
      await putBackStock(equipment, qty);
      await record({ action: 'loan.expired', summary: `Hold on ${what(loan)} for ${loan.borrower?.name} ran out` });
      announce({ to: String(loan.borrower?._id), message: `Your hold on ${what(loan)} has run out` });
    } catch (err) {
      if (!isWrongStatus(err)) throw err; // collected or cancelled a moment ago: nothing to do
    }
  }
  for (const equipment of await Loan.distinct('equipment', { status: 'waiting' })) await serveQueue(equipment);
}

/** Runs on the server, so it works even when nobody has the website open. */
export function startSweeper() {
  const timer = setInterval(() => sweepHolds().catch((err) => console.error('Sweep failed:', err)), SWEEP_MS);
  return () => clearInterval(timer);
}
