/**
 * Settings hub (/settings): every setup page in one place, grouped by area.
 * Change the hub HERE. Each entry points at a page that is already in MENU (config/menu.ts), and uses that menu
 * entry's permission, so a card only shows when the person can open the page.
 * Module settings listed here are taken out of the sidebar module groups (the sidebar shows one "Settings" link
 * instead); Administration pages stay in the sidebar too. The sidebar search still finds them all.
 */
export interface HubEntry {
  path: string;
  /** one line under the title */
  text: string;
  /** extra words the hub search should match */
  keywords?: string;
}
export interface HubArea {
  title: string;
  /** the account area is personal: shown to everybody, not counted when deciding whether to show the sidebar link */
  personal?: boolean;
  tone: 'blue' | 'green' | 'teal' | 'violet' | 'amber' | 'rose' | 'slate';
  entries: HubEntry[];
}

export const SETTINGS_HUB: HubArea[] = [
  {
    title: 'Company', tone: 'blue', entries: [
      { path: '/organization', text: 'Name, logo, address, GST, PAN and office location.', keywords: 'logo gst pan cin address profile' },
      { path: '/settings/plan', text: 'Subscription plan, modules, limits, and upgrade requests.', keywords: 'plan billing subscription trial upgrade' },
      { path: '/settings/storage', text: 'File storage usage, breakdown by type, and largest files.', keywords: 'storage quota files disk' },
      { path: '/organizations', text: 'Every organization you can open, and switching between them.', keywords: 'switch company' },
      { path: '/branches', text: 'Office branches and their locations.', keywords: 'office location' },
      { path: '/departments', text: 'Departments that employees belong to.' },
      { path: '/designations', text: 'Job titles used on employee records.', keywords: 'job title role' },
    ],
  },
  {
    title: 'Security and access', tone: 'slate', entries: [
      { path: '/settings/security', text: 'Two-factor authentication (2FA), password rules, account lockout, and idle timeouts.', keywords: '2fa otp security password lockout timeout' },
      { path: '/access-roles', text: 'Roles and what each role can see and do.', keywords: 'permission role rights' },
      { path: '/approvals/workflows', text: 'How many approval levels each request type needs.', keywords: 'approval levels workflow' },
      { path: '/imports', text: 'Bring in employees, leave balances and salaries from Excel; see past imports.', keywords: 'import excel csv upload bulk' },
      { path: '/audit-log', text: 'Who changed what, and when.', keywords: 'history log changes' },
    ],
  },
  {
    title: 'Attendance and shifts', tone: 'green', entries: [
      { path: '/attendance-settings', text: 'Selfie, location, grace time, half day, overtime, comp off and shift swaps.', keywords: 'grace late selfie gps radius overtime comp off swap absent' },
      { path: '/shifts', text: 'Shift timings and who works which shift.', keywords: 'timing roster' },
      { path: '/attendance-devices', text: 'Kiosk tablets and devices used to punch in.', keywords: 'kiosk tablet biometric' },
      { path: '/attendance/face-index', text: 'Who the face-only kiosk can recognise; build face signatures.', keywords: 'face recognition kiosk photo biometric index' },
    ],
  },
  {
    title: 'Leave and work diary', tone: 'teal', entries: [
      { path: '/leave/types', text: 'Leave types, days per year, carry forward and how far back people can apply.', keywords: 'quota carry forward backdate casual sick' },
      { path: '/worklog/settings', text: 'Work diary rules and work categories.', keywords: 'worklog timesheet category' },
    ],
  },
  {
    title: 'Payroll and tax', tone: 'amber', entries: [
      { path: '/payroll/settings', text: 'Pay cycle and pay day, deductions, overtime, payslip style, CTC, PF, ESI, PT and LWF.', keywords: 'pay day cycle ctc overtime late deduction pf esi pt lwf tan statutory payslip' },
      { path: '/payroll/statutory-rates', text: 'Current PF, ESI and Professional Tax rates.', keywords: 'pf esi pt rates' },
      { path: '/payroll/loans/policies', text: 'Who can take a loan, how much and over how many instalments.', keywords: 'loan advance emi instalment' },
      { path: '/settings/payout-providers', text: 'The bank or payout service used to pay salaries.', keywords: 'bank payout razorpay disbursement' },
      { path: '/tax/settings', text: 'How TDS is worked out, and the regime, declaration and proof windows.', keywords: 'tds income tax regime declaration proof' },
    ],
  },
  {
    title: 'People programmes', tone: 'rose', entries: [
      { path: '/recruitment/criteria', text: 'Rejection emails and what interviewers rate on every scorecard.', keywords: 'interview scorecard criteria reject email candidate' },
      { path: '/performance/settings', text: 'Task ratings and how the review score is weighed.', keywords: 'performance review appraisal rating weights' },
      { path: '/engagement/settings', text: 'Anonymous surveys and peer recognition.', keywords: 'survey recognition kudos engagement' },
    ],
  },
  {
    title: 'Exits', tone: 'rose', entries: [
      { path: '/exits/settings', text: 'Notice period, gratuity, pay for unused leave and the exit checklist.', keywords: 'resignation notice gratuity fnf checklist encashment' },
    ],
  },
  {
    title: 'Clients and payments', tone: 'violet', entries: [
      { path: '/payments/settings', text: 'Automatic payment reminder emails to clients, and the reminder log.', keywords: 'payment reminder client email overdue due invoice dunning' },
    ],
  },
  {
    title: 'Office', tone: 'violet', entries: [
      { path: '/gatepass/settings', text: 'Gate pass approvals, limits and exit tracking.', keywords: 'gate pass' },
      { path: '/helpdesk/categories', text: 'Ticket categories and who handles them.', keywords: 'helpdesk ticket' },
      { path: '/assets/categories', text: 'Asset categories such as laptops and phones.', keywords: 'asset laptop' },
    ],
  },
  {
    title: 'Your account', personal: true, tone: 'slate', entries: [
      { path: '/profile', text: 'Your name, photo and contact details.', keywords: 'photo' },
      { path: '/change-password', text: 'Change your sign-in password.', keywords: 'password' },
      { path: '/security', text: '2FA codes, authenticator app, recovery codes, Google and trusted devices.', keywords: '2fa otp two factor authenticator google recovery device security' },
      { path: '/appearance', text: 'Theme, sidebar colour and the colour line.', keywords: 'theme dark colour sidebar' },
    ],
  },
];

/** Every page path the hub covers (company and module settings, not the personal ones). */
export const HUB_PATHS = new Set(SETTINGS_HUB.filter((a) => !a.personal).flatMap((a) => a.entries.map((e) => e.path)));
