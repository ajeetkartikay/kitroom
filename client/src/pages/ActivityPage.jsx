import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import { api } from '../api/client.js';
import { ListState, Pager, Rows } from '../components/ui.jsx';
import { addDays, dateTime } from '../lib/format.js';

const FIELD_NAMES = { name: 'Name', category: 'Sport', location: 'Place', total: 'Units owned', maxPerLoan: 'Max per loan', maxDays: 'Max days' };
const show = (value) => (value === '' || value == null ? 'empty' : value);
const startOfDay = (date) => new Date(`${date}T00:00`);

export function ActivityPage() {
  const [filters, setFilters] = useState({ search: '', group: '', from: '', to: '', page: 1 });
  const shown = useDeferredValue(filters);
  const query = useQuery({
    queryKey: ['activity', shown],
    queryFn: () => api.activity({
      ...shown,
      // Days in the viewer's own time zone. The last day is included, so the limit is the day after.
      from: shown.from && startOfDay(shown.from).toISOString(),
      to: shown.to && addDays(1, startOfDay(shown.to)).toISOString(),
    }),
    placeholderData: keepPreviousData,
  });
  const set = (change) => setFilters((f) => ({ ...f, page: 1, ...change }));

  return (
    <>
      <div className="page-head"><h1>Activity</h1></div>
      <div className="filters" role="search">
        <input type="search" aria-label="Search activity" placeholder="Search a person or item" value={filters.search} onChange={(e) => set({ search: e.target.value })} />
        <select aria-label="Type" value={filters.group} onChange={(e) => set({ group: e.target.value })}>
          <option value="">Everything</option>
          <option value="loan">Loans and waitlist</option>
          <option value="equipment">Inventory changes</option>
          <option value="people">Managers</option>
        </select>
        <label className="date-field">From <input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => set({ from: e.target.value })} /></label>
        <label className="date-field">To <input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => set({ to: e.target.value })} /></label>
      </div>
      <ListState query={query} empty={<p>Nothing matches these filters.</p>}>
        {(items) => (
          <Rows as="ol">
            {items.map((a) => (
              <li key={a.id} data-key={a.id} className="log">
                <time dateTime={a.at} className="muted">{dateTime(a.at)}</time>
                <p>{a.summary}</p>
                <span className="muted">{a.by?.name ?? 'Automatic'}</span>
                {a.changes.length > 0 && (
                  <ul>
                    {a.changes.map((c) => <li key={c.field}>{FIELD_NAMES[c.field]}: {show(c.before)} to {show(c.after)}</li>)}
                  </ul>
                )}
              </li>
            ))}
          </Rows>
        )}
      </ListState>
      <Pager data={query.data} onPage={(page) => setFilters({ ...filters, page })} />
    </>
  );
}
