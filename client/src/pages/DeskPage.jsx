import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api/client.js';
import { Court } from '../components/Court.jsx';
import { DueBoard } from '../components/DueBoard.jsx';
import { Contact, LoanHistory, LoanStatus } from '../components/LoanParts.jsx';
import { Count, Dialog, Field, FormError, ListState, Pager, Rows, Stepper } from '../components/ui.jsx';
import { saveFile } from '../lib/download.js';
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
  const download = useAction(async (tab) => saveFile(await api.exportLoans(tab), `loans-${tab}.csv`));
  const s = stats.data;

  return (
    <>
      <div className="page-head">
        <h1>Desk</h1>
        <button type="button" className="btn" disabled={download.isPending || !loans.data?.total} aria-busy={download.isPending} onClick={() => download.mutate(view)}>Download CSV</button>
      </div>
      {s && <StockBar units={s.units} />}
      {out.data?.items.length > 0 && (
        <DueBoard loans={out.data.items} onPick={(loan) => setClosing({ loan, action: 'return' })} />
      )}
      <div className="desk">
        <section aria-label="Loans">
          <div className="views" style={{ '--at': VIEWS.findIndex((v) => v.id === view) }}>
            {VIEWS.map((v) => (
              <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView({ view: v.id, page: 1 })}>
                {v.label}
                {s?.[v.id] > 0 && <span key={s[v.id]} className={`count count-${v.id}`}>{s[v.id]}</span>}
              </button>
            ))}
          </div>
          <ListState query={loans} empty={<p>{VIEWS.find((v) => v.id === view).empty}</p>}>
            {(items) => (
              <Rows>
                {items.map((loan) => (
                  <li key={loan.id} data-key={loan.id} className="row">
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
                        <button type="button" className="btn btn-primary" disabled={issue.isPending} aria-busy={issue.isPending && issue.variables === loan.id} onClick={() => issue.mutate(loan.id)}>Issue</button>
                      )}
                      {loan.status === 'issued' && (
                        <button type="button" className="btn btn-primary" onClick={() => setClosing({ loan, action: 'return' })}>Take back</button>
                      )}
                    </div>
                  </li>
                ))}
              </Rows>
            )}
          </ListState>
          <Pager data={loans.data} onPage={(p) => setView({ view, page: p })} />
        </section>
        <aside className="panel">
          <h2>Most borrowed</h2>
          {s?.topItems.length ? <TopItems items={s.topItems} /> : <p className="muted">Shown after the first loan.</p>}
        </aside>
      </div>
      {closing && <CloseDialog {...closing} onClose={() => setClosing(null)} />}
    </>
  );
}

/** Every unit the club owns, as one bar that shifts as equipment goes out and comes back. */
function StockBar({ units }) {
  const parts = [['shelf', 'on the shelf', units.available], ['out', 'out on loan', units.out], ['held', 'held for collection', units.held]];
  return (
    <section className="panel stock" aria-label={`Where all ${units.total} units are`}>
      <div className="stock-bar" aria-hidden="true">
        {parts.map(([id, , n]) => <span key={id} className={`stock-${id}`} style={{ flexGrow: n }} />)}
      </div>
      <ul>
        {parts.map(([id, label, n]) => (
          <li key={id} className={`stock-${id}`}><strong><Count value={n} /></strong> {label}</li>
        ))}
      </ul>
    </section>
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
          <Stepper
            label={`Damaged or lost, out of ${loan.qty}`} min={0} max={loan.qty}
            hint="These units are removed from the inventory" value={damaged} onChange={setDamaged}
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
