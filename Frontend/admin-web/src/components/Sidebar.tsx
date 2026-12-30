import { Fragment, useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronsLeft, ChevronsRight, LifeBuoy, Settings } from 'lucide-react';
import { useNav } from '../core/useNav';
import { useSettingsHub } from '../core/useSettingsHub';
import { useTeamCount } from '../pages/team/teamCount';
import { useAuth } from '../core/auth';

const GROUP_LABEL: Record<number, string> = { 1: 'Work', 2: 'Company' };

/**
 * Expanded tree sidebar: uses the exact same `useNav()` modules, order, permissions,
 * and section dividers as the Popup menu sidebar (`SideNav.tsx`).
 * Displays inline collapsible groups with vertical guide lines and no internal search box.
 */
export function Sidebar({ open, onNavigate, mini, onToggleMini }: {
  open: boolean;
  onNavigate: () => void;
  mini: boolean;
  onToggleMini: () => void;
}) {
  const { modules, ownerOf } = useNav();
  const hub = useSettingsHub();
  const { profile } = useAuth();
  const { pathname } = useLocation();
  const owner = ownerOf(pathname);
  const inHub = !owner && hub.hasAdmin && (pathname === '/settings' || pathname.startsWith('/settings/'));
  const teamCount = useTeamCount(
    modules.some((m) => m.entries.some((en) => en.tabs.some((t) => t.path === '/team-approvals'))),
    profile?.reporting_manager?.pending_approvals ?? 0,
  );

  // Build the exact same ordered list of rows as SideNav.tsx
  type Row =
    | { kind: 'link'; key: string; label: string; icon: (typeof modules)[number]['icon']; to: string; active: boolean; badge?: number; group: number; tone: string }
    | { kind: 'section'; key: string; label: string; icon: (typeof modules)[number]['icon']; module: (typeof modules)[number]; active: boolean; group: number; tone: string };

  const TONE_MAP = ['blue', 'teal', 'violet', 'amber', 'green', 'rose', 'slate'];
  const rows: Row[] = [];
  let tIdx = 0;
  modules.forEach((m) => {
    const tone = TONE_MAP[tIdx++ % TONE_MAP.length];
    if (m.flat) {
      m.entries.forEach((en, i) => rows.push({
        kind: 'link',
        key: `${m.id}:${en.to}`,
        label: en.label,
        icon: en.icon,
        to: en.to,
        active: owner?.module === m.id && owner.entry === i,
        badge: en.badge === 'team' ? teamCount : undefined,
        group: m.group,
        tone,
      }));
      return;
    }
    const count = m.entries.length + m.settings.length;
    if (count === 1) {
      const only = m.entries[0] ?? null;
      const to = only ? only.to : m.settings[0].path;
      rows.push({
        kind: 'link',
        key: m.id,
        label: only ? only.label : m.settings[0].label,
        icon: only ? only.icon : m.icon,
        to,
        active: owner?.module === m.id,
        group: m.group,
        tone,
      });
    } else {
      rows.push({
        kind: 'section',
        key: m.id,
        label: m.title,
        icon: m.icon,
        module: m,
        active: owner?.module === m.id,
        group: m.group,
        tone,
      });
    }
  });
  if (hub.hasAdmin) {
    rows.push({ kind: 'link', key: 'settings', label: 'Settings', icon: Settings, to: '/settings', active: inHub || pathname === '/settings', group: 9, tone: 'slate' });
  }

  const activeSection = rows.find((r) => r.active && r.kind === 'section')?.key ?? null;
  const [openKey, setOpenKey] = useState<string | null>(activeSection);
  // batch 66 fix: follow the page; a section opened by hand closes again when you go to a page of another section
  // or to a single-link page (it used to stay open with the hover background, looking half selected)
  useEffect(() => {
    setOpenKey(activeSection);
  }, [activeSection, pathname]);

  return (
    <aside className={`sidebar tree-sidebar ${open ? 'open' : ''} ${mini ? 'mini' : ''}`} aria-label="Main navigation">
      <div className="platform-brand" title={mini ? 'My Office HRMS' : undefined}>
        <span className="platform-mark"><img src="/brand/mo-mark.webp" alt="" /></span>
        <div className="platform-meta">
          <b>My Office <span className="platform-sub">HRMS</span></b>
        </div>
      </div>

      <nav className="sidebar-nav" aria-label="Sections">
        {rows.map((r, i) => {
          const showGroup = i > 0 && rows[i - 1].group !== r.group;
          const isOpen = !mini && openKey === r.key;
          return (
            <Fragment key={r.key}>
              {showGroup && (GROUP_LABEL[r.group] && !mini
                ? <div className="nav-section"><span>{GROUP_LABEL[r.group]}</span></div>
                : <div className="sn-sep" role="separator" />)}
              {r.kind === 'link' ? (
                <div className={`nav-block ${r.active ? 'current' : ''}`} data-section={r.group} data-tone={r.tone}>
                  <Link
                    to={r.to}
                    className={`nav-group-title nav-direct ${r.active ? 'active' : ''}`}
                    aria-current={r.active ? 'page' : undefined}
                    title={mini ? r.label : undefined}
                    onClick={onNavigate}
                  >
                    <span className="gi"><r.icon size={17} /></span>
                    <span className="gt">{r.label}</span>
                    {!!r.badge && <span className="nav-count" aria-label={`${r.badge} waiting`}>{r.badge > 99 ? '99+' : r.badge}</span>}
                  </Link>
                </div>
              ) : (
                <div className={`nav-block ${isOpen ? 'open' : ''} ${r.active ? 'current' : ''}`} data-section={r.group} data-tone={r.tone}>
                  <button
                    type="button"
                    className={`nav-group-title ${isOpen ? '' : 'closed'}`}
                    aria-expanded={isOpen}
                    title={mini ? r.label : undefined}
                    onClick={() => setOpenKey((cur) => (cur === r.key ? null : r.key))}
                  >
                    <span className="gi"><r.icon size={17} /></span>
                    <span className="gt">{r.label}</span>
                    <ChevronDown size={15} className="chev" aria-hidden="true" />
                  </button>
                  {isOpen && (
                    <div className="nav-list">
                      {r.module.entries.map((en, idx) => {
                        const on = owner?.module === r.module.id && owner.entry === idx;
                        return (
                          <Link
                            key={en.label}
                            to={en.to}
                            className={`nav-item ${on ? 'active' : ''}`}
                            aria-current={on ? 'page' : undefined}
                            onClick={onNavigate}
                          >
                            <en.icon size={16} aria-hidden="true" />
                            <span>{en.label}</span>
                            {en.badge === 'team' && teamCount > 0 && <span className="nav-count">{teamCount > 99 ? '99+' : teamCount}</span>}
                          </Link>
                        );
                      })}
                      {r.module.settings.length > 0 && <div className="nav-divider"><span>Setup</span></div>}
                      {r.module.settings.map((s) => {
                        const on = pathname === s.path || pathname.startsWith(s.path + '/');
                        return (
                          <Link
                            key={s.path}
                            to={s.path}
                            className={`nav-item ${on ? 'active' : ''}`}
                            aria-current={on ? 'page' : undefined}
                            onClick={onNavigate}
                          >
                            <s.icon size={16} aria-hidden="true" />
                            <span>{s.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </Fragment>
          );
        })}
      </nav>

      <NavLink to="/help" className={({ isActive }) => `side-help ${isActive ? 'active' : ''}`} onClick={onNavigate} title={mini ? 'Need help?' : undefined} aria-label="Need help?">
        <span className="side-help-ico"><LifeBuoy size={17} /></span>
        <span className="side-help-text"><b>Need help?</b><span>Answers and support</span></span>
      </NavLink>
      <button type="button" className="side-toggle" onClick={onToggleMini} aria-label={mini ? 'Expand sidebar' : 'Collapse sidebar'} title={mini ? 'Expand sidebar' : 'Collapse sidebar'}>
        {mini ? <ChevronsRight size={18} /> : <><ChevronsLeft size={18} /><span>Collapse</span></>}
      </button>
    </aside>
  );
}
