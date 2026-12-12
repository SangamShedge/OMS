import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Cake, ChevronDown, PartyPopper, Trophy } from 'lucide-react';
import { Avatar } from '../../../components/Avatar';
import type { Celebrations as C, Person } from '../../../models/dashboard';

/**
 * Floating celebrations button (bottom right). Shown only when somebody has a birthday or work anniversary today.
 * It starts as a small pill so it never gets in the way; click to open the card, the arrow shrinks it back.
 * The open/closed choice is remembered for the rest of the day (per browser tab session).
 */
export function CelebrationsFab({ data }: { data: C }) {
  const key = `celebrations-open-${data.date}`;
  const [open, setOpen] = useState(() => { try { return sessionStorage.getItem(key) === '1'; } catch { return false; } });
  const toggle = (v: boolean) => { setOpen(v); try { sessionStorage.setItem(key, v ? '1' : '0'); } catch { /* storage can be blocked */ } };
  const total = data.birthdays.length + data.anniversaries.length;
  if (!total) return null;
  const row = (p: Person, extra: string) => (
    <div className="cele-row" key={`${extra}-${p.employee_id}`}>
      <Avatar name={p.name} src={p.photo ?? undefined} size={38} />
      <div className="cele-who"><b>{p.name}</b><span>{[p.designation, p.department].filter(Boolean).join(' · ') || p.employee_code}</span></div>
      <span className="cele-tag">{extra}</span>
    </div>
  );
  // Rendered straight into <body>: the page area is animated (transform), and a transformed parent makes `fixed` stick to the
  // page instead of the screen. In body it stays on screen like a chat button while the page scrolls.
  return createPortal(
    <div className="cele-fab" role="region" aria-label="Today's celebrations">
      {open ? (
        <div className="cele-card">
          <div className="cele-head"><span><PartyPopper size={18} /> Celebrating today</span>
            <button className="icon-btn" aria-label="Minimize" onClick={() => toggle(false)}><ChevronDown size={18} /></button></div>
          <div className="cele-body">
            {data.birthdays.length > 0 && <><div className="cele-sec"><Cake size={14} /> Birthdays</div>{data.birthdays.map((p) => row(p, '🎂'))}</>}
            {data.anniversaries.length > 0 && <><div className="cele-sec"><Trophy size={14} /> Work anniversaries</div>{data.anniversaries.map((p) => row(p, `${p.years} yr${p.years === 1 ? '' : 's'}`))}</>}
          </div>
        </div>
      ) : (
        <button className="cele-pill" onClick={() => toggle(true)} aria-label={`${total} celebration${total === 1 ? '' : 's'} today`} title="Celebrations today">
          <PartyPopper size={26} /><b>{total}</b>
        </button>
      )}
    </div>,
    document.body,
  );
}
