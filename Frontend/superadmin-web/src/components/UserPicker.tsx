import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { fullName } from '../core/format';
import type { User } from '../services/models';
import { Avatar } from './ui';

/** Searchable user dropdown (name, username, email, mobile). */
export default function UserPicker({ users, value, onChange, exclude = [], placeholder = 'Select User' }: {
  users: User[]; value: number | null; onChange: (id: number | null) => void; exclude?: number[]; placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const sel = users.find((u) => u.id === value) ?? null;
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return users
      .filter((u) => !exclude.includes(u.id))
      .filter((u) => !s || [fullName(u), u.username, u.email, u.mobile].some((x) => (x || '').toLowerCase().includes(s)))
      .slice(0, 60);
  }, [users, q, exclude]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button type="button" className="input row" style={{ justifyContent: 'space-between', cursor: 'pointer', textAlign: 'left' }} onClick={() => setOpen((o) => !o)}>
        {sel ? <span className="row gap-s" style={{ minWidth: 0 }}><b style={{ fontWeight: 550 }}>{fullName(sel)}</b><span className="muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sel.email}</span></span> : <span className="muted">{placeholder}</span>}
        <ChevronDown size={16} className="muted" />
      </button>
      {open && (
        <div className="menu-pop" style={{ left: 0, right: 0, maxHeight: 320, overflowY: 'auto' }}>
          <div className="input-wrap" style={{ margin: 4 }}><Search /><input className="input" autoFocus placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          {list.length === 0 && <div className="muted" style={{ padding: 10 }}>No Match</div>}
          {list.map((u) => (
            <button type="button" key={u.id} onClick={() => { onChange(u.id); setOpen(false); setQ(''); }}>
              <Avatar name={fullName(u)} src={u.profile_photo} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontWeight: 550 }}>{fullName(u)}</span>
                <span className="cell-sub">{u.username} · {u.email}</span>
              </span>
              {u.id === value && <Check />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
