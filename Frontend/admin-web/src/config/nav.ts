import { Home, UserCircle, Users, Clock, IndianRupee, Briefcase, Building, ShieldCheck } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/**
 * How the sidebar is arranged: a rail of modules, and for the chosen module a panel of pages.
 * Permissions and routes still come from MENU (config/menu.ts): a path is shown only when its MENU item is allowed,
 * and a path that is not in MENU yet is skipped. So this file only decides ORDER and GROUPING.
 *
 *  - entry  = one line in the panel.
 *  - tabs   = other pages that belong with it. They show as a tab strip above the page, so one panel line stands for
 *             several related screens (for example Pay runs, Payments and Payout history).
 *  - settings = pages listed under "Settings" at the bottom of the module panel (they stay in the Settings hub too).
 */
export interface NavTab { path: string; label?: string }
export interface NavEntry { label: string; tabs: NavTab[]; /** label for the strip's first tab when it differs from the menu label */ badge?: 'team' }
/** flat: every entry is its own row in the sidebar (no card). group: a divider is drawn between groups. */
export interface NavModule { id: string; title: string; icon: LucideIcon; entries: NavEntry[]; settings: NavTab[]; flat?: boolean; group?: number }

const e = (label: string, ...tabs: (string | [string, string])[]): NavEntry => ({ label, tabs: tabs.map((t) => (typeof t === 'string' ? { path: t } : { path: t[0], label: t[1] })) });

export const NAV: NavModule[] = [
  {
    id: 'home', title: 'Home', icon: Home, settings: [], flat: true, group: 0,
    entries: [
      e('Dashboard', '/dashboard'),
      { ...e('Approvals', ['/approvals', 'My inbox'], ['/team-approvals', 'My team'], ['/my-team', 'Team members']), badge: 'team' },
      e('Reports', '/reports'),
      e('Announcements', '/announcements'),
    ],
  },
  {
    id: 'me', title: 'My work', icon: UserCircle, settings: [], group: 0,
    entries: [
      e('My attendance', '/me/attendance'),
      e('My leave', '/me/leave'),
      e('My payslips', '/me/payslips'),
      e('My calendar', '/my-calendar'),
      e('My tickets', '/helpdesk/my'),
      e('My assets', '/my-assets'),
      e('My visitors', '/my-visitors'),
    ],
  },
  {
    id: 'people', title: 'People', icon: Users,
    entries: [
      e('Employees', ['/employees', 'All employees'], ['/employees/probation', 'Probation'], ['/employees/ending-soon', 'Ending soon'], ['/employees/documents', 'Documents'], ['/employees/change-requests', 'Change requests']),
      e('Team structure', '/employees/team-structure'),
      e('Exits', '/exits'),
      e('Recruitment', ['/recruitment', 'Overview'], ['/recruitment/openings', 'Job openings'], ['/recruitment/applicants', 'Applicants'], ['/recruitment/referrals', 'Referrals']),
      e('Performance', ['/performance', 'Reviews'], ['/performance/team', 'Team reviews'], ['/performance/cycles', 'Cycles'], ['/performance/report', 'Report']),
      e('Engagement', ['/engagement', 'Surveys'], ['/engagement/recognition', 'Recognition']),
    ],
    settings: [{ path: '/exits/settings' }, { path: '/recruitment/criteria' }, { path: '/performance/settings' }, { path: '/engagement/settings' }],
  },
  {
    id: 'time', title: 'Attendance & leave', icon: Clock,
    entries: [
      e('Attendance', ['/attendance', 'Daily'], ['/attendance/manual', 'Mark attendance'], ['/attendance/corrections', 'Corrections'], ['/attendance/shift-swaps', 'Shift swaps'], ['/attendance/import', 'Import from device']),
      e('Shifts and offs', ['/shift-assignments', 'Shift assignments'], ['/weekly-offs', 'Weekly offs']),
      e('Leave', ['/leave/applications', 'Applications'], ['/leave/comp-off', 'Comp-off'], ['/leave/optional-holidays', 'Optional holidays'], ['/leave/balances', 'Balances'], ['/leave/history', 'History']),
      e('Holidays', '/holidays'),
      e('Work diary', '/worklog'),
    ],
    settings: [{ path: '/attendance-settings' }, { path: '/shifts' }, { path: '/attendance-devices' }, { path: '/attendance/face-index' }, { path: '/leave/types' }, { path: '/worklog/settings' }],
  },
  {
    id: 'payroll', title: 'Payroll', icon: IndianRupee,
    entries: [
      e('Overview', '/payroll'),
      e('Pay runs', ['/payroll/runs', 'Pay runs'], ['/payroll/payments', 'Payments'], ['/payouts/history', 'Payout history']),
      e('Salary', ['/payroll/assignments', 'Assignments'], ['/payroll/structures', 'Structures'], ['/payroll/calculator', 'Calculator']),
      e('Adjustments', ['/payroll/arrears', 'Arrears'], ['/payroll/one-time', 'One-time lines'], ['/payroll/loans', 'Loans'], ['/payroll/bonus', 'Bonus']),
      e('Income tax', ['/tax', 'Declarations'], ['/tax/form-138', 'Form 138'], ['/tax/challans', 'Challans']),
    ],
    settings: [{ path: '/payroll/settings' }, { path: '/payroll/statutory-rates' }, { path: '/payroll/loans/policies' }, { path: '/tax/settings' }, { path: '/settings/payout-providers' }],
  },
  {
    id: 'business', title: 'Business', icon: Briefcase,
    entries: [
      e('Expenses', ['/expenses/reimbursements', 'Reimbursements'], ['/expenses', 'Company expenses'], ['/expenses/recurring', 'Recurring'], ['/vendors', 'Vendors']),
      e('Projects', ['/projects', 'Projects'], ['/projects/tasks', 'Tasks'], ['/projects/team', 'Team allocation'], ['/project-chat', 'Chat']),
      e('Clients and billing', ['/clients', 'Clients'], ['/payments', 'Payments'], ['/payments/invoices', 'Invoices']),
    ],
    settings: [{ path: '/payments/settings' }],
  },
  {
    id: 'office', title: 'Office', icon: Building,
    entries: [
      e('Helpdesk', '/helpdesk/queue'),
      e('Assets', '/assets'),
      e('Front desk', ['/visitors', 'Visitors'], ['/gatepass', 'Gate passes'], ['/gatepass/desk', 'Gate desk']),
    ],
    settings: [{ path: '/helpdesk/categories' }, { path: '/assets/categories' }, { path: '/gatepass/settings' }],
  },
  {
    id: 'admin', title: 'Admin', icon: ShieldCheck, group: 2,
    entries: [
      e('Organization', ['/organization', 'Company'], ['/organizations', 'All organizations'], ['/branches', 'Branches'], ['/departments', 'Departments'], ['/designations', 'Designations']),
      e('Access roles', '/access-roles'),
      e('Company account', ['/settings/plan', 'Plan & billing'], ['/settings/storage', 'Storage'], ['/settings/security', 'Security & 2FA']),
      e('Approval workflows', '/approvals/workflows'),
      e('Import history', '/imports'),
      e('Audit log', '/audit-log'),
    ],
    settings: [],
  },
];
