import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronsLeft, ChevronsRight, LifeBuoy, Search, Settings, X } from 'lucide-react';
import { MENU, itemAllowed } from '../config/menu';
import type { MenuGroup } from '../config/menu';
import { HUB_PATHS } from '../config/settingsHub';
import { useSettingsHub } from '../core/useSettingsHub';
import { useTeamCount } from '../pages/team/teamCount';
import { useAuth } from '../core/auth';
import { useReportCatalog } from '../core/reportCatalog';

/**
 * Sidebar: groups with their own icon, in blocks (Workspace / Business / Admin).
 * One group is open at a time; the group that holds the current page opens by itself.
 */
export function Sidebar({ open, onNavigate, mini, onToggleMini }: { open: boolean; onNavigate: () => void; mini: boolean; onToggleMini: () => void }) {
  const { profile, canAny } = useAuth();
  const { reports } = useReportCatalog();
  const isManager = !!profile?.reporting_manager?.is_reporting_manager;
  const { pathname } = useLocation();

  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const allowedGroups = MENU.filter((g) => !g.hidden).map((g) => ({
    ...g,
    items: g.items.filter((i) => (!i.devOnly || import.meta.env.DEV) && itemAllowed(i, { canAny, isManager, hasEmployee: !!profile?.employee }) && (i.path !== '/reports' || reports.length > 0)),
  })).filter((g) => g.items.length > 0);
  // Module settings live in the settings hub: the sidebar shows one "Settings" link (end of Administration) instead of
  // a settings block in every module group. Administration keeps its own pages. The page search still finds everything.
  const hub = useSettingsHub();
  const settingsLink: MenuGroup = { title: 'Settings', icon: Settings, section: 'Administration', direct: true, tone: 'blue', items: [{ label: 'Settings', path: '/settings', icon: Settings }] };
  const groups = [
    ...allowedGroups.map((g) => (g.section === 'Administration' ? g : { ...g, items: g.items.filter((i) => !HUB_PATHS.has(i.path)) })).filter((g) => g.items.length > 0),
    ...(hub.hasAdmin ? [settingsLink] : []),
  ];

  const teamCount = useTeamCount(groups.some((g) => g.items.some((i) => i.path === '/team-approvals')), profile?.reporting_manager?.pending_approvals ?? 0);
  const allItems = groups.flatMap((g) => g.items.map((i) => ({ g: g.title, path: i.path })));
  const inHub = hub.hasAdmin && [...HUB_PATHS].some((p) => pathname === p || pathname.startsWith(p + '/'));
  const here = allItems.filter((i) => pathname === i.path || pathname.startsWith(i.path + '/')).sort((a, b) => b.path.length - a.path.length)[0]?.g ?? (inHub ? 'Settings' : undefined);
  const [openGroup, setOpenGroup] = useState<string | null>(here ?? null);
  useEffect(() => { if (here) setOpenGroup(here); }, [here]);

  // icon-only mode: hovering a group icon opens a flyout with its name and pages
  const [fly, setFly] = useState<{ title: string; anchor: number } | null>(null);
  const flyPanel = useRef<HTMLDivElement>(null);
  const showFly = (title: string, el: HTMLElement) => {
    if (mini) setFly({ title, anchor: el.getBoundingClientRect().top });
  };
  useLayoutEffect(() => {
    const panel = flyPanel.current;
    if (!mini || !fly || !panel) return;
    const place = () => {
      panel.style.top = `${Math.max(8, Math.min(fly.anchor, window.innerHeight - panel.offsetHeight - 8))}px`;
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [fly, mini]);
  useEffect(() => { setFly(null); }, [pathname, mini]);

  function navigate() {
    setSearch('');
    onNavigate();
  }
  const visibleGroups = query ? allowedGroups.map((group) => ({
    ...group, items: group.items.filter((item) => `${item.label} ${group.title} ${group.section}`.toLowerCase().includes(query)),
  })).filter((group) => group.items.length > 0) : groups;

  let lastSection = '';
  return (
    <aside className={`sidebar ${open ? 'open' : ''} ${mini ? 'mini' : ''}`} aria-label="Main navigation">
      <div className="platform-brand" title={mini ? 'My Office HRMS' : undefined}>
        <span className="platform-mark"><img src="/brand/mo-mark.webp" alt="" /></span>
        <b>My Office <span>HRMS</span></b>
      </div>
      {mini ? <button className="sidebar-search-mini" type="button" onClick={onToggleMini} aria-label="Expand sidebar to find pages"><Search size={17} /></button>
        : <div className="sidebar-search">
          <Search size={14} aria-hidden="true" />
          <input aria-label="Find a page" placeholder="Find a page…" value={search} onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Escape') setSearch(''); }} />
          {query && <button type="button" aria-label="Clear page search" onClick={() => setSearch('')}><X size={15} /></button>}
        </div>}
      <nav className="sidebar-nav" onScroll={() => { if (mini) setFly(null); }}>
        {!visibleGroups.length && <p className="sidebar-search-empty">No matching pages</p>}
        {visibleGroups.map((g) => {
          const isOpen = (!mini && !!query) || openGroup === g.title;
          const showSection = g.section !== lastSection; lastSection = g.section;
          return (
            <div key={g.title} data-section={g.section} data-group={g.title} data-tone={g.tone ?? 'slate'} className={`nav-block ${isOpen ? 'open' : ''} ${here === g.title ? 'current' : ''} ${mini && fly?.title === g.title ? 'fly' : ''}`}
              onMouseEnter={(e) => showFly(g.title, e.currentTarget)} onMouseLeave={(e) => { if (!e.currentTarget.contains(document.activeElement)) setFly(null); }}
              onFocus={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) showFly(g.title, e.currentTarget); }}
              onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFly(null); }}
              onKeyDown={(e) => { if (e.key === 'Escape') { e.currentTarget.querySelector('button')?.focus(); setFly(null); } }}>
              {showSection && <div className="nav-section"><span>{g.section}</span></div>}
              {g.direct && !query ? <NavLink to={g.items[0].path} end={allItems.some((o) => o.path !== g.items[0].path && o.path.startsWith(g.items[0].path + "/"))} className={({ isActive }) => `nav-group-title nav-direct ${isActive ? 'active' : ''}`} onClick={navigate} aria-label={g.title} title={mini ? g.title : undefined}>
                <span className="gi"><g.icon size={17} /></span>
                <span className="gt">{g.title}</span>
                {g.items[0].path === '/team-approvals' && teamCount > 0 && <span className="nav-count" aria-label={`${teamCount} waiting`}>{teamCount > 99 ? '99+' : teamCount}</span>}
              </NavLink> : <>
              <button className={`nav-group-title ${isOpen ? '' : 'closed'}`} aria-expanded={mini ? fly?.title === g.title : isOpen} aria-label={g.title} onClick={(e) => { if (mini) showFly(g.title, e.currentTarget); else setOpenGroup(isOpen ? null : g.title); }}>
                <span className="gi"><g.icon size={17} /></span>
                <span className="gt">{g.title}</span>
                <ChevronDown size={15} className="chev" />
              </button>
              <div className={`nav-group ${isOpen ? '' : 'closed'}`} ref={mini && fly?.title === g.title ? flyPanel : undefined}>
                {mini && <div className="fly-title">{g.title}</div>}
                <div className="nav-list">
                  {g.items.map((i, index) => (
                    <div key={i.path} className="nav-entry">
                    {i.divider && i.divider !== g.items[index - 1]?.divider && <div className="nav-divider"><span>{i.divider}</span></div>}
                    <NavLink to={i.path} end={allItems.some((o) => o.path !== i.path && o.path.startsWith(i.path + '/'))} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={navigate}>
                      <i.icon size={16} /><span>{i.label}</span>
                    </NavLink>
                    </div>
                  ))}
                </div>
              </div>
              </>}
            </div>
          );
        })}
      </nav>
      <NavLink to="/help" className={({ isActive }) => `side-help ${isActive ? 'active' : ''}`} onClick={navigate} title={mini ? 'Need help?' : undefined} aria-label="Need help?">
        <span className="side-help-ico"><LifeBuoy size={17} /></span>
        <span className="side-help-text"><b>Need help?</b><span>Answers and support</span></span>
      </NavLink>
      <button className="side-toggle" onClick={() => { setSearch(''); onToggleMini(); }} aria-label={mini ? 'Expand sidebar' : 'Collapse sidebar'} title={mini ? 'Expand sidebar' : 'Collapse sidebar'}>
        {mini ? <ChevronsRight size={18} /> : <><ChevronsLeft size={18} /><span>Collapse</span></>}
      </button>
    </aside>
  );
}
