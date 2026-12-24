import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { InStockSwitch, SearchBox, SportPicker } from '../components/EquipmentFilters.jsx';
import { Icon } from '../components/Icon.jsx';
import { ChangingScene, Scene } from '../components/Scene.jsx';
import { Dialog, Field, FormError, ListState, Pager, Pegs, Stepper } from '../components/ui.jsx';
import { CATEGORIES } from '../lib/categories.js';
import { addDays, plural, weekday } from '../lib/format.js';
import { morph, useTour } from '../lib/motion.js';
import { showFor } from '../lib/scenes.js';
import { useAction } from '../lib/useAction.js';
import { useEquipmentList } from '../lib/useEquipmentList.js';

/** Units on the shelf belong to the people already in line. The server applies the same rule. */
const mustWait = (item) => item.available === 0 || item.waiting > 0;

export function CataloguePage() {
  const { filters, setFilter, query } = useEquipmentList();
  const [selected, setSelected] = useState(null);
  const [paused, setPaused] = useState(false);
  // The card that was opened. Its scene grows into the form, and shrinks back on closing.
  const [origin, setOrigin] = useState(null);

  const open = (item) => {
    flushSync(() => setOrigin(item.id));
    morph(() => setSelected(item));
  };
  const close = () => morph(() => setSelected(null));
  // With no sport chosen, the banner shows them all in turn.
  const tour = useTour(CATEGORIES, showFor, { loop: true, paused: paused || Boolean(filters.category) });
  const sport = filters.category || tour;

  return (
    <>
      <section className="banner" data-sport={sport}>
        <div className="banner-text">
          <h1>{filters.category || 'Equipment'}</h1>
          <SearchBox filters={filters} setFilter={setFilter} />
        </div>
        <ChangingScene sport={sport} paused={paused} />
        <button type="button" className="icon-btn" aria-label={paused ? 'Play animations' : 'Pause animations'} onClick={() => setPaused(!paused)}>
          <Icon name={paused ? 'play' : 'pause'} />
        </button>
      </section>
      <div className="sport-row">
        <SportPicker filters={filters} setFilter={setFilter} />
        <InStockSwitch filters={filters} setFilter={setFilter} />
      </div>
      <ListState query={query} shape="grid" empty={<p>No equipment matches these filters.</p>}>
        {(items) => (
          <ul className="grid">
            {items.map((item, i) => (
              <li key={item.id} className="card">
                <Scene sport={item.category} paused={paused} offset={i * 0.9} morphs={origin === item.id && !selected} />
                <div className="card-body">
                  <h2>{item.name}</h2>
                  <p className="muted">
                    {[item.location, `up to ${item.maxPerLoan} for ${plural(item.maxDays, 'day')}`].filter(Boolean).join(', ')}
                  </p>
                  <Pegs {...item} />
                  <div className="card-foot">
                    <p>
                      <strong>{item.available}</strong> of {item.total} in
                      {item.waiting > 0 && <span className="muted">, {item.waiting} waiting</span>}
                    </p>
                    <button
                      type="button" className={mustWait(item) ? 'btn' : 'btn btn-primary'}
                      aria-label={`${mustWait(item) ? 'Join the waitlist for' : 'Request'} ${item.name}`} onClick={() => open(item)}
                    >
                      {mustWait(item) ? 'Join waitlist' : 'Request'}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </ListState>
      <Pager data={query.data} onPage={(page) => setFilter({ page })} />
      {selected && <RequestDialog paused={paused} item={selected} onClose={close} />}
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
  return (
    <Dialog morphs title={waitlist ? `Join the waitlist for ${item.name}` : `Request ${item.name}`} onClose={onClose}>
      <form onSubmit={submit}>
        <Scene sport={item.category} paused={paused} morphs />
        <FormError error={request.error} />
        <div className="field-row">
          <Stepper
            label="How many" min={1} max={maxQty} hint={maxQty === 1 ? 'Only 1 for each member' : `At most ${maxQty}`}
            value={form.qty} onChange={(qty) => setForm({ ...form, qty })} error={request.error?.fields?.qty}
          />
          <Stepper
            label="For how many days" min={1} max={item.maxDays} hint={`At most ${plural(item.maxDays, 'day')}`}
            value={form.days} onChange={(value) => setForm({ ...form, days: value })} error={request.error?.fields?.days}
          />
        </div>
        <Field
          label="What is it for? (optional)" maxLength="200" value={form.purpose} error={request.error?.fields?.purpose}
          onChange={(e) => setForm({ ...form, purpose: e.target.value })}
        />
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
