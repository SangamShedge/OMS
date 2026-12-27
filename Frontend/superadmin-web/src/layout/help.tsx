/**
 * "How it works" notes per page. PageHead shows a small help button when the current route has an entry,
 * so long explanations stay out of the page itself.
 */
export interface PageHelp { title: string; points: string[] }

export const HELP: Record<string, PageHelp> = {
  '/': { title: 'Overview', points: [
    'A quick look at the whole platform: active companies, users and the support queue.',
    'Click any number to open the full list behind it.',
    'Numbers refresh each time you open the page.',
  ] },
  '/organizations': { title: 'Organizations', points: [
    'Every company on the platform, with its owner, plan and status.',
    'Create a company here, then add or invite its owner. The owner sets up everything else in the admin app.',
    'Change Status suspends or closes a company. Suspended companies cannot sign in; their data stays and they can be reactivated.',
    'Status Requests lists owners who asked to deactivate, close or reactivate their company. Approve or reject them there.',
  ] },
  '/leads': { title: 'Leads & Requests', points: [
    'Demo and free trial requests from the public sign-up page.',
    'Requests arrive here when the sign-up mode is set to Request.',
    'Move a lead through New, Contacted and Demo Done as you follow up.',
    'Approve & Create makes the company on the plan and trial you choose. Rejecting only closes the lead.',
  ] },
  '/users': { title: 'Users', points: [
    'Every account across all companies, plus the super admins.',
    'Deactivate signs the person out everywhere and blocks sign-in until you reactivate them. Nothing is deleted.',
    'The shield button can unlock a login after too many wrong passwords, or reset 2-step sign-in when someone lost their phone.',
  ] },
  '/roles': { title: 'Roles', points: [
    'Global roles shared by every company (for example Owner, Admin, Employee).',
    'Companies build their own permissions on top of these; changing a role here affects every company.',
  ] },
  '/company-plans': { title: 'Company Plans', points: [
    'Which plan each company is on, and when it renews or the trial ends.',
    'Extend Trial adds days to a trial. Mark Paid records a payment made outside Razorpay and starts the next cycle.',
    'Overrides set a custom price or employee limit for one company without changing the plan for others.',
  ] },
  '/plans': { title: 'Plans & Pricing', points: [
    'The plans companies can choose from, with included modules and limits.',
    'Price = base price + (price per employee × active employees), charged every billing cycle.',
    'Both prices follow the billing cycle: per month, per quarter (3 months), per half-year (6 months) or per year.',
    'Hidden plans are not shown on the public pricing page but can still be assigned here.',
  ] },
  '/billing': { title: 'Billing & Revenue', points: [
    'Revenue, GST invoices, payments and refunds across every company.',
    'Invoices are created automatically at each renewal. Manual payments are for bank transfers or cash.',
    'Razorpay keys are set here; without them online payment is off.',
  ] },
  '/support': { title: 'Support', points: [
    'Tickets companies raise from their admin app.',
    'Internal notes are visible only to super admins. Replies are emailed to the company.',
    'Overdue means the first reply or the resolution is later than the target time.',
  ] },
  '/legal-data': { title: 'Legal & Data', points: [
    'Terms and Privacy versions: publishing a new version asks every user to accept it on next sign-in.',
    'Sign-ups lists companies that signed up on their own from the public page.',
    'Data exports and deletion requests come from companies under the DPDP Act. Deletion removes the company\'s personal data and cannot be undone.',
  ] },
  '/security': { title: 'Security Rules', points: [
    'Platform-wide sign-in rules, sorted by who they apply to: Super Admins, Companies, Passwords & Lockout, and Google.',
    'Your own 2-step sign-in, authenticator app and trusted devices are in My Account → Security, not here.',
    'One person\'s locked login or lost phone: Users → open the user → Security.',
    'Forgot password always starts with an email code. The security code is asked as well only when the forgot-password switch (Super Admins tab) is on and the person signs in with an authenticator app.',
    'Google sign-in only works when the backend has the Google client IDs configured.',
  ] },
  '/audit': { title: 'Audit Log', points: [
    'Who changed what, and when, in every company and on the platform.',
    'Use the filters to narrow by company, person or action. Entries cannot be edited or deleted.',
  ] },
  '/locations': { title: 'Locations', points: [
    'Country, state, district and city lists used by every app in address forms.',
    'Deactivating a location hides it from address dropdowns. Saved addresses are not changed, and you can activate it again.',
    'Post Offices maps PIN codes to areas so addresses can be filled from a PIN.',
  ] },
  '/statutory': { title: 'Statutory Rates', points: [
    'PF, ESI, PT, LWF and TDS values that payroll uses for every company.',
    'Each rate has a start date. Adding a new rate closes the old one the day before, so past payroll stays correct.',
  ] },
  '/tax-rules': { title: 'Tax Rules', points: [
    'Income tax slabs, rebates and deductions per tax year and regime (old / new).',
    'Payroll picks the rule for the tax year of the salary month.',
  ] },
  '/health': { title: 'Platform Health', points: [
    'Server, database, background jobs and email status.',
    'A red check means that part needs attention; open it for details.',
  ] },
  '/backups': { title: 'Backups', points: [
    'Full database snapshots. Automatic backups run on the schedule in settings; you can also take one now.',
    'Download saves the file to your computer. Restore replaces the whole database with that backup and cannot be undone, so take a fresh backup first.',
    'Old automatic backups are removed by Storage cleanup (keep last N).',
  ] },
  '/storage': { title: 'Storage', points: [
    'How much file space each company and file type uses. Run a scan to refresh the numbers.',
    'Cleanup deletes only old files of safe types (selfies, chat files, visitor photos, closed ticket files and so on). The records stay; only the file goes.',
    'Employee, project, client, payment, expense and tax documents are protected and never deleted.',
    'Clean Now needs at least 7 days, so files that were just uploaded are never removed. Pick a company to clean only that company.',
  ] },
  '/app-versions': { title: 'App Versions', points: [
    'Each mobile app (employee, admin, kiosk on Android and iOS) checks its version on start.',
    'Below the latest version: an "Update available" dialog the person can skip.',
    'Below the minimum version: a blocking screen with only an Update button, and every API refuses until they update.',
    'Turn checking off for an app to never prompt it. Web panels are never blocked. Changes apply within 5 minutes.',
  ] },
  '/setup': { title: 'Platform Setup', points: [
    'Loads shared data every company needs (modules, default roles and similar).',
    'Safe to run again after each deploy: it only adds what is missing and never deletes or changes data.',
  ] },
  '/notifications': { title: 'Notifications', points: [
    'Alerts for super admins, such as new tickets and sign-up requests.',
    'Email alerts can be turned on or off under Support → Settings.',
  ] },
  '/account/security': { title: 'My Security', points: [
    'Only your own sign-in. Platform-wide rules are in Security Rules.',
    '2-step sign-in asks for a code after your password. Use an authenticator app, or email if allowed.',
    'Recovery codes let you sign in if you lose your phone. Each one works once; keep them somewhere safe.',
    'Trusted devices skip the code for a while. Forget a device if you lost it or used a shared computer.',
  ] },
  '/account': { title: 'My Account', points: [
    'Your name, photo, email and the companies you belong to.',
    'Password, 2-step sign-in, authenticator app and Google are on the Security tab.',
  ] },
};

export function helpFor(path: string): PageHelp | undefined {
  if (HELP[path]) return HELP[path];
  const key = Object.keys(HELP).filter((k) => k !== '/' && path.startsWith(k)).sort((a, b) => b.length - a.length)[0];
  return key ? HELP[key] : undefined;
}
