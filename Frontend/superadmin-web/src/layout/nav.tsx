import { Activity, BadgeCheck, Building2, CreditCard, DatabaseBackup, Gauge, HardDrive, Inbox, Landmark, LifeBuoy, Lock, MapPinned, Percent, Receipt, ScrollText, ShieldCheck, Smartphone, UserCog, Users, Wrench } from 'lucide-react';
import type { ReactNode } from 'react';

export interface NavItem { to: string; label: string; icon: ReactNode; badge?: 'support' }
export const NAV: { group: string; items: NavItem[] }[] = [
  { group: '', items: [
    { to: '/', label: 'Overview', icon: <Gauge /> },
    { to: '/support', label: 'Support', icon: <LifeBuoy />, badge: 'support' },
  ] },
  {
    group: 'Companies',
    items: [
      { to: '/organizations', label: 'Organizations', icon: <Building2 /> },
      { to: '/leads', label: 'Leads & Requests', icon: <Inbox /> },
      { to: '/company-plans', label: 'Company Plans', icon: <BadgeCheck /> },
    ],
  },
  {
    group: 'People & Access',
    items: [
      { to: '/users', label: 'Users', icon: <Users /> },
      { to: '/roles', label: 'Roles', icon: <UserCog /> },
      { to: '/security', label: 'Sign-In Security', icon: <Lock /> },
    ],
  },
  {
    group: 'Billing',
    items: [
      { to: '/plans', label: 'Plans & Pricing', icon: <CreditCard /> },
      { to: '/billing', label: 'Billing & Revenue', icon: <Receipt /> },
    ],
  },
  {
    group: 'Master Data',
    items: [
      { to: '/locations', label: 'Locations', icon: <MapPinned /> },
      { to: '/statutory', label: 'Statutory Rates', icon: <Landmark /> },
      { to: '/tax-rules', label: 'Tax Rules', icon: <Percent /> },
    ],
  },
  {
    group: 'Compliance',
    items: [
      { to: '/legal-data', label: 'Legal & Data', icon: <ShieldCheck /> },
      { to: '/audit', label: 'Audit Log', icon: <ScrollText /> },
    ],
  },
  {
    group: 'System',
    items: [
      { to: '/health', label: 'Platform Health', icon: <Activity /> },
      { to: '/backups', label: 'Backups', icon: <DatabaseBackup /> },
      { to: '/storage', label: 'Storage', icon: <HardDrive /> },
      { to: '/app-versions', label: 'App Versions', icon: <Smartphone /> },
      { to: '/setup', label: 'Platform Setup', icon: <Wrench /> },
    ],
  },
];

export function titleFor(path: string) {
  for (const g of NAV) for (const i of g.items) if (i.to !== '/' && !i.to.includes('?') && path.startsWith(i.to)) return i.label;
  if (path.startsWith('/notifications')) return 'Notifications';
  if (path.startsWith('/profile')) return 'My Profile';
  if (path.startsWith('/my-security')) return 'My Security';
  return 'Overview';
}
