import { CATEGORIES } from '../lib/categories.js';

export function EquipmentFilters({ filters, setFilter }) {
  return (
    <div className="filters" role="search">
      <input
        type="search" aria-label="Search equipment" placeholder="Search equipment"
        value={filters.search} onChange={(e) => setFilter({ search: e.target.value })}
      />
      <select aria-label="Category" value={filters.category} onChange={(e) => setFilter({ category: e.target.value })}>
        <option value="">All sports</option>
        {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
      </select>
      <label className="check">
        <input type="checkbox" checked={filters.inStock} onChange={(e) => setFilter({ inStock: e.target.checked })} />
        In stock only
      </label>
    </div>
  );
}
