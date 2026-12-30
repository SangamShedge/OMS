import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronRight, ChevronsLeft, ChevronsRight, LifeBuoy, Settings, X } from 'lucide-react';
import { useNav } from '../core/useNav';
import type { NavModuleView } from '../core/useNav';
import { useSettingsHub } from '../core/useSettingsHub';
import { useTeamCount } from '../pages/team/teamCount';
import { useAuth } from '../core/auth';

interface Props { open: boolean; onNavigate: () => void; mini: boolean; onToggleMini: () => void; mobile: boolean }

/** One row of the sidebar: either a direct link or a section that opens a card with its pages. */
type Row =
  | { kind: 'link'; key: string; label: string; icon: NavModuleView['icon']; to: string; active: boolean; badge?: number; group: number }
  | { kind: 'section'; key: string; label: string; icon: NavModuleView['icon']; module: NavModuleView; active: boolean; group: number };

const OPEN_DELAY = 110, CLOSE_DELAY = 220;
/** small headings between the groups of sections (config/nav.ts `group`) */
const GROUP_LABEL: Record<number, string> = { 1: 'Work', 2: 'Company' };

/**
 * Sidebar (one component for every role).
 *  - A list of main sections. A section with one page is a plain link; a section with more opens a card beside the
 *    sidebar listing exactly the pages this person can open (and the section's settings under a divider), so no space is wasted.
 *  - Hover opens a temporary card; click pins it until an outside click. Esc closes it.
 *  - Collapsed: icons only, names as tooltips; cards work the same way.
 *  - Phone: a drawer; sections expand in place instead of opening cards.
 * The highlighted section always follows the page you are on (the module that owns the path).
 */
export function SideNav({ open, onNavigate, mini, onToggleMini, mobile }: Props) {
  const { modules, ownerOf } = useNav();
  const hub = useSettingsHub();
  const { profile } = useAuth();
  const { pathname } = useLocation();
  const owner = ownerOf(pathname);
  const inHub = !owner && hub.hasAdmin && (pathname === '/settings' || pathname.startsWith('/settings/'));
  const teamCount = useTeamCount(modules.some((m) => m.entries.some((en) => en.tabs.some((t) => t.path === '/team-approvals'))), profile?.reporting_manager?.pending_approvals ?? 0);

  // ---------------------------------------------------------------- rows
  const rows: Row[] = [];
  modules.forEach((m) => {
    if (m.flat) {
      m.entries.forEach((en, i) => rows.push({ kind: 'link', key: `${m.id}:${en.to}`, label: en.label, icon: en.icon, to: en.to, active: owner?.module === m.id && owner.entry === i, badge: en.badge === 'team' ? teamCount : undefined, group: m.group }));
      return;
    }
    const count = m.entries.length + m.settings.length;
    if (count === 1) {
      const only = m.entries[0] ?? null;
      const to = only ? only.to : m.settings[0].path;
      rows.push({ kind: 'link', key: m.id, label: only ? only.label : m.settings[0].label, icon: only ? only.icon : m.icon, to, active: owner?.module === m.id, group: m.group });
    } else {
      rows.push({ kind: 'section', key: m.id, label: m.title, icon: m.icon, module: m, active: owner?.module === m.id, group: m.group });
    }
  });
  if (hub.hasAdmin) rows.push({ kind: 'link', key: 'settings', label: 'Settings', icon: Settings, to: '/settings', active: inHub || pathname === '/settings', group: 9 });

  // ---------------------------------------------------------------- card (desktop)
  const [card, setCard] = useState<{ key: string; top: number; pinned: boolean } | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null); // phone accordion
  const openT = useRef<number>(); const closeT = useRef<number>();
  const keepForCardNavigation = useRef(false);
  const rowRefs = useRef(new Map<string, HTMLElement>());
  const clear = () => { window.clearTimeout(openT.current); window.clearTimeout(closeT.current); };
  const show = useCallback((key: string, now = false, pin = false) => {
    clear();
    const go = () => { const el = rowRefs.current.get(key); if (el) setCard((current) => ({ key, top: el.getBoundingClientRect().top, pinned: pin || (current?.key === key && !!current.pinned) })); };
    if (now) go(); else openT.current = window.setTimeout(go, card ? 0 : OPEN_DELAY);
  }, [card]);
  const hide = useCallback(() => { clear(); closeT.current = window.setTimeout(() => setCard((current) => current?.pinned ? current : null), CLOSE_DELAY); }, []);
  const hold = () => clear();
  useEffect(() => {
    if (keepForCardNavigation.current) { keepForCardNavigation.current = false; return; }
    setCard(null);
  }, [pathname]);
  useEffect(() => () => clear(), []);
  useEffect(() => {
    if (!card) return undefined;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { const key = card.key; setCard(null); rowRefs.current.get(key)?.focus(); } };
    const outside = (e: PointerEvent) => {
      if (!card.pinned || !(e.target instanceof Element)) return;
      if (e.target.closest('.nc') || e.target.closest('.sn-row')) return;
      setCard(null);
    };
    window.addEventListener('keydown', k);
    document.addEventListener('pointerdown', outside);
    return () => { window.removeEventListener('keydown', k); document.removeEventListener('pointerdown', outside); };
  }, [card]);
  // batch 66 fix: the phone accordion state (expanded) used to survive a switch back to the wide layout, so the section
  // last opened on a narrow window (often Attendance & leave) kept the faint "open" highlight on every page.
  useEffect(() => { const cur = rows.find((r) => r.active && r.kind === 'section'); if (mobile && cur) setExpanded(cur.key); if (!mobile) setExpanded(null); }, [mobile, owner?.module]); // eslint-disable-line react-hooks/exhaustive-deps

  // arrow keys move between rows
  function onRowKey(e: ReactKeyboardEvent<HTMLElement>, i: number, r: Row) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = rows[(i + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length];
      rowRefs.current.get(next.key)?.focus();
    } else if (e.key === 'ArrowRight' && r.kind === 'section' && !mobile) {
      e.preventDefault(); show(r.key, true);
      window.setTimeout(() => (document.querySelector('.nc a') as HTMLElement | null)?.focus(), 0);
    }
  }

  const cardRow = card ? rows.find((r) => r.key === card.key) : undefined;
  const ref = (key: string) => (el: HTMLElement | null) => { if (el) rowRefs.current.set(key, el); else rowRefs.current.delete(key); };

  return (
    <aside className={`sn ${open ? 'open' : ''} ${mini && !mobile ? 'mini' : ''}`} aria-label="Main navigation">
      <div className="sn-brand">
        <NavLink to="/dashboard" className="sn-logo" aria-label="My Office HRMS home" onClick={onNavigate}><img src="/brand/mo-mark.webp" alt="" /></NavLink>
        <span className="sn-name"><b>My Office <small>HRMS</small></b></span>
        {mobile && <button type="button" className="icon-btn sn-close" onClick={onNavigate} aria-label="Close menu"><X size={18} /></button>}
      </div>
      <nav className="sn-body" aria-label="Sections">
        {rows.map((r, i) => (
          <Fragment key={r.key}>
            {i > 0 && rows[i - 1].group !== r.group && (GROUP_LABEL[r.group] && !(mini && !mobile)
              ? <div className="sn-group">{GROUP_LABEL[r.group]}</div>
              : <div className="sn-sep" role="separator" />)}
            {r.kind === 'link' ? (
              <Link ref={ref(r.key)} to={r.to} className={`sn-row ${r.active ? 'on' : ''}`} aria-current={r.active ? 'page' : undefined} data-tip={r.label}
                onClick={onNavigate} onMouseEnter={() => card && hide()} onKeyDown={(e) => onRowKey(e, i, r)}>
                <r.icon size={18} aria-hidden="true" /><span>{r.label}</span>
                {!!r.badge && <em className="sn-count" aria-label={`${r.badge} waiting`}>{r.badge > 99 ? '99+' : r.badge}</em>}
              </Link>
            ) : (
              <>
                <button ref={ref(r.key)} type="button" className={`sn-row ${r.active ? 'on' : ''} ${(mobile ? expanded === r.key : card?.key === r.key) ? 'open' : ''}`}
                  aria-haspopup={mobile ? undefined : 'true'} aria-expanded={mobile ? expanded === r.key : card?.key === r.key}
                  onMouseEnter={() => { if (!mobile) show(r.key); }} onMouseLeave={() => { if (!mobile) hide(); }}
                  onClick={() => { if (mobile) setExpanded((x) => (x === r.key ? null : r.key)); else if (card?.key === r.key && card.pinned) setCard(null); else show(r.key, true, true); }}
                  onKeyDown={(e) => onRowKey(e, i, r)}>
                  <r.icon size={18} aria-hidden="true" /><span>{r.label}</span>
                  {mobile ? <ChevronDown size={16} className="sn-chev" aria-hidden="true" /> : <ChevronRight size={15} className="sn-chev" aria-hidden="true" />}
                </button>
                {mobile && expanded === r.key && <div className="sn-acc"><CardItems m={r.module} owner={owner} pathname={pathname} teamCount={teamCount} onGo={onNavigate} /></div>}
              </>
            )}
          </Fragment>
        ))}
      </nav>
      <div className="sn-foot">
        <NavLink to="/help" className={({ isActive }) => `sn-row ${isActive ? 'on' : ''}`} data-tip="Help" onClick={onNavigate}><LifeBuoy size={18} aria-hidden="true" /><span>Help</span></NavLink>
        {!mobile && (
          <button type="button" className="sn-row" onClick={onToggleMini} aria-label={mini ? 'Expand the sidebar' : 'Collapse the sidebar'} data-tip={mini ? 'Expand' : 'Collapse'}>
            {mini ? <ChevronsRight size={18} aria-hidden="true" /> : <ChevronsLeft size={18} aria-hidden="true" />}<span>Collapse</span>
          </button>
        )}
      </div>
      {!mobile && card && cardRow?.kind === 'section' && createPortal(
        <SectionCard top={card.top} m={cardRow.module} owner={owner} pathname={pathname} teamCount={teamCount}
          onEnter={hold} onLeave={hide} onGo={(to) => { clear(); keepForCardNavigation.current = to !== pathname; setCard((current) => current ? { ...current, pinned: false } : current); }} />, document.body)}
    </aside>
  );
}

type Owner = ReturnType<ReturnType<typeof useNav>['ownerOf']>;

function CardItems({ m, owner, pathname, teamCount, onGo }: { m: NavModuleView; owner: Owner; pathname: string; teamCount: number; onGo: (to: string) => void }) {
  return (
    <>
      {m.entries.map((en, i) => {
        const on = owner?.module === m.id && owner.entry === i;
        return (
          <Link key={en.label} to={en.to} className={`nc-item ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined} onClick={() => onGo(en.to)}>
            <en.icon size={16} aria-hidden="true" /><span>{en.label}</span>
            {en.badge === 'team' && teamCount > 0 && <em className="sn-count">{teamCount}</em>}
          </Link>
        );
      })}
      {m.settings.length > 0 && <div className="nc-sub">Settings</div>}
      {m.settings.map((s) => {
        const on = pathname === s.path || pathname.startsWith(s.path + '/');
        return <Link key={s.path} to={s.path} className={`nc-item ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined} onClick={() => onGo(s.path)}><s.icon size={16} aria-hidden="true" /><span>{s.label}</span></Link>;
      })}
    </>
  );
}

/** The floating card beside the sidebar. Placed next to its row and kept inside the window. */
function SectionCard({ top, m, owner, pathname, teamCount, onEnter, onLeave, onGo }: {
  top: number; m: NavModuleView; owner: Owner; pathname: string; teamCount: number; onEnter: () => void; onLeave: () => void; onGo: (to: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [y, setY] = useState(top);
  useLayoutEffect(() => {
    const h = box.current?.offsetHeight ?? 0;
    setY(Math.max(8, Math.min(top - 8, window.innerHeight - h - 12)));
  }, [top, m.id]);
  return (
    <div ref={box} className="nc" role="menu" aria-label={m.title} style={{ top: y }} onMouseEnter={onEnter} onMouseLeave={onLeave}>
      <div className="nc-title"><span className="nc-ico"><m.icon size={15} aria-hidden="true" /></span>{m.title}</div>
      <CardItems m={m} owner={owner} pathname={pathname} teamCount={teamCount} onGo={onGo} />
    </div>
  );
}
