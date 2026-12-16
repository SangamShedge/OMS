import { NavLink, useLocation } from 'react-router-dom';
import { useNav } from '../core/useNav';
import { useInboxCount } from '../pages/approvals/inboxCount';
import { useTeamCount } from '../pages/team/teamCount';

/** Tabs for the pages that belong together (config/nav.ts). Shown only on the list pages themselves, not on detail pages. */
export function TabStrip() {
  const { pathname } = useLocation();
  const { modules } = useNav();
  const entry = modules.flatMap((m) => m.entries).find((en) => en.tabs.length > 1 && en.tabs.some((t) => t.path === pathname));
  const approvalTabs = entry?.badge === 'team';
  const inboxCount = useInboxCount(approvalTabs && !!entry?.tabs.some((t) => t.path === '/approvals'));
  const teamCount = useTeamCount(approvalTabs && !!entry?.tabs.some((t) => t.path === '/team-approvals'));
  if (!entry) return null;
  return (
    <nav className="tabstrip" aria-label={entry.label}>
      {entry.tabs.map((t) => {
        const count = t.path === '/approvals' ? inboxCount : t.path === '/team-approvals' ? teamCount : 0;
        return <NavLink key={t.path} to={t.path} end className={({ isActive }) => (isActive ? 'active' : '')}>
          {t.label}{approvalTabs && count > 0 && <span className="tabstrip-count" aria-label={`${count} waiting`}>{count > 99 ? '99+' : count}</span>}
        </NavLink>;
      })}
    </nav>
  );
}
