import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { LoanHistory, LoanStatus } from '../components/LoanParts.jsx';
import { ListState, Pager } from '../components/ui.jsx';
import { plural } from '../lib/format.js';
import { useAction } from '../lib/useAction.js';

export function MyLoansPage() {
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: ['loans', 'mine', page], queryFn: () => api.loans({ page }) });
  const cancel = useAction((id) => api.loanAction(id, 'cancel'), { success: 'Request cancelled' });

  return (
    <>
      <div className="page-head"><h1>My loans</h1></div>
      <ListState query={query} empty={<p>You have not borrowed anything yet. <Link to="/">See the equipment</Link></p>}>
        {(loans) => (
          <ul className="rows">
            {loans.map((loan) => (
              <li key={loan.id} className="row">
                <div className="row-main">
                  <h2>{loan.equipment.name}</h2>
                  <p className="muted">{plural(loan.qty, 'unit')} for {plural(loan.days, 'day')}</p>
                  <LoanHistory loan={loan} />
                </div>
                <LoanStatus loan={loan} />
                <div className="actions">
                  {loan.status === 'requested' && (
                    <button type="button" className="btn" disabled={cancel.isPending} onClick={() => cancel.mutate(loan.id)}>
                      Cancel request
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </ListState>
      <Pager data={query.data} onPage={setPage} />
    </>
  );
}
