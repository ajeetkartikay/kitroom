const DAY = 24 * 60 * 60 * 1000;
const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const shortDate = (value) =>
  new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export const dateTime = (value) =>
  new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Calendar days from now until a date: 0 is today, 1 is tomorrow, negative is past. */
export const daysUntil = (value, now = new Date()) =>
  Math.round((midnight(new Date(value)) - midnight(now)) / DAY);

export const addDays = (days, from = new Date()) => new Date(+from + days * DAY);

export const weekday = (value) =>
  new Date(value).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

/** "Due tomorrow", "2 days overdue". Compares calendar days, the way people count them. */
export function dueLabel(dueAt, now = new Date()) {
  const due = new Date(dueAt);
  const days = daysUntil(due, now);
  if (due < now) return days === 0 ? 'Overdue since today' : `${plural(-days, 'day')} overdue`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `Due in ${days} days`;
}
