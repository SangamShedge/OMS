import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Search, X } from 'lucide-react';
import { PageHeader } from '../../components/Page';
import { useSettingsHub } from '../../core/useSettingsHub';
import type { HubCard } from '../../core/useSettingsHub';
import { useAuth } from '../../core/auth';
import { storageSummary } from '../../services/subscriptions';
import type { StorageSummary } from '../../services/subscriptions';
import './settings-hub.css';

/** The pages people look for most. Shown as big tiles at the top, only when the person can open them. */
const QUICK = ['/settings/plan', '/settings/security', '/settings/storage', '/organization', '/access-roles'];

const areaId = (title: string) => `area-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

/** /settings: Quick access tiles, a jump list of areas, and every settings page grouped by area, with search. Cards follow permissions. */
export default function SettingsHub() {
  const { areas } = useSettingsHub();
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();
  const shown = useMemo(() => (q
    ? areas.map((a) => ({ ...a, cards: a.cards.filter((c) => `${c.label} ${c.text} ${c.keywords} ${a.title}`.toLowerCase().includes(q)) })).filter((a) => a.cards.length)
    : areas), [areas, q]);
  const quick = useMemo(() => {
    const all = new Map(areas.filter((a) => !a.personal).flatMap((a) => a.cards).map((c) => [c.path, c]));
    return QUICK.map((p) => all.get(p)).filter((c): c is HubCard => !!c);
  }, [areas]);

  return (
    <div className="page settings-hub">
      <PageHeader title="Settings" subtitle="Everything you can set up, in one place. You only see the settings your role can change." />
      <div className="sh-search">
        <Search size={16} aria-hidden="true" />
        <input autoFocus aria-label="Search settings" placeholder="Search settings, for example billing, 2FA, grace time or payslip" value={search}
          onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setSearch(''); }} />
        {q && <button type="button" aria-label="Clear search" onClick={() => setSearch('')}><X size={15} /></button>}
      </div>
      {!q && quick.length > 0 && <QuickAccess cards={quick} />}
      {!shown.length && <p className="muted sh-empty">No settings match “{search.trim()}”.</p>}
      <div className={`sh-layout ${q || shown.length < 3 ? 'no-jump' : ''}`}>
        {!q && shown.length >= 3 && (
          <nav className="sh-jump" aria-label="Settings areas">
            <div className="sh-jump-title">Areas</div>
            {shown.map((a) => (
              <a key={a.title} href={`#${areaId(a.title)}`} data-tone={a.tone}
                onClick={(e) => { e.preventDefault(); document.getElementById(areaId(a.title))?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
                <span className="sh-dot" aria-hidden="true" />{a.title}<span className="sh-count">{a.cards.length}</span>
              </a>
            ))}
          </nav>
        )}
        <div className="sh-areas">
        {shown.map((a) => (
          <section key={a.title} id={areaId(a.title)} className="sh-area" data-tone={a.tone} aria-label={a.title}>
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
    </div>
  );
}

function planName(p: unknown): string {
  if (!p) return '';
  if (typeof p === 'string') return p;
  return (p as { name?: string; code?: string }).name || (p as { code?: string }).code || '';
}

/** Big tiles with a live line where we have one (plan status, storage used). */
function QuickAccess({ cards }: { cards: HubCard[] }) {
  const { profile } = useAuth();
  const pa = profile?.plan_access;
  const wantStorage = cards.some((c) => c.path === '/settings/storage');
  const [storage, setStorage] = useState<StorageSummary | null>(null);
  useEffect(() => {
    if (!wantStorage) return;
    let live = true;
    void storageSummary().then((r) => { if (live && r.ok && r.data) setStorage(r.data); });
    return () => { live = false; };
  }, [wantStorage]);

  function status(path: string): { text: string; tone?: 'warn' | 'bad' | 'ok' } | null {
    if (path === '/settings/plan' && pa) {
      if (!pa.has_plan) return { text: 'No plan yet', tone: 'warn' };
      if (pa.status === 'UNPAID') return { text: 'Payment needed to start', tone: 'bad' };
      if (pa.payment_due) return { text: `Payment due: ₹${pa.payment_due.total}${pa.payment_due.overdue_days ? ` · ${pa.payment_due.overdue_days} day(s) overdue` : ''}`, tone: 'bad' };
      const name = planName(pa.plan);
      if (pa.status === 'TRIAL') return { text: `${name ? `${name} · ` : ''}Trial${pa.trial_days_left != null ? `, ${pa.trial_days_left} day(s) left` : ''}`, tone: 'warn' };
      if (pa.status === 'PAST_DUE' || pa.status === 'EXPIRED' || pa.status === 'SUSPENDED') return { text: `${name ? `${name} · ` : ''}${String(pa.status).replace('_', ' ').toLowerCase()}`, tone: 'bad' };
      return { text: `${name || 'Plan'} · ${pa.status ? String(pa.status).toLowerCase() : 'active'}`, tone: 'ok' };
    }
    if (path === '/settings/storage' && storage) {
      const pct = storage.used_percent ?? storage.percent;
      const used = storage.used_display ?? '';
      if (pct == null) return used ? { text: `${used} used` } : null;
      return { text: `${used ? `${used} · ` : ''}${Math.round(pct)}% used`, tone: pct >= 90 ? 'bad' : pct >= 75 ? 'warn' : 'ok' };
    }
    return null;
  }

  return (
    <section className="sh-quick" aria-label="Quick access">
      <div className="sh-quick-title">Quick access</div>
      <div className="sh-quick-grid">
        {cards.map((c) => {
          const st = status(c.path);
          return (
            <Link key={c.path} to={c.path} className="sh-tile">
              <span className="sh-tile-ico"><c.icon size={20} aria-hidden="true" /></span>
              <b>{c.label}</b>
              {st ? <span className={`sh-tile-status ${st.tone ?? ''}`}>{st.text}</span> : <span className="sh-tile-text">{c.text}</span>}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
