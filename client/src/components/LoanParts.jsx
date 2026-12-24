import { dateTime, dueLabel, shortDate } from '../lib/format.js';

export function LoanStatus({ loan }) {
  const tone = loan.overdue ? 'overdue' : loan.status;
  const text = {
    requested: () => 'Waiting for approval',
    waiting: () => `Number ${loan.position} in line`,
    held: () => `Held until ${dateTime(loan.holdUntil)}`,
    issued: () => dueLabel(loan.dueAt),
    returned: () => 'Returned',
    rejected: () => 'Not approved',
    cancelled: () => 'Cancelled',
    expired: () => 'Hold ran out',
  }[loan.status]();
  return <span className={`tag tag-${tone}`}>{text}</span>;
}

/** A phone number that can be tapped to call, and an address if there is one. */
export function Contact({ person, label }) {
  if (!person?.phone) return null;
  return (
    <p className="contact">
      {label} <a href={`tel:${person.phone}`}>{person.phone}</a>
      {person.address && <span className="muted">, {person.address}</span>}
    </p>
  );
}

const VERBS = {
  requested: 'Requested', waiting: 'Joined the waitlist', held: 'Put aside', issued: 'Issued',
  returned: 'Returned', rejected: 'Rejected', cancelled: 'Cancelled', expired: 'Hold ran out',
};
// The server leaves `by` out when it acted by itself. A removed account is `null` instead.
const isBySystem = (h) => ['held', 'expired'].includes(h.status) || h.by === undefined;

export function LoanHistory({ loan }) {
  return (
    <details className="history">
      <summary>History</summary>
      <ol>
        {loan.history.map((h) => (
          <li key={h.at}>
            <strong>{VERBS[h.status]}</strong>
            {!isBySystem(h) && ` by ${h.by?.name ?? 'a removed account'}`}, {dateTime(h.at)}
            {h.note && <span className="muted"> – {h.note}</span>}
          </li>
        ))}
        {loan.status === 'issued' && <li className="muted">Due {shortDate(loan.dueAt)}</li>}
        {loan.damaged > 0 && <li className="muted">{loan.damaged} damaged or lost</li>}
      </ol>
    </details>
  );
}
