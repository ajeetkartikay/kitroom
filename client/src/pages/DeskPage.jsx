import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api/client.js';
import { Court } from '../components/Court.jsx';
import { DueBoard } from '../components/DueBoard.jsx';
import { Contact, LoanHistory, LoanStatus } from '../components/LoanParts.jsx';
import { Dialog, Field, FormError, ListState, Pager } from '../components/ui.jsx';
import { plural } from '../lib/format.js';
import { useAction } from '../lib/useAction.js';

const VIEWS = [
  { id: 'requested', label: 'Requests', empty: 'No requests waiting.' },
  { id: 'waitlist', label: 'Waitlist', empty: 'Nobody is waiting for equipment.' },
  { id: 'issued', label: 'Out now', empty: 'Everything is on the shelf.' },
  { id: 'overdue', label: 'Overdue', empty: 'Nothing is overdue.' },
  { id: 'closed', label: 'Closed', empty: 'No closed loans yet.' },
];

export function DeskPage() {
  const [{ view, page }, setView] = useState({ view: 'requested', page: 1 });
  const [closing, setClosing] = useState(null); // { loan, action: 'reject' | 'return' }

  // Live updates cover changes. The timer is for time itself: a loan becomes overdue silently.
  const refetchInterval = 60_000;
  const stats = useQuery({ queryKey: ['stats'], queryFn: api.stats, refetchInterval });
  const loans = useQuery({ queryKey: ['loans', view, page], queryFn: () => api.loans({ view, page }), refetchInterval });
  const out = useQuery({ queryKey: ['loans', 'board'], queryFn: () => api.loans({ view: 'issued', limit: 100 }), refetchInterval });
  const issue = useAction((id) => api.loanAction(id, 'issue'), { success: 'Issued. The due date starts from now.' });
  const s = stats.data;

  return (
    <>
      <div className="page-head"><h1>Desk</h1></div>
      {s && <Figures stats={s} onView={(id) => setView({ view: id, page: 1 })} />}
      {out.data?.items.length > 0 && (
        <DueBoard loans={out.data.items} onPick={(loan) => setClosing({ loan, action: 'return' })} />
      )}
      <div className="desk">
        <section aria-label="Loans">
          <div className="views">
            {VIEWS.map((v) => (
              <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView({ view: v.id, page: 1 })}>
                {v.label}
                {s?.[v.id] > 0 && <span key={s[v.id]} className={`count count-${v.id}`}>{s[v.id]}</span>}
              </button>
            ))}
          </div>
          <ListState query={loans} empty={<p>{VIEWS.find((v) => v.id === view).empty}</p>}>
            {(items) => (
              <ul className="rows">
                {items.map((loan) => (
                  <li key={loan.id} className="row">
                    <Court sport={loan.equipment.category} className="court-thumb" />
                    <div className="row-main">
                      <h2>{loan.qty} × {loan.equipment.name}</h2>
                      <p>
                        {loan.borrower?.name ?? 'Removed account'}
                        <span className="muted">, {plural(loan.days, 'day')}{loan.purpose && `, ${loan.purpose}`}</span>
                      </p>
                      <Contact person={loan.borrower} label="Call" />
                      <LoanHistory loan={loan} />
                    </div>
                    <LoanStatus loan={loan} />
                    <div className="actions">
                      {['requested', 'waiting', 'held'].includes(loan.status) && (
                        <button type="button" className="btn" onClick={() => setClosing({ loan, action: 'reject' })}>Reject</button>
                      )}
                      {['requested', 'held'].includes(loan.status) && (
                        <button type="button" className="btn btn-primary" disabled={issue.isPending} onClick={() => issue.mutate(loan.id)}>Issue</button>
                      )}
                      {loan.status === 'issued' && (
                        <button type="button" className="btn btn-primary" onClick={() => setClosing({ loan, action: 'return' })}>Take back</button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </ListState>
          <Pager data={loans.data} onPage={(p) => setView({ view, page: p })} />
        </section>
        <aside>
          <h2>Most borrowed</h2>
          {s?.topItems.length ? <TopItems items={s.topItems} /> : <p className="muted">Shown after the first loan.</p>}
        </aside>
      </div>
      {closing && <CloseDialog {...closing} onClose={() => setClosing(null)} />}
    </>
  );
}

/** Where every unit is right now, and what needs an answer. The last three open their list. */
function Figures({ stats: { units, requested, overdue, waitlist }, onView }) {
  return (
    <dl className="figures">
      <div><dt>On the shelf</dt><dd>{units.available}<small> of {units.total}</small></dd></div>
      <div><dt>Out on loan</dt><dd>{units.out}</dd></div>
      <div><dt>Held for collection</dt><dd>{units.held}</dd></div>
      {[['requested', 'Requests to answer', requested], ['waitlist', 'On the waitlist', waitlist], ['overdue', 'Overdue loans', overdue]].map(([id, label, value]) => (
        <div key={id} className={id === 'overdue' && value > 0 ? 'figure-late' : undefined}>
          <dt>{label}</dt>
          <dd>{value}{value > 0 && <button type="button" onClick={() => onView(id)}>Show<span className="hidden"> {label.toLowerCase()}</span></button>}</dd>
        </div>
      ))}
    </dl>
  );
}

function TopItems({ items }) {
  const max = items[0].loans;
  return (
    <ol className="top">
      {items.map((i) => (
        <li key={i.id}>
          <span>{i.name}</span><span className="muted">{plural(i.loans, 'loan')}</span>
          <span className="top-bar" style={{ width: `${(i.loans / max) * 100}%` }} />
        </li>
      ))}
    </ol>
  );
}

function CloseDialog({ loan, action, onClose }) {
  const isReturn = action === 'return';
  const [damaged, setDamaged] = useState(0);
  const [note, setNote] = useState('');
  const close = useAction((body) => api.loanAction(loan.id, action, body), {
    success: isReturn ? 'Returned' : 'Request rejected',
    toastErrors: false,
    onSuccess: onClose,
  });
  const submit = (e) => {
    e.preventDefault();
    close.mutate(isReturn ? { damaged: Number(damaged), note } : { note });
  };

  return (
    <Dialog title={isReturn ? `Take back ${loan.equipment.name}` : `Reject ${loan.borrower?.name ?? 'this'}’s request`} onClose={onClose}>
      <form onSubmit={submit}>
        <FormError error={close.error} />
        {isReturn && (
          <Field
            label={`Damaged or lost, out of ${loan.qty}`} type="number" min="0" max={loan.qty} required
            hint="These units are removed from the inventory" value={damaged} onChange={(e) => setDamaged(e.target.value)}
          />
        )}
        <Field
          label={isReturn ? 'Note (optional)' : 'Reason (optional)'} maxLength="300"
          hint={isReturn ? undefined : 'The member can see this'} value={note} onChange={(e) => setNote(e.target.value)}
        />
        <div className="actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className={isReturn ? 'btn btn-primary' : 'btn btn-danger'} disabled={close.isPending}>
            {isReturn ? 'Take back' : 'Reject request'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
