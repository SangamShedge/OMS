import { Building2, HardDrive, Inbox, DatabaseBackup, Gauge, Landmark, LifeBuoy, MapPinned, Percent, ScrollText, ShieldCheck, Users } from 'lucide-react';
import type { ReactNode } from 'react';

export interface NavItem { to: string; label: string; icon: ReactNode; badge?: 'support' | 'requests' }
export const NAV: { group: string; items: NavItem[] }[] = [
  { group: '', items: [{ to: '/', label: 'Overview', icon: <Gauge /> }] },
  {
    group: 'Tenants',
    items: [
      { to: '/organizations', label: 'Organizations', icon: <Building2 /> },
      { to: '/company-requests', label: 'Company Requests', icon: <Inbox />, badge: 'requests' },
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
      { to: '/storage', label: 'Storage', icon: <HardDrive /> },
      { to: '/backups', label: 'Backups', icon: <DatabaseBackup /> },
    ],
  },
];

export function titleFor(path: string) {
  for (const g of NAV) for (const i of g.items) if (i.to !== '/' && path.startsWith(i.to)) return i.label;
  if (path.startsWith('/profile')) return 'My Profile';
  return 'Overview';
}
