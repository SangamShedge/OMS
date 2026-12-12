import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Search } from 'lucide-react';
import type { ScopeOption } from '../core/helpers';

export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="filter-bar">{children}</div>;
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
