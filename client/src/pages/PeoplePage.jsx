import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { Contact } from '../components/LoanParts.jsx';
import { ListState, Rows } from '../components/ui.jsx';
import { useAction } from '../lib/useAction.js';

export function PeoplePage() {
  const query = useQuery({ queryKey: ['applicants'], queryFn: api.applicants });
  const approve = useAction((id) => api.answerApplicant(id, 'approve'), { success: 'Approved. They are a manager now.' });
  const decline = useAction((id) => api.answerApplicant(id, 'decline'), { success: 'Declined. They stay a member.' });
  const busy = approve.isPending || decline.isPending;

  return (
    <>
      <div className="page-head"><h1>People who want to be managers</h1></div>
      <ListState query={query} empty={<p>No applications to answer. New ones appear here by themselves.</p>}>
        {(people) => (
          <Rows>
            {people.map((p) => (
              <li key={p.id} data-key={p.id} className="row row-person">
                <div className="row-main">
                  <h2>{p.name}</h2>
                  <p>{p.position}, ID {p.staffId}</p>
                  <p className="muted">{p.email}</p>
                  <Contact person={p} label="Call" />
                </div>
                <div className="actions">
                  <button type="button" className="btn" disabled={busy} aria-label={`Decline ${p.name}`} onClick={() => decline.mutate(p.id)}>Decline</button>
                  <button type="button" className="btn btn-primary" disabled={busy} aria-label={`Approve ${p.name}`} onClick={() => approve.mutate(p.id)}>Approve</button>
                </div>
              </li>
            ))}
          </Rows>
        )}
      </ListState>
      <p className="note people-note">
        Managers can issue equipment, change the inventory and approve other managers. Check the ID before you approve.
      </p>
    </>
  );
}
