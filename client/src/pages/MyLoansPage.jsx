import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { Court } from '../components/Court.jsx';
import { Contact, LoanHistory, LoanStatus } from '../components/LoanParts.jsx';
import { ListState, Pager, Rows } from '../components/ui.jsx';
import { plural } from '../lib/format.js';
import { useAction } from '../lib/useAction.js';

export function MyLoansPage() {
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: ['loans', 'mine', page], queryFn: () => api.loans({ page }) });
  const cancel = useAction((id) => api.loanAction(id, 'cancel'), { success: 'Cancelled' });

  return (
    <>
      <div className="page-head"><h1>My loans</h1></div>
      <ListState query={query} empty={<p>You have not borrowed anything yet. <Link to="/">See the equipment</Link></p>}>
        {(loans) => (
          <Rows>
            {loans.map((loan) => (
              <li key={loan.id} data-key={loan.id} className="row">
                <Court sport={loan.equipment.category} className="court-thumb" />
                <div className="row-main">
                  <h2>{loan.equipment.name}</h2>
                  <p className="muted">{plural(loan.qty, 'unit')} for {plural(loan.days, 'day')}</p>
                  {/* The last person to act on it, once a manager has. */}
                  {['issued', 'returned', 'rejected'].includes(loan.status) && (
                    <Contact person={loan.history.at(-1).by} label={`Handled by ${loan.history.at(-1).by?.name}. Call`} />
                  )}
                  {loan.status === 'held' && <p>It is your turn. Collect it before the hold runs out.</p>}
                  <LoanHistory loan={loan} />
                </div>
                <LoanStatus loan={loan} />
                <div className="actions">
                  {['requested', 'waiting', 'held'].includes(loan.status) && (
                    <button type="button" className="btn" disabled={cancel.isPending} onClick={() => cancel.mutate(loan.id)}>
                      {loan.status === 'waiting' ? 'Leave waitlist' : loan.status === 'held' ? 'Give it up' : 'Cancel request'}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </Rows>
        )}
      </ListState>
      <Pager data={query.data} onPage={setPage} />
    </>
  );
}
