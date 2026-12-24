import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { EquipmentFilters } from '../components/EquipmentFilters.jsx';
import { Scene } from '../components/Scene.jsx';
import { Dialog, Field, FormError, ListState, Pager, Pegs } from '../components/ui.jsx';
import { addDays, plural, weekday } from '../lib/format.js';
import { useAction } from '../lib/useAction.js';
import { useEquipmentList } from '../lib/useEquipmentList.js';

/** Units on the shelf belong to the people already in line. The server applies the same rule. */
const mustWait = (item) => item.available === 0 || item.waiting > 0;

export function CataloguePage() {
  const { filters, setFilter, query } = useEquipmentList();
  const [selected, setSelected] = useState(null);
  const [paused, setPaused] = useState(false);

  return (
    <>
      <div className="page-head">
        <h1>Equipment</h1>
        <button type="button" className="btn btn-quiet" onClick={() => setPaused(!paused)}>
          {paused ? 'Play animations' : 'Pause animations'}
        </button>
      </div>
      <EquipmentFilters filters={filters} setFilter={setFilter} />
      <ListState query={query} empty={<p>No equipment matches these filters.</p>}>
        {(items) => (
          <ul className="grid">
            {items.map((item, i) => (
              <li key={item.id} className="card">
                <Scene sport={item.category} paused={paused} offset={i * 0.9} />
                <h2>{item.name}</h2>
                <Pegs {...item} />
                <p>
                  <strong>{item.available}</strong> of {item.total} on the shelf
                  <span className="muted card-place">
                    {[item.location, item.waiting > 0 && `${item.waiting} waiting`].filter(Boolean).join(', ')}
                  </span>
                </p>
                <div className="card-foot">
                  <span className="muted">Up to {item.maxPerLoan}, for {plural(item.maxDays, 'day')}</span>
                  <button
                    type="button" className={mustWait(item) ? 'btn' : 'btn btn-primary'}
                    aria-label={`${mustWait(item) ? 'Join the waitlist for' : 'Request'} ${item.name}`} onClick={() => setSelected(item)}
                  >
                    {mustWait(item) ? 'Join waitlist' : 'Request'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </ListState>
      <Pager data={query.data} onPage={(page) => setFilter({ page })} />
      {selected && <RequestDialog paused={paused} item={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

function RequestDialog({ item, paused, onClose }) {
  const navigate = useNavigate();
  const [waitlist] = useState(mustWait(item));
  const maxQty = Math.min(item.maxPerLoan, waitlist ? item.total : item.available);
  const [form, setForm] = useState({ qty: 1, days: item.maxDays, purpose: '' });
  const days = Number(form.days);
  const daysAllowed = Number.isInteger(days) && days >= 1 && days <= item.maxDays;
  const request = useAction(api.requestLoan, {
    success: waitlist ? 'You are on the waitlist' : 'Request sent to the managers',
    toastErrors: false,
    onSuccess: () => navigate('/my-loans'),
  });
  const submit = (e) => {
    e.preventDefault();
    request.mutate({ equipment: item.id, qty: Number(form.qty), days, purpose: form.purpose, waitlist });
  };
  const bind = (name) => ({
    value: form[name],
    onChange: (e) => setForm({ ...form, [name]: e.target.value }),
    error: request.error?.fields?.[name],
  });

  return (
    <Dialog title={waitlist ? `Join the waitlist for ${item.name}` : `Request ${item.name}`} onClose={onClose}>
      <form onSubmit={submit}>
        <Scene sport={item.category} paused={paused} />
        <FormError error={request.error} />
        <div className="field-row">
          <Field label="How many" type="number" min="1" max={maxQty} required hint={maxQty === 1 ? 'Only 1 for each member' : `At most ${maxQty}`} {...bind('qty')} />
          <Field label="For how many days" type="number" min="1" max={item.maxDays} required hint={`At most ${plural(item.maxDays, 'day')}`} {...bind('days')} />
        </div>
        <Field label="What is it for? (optional)" maxLength="200" {...bind('purpose')} />
        {waitlist ? (
          <p>
            You will be number <strong>{item.waiting + 1}</strong> in line. When it is your turn, we put it aside for you and tell you here.
          </p>
        ) : (
          <p>
            Your request goes to the equipment managers. Collect it once they approve.
            {daysAllowed && <> If that is today, it is due back <strong>{weekday(addDays(days))}</strong>.</>}
          </p>
        )}
        <div className="actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={request.isPending}>{waitlist ? 'Join waitlist' : 'Send request'}</button>
        </div>
      </form>
    </Dialog>
  );
}
