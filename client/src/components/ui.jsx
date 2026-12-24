import { useEffect, useId, useRef } from 'react';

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

/** Uses the browser's own <dialog>, which handles focus, Escape and the backdrop. */
export function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const node = ref.current;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose(); }}>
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
export function ListState({ query, empty, children }) {
  if (query.isPending) return <p className="state" role="status">Loading…</p>;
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
