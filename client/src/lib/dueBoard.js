import { addDays, daysUntil } from './format.js';

const DAYS = 7;

/** Splits issued loans into late, one list per day for the next week, and later. */
export function groupByDueDay(loans, now = new Date()) {
  const late = [];
  const later = [];
  const days = Array.from({ length: DAYS }, (_, i) => ({ date: addDays(i, now), loans: [] }));
  for (const loan of loans) {
    if (new Date(loan.dueAt) < now) late.push(loan);
    else (days[daysUntil(loan.dueAt, now)]?.loans ?? later).push(loan);
  }
  return { late, days, later };
}
