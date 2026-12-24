import { useId, useLayoutEffect, useRef } from 'react';
import { useGlide } from '../lib/motion.js';
import { Icon } from './Icon.jsx';

export function Field({ label, hint, error, as: Tag = 'input', children, ...props }) {
  const id = useId();
  const note = error || hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Tag id={id} aria-invalid={error ? true : undefined} aria-describedby={note ? `${id}-note` : undefined} {...props}>
        {children}
      </Tag>
      {note && <p id={`${id}-note`} className={error ? 'note note-error' : 'note'}>{note}</p>}
    </div>
  );
}

/** A number with buttons to step it up and down. Typing works too, and the browser checks the limits. */
export function Stepper({ label, hint, error, value, min = 0, max, onChange }) {
  const id = useId();
  const number = Number(value);
  const step = (by) => onChange(Math.min(max, Math.max(min, (Number.isFinite(number) ? number : min) + by)));
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="stepper">
        <button type="button" aria-label={`Less: ${label}`} disabled={number <= min} onClick={() => step(-1)}><Icon name="minus" /></button>
        <input
          id={id} type="number" inputMode="numeric" min={min} max={max} required value={value} aria-describedby={`${id}-note`}
          aria-invalid={error ? true : undefined} onChange={(e) => onChange(e.target.value)}
        />
        <button type="button" aria-label={`More: ${label}`} disabled={number >= max} onClick={() => step(1)}><Icon name="plus" /></button>
      </div>
      <p id={`${id}-note`} className={error ? 'note note-error' : 'note'}>{error || hint}</p>
    </div>
  );
}

/** A number that rolls in when it changes. */
export const Count = ({ value }) => <span key={value} className="tick">{value}</span>;

/** Uses the browser's own <dialog>, which handles focus, Escape and the backdrop. */
export function Dialog({ title, morphs = false, onClose, children }) {
  const ref = useRef(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const node = ref.current;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog ref={ref} className={morphs ? 'morphs' : undefined} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  );
}

export function FormError({ error }) {
  if (!error || Object.keys(error.fields ?? {}).length) return null; // shown next to the fields instead
  return <p className="form-error" role="alert">{error.message}</p>;
}

/** Handles the loading, error and empty states of a list the same way everywhere. */
export function ListState({ query, empty, shape = 'rows', children }) {
  if (query.isPending) {
    return (
      <div className={shape === 'grid' ? 'grid' : 'rows'} role="status">
        <span className="hidden">Loading</span>
        {Array.from({ length: shape === 'grid' ? 8 : 4 }, (_, i) => <div key={i} className={`ghost ghost-${shape}`} />)}
      </div>
    );
  }
  if (query.isError) {
    return (
      <div className="state" role="alert">
        <p>{query.error.message}</p>
        <button type="button" className="btn" onClick={() => query.refetch()}>Try again</button>
      </div>
    );
  }
  if (!query.data.items.length) return <div className="state">{empty}</div>;
  return children(query.data.items);
}

/** A list whose items glide when others come and go. Each child needs a data-key. */
export function Rows({ as: Tag = 'ul', children }) {
  return <Tag ref={useGlide()} className="rows">{children}</Tag>;
}

export function Pager({ data, onPage }) {
  if (!data || data.pages <= 1) return null;
  return (
    <nav className="pager" aria-label="Pages">
      <button type="button" className="btn" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}>Previous</button>
      <span>Page {data.page} of {data.pages}</span>
      <button type="button" className="btn" disabled={data.page >= data.pages} onClick={() => onPage(data.page + 1)}>Next</button>
    </nav>
  );
}

const MAX_PEGS = 20;
/** One peg per unit: filled when it is on the shelf, empty when it is out. */
export function Pegs({ total, available }) {
  const label = `${available} of ${total} on the shelf`;
  if (total > MAX_PEGS) {
    return (
      <div className="peg-bar" role="img" aria-label={label}>
        <span style={{ width: `${(available / total) * 100}%` }} />
      </div>
    );
  }
  return (
    <div className="pegs" role="img" aria-label={label}>
      {Array.from({ length: total }, (_, i) => <span key={i} className={i < available ? 'peg peg-in' : 'peg'} />)}
    </div>
  );
}
