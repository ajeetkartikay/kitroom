import { useState } from 'react';
import { api } from '../api/client.js';
import { Court } from '../components/Court.jsx';
import { EquipmentFilters } from '../components/EquipmentFilters.jsx';
import { Dialog, Field, FormError, ListState, Pager, Pegs, Rows } from '../components/ui.jsx';
import { CATEGORIES } from '../lib/categories.js';
import { plural } from '../lib/format.js';
import { useAction } from '../lib/useAction.js';
import { useEquipmentList } from '../lib/useEquipmentList.js';

const BLANK = { name: '', category: CATEGORIES[0], location: '', total: 1, maxPerLoan: 1, maxDays: 3 };

export function InventoryPage() {
  const { filters, setFilter, query } = useEquipmentList();
  const [editing, setEditing] = useState(null);
  const [archiving, setArchiving] = useState(null);

  return (
    <>
      <div className="page-head">
        <h1>Inventory</h1>
        <button type="button" className="btn btn-primary" onClick={() => setEditing(BLANK)}>Add equipment</button>
      </div>
      <EquipmentFilters filters={filters} setFilter={setFilter} />
      <ListState query={query} empty={<p>No equipment here. Add an item or clear the filters.</p>}>
        {(items) => (
          <Rows>
            {items.map((item) => (
              <li key={item.id} data-key={item.id} className="row row-stock">
                <Court sport={item.category} className="court-thumb" />
                <div className="row-main">
                  <h2>{item.name}</h2>
                  <p className="muted">{[item.category, item.location].filter(Boolean).join(', ')}</p>
                </div>
                <div>
                  <Pegs {...item} />
                  <p className="muted">{item.available} of {item.total} on the shelf</p>
                </div>
                <p className="muted">Max {item.maxPerLoan}, {plural(item.maxDays, 'day')}</p>
                <div className="actions">
                  <button type="button" className="btn" aria-label={`Edit ${item.name}`} onClick={() => setEditing(item)}>Edit</button>
                  <button type="button" className="btn" aria-label={`Archive ${item.name}`} onClick={() => setArchiving(item)}>Archive</button>
                </div>
              </li>
            ))}
          </Rows>
        )}
      </ListState>
      <Pager data={query.data} onPage={(page) => setFilter({ page })} />
      {editing && <EquipmentDialog item={editing} onClose={() => setEditing(null)} />}
      {archiving && <ArchiveDialog item={archiving} onClose={() => setArchiving(null)} />}
    </>
  );
}

function EquipmentDialog({ item, onClose }) {
  const [form, setForm] = useState(() => Object.fromEntries(Object.keys(BLANK).map((k) => [k, item[k]])));
  const save = useAction((body) => (item.id ? api.updateEquipment(item.id, body) : api.createEquipment(body)), {
    success: item.id ? 'Changes saved' : 'Equipment added',
    toastErrors: false,
    onSuccess: onClose,
  });
  const submit = (e) => {
    e.preventDefault();
    save.mutate({ ...form, total: Number(form.total), maxPerLoan: Number(form.maxPerLoan), maxDays: Number(form.maxDays) });
  };
  const bind = (name) => ({
    value: form[name],
    onChange: (e) => setForm({ ...form, [name]: e.target.value }),
    error: save.error?.fields?.[name],
  });

  return (
    <Dialog title={item.id ? `Edit ${item.name}` : 'Add equipment'} onClose={onClose}>
      <form onSubmit={submit}>
        <FormError error={save.error} />
        <Field label="Name" required minLength="2" maxLength="80" {...bind('name')} />
        <div className="field-row">
          <Field label="Sport" as="select" {...bind('category')}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </Field>
          <Field label="Where it is kept" maxLength="80" {...bind('location')} />
        </div>
        <div className="field-row">
          <Field label="Units owned" type="number" min={item.id ? 0 : 1} max="1000" required {...bind('total')} />
          <Field label="Max per loan" type="number" min="1" max="100" required {...bind('maxPerLoan')} />
          <Field label="Max days" type="number" min="1" max="60" required {...bind('maxDays')} />
        </div>
        <div className="actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={save.isPending}>{item.id ? 'Save changes' : 'Add equipment'}</button>
        </div>
      </form>
    </Dialog>
  );
}

function ArchiveDialog({ item, onClose }) {
  const archive = useAction(() => api.archiveEquipment(item.id), { success: 'Archived', toastErrors: false, onSuccess: onClose });
  return (
    <Dialog title={`Archive ${item.name}?`} onClose={onClose}>
      <FormError error={archive.error} />
      <p>Members will no longer see it. Past loans keep their record.</p>
      <div className="actions">
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button type="button" className="btn btn-danger" disabled={archive.isPending} onClick={() => archive.mutate()}>Archive</button>
      </div>
    </Dialog>
  );
}
