import { useMemo } from 'react';
import type { LucideIcon } from 'lucide-react';
import { MENU, itemAllowed } from '../config/menu';
import { NAV } from '../config/nav';
import { useAuth } from './auth';
import { useReportCatalog } from './reportCatalog';

export interface NavTabView { path: string; label: string }
export interface NavEntryView { label: string; icon: LucideIcon; to: string; tabs: NavTabView[]; badge?: 'team' }
export interface NavSettingView { path: string; label: string; icon: LucideIcon }
export interface NavModuleView { id: string; title: string; icon: LucideIcon; to: string; entries: NavEntryView[]; settings: NavSettingView[]; flat: boolean; group: number }

/** Codes every employee gets without an access role (backend permission_catalog.SELF_SERVICE_CODES). Nothing else: self-service layout. */
export const SELF_SERVICE_CODES = ['dashboard.view', 'attendance.view_self', 'leave.apply', 'payroll.view_self'];

/** The sidebar model for this person: only pages their permissions open, in the order of config/nav.ts. */
export function useNav() {
  const { canAny, profile, organizations } = useAuth();
  const multiOrg = organizations.length > 1;
  const hasReports = useReportCatalog().reports.length > 0;
  const selfService = !!profile && !profile.is_org_owner && (profile.permissions ?? []).every((c) => SELF_SERVICE_CODES.includes(c));
  const isManager = !!profile?.reporting_manager?.is_reporting_manager;
  const hasEmployee = !!profile?.employee;
  return useMemo(() => {
    const items = new Map(MENU.filter((g) => !g.hidden || g.title === 'Workspace shortcuts').flatMap((g) => g.items).map((i) => [i.path, i]));
    const ok = (p: string) => { const ni = items.get(p); if (ni?.navAnyOf && !(profile?.is_org_owner) && !canAny(ni.navAnyOf)) return false; if (p === '/organizations' && !multiOrg) return false; if (p === '/reports' && !hasReports) return false; const i = items.get(p); return !!i && (!i.devOnly || import.meta.env.DEV) && itemAllowed(i, { canAny, isManager, hasEmployee }); };
    const modules: NavModuleView[] = NAV.map((m) => {
      const entries: NavEntryView[] = m.entries.flatMap((en) => {
        const tabs = en.tabs.filter((t) => ok(t.path)).map((t) => ({ path: t.path, label: t.label ?? items.get(t.path)!.label }));
        if (!tabs.length) return [];
        return [{ label: tabs.length === 1 && tabs[0].path !== en.tabs[0].path ? items.get(tabs[0].path)!.label : en.label, icon: items.get(tabs[0].path)!.icon, to: tabs[0].path, tabs, badge: en.badge }];
      });
      const settings: NavSettingView[] = m.settings.filter((s) => ok(s.path)).map((s) => ({ path: s.path, label: items.get(s.path)!.label, icon: items.get(s.path)!.icon }));
      const to = entries[0]?.to ?? settings[0]?.path ?? '/dashboard';
      return { id: m.id, title: m.title, icon: m.icon, to, entries, settings, flat: !!m.flat, group: m.group ?? 1 };
    }).filter((m) => m.entries.length > 0 || m.settings.length > 0);
    // which module and entry own a path (longest matching path wins, so /payroll/runs/5 belongs to Pay runs, not Overview)
    const owners: { path: string; module: string; entry: number }[] = [];
    modules.forEach((m) => {
      m.entries.forEach((en, ei) => en.tabs.forEach((t) => owners.push({ path: t.path, module: m.id, entry: ei })));
      m.settings.forEach((s) => owners.push({ path: s.path, module: m.id, entry: -1 }));
    });
    owners.sort((a, b) => b.path.length - a.path.length);
    const ownerOf = (pathname: string) => owners.find((o) => pathname === o.path || pathname.startsWith(o.path + '/'));
    return { modules, ownerOf, selfService };
  }, [canAny, isManager, hasEmployee, multiOrg, selfService, hasReports]);
}
