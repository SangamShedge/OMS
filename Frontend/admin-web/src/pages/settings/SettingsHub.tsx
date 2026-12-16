import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Search, X } from 'lucide-react';
import { PageHeader } from '../../components/Page';
import { useSettingsHub } from '../../core/useSettingsHub';
import './settings-hub.css';

/** /settings: every settings page in one place, grouped by area, with search. Cards follow the person's permissions. */
export default function SettingsHub() {
  const { areas } = useSettingsHub();
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();
  const shown = useMemo(() => (q
    ? areas.map((a) => ({ ...a, cards: a.cards.filter((c) => `${c.label} ${c.text} ${c.keywords} ${a.title}`.toLowerCase().includes(q)) })).filter((a) => a.cards.length)
    : areas), [areas, q]);

  return (
    <div className="page settings-hub">
      <PageHeader title="Settings" subtitle="Everything you can set up, in one place. You only see the settings your role can change." />
      <div className="sh-search">
        <Search size={16} aria-hidden="true" />
        <input autoFocus aria-label="Search settings" placeholder="Search settings, for example grace time, payslip or notice period" value={search}
          onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setSearch(''); }} />
        {q && <button type="button" aria-label="Clear search" onClick={() => setSearch('')}><X size={15} /></button>}
      </div>
      {!shown.length && <p className="muted sh-empty">No settings match “{search.trim()}”.</p>}
      <div className="sh-areas">
      {shown.map((a) => (
        <section key={a.title} className="sh-area" data-tone={a.tone} aria-label={a.title}>
          <h2 className="sh-area-title">{a.title}</h2>
          <div className="sh-grid">
            {a.cards.map((c) => (
              <Link key={c.path} to={c.path} className="sh-card">
                <span className="sh-ico"><c.icon size={18} aria-hidden="true" /></span>
                <span className="sh-copy"><b>{c.label}</b><span>{c.text}</span></span>
                <ChevronRight size={16} className="sh-arrow" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      ))}
      </div>
    </div>
  );
}
