import { CATEGORIES } from '../lib/categories.js';
import { Court } from './Court.jsx';

export function EquipmentFilters({ filters, setFilter }) {
  return (
    <div role="search">
      <div className="filters">
        <input
          type="search" aria-label="Search equipment" placeholder="Search equipment"
          value={filters.search} onChange={(e) => setFilter({ search: e.target.value })}
        />
        <label className="check">
          <input type="checkbox" checked={filters.inStock} onChange={(e) => setFilter({ inStock: e.target.checked })} />
          In stock only
        </label>
      </div>
      <div className="sports" role="group" aria-label="Sport">
        <button type="button" aria-pressed={!filters.category} onClick={() => setFilter({ category: '' })}>All sports</button>
        {CATEGORIES.map((c) => (
          <button key={c} type="button" aria-pressed={filters.category === c} onClick={() => setFilter({ category: c })}>
            <Court sport={c} className="court-chip" />{c}
          </button>
        ))}
      </div>
    </div>
  );
}
