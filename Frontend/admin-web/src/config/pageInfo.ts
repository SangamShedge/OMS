/**
 * "What is this page and how does it work?" — shown behind the (i) next to a page title. Keyed by route. Plain words; edit freely.
 */
export const PAGE_INFO: Record<string, string> = {
  '/attendance': 'Day-by-day attendance of the people you can see. A day is worked out from punches, the shift, breaks and the attendance settings.',
  '/attendance/corrections': 'Requests to fix a day (a missed punch or a whole missed day). Approving one recalculates that day.',
  '/shifts': 'Working hours templates: start and end time, breaks and grace. Assign them to people under Shift assignments.',
  '/shift-assignments': 'Which shift each person works, and from which date. A new assignment closes the previous one; history stays.',
  '/weekly-offs': 'The days off each week for the whole company, a branch, or one person. Attendance and leave use these to count working days.',
  '/attendance-settings': 'Rules that turn punches into a day: grace time, half-day and absent limits, overtime, photo and location checks.',
  '/leave/types': 'The kinds of leave you offer, how many days a year each gives, and who they apply to.',
  '/leave/balances': 'Days given, used, waiting and left for each person and leave type. Start a new year with “Initialize year”.',
  '/leave/applications': 'Leave requests of the people you can see. Approve or reject inline; the balance updates straight away.',
  '/payroll/runs': 'A pay run calculates salary for one period from attendance, leave and salary assignments. Generate, check the flagged rows, then finalize. Finalized months produce payslips.',
  '/payroll/structures': 'Salary structures split a monthly gross into components (basic, HRA, allowances) and decide which statutory deductions apply.',
  '/payroll/assignments': 'The salary each person is paid: a structure and an amount, from a date. A revision closes the old one and starts a new one.',
  '/payroll/arrears': 'Money owed for an earlier period (for example a back-dated raise). Arrears are added to the next pay run.',
  '/payroll/one-time': 'One-off earnings or deductions for a single month: a bonus, a recovery, a referral reward. They are picked up by the next pay run.',
  '/payroll/statutory-rates': 'PF, ESI, professional tax and LWF rates used in payroll. They come from the platform; you see the ones that apply to you.',
  '/payroll/settings': 'How payroll counts days and pays: cycle start, salary basis, deductions for absences, overtime, off-day work and payslip style.',
  '/payroll/loans': 'Loans and salary advances: requests, approvals, payout and the monthly recovery taken from salary.',
  '/payroll/bonus': 'Bonus plans, what each person has earned, and bonus payouts.',
  '/access-roles': 'An access role is a set of permissions. Give a role to an employee to let them manage more than their own data.',
  '/approvals/workflows': 'Who approves what, and whether a request needs one or two approvals.',
};
