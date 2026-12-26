import { PAYOUT_SOURCE_PERMISSIONS } from '../services/disbursements';
import {
  LayoutDashboard, BarChart3, TabletSmartphone, Users, Building2, GitBranch, Network, BadgeCheck, ShieldCheck,
  UserCircle, KeyRound, Palette, Shapes, CalendarCheck, FileClock, Clock, CalendarRange, Settings2,
  Palmtree, CalendarDays, Wallet, ScrollText, CalendarOff, PartyPopper,
  IndianRupee, Play, Banknote, UserCog, Layers, Calculator, SlidersHorizontal, CreditCard, HardDrive,
  UserPlus, Contact, Hourglass, Gift, Sparkles, LogOut, ClipboardCheck, Workflow, History, Landmark, DoorClosed, Briefcase, ListChecks, UsersRound, MessagesSquare, Building, Truck, Receipt, Repeat, HandCoins, FileText, Megaphone, Bell, LifeBuoy, Inbox, Tags, Laptop, Boxes, DoorOpen, UserCheck, UserMinus, FileSpreadsheet, Percent, PiggyBank, ListPlus, ShieldEllipsis, Target, Smile, ClipboardList, Heart, CalendarClock, FileWarning, UserPen, FileUp, ScanFace,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/**
 * Sidebar. Change the menu HERE.
 * An item is shown when the user has ANY code in `anyOf` (empty = everybody).
 * The same list also protects the routes (App.tsx).
 */
export interface MenuItem {
  label: string;
  /** a small heading drawn above this item in the sidebar, to start a new block inside the group */
  divider?: string;
  path: string;
  icon: LucideIcon;
  anyOf?: string[];
  devOnly?: boolean;
  /** only for logins that have an employee record (e.g. My calendar) */
  employeeOnly?: boolean;
  /** batch 32: also shown to reporting managers (people report to them), even without the role codes */
  manager?: boolean;
  /** batch 32: shown only to reporting managers */
  managerOnly?: boolean;
  /** the server lists only people in the caller's scope: without one of these the page would show just the caller, so hide it */
  scope?: string[];
  /** open to everyone, but listed in the sidebar / search only for people with one of these */
  navAnyOf?: string[];
}

/** One rule for the sidebar and the route guard. */
export function itemAllowed(i: MenuItem, ctx: { canAny: (codes?: string[]) => boolean; isManager: boolean; hasEmployee: boolean }) {
  if (i.employeeOnly && !ctx.hasEmployee) return false;
  if (i.managerOnly) return ctx.isManager;
  if (i.manager && ctx.isManager) return true;
  if (i.scope && !ctx.canAny(i.scope)) return false;
  return ctx.canAny(i.anyOf);
}
export interface MenuGroup {
  title: string;
  icon: LucideIcon;
  /** small label above a block of groups in the sidebar */
  section: string;
  /** reachable (guarded) but not listed in the sidebar; Account lives in the user menu */
  hidden?: boolean;
  /** one page: the group title is itself the link (no sub-menu) */
  direct?: boolean;
  /** soft icon colour in the sidebar */
  tone?: 'blue' | 'green' | 'teal' | 'violet' | 'amber' | 'rose' | 'slate';
  items: MenuItem[];
}

/** Codes that make someone an approver somewhere (backend permission_catalog). */
export const APPROVER_CODES = [
  'leave.approve', 'leave.approve_final', 'attendance.approve_correction', 'attendance.approve_final', 'reimbursement.review', 'reimbursement.approve_final',
  'worklog.approve', 'worklog.approve_final', 'gatepass.approve', 'gatepass.approve_final', 'exit.approve', 'exit.approve_final', 'fnf.approve',
  'loan.approve', 'loan.approve_final', 'bonus.approve', 'bonus.approve_final', 'disbursement.approve', 'payroll.finalize',
  'employee.approve_change', 'employee.approve_change_final', 'tax.review_proofs',
];
const APPLICANT = ['applicant.view', 'applicant.create', 'applicant.update', 'applicant.status_update', 'verification.update', 'onboarding.complete'];
const PAYROLL_VIEW = ['payroll.view_all', 'payroll.generate', 'payroll.finalize', 'salary.assign'];

export const MENU: MenuGroup[] = [
  // ---- MAIN: what people open every day, one click each
  { title: 'Dashboard', icon: LayoutDashboard, section: 'Main', direct: true, tone: 'blue',
    items: [{ label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard }] },
  { title: 'Me', icon: UserCircle, section: 'Main', tone: 'teal',
    items: [
      { label: 'My attendance', path: '/me/attendance', icon: CalendarCheck, employeeOnly: true },
      { label: 'My leave', path: '/me/leave', icon: Palmtree, employeeOnly: true },
      { label: 'My payslips', path: '/me/payslips', icon: Wallet, employeeOnly: true },
    ] },
  { title: 'Approvals', icon: ClipboardCheck, section: 'Main', direct: true, tone: 'amber',
    // reporting managers (my-profile reporting_manager.is_reporting_manager) and anyone who can approve something
    items: [{ label: 'Approvals', path: '/approvals', icon: ClipboardCheck, manager: true, anyOf: APPROVER_CODES }] },
  { title: 'Team approvals', icon: ListChecks, section: 'Main', direct: true, tone: 'green',
    items: [{ label: 'Team approvals', path: '/team-approvals', icon: ListChecks, manager: true,
      anyOf: ['leave.approve', 'attendance.approve_correction', 'gatepass.approve', 'worklog.approve', 'exit.approve'] }] },
  { title: 'My team', icon: UsersRound, section: 'Main', direct: true, tone: 'teal',
    items: [{ label: 'My team', path: '/my-team', icon: UsersRound, managerOnly: true }] },
  { title: 'Reports', icon: BarChart3, section: 'Main', direct: true, tone: 'violet',
    items: [{ label: 'Reports', path: '/reports', icon: BarChart3 }] }, // hidden by the sidebar when the user has no reports
  { title: 'Announcements', icon: Megaphone, section: 'Main', direct: true, tone: 'rose',
    items: [{ label: 'Announcements', path: '/announcements', icon: Megaphone }] },

  // ---- PEOPLE
  {
    title: 'Employees', icon: Users, section: 'People', tone: 'blue',
    items: [
      { label: 'All employees', path: '/employees', icon: Users, anyOf: ['employee.view_all', 'employee.view_team', 'employee.update'] },
      { label: 'Team structure', path: '/employees/team-structure', icon: Network },
      { label: 'Probation', path: '/employees/probation', icon: Hourglass, anyOf: ['employee.view_all', 'employee.view_team'] },
      { label: 'Ending soon', path: '/employees/ending-soon', icon: CalendarClock, scope: ['employee.view_all', 'employee.view_team'], anyOf: ['employee.update', 'employee.view_all', 'employee.view_team'] },
      { label: 'Expiring documents', path: '/employees/documents', icon: FileWarning, scope: ['employee.view_all', 'employee.view_team'], anyOf: ['employee.update', 'employee.view_all', 'employee.view_team'] },
      { label: 'Profile corrections', path: '/employees/change-requests', icon: UserPen, scope: ['employee.view_all', 'employee.view_team'], anyOf: ['employee.update', 'employee.approve_change', 'employee.approve_change_final'] },
      { label: 'Exits', path: '/exits', icon: UserMinus, anyOf: ['exit.approve', 'exit.approve_final', 'exit.manage', 'fnf.manage', 'fnf.approve'] },
      { divider: 'Settings', label: 'Exit settings', path: '/exits/settings', icon: UserMinus, anyOf: ['exit.manage'] },
    ],
  },
  {
    title: 'Recruitment', icon: UserPlus, section: 'People', tone: 'teal',
    items: [
      { label: 'Overview', path: '/recruitment', icon: UserPlus, anyOf: APPLICANT },
      { label: 'Job openings', path: '/recruitment/openings', icon: Briefcase, anyOf: APPLICANT },
      { label: 'Applicants', path: '/recruitment/applicants', icon: Contact, anyOf: APPLICANT },
      { label: 'Referral rewards', path: '/recruitment/referrals', icon: Gift, anyOf: ['applicant.view', 'applicant.update'] },
      { divider: 'Settings', label: 'Recruitment settings', path: '/recruitment/criteria', icon: ListChecks, anyOf: ['applicant.update'] },
    ],
  },
  {
    title: 'Performance', icon: Target, section: 'People', tone: 'violet',
    items: [
      { label: 'Reviews', path: '/performance', icon: Target, anyOf: ['performance.manage', 'performance.view_all', 'performance.review_team'] },
      { label: 'Team reviews', path: '/performance/team', icon: UsersRound, manager: true, anyOf: ['performance.review_team', 'performance.manage'] },
      { label: 'Cycles', path: '/performance/cycles', icon: CalendarRange, anyOf: ['performance.manage', 'performance.view_all', 'performance.review_team'] },
      { label: 'Report', path: '/performance/report', icon: BarChart3, anyOf: ['performance.manage', 'performance.view_all', 'performance.review_team'] },
      { divider: 'Settings', label: 'Performance settings', path: '/performance/settings', icon: Settings2, anyOf: ['performance.manage'] },
    ],
  },
  {
    title: 'Engagement', icon: Smile, section: 'People', tone: 'rose',
    items: [
      { label: 'Surveys and polls', path: '/engagement', icon: ClipboardList, anyOf: ['engagement.manage'] },
      { label: 'Recognition', path: '/engagement/recognition', icon: Heart, anyOf: ['engagement.manage'] },
      { divider: 'Settings', label: 'Engagement settings', path: '/engagement/settings', icon: Settings2, anyOf: ['engagement.manage'] },
    ],
  },
  {
    title: 'Attendance', icon: CalendarCheck, section: 'People', tone: 'green',
    items: [
      { label: 'Daily attendance', path: '/attendance', icon: CalendarCheck, anyOf: ['attendance.view_all', 'attendance.view_team'] },
      { label: 'Mark attendance', path: '/attendance/manual', icon: CalendarCheck, anyOf: ['attendance.correct'] },
      { label: 'Import from device', path: '/attendance/import', icon: FileUp, anyOf: ['attendance.correct'] },
      { label: 'Corrections', path: '/attendance/corrections', icon: FileClock, scope: ['attendance.view_all', 'attendance.view_team'], anyOf: ['attendance.view_all', 'attendance.view_team', 'attendance.approve_correction'] },
      { label: 'Shift swaps', path: '/attendance/shift-swaps', icon: Repeat, anyOf: ['attendance.view_self', 'attendance.view_team', 'attendance.view_all'] },
      { label: 'Shift assignments', path: '/shift-assignments', icon: CalendarRange, anyOf: ['settings.manage'] },
      { label: 'Weekly offs', path: '/weekly-offs', icon: CalendarOff, anyOf: ['calendar.manage', 'settings.manage', 'attendance.view_all', 'attendance.view_team'] },
      { divider: 'Settings', label: 'Shifts', path: '/shifts', icon: Clock, anyOf: ['settings.manage'] },
      { divider: 'Settings', label: 'Attendance settings', path: '/attendance-settings', icon: Settings2, anyOf: ['settings.manage'] },
      { divider: 'Settings', label: 'Attendance devices', path: '/attendance-devices', icon: TabletSmartphone, anyOf: ['attendance.device_manage'] },
      { divider: 'Settings', label: 'Face index', path: '/attendance/face-index', icon: ScanFace, anyOf: ['settings.manage', 'attendance.correct'] },
    ],
  },
  {
    title: 'Leave', icon: Palmtree, section: 'People', tone: 'teal',
    items: [
      { label: 'Leave applications', path: '/leave/applications', icon: Palmtree, scope: ['leave.view_all', 'leave.view_team'], anyOf: ['leave.view_all', 'leave.view_team', 'leave.approve'] },
      { label: 'Leave balances', path: '/leave/balances', icon: Wallet, anyOf: ['leave.view_all', 'leave.view_team', 'settings.manage'] },
      { label: 'Leave history', path: '/leave/history', icon: ScrollText, anyOf: ['leave.view_all', 'settings.manage'] },
      { label: 'Comp-off requests', path: '/leave/comp-off', icon: Gift, scope: ['leave.view_all', 'leave.view_team'], anyOf: ['leave.view_all', 'leave.view_team', 'leave.approve', 'leave.approve_final'] },
      { label: 'Optional holidays', path: '/leave/optional-holidays', icon: Sparkles, scope: ['leave.view_all', 'leave.view_team'], anyOf: ['leave.view_all', 'leave.view_team', 'leave.approve', 'leave.approve_final'] },
      { label: 'Holidays', path: '/holidays', icon: PartyPopper },
      { label: 'My calendar', path: '/my-calendar', icon: CalendarDays, employeeOnly: true },
      { divider: 'Settings', label: 'Leave types', path: '/leave/types', icon: BadgeCheck, anyOf: ['settings.manage'] },
    ],
  },
  { title: 'Work diary', icon: FileClock, section: 'People', tone: 'violet',
    items: [
      { label: 'Work entries', path: '/worklog', icon: FileClock },
      { divider: 'Settings', label: 'Work diary settings', path: '/worklog/settings', icon: Settings2, anyOf: ['worklog.manage'] },
    ] },

  // ---- FINANCE
  {
    title: 'Payroll', icon: IndianRupee, section: 'Finance', tone: 'green',
    items: [
      { label: 'Overview', path: '/payroll', icon: IndianRupee, anyOf: PAYROLL_VIEW },
      { label: 'Pay runs', path: '/payroll/runs', icon: Play, anyOf: PAYROLL_VIEW.slice(0, 3) },
      { label: 'Payments', path: '/payroll/payments', icon: Banknote, anyOf: PAYROLL_VIEW.slice(0, 3) },
      { label: 'Payout history', path: '/payouts/history', icon: ScrollText, anyOf: [...new Set(Object.values(PAYOUT_SOURCE_PERMISSIONS))] },
      { label: 'Salary assignments', path: '/payroll/assignments', icon: UserCog, anyOf: ['salary.assign', 'payroll.view_all'] },
      { label: 'Salary structures', path: '/payroll/structures', icon: Layers, anyOf: ['salary.assign', 'payroll.generate'] },
      { label: 'Arrears', path: '/payroll/arrears', icon: History, anyOf: ['payroll.view_all', 'payroll.generate', 'payroll.finalize'] },
      { label: 'One-time lines', path: '/payroll/one-time', icon: ListPlus, anyOf: ['payroll.view_all', 'payroll.generate', 'payroll.finalize'] },
      { label: 'Loans & advances', path: '/payroll/loans', icon: HandCoins, anyOf: ['loan.view_all', 'loan.approve', 'loan.approve_final', 'loan.manage'] },
      { label: 'Bonus', path: '/payroll/bonus', icon: PiggyBank, anyOf: ['bonus.view_all', 'bonus.approve', 'bonus.approve_final', 'bonus.manage'] },
      { label: 'Salary calculator', path: '/payroll/calculator', icon: Calculator, anyOf: ['salary.assign', 'payroll.generate'] },
      { divider: 'Settings', label: 'Payroll settings', path: '/payroll/settings', icon: SlidersHorizontal, anyOf: ['settings.manage', 'payroll.generate'] },
      { divider: 'Settings', label: 'Loan policies', path: '/payroll/loans/policies', icon: SlidersHorizontal, anyOf: ['loan.manage'] },
      { divider: 'Settings', label: 'Statutory rates', path: '/payroll/statutory-rates', icon: Landmark, anyOf: ['payroll.view_all', 'payroll.generate', 'payroll.finalize', 'settings.manage'] },
      { divider: 'Settings', label: 'Payout provider', path: '/settings/payout-providers', icon: Banknote, anyOf: ['disbursement.configure'] },
    ],
  },
  {
    title: 'Income tax', icon: FileText, section: 'Finance', tone: 'amber',
    items: [
      { label: 'Tax declarations', path: '/tax', icon: FileText, anyOf: ['tax.manage', 'tax.review_proofs'] },
      { label: 'Form 138 (TDS return)', path: '/tax/form-138', icon: FileSpreadsheet, anyOf: ['tax.manage'] },
      { label: 'Challans & statements', path: '/tax/challans', icon: FileText, anyOf: ['tax.manage'] },
      { divider: 'Settings', label: 'Income tax settings', path: '/tax/settings', icon: Percent, anyOf: ['tax.manage'] },
    ],
  },
  {
    title: 'Expenses', icon: Receipt, section: 'Finance', tone: 'rose',
    items: [
      { label: 'Reimbursements', path: '/expenses/reimbursements', icon: HandCoins, anyOf: ['reimbursement.review', 'reimbursement.pay'] },
      { label: 'Company expenses', path: '/expenses', icon: Receipt, anyOf: ['expense.manage'] },
      { label: 'Recurring expenses', path: '/expenses/recurring', icon: Repeat, anyOf: ['expense.manage'] },
      { label: 'Vendors', path: '/vendors', icon: Truck, anyOf: ['vendor.manage', 'expense.manage'] },
    ],
  },

  // ---- WORK
  {
    title: 'Projects', icon: Briefcase, section: 'Work', tone: 'blue',
    items: [
      { label: 'Projects', path: '/projects', icon: Briefcase }, // admins see all projects, everyone else sees their own
      { label: 'Tasks', path: '/projects/tasks', icon: ListChecks }, // project heads use it too; the server decides
      { label: 'Team allocation', path: '/projects/team', icon: UsersRound, anyOf: ['project.manage'] },
      { label: 'Project chat', path: '/project-chat', icon: MessagesSquare },
    ],
  },
  {
    title: 'Clients & billing', icon: Building, section: 'Work', tone: 'violet',
    items: [
      { label: 'Clients', path: '/clients', icon: Building, anyOf: ['client.manage'] },
      { label: 'Project payments', path: '/payments', icon: IndianRupee, anyOf: ['payment.manage'] },
      { label: 'Invoices and reminders', path: '/payments/invoices', icon: FileText, anyOf: ['payment.manage'] },
      { divider: 'Settings', label: 'Payment settings', path: '/payments/settings', icon: Settings2, anyOf: ['payment.manage'] },
    ],
  },

  // ---- OFFICE
  {
    title: 'Helpdesk', icon: LifeBuoy, section: 'Office', tone: 'teal',
    items: [
      { label: 'Helpdesk queue', path: '/helpdesk/queue', icon: Inbox, anyOf: ['ticket.manage', 'ticket.handle'] },
      { label: 'My tickets', path: '/helpdesk/my', icon: LifeBuoy, employeeOnly: true },
      { divider: 'Settings', label: 'Ticket categories', path: '/helpdesk/categories', icon: Tags, anyOf: ['ticket.manage'] },
    ],
  },
  {
    title: 'Assets', icon: Laptop, section: 'Office', tone: 'slate',
    items: [
      { label: 'Asset register', path: '/assets', icon: Laptop, anyOf: ['asset.view', 'asset.manage'] },
      { label: 'My assets', path: '/my-assets', icon: Laptop, employeeOnly: true },
      { divider: 'Settings', label: 'Asset categories', path: '/assets/categories', icon: Boxes, anyOf: ['asset.manage'] },
    ],
  },
  {
    title: 'Front desk', icon: DoorOpen, section: 'Office', tone: 'amber',
    items: [
      { label: 'Visitors', path: '/visitors', icon: DoorOpen, anyOf: ['visitor.manage'] },
      { label: 'My visitors', path: '/my-visitors', icon: UserCheck, employeeOnly: true },
      { label: 'Gate passes', path: '/gatepass', icon: LogOut, anyOf: ['gatepass.view_all', 'gatepass.view_team', 'gatepass.approve', 'gatepass.approve_final', 'gatepass.issue'] },
      { label: 'Gate pass desk', path: '/gatepass/desk', icon: DoorClosed, anyOf: ['gatepass.desk'] },
      { divider: 'Settings', label: 'Gate pass settings', path: '/gatepass/settings', icon: Settings2, anyOf: ['gatepass.manage'] },
    ],
  },

  // ---- ADMINISTRATION: company-wide setup. Module settings are in the settings hub (config/settingsHub.ts).
  {
    title: 'Organization', icon: Building2, section: 'Administration', tone: 'slate',
    items: [
      { label: 'Company details', path: '/organization', icon: Building2, navAnyOf: ['org.manage', 'settings.manage', 'access.manage', 'calendar.manage'] }, // everyone may read it (header button); listed in the sidebar for admins
      { label: 'Plan & billing', path: '/settings/plan', icon: CreditCard, anyOf: ['settings.manage'] },
      { label: 'Storage', path: '/settings/storage', icon: HardDrive, anyOf: ['settings.manage'] },
      { label: 'Security & 2FA', path: '/settings/security', icon: ShieldCheck, anyOf: ['settings.manage'] },
      { label: 'All organizations', path: '/organizations', icon: Building },
      { label: 'Branches', path: '/branches', icon: GitBranch, anyOf: ['org.manage'] },
      { label: 'Departments', path: '/departments', icon: Network, anyOf: ['org.manage'] },
      { label: 'Designations', path: '/designations', icon: BadgeCheck, anyOf: ['org.manage'] },
    ],
  },
  { title: 'Access roles', icon: ShieldCheck, section: 'Administration', direct: true, tone: 'slate',
    items: [{ label: 'Access roles', path: '/access-roles', icon: ShieldCheck, anyOf: ['access.manage'] }] },
  { title: 'Audit log', icon: ShieldEllipsis, section: 'Administration', direct: true, tone: 'slate',
    items: [{ label: 'Audit log', path: '/audit-log', icon: ShieldEllipsis, anyOf: ['audit.view'] }] },
  { title: 'Import history', icon: FileSpreadsheet, section: 'Administration', direct: true, tone: 'slate',
    items: [{ label: 'Import history', path: '/imports', icon: FileSpreadsheet, anyOf: ['employee.update', 'settings.manage', 'salary.assign'] }] },
  { title: 'Approval workflows', icon: Workflow, section: 'Administration', direct: true, tone: 'slate',
    items: [{ label: 'Approval workflows', path: '/approvals/workflows', icon: Workflow, anyOf: ['settings.manage'] }] },
  {
    title: 'Workspace shortcuts', icon: Building2, section: 'Workspace', hidden: true,
    items: [
      { label: 'Notifications', path: '/notifications', icon: Bell },
    ],
  },
  {
    title: 'Account', icon: UserCircle, section: 'Admin', hidden: true,
    items: [
      { label: 'My profile', path: '/profile', icon: UserCircle },
      { label: 'Change password', path: '/change-password', icon: KeyRound },
      { label: 'My security & 2FA', path: '/security', icon: ShieldCheck },
      { label: 'Appearance', path: '/appearance', icon: Palette },
      { label: 'Design patterns', path: '/patterns', icon: Shapes, devOnly: true },
    ],
  },
];

/** Extra routes that are not in the menu but need a permission. */
export const ROUTE_PERMISSIONS: { prefix: string; anyOf: string[] }[] = [
  { prefix: '/engagement/surveys/', anyOf: ['engagement.manage'] },
  { prefix: '/performance/reviews/', anyOf: ['performance.manage', 'performance.view_all', 'performance.review_team'] },
  { prefix: '/employees/new', anyOf: ['employee.update'] },
  { prefix: '/reports', anyOf: [] }, // the report page checks reports/list/ itself
  { prefix: '/helpdesk/tickets', anyOf: [] }, // any signed-in person: the server decides which tickets they may open
  { prefix: '/payroll/runs/new', anyOf: ['payroll.generate'] },
  { prefix: '/tax/employees/', anyOf: ['tax.manage', 'tax.review_proofs'] },
  { prefix: '/exits/settings', anyOf: ['exit.manage'] },
  { prefix: '/payroll/loans/policies', anyOf: ['loan.manage'] },
  { prefix: '/payroll/loans/', anyOf: ['loan.view_all', 'loan.approve', 'loan.approve_final', 'loan.manage'] },
  { prefix: '/payroll/bonus/', anyOf: ['bonus.view_all', 'bonus.approve', 'bonus.approve_final', 'bonus.manage'] },
  { prefix: '/exits/', anyOf: ['exit.approve', 'exit.approve_final', 'exit.manage', 'fnf.manage', 'fnf.approve'] },
  { prefix: '/recruitment/applicants/new', anyOf: ['applicant.create'] },
];
