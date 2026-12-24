import { groupByDueDay } from '../lib/dueBoard.js';
import { plural, weekday } from '../lib/format.js';
import { Court } from './Court.jsx';

/** The week ahead: what comes back on which day. Picking a loan opens the return form. */
export function DueBoard({ loans, onPick }) {
  const { late, days, later } = groupByDueDay(loans);
  return (
    <section className="due" aria-labelledby="due-title">
      <div className="due-head">
        <h2 id="due-title">Due back this week</h2>
        {later.length > 0 && <p className="muted">{plural(later.length, 'loan')} due later</p>}
      </div>
      {/* On a small screen this scrolls sideways, so it must be reachable by keyboard. */}
      <div className="due-days" role="group" aria-label="Days" tabIndex="0">
        <DueDay title="Late" loans={late} onPick={onPick} isLate />
        {days.map((d, i) => (
          <DueDay key={i} title={i === 0 ? 'Today' : weekday(d.date)} loans={d.loans} onPick={onPick} isToday={i === 0} />
        ))}
      </div>
    </section>
  );
}

function DueDay({ title, loans, onPick, isLate = false, isToday = false }) {
  return (
    <div className={`due-day${isLate && loans.length ? ' due-late' : ''}${isToday ? ' due-today' : ''}`}>
      <h3>{title}</h3>
      {loans.map((loan) => (
        <button
          key={loan.id} type="button" onClick={() => onPick(loan)}
          aria-label={`Take back ${loan.qty} ${loan.equipment.name} from ${loan.borrower?.name ?? 'removed account'}`}
        >
          <Court sport={loan.equipment.category} className="court-strip" />
          <strong>{loan.qty} × {loan.equipment.name}</strong>
          <span>{loan.borrower?.name ?? 'Removed account'}</span>
        </button>
      ))}
    </div>
  );
}
