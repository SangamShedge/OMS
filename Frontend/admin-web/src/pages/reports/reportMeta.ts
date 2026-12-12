import { BarChart3, Briefcase, CalendarCheck, FileSpreadsheet, Headphones, IndianRupee, Laptop, DoorOpen, Palmtree, Receipt, UserPlus, Users, Wallet } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/** Sidebar icon per report key. */
const ICONS: Record<string, LucideIcon> = {
  attendance: CalendarCheck, leave: Palmtree, payroll: Wallet, recruitment: UserPlus, employees: Users,
  expenses: Receipt, receivables: IndianRupee, projects: Briefcase, helpdesk: Headphones, assets: Laptop, visitors: DoorOpen,
};
export const reportIcon = (key: string): LucideIcon => ICONS[key] ?? (key ? FileSpreadsheet : BarChart3);

/** One-click filter sets (from the backend's UI guide). A preset is shown only if the report really has those filters. */
export interface Preset { label: string; values: Record<string, string | boolean> }
export const PRESETS: Record<string, Preset[]> = {
  worklog: [
    { label: 'Awaiting verification', values: { view: 'entries', status: 'SUBMITTED' } },
    { label: 'Hours by employee', values: { view: 'summary' } },
    { label: 'Verified entries', values: { view: 'entries', status: 'APPROVED' } },
    { label: 'Returned entries', values: { view: 'entries', status: 'RETURNED' } },
  ],
  attendance: [{ label: 'Absent this month', values: { view: 'daily', status: 'ABSENT' } }, { label: 'Late comers', values: { late_only: true } }, { label: 'Half days', values: { view: 'daily', status: 'HALF_DAY' } }],
  leave: [{ label: 'Leave balance', values: { view: 'balance' } }, { label: 'Pending requests', values: { status: 'PENDING' } }],
  payroll: [{ label: 'Needs review', values: { requires_review: true } }, { label: 'Unpaid', values: { payment_status: 'UNPAID' } }],
  recruitment: [{ label: 'Hiring funnel', values: { view: 'funnel' } }],
  employees: [{ label: 'Joiners', values: { view: 'joiners' } }, { label: 'Exits', values: { view: 'exits' } }, { label: 'Remote staff', values: { remote_only: true } }],
  expenses: [{ label: 'Company expenses', values: { view: 'company' } }, { label: 'Unpaid', values: { view: 'company', payment_status: 'unpaid' } }, { label: 'Claims to pay', values: { view: 'reimbursements', status: 'APPROVED' } }],
  receivables: [{ label: 'Overdue', values: { overdue_only: true } }, { label: 'Partly paid', values: { status: 'PARTIALLY_PAID' } }],
  projects: [{ label: 'Who is overloaded', values: { view: 'assignees' } }, { label: 'Overdue work', values: { overdue_only: true } }],
  assets: [{ label: 'Who holds what', values: { view: 'holders' } }, { label: 'Warranty ending (60 days)', values: { view: 'register', warranty_expiring_days: '60' } }, { label: 'In repair', values: { view: 'register', status: 'IN_REPAIR' } }],
  visitors: [{ label: 'Still inside', values: { still_inside: true } }, { label: 'By host', values: { view: 'summary', group_by: 'host' } }, { label: 'By purpose', values: { view: 'summary', group_by: 'purpose' } }],
  helpdesk: [{ label: 'By category', values: { view: 'summary' } }, { label: 'Unassigned', values: { unassigned_only: true } }],
};

/** Module page -> its report. The "Report" shortcut appears in the page header of these pages. */
export const SHORTCUTS: Record<string, { report: string; params?: Record<string, string> }> = {
  '/attendance': { report: 'attendance' }, '/leave/applications': { report: 'leave' }, '/leave/balances': { report: 'leave', params: { view: 'balance' } },
  '/payroll/runs': { report: 'payroll' }, '/helpdesk/queue': { report: 'helpdesk' }, '/employees': { report: 'employees' },
  '/worklog': { report: 'worklog' },
  '/assets': { report: 'assets' }, '/visitors': { report: 'visitors' },
  '/projects': { report: 'projects' }, '/expenses': { report: 'expenses', params: { view: 'company' } }, '/expenses/reimbursements': { report: 'expenses', params: { view: 'reimbursements' } },
  '/payments': { report: 'receivables' }, '/recruitment/applicants': { report: 'recruitment' }, '/recruitment': { report: 'recruitment', params: { view: 'funnel' } },
};

/** Filters that only make sense on one tab of a report (from the backend's notes). Hidden, and not sent, on the other tabs. */
export const VIEW_ONLY: Record<string, Record<string, string[]>> = {
  assets: { from_date: ['history'], to_date: ['history'], status: ['register'], warranty_expiring_days: ['register'] },
  visitors: { group_by: ['summary'] },
};
export const isFilterOn = (report: string, key: string, view: unknown) => {
  const only = VIEW_ONLY[report]?.[key];
  return !only || only.includes(String(view ?? ''));
};
/** Friendlier tab names than the raw option value. */
export const VIEW_LABEL: Record<string, Record<string, string>> = {
  assets: { register: 'Register', holders: 'Holders', history: 'History' },
  visitors: { visits: 'Visit log', summary: 'Summary' },
};
