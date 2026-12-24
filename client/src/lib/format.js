const DAY = 24 * 60 * 60 * 1000;
const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const shortDate = (value) =>
  new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export const dateTime = (value) =>
  new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** "Due tomorrow", "2 days overdue". Compares calendar days, the way people count them. */
export function dueLabel(dueAt, now = new Date()) {
  const due = new Date(dueAt);
  const days = Math.round((midnight(due) - midnight(now)) / DAY);
  if (due < now) return days === 0 ? 'Overdue since today' : `${plural(-days, 'day')} overdue`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `Due in ${days} days`;
}
