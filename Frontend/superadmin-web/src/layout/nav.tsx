import { Activity, Building2, CreditCard, DatabaseBackup, Gauge, HardDrive, Inbox, Landmark, LifeBuoy, Lock, MapPinned, Percent, Receipt, ScrollText, ShieldCheck, Users, Wrench } from 'lucide-react';
import type { ReactNode } from 'react';

export interface NavItem { to: string; label: string; icon: ReactNode; badge?: 'support' }
export const NAV: { group: string; items: NavItem[] }[] = [
  { group: '', items: [{ to: '/', label: 'Overview', icon: <Gauge /> }] },
  {
    group: 'Tenants',
    items: [
      { to: '/organizations', label: 'Organizations', icon: <Building2 /> },
      { to: '/company-plans', label: 'Company Plans', icon: <CreditCard /> },
      { to: '/plans', label: 'Plans & Defaults', icon: <CreditCard /> },
      { to: '/billing', label: 'Billing & Revenue', icon: <Receipt /> },
      { to: '/leads', label: 'Leads & Requests', icon: <Inbox /> },
      { to: '/legal-data', label: 'Legal & Data', icon: <ShieldCheck /> },
      { to: '/security', label: 'Security', icon: <Lock /> },
      { to: '/users', label: 'Users', icon: <Users /> },
      { to: '/roles', label: 'Roles', icon: <ShieldCheck /> },
    ],
  },
  { group: 'Service', items: [{ to: '/support', label: 'Support', icon: <LifeBuoy />, badge: 'support' }] },
  {
    group: 'Master Data',
    items: [
      { to: '/locations', label: 'Locations', icon: <MapPinned /> },
      { to: '/statutory', label: 'Statutory Rates', icon: <Landmark /> },
      { to: '/tax-rules', label: 'Tax Rules', icon: <Percent /> },
    ],
  },
  {
    group: 'System',
    items: [
      { to: '/audit', label: 'Audit Log', icon: <ScrollText /> },
      { to: '/backups', label: 'Backups', icon: <DatabaseBackup /> },
      { to: '/storage', label: 'Storage', icon: <HardDrive /> },
      { to: '/health', label: 'Platform Health', icon: <Activity /> },
      { to: '/setup', label: 'Platform Setup', icon: <Wrench /> },
    ],
  },
];

export function titleFor(path: string) {
  for (const g of NAV) for (const i of g.items) if (i.to !== '/' && path.startsWith(i.to)) return i.label;
  if (path.startsWith('/profile')) return 'My Profile';
  return 'Overview';
}
