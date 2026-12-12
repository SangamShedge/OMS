/** Questions admins ask most, answered in plain words. Shown on the "Need help?" page. Edit freely. */
export interface Faq { q: string; a: string; link?: { to: string; label: string } }
export interface FaqTopic { id: string; title: string; tone: 'blue' | 'green' | 'teal' | 'violet' | 'amber' | 'rose' | 'slate'; items: Faq[] }

export const FAQ: FaqTopic[] = [
  { id: 'start', title: 'Getting started', tone: 'blue', items: [
    { q: 'What should I set up first?', a: 'Follow the “Get started” list on the Dashboard. In short: fill in Organization details and the office location on the map, add branches, departments and designations, create shifts and leave types, then add employees. Payroll comes last: salary components, a salary structure, then salary assignments.', link: { to: '/dashboard', label: 'Open Dashboard' } },
    { q: 'How do I add an employee and let them use the app?', a: 'Go to Employees and press “Add employee”. After saving, open their profile and choose More > Create login. They sign in to the employee app with that login.', link: { to: '/employees', label: 'Open Employees' } },
    { q: 'How do I switch to another company?', a: 'If you belong to more than one organization, use the organization switch in the top bar. Everything you see then belongs to that organization.' },
  ] },
  { id: 'people', title: 'People and access', tone: 'teal', items: [
    { q: 'How do I give someone admin rights?', a: 'Open Access roles, create a role (or duplicate one) and tick what it may do. Then set that role in the “Access role” field on the employee’s profile. Changes apply the next time they open a page.', link: { to: '/access-roles', label: 'Open Access roles' } },
    { q: 'Who approves leave and other requests?', a: 'If “Reporting managers approve their team” is on, the person in “Reports to” approves the first step. Otherwise people whose access role has the approve permission do it. With two approvers, HR (the final approver role) does the second step.', link: { to: '/approvals/workflows', label: 'Open Approval workflows' } },
    { q: 'What is maker-checker?', a: 'For money (payroll finalisation and payouts) one person prepares the action and a different person approves it. It stops one person from paying out alone. You can turn it on per flow in Approval workflows.' },
    { q: 'How do I handle a resignation?', a: 'Open the employee and choose More > Start exit (or use Employees > Exits). After approval, work through the handover checklist, calculate the full & final settlement, approve it and pay it. Then complete the exit.', link: { to: '/exits', label: 'Open Exits' } },
  ] },
  { id: 'attendance', title: 'Attendance and leave', tone: 'green', items: [
    { q: 'An employee forgot to check out. What now?', a: 'The day stays “Incomplete” until it is fixed. The employee can ask for a correction from the app, or you can approve one under Attendance > Corrections. Nothing is guessed for them.', link: { to: '/attendance/corrections', label: 'Open Corrections' } },
    { q: 'Why did a day turn into a half day?', a: 'A day becomes a half day when worked time is below the half-day hours, or when someone was late or left early by more than the limits in Attendance settings.', link: { to: '/attendance-settings', label: 'Open Attendance settings' } },
    { q: 'What is the difference between a paid and an unpaid break?', a: 'A paid break counts as working time. An unpaid break is taken off worked hours only when “Deduct unpaid breaks” is on in Attendance settings. Salary only changes if that makes a day a half day.' },
    { q: 'How are leave balances given each year?', a: 'Set the yearly days on each leave type, then press “Initialize year” on Leave balances. Unused days carry forward where the leave type allows it.', link: { to: '/leave/balances', label: 'Open Leave balances' } },
  ] },
  { id: 'payroll', title: 'Payroll and payments', tone: 'amber', items: [
    { q: 'How do I run payroll for a month?', a: 'Payroll > Pay runs > Start a pay run, pick the period and press Generate. Check anything flagged (often missing attendance), then Finalize. Employees are notified and can download payslips. Finally pay them, directly or by recording a manual payment.', link: { to: '/payroll/runs', label: 'Open Pay runs' } },
    { q: 'Why was someone skipped in the pay run?', a: 'Usually because they have no salary assignment for that month. Assign one under Payroll > Salary assignments, then press Regenerate.', link: { to: '/payroll/assignments', label: 'Open Salary assignments' } },
    { q: '“Pay directly” or “Record manual payment”?', a: 'Pay directly sends the money through your payout provider and only shows for payment types where direct pay is switched on. Record manual payment is for money you paid outside the app (bank, cheque, cash) and is always there.', link: { to: '/settings/payout-providers', label: 'Open Payout provider' } },
    { q: 'How is TDS (income tax) handled?', a: 'In Income tax settings choose whether TDS is typed on each payslip or worked out automatically from employees’ declarations. Form 138 gives the quarterly figures for the TDS return.', link: { to: '/tax/settings', label: 'Open Income tax settings' } },
  ] },
  { id: 'account', title: 'Your account', tone: 'violet', items: [
    { q: 'How do I change my password?', a: 'Open the menu under your name in the top-right corner and choose Change password. If you forgot it, use “Forgot password” on the sign-in page.', link: { to: '/change-password', label: 'Change password' } },
    { q: 'I don’t see a page a colleague can see.', a: 'Pages appear according to your access role. Ask your organization owner to add the permission to your role in Access roles.' },
  ] },
];
