import { CATEGORIES } from '../lib/categories.js';
import { Court } from './Court.jsx';
import { Icon } from './Icon.jsx';

export function SearchBox({ filters, setFilter }) {
  return (
    <div className="search">
      <Icon name="search" />
      <input
        type="search" aria-label="Search equipment" placeholder="Search equipment"
        value={filters.search} onChange={(e) => setFilter({ search: e.target.value })}
      />
    </div>
  );
}

export function InStockSwitch({ filters, setFilter }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={filters.inStock} onChange={(e) => setFilter({ inStock: e.target.checked })} />
      In stock only
    </label>
  );
}

export function SportPicker({ filters, setFilter }) {
  return (
    <div className="sports" role="group" aria-label="Sport">
      <button type="button" aria-pressed={!filters.category} onClick={() => setFilter({ category: '' })}>All sports</button>
      {CATEGORIES.map((c) => (
        <button key={c} type="button" aria-pressed={filters.category === c} onClick={() => setFilter({ category: c })}>
          <Court sport={c} className="court-chip" />{c}
        </button>
      ))}
    </div>
  );
}

export function EquipmentFilters(props) {
  return (
    <div role="search">
      <div className="filters"><SearchBox {...props} /><InStockSwitch {...props} /></div>
      <SportPicker {...props} />
    </div>
  );
}
