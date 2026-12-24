import { dateTime, dueLabel, shortDate } from '../lib/format.js';

export function LoanStatus({ loan }) {
  const tone = loan.overdue ? 'overdue' : loan.status;
  const text = loan.status === 'issued'
    ? dueLabel(loan.dueAt)
    : { requested: 'Waiting for approval', returned: 'Returned', rejected: 'Not approved', cancelled: 'Cancelled' }[loan.status];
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

const VERBS = { requested: 'Requested', issued: 'Issued', returned: 'Returned', rejected: 'Rejected', cancelled: 'Cancelled' };

export function LoanHistory({ loan }) {
  return (
    <details className="history">
      <summary>History</summary>
      <ol>
        {loan.history.map((h) => (
          <li key={h.at}>
            <strong>{VERBS[h.status]}</strong> by {h.by?.name ?? 'a removed account'}, {dateTime(h.at)}
            {h.note && <span className="muted"> – {h.note}</span>}
          </li>
        ))}
        {loan.status === 'issued' && <li className="muted">Due {shortDate(loan.dueAt)}</li>}
        {loan.damaged > 0 && <li className="muted">{loan.damaged} damaged or lost</li>}
      </ol>
    </details>
  );
}
