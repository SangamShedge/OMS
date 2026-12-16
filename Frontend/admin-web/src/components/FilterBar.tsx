import { Children, isValidElement, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import type { ScopeOption } from '../core/helpers';

/**
 * Filters above a list. On phones, when there are more than two filters, the first stays visible and the rest fold
 * behind a "Filters" button so the data is not pushed below the screen. Buttons (e.g. "Add") always stay visible.
 */
export function FilterBar({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const items = Children.toArray(children).filter(Boolean);
  const isButton = (c: ReactNode) => isValidElement(c) && typeof (c.props as { className?: unknown }).className === 'string' && /\bbtn\b/.test((c.props as { className: string }).className);
  const filters = items.filter((c) => !isButton(c)); const buttons = items.filter(isButton);
  if (filters.length <= 2) return <div className="filter-bar">{children}</div>;
  const [first, ...rest] = filters;
  return (
    <div className={`filter-bar fb-fold ${open ? 'open' : ''}`}>
      {first}
      <button type="button" className="btn fb-toggle" aria-expanded={open} onClick={() => setOpen((v) => !v)}><SlidersHorizontal size={15} aria-hidden="true" /> {open ? 'Hide filters' : `Filters (${rest.length})`}</button>
      <div className="fb-more">{rest}</div>
      {buttons}
    </div>
  );
}

/** Search with a short delay so the server is not hit on every key. */
export function SearchBox({ onSearch, placeholder = 'Search…' }: { onSearch: (v: string) => void; placeholder?: string }) {
  const [v, setV] = useState('');
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = window.setTimeout(() => onSearch(v.trim()), 350);
    return () => window.clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v]);
  return (
    <div className="search">
      <Search size={16} />
      <input className="input" type="search" value={v} placeholder={placeholder} aria-label={placeholder} onChange={(e) => setV(e.target.value)} />
    </div>
  );
}

/** Mine / My team / Everyone: shows only the scopes the permissions allow. */
export function ScopeSwitch({ options, value, onChange }: { options: ScopeOption[]; value: string; onChange: (v: ScopeOption['value']) => void }) {
  if (options.length <= 1) return null;
  return (
    <div className="segmented" role="group" aria-label="Scope">
      {options.map((o) => (
        <button key={o.value} className={value === o.value ? 'active' : ''} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function FilterSelect({ value, onChange, options, placeholder }: {
  value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; placeholder: string;
}) {
  return (
    <select className="select" value={value} aria-label={placeholder} onChange={(e) => onChange(e.target.value)}>
      <option value="">{placeholder}</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}
