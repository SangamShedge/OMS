# Batch 67 (admin-web): backend batch 66, import previews, logo, queue

Backend batch 66
- Careers page settings (Recruitment > Job openings > Careers page): theme Light / Dark / Follow device, header Brand
  colour / Light, logo on a white badge, logo for dark backgrounds (upload / remove), headline, tagline, About us,
  "Why join us" (up to 6), contact email, website, LinkedIn, Instagram, show filters, show posted date, Preview button
  (works while the page is off). Asks before closing with unsaved changes.
- Job opening questions: new "Pick one option" type with 2-10 options; Number lowest / highest; Text longest answer.
- Applicants: "LinkedIn or portfolio link" on the form; detail shows the link and the privacy consent date.
- Company expenses: "Import from Excel" (template, check rows, import, result file, Undo import). Also listed in
  Import history.

Imports
- Holidays import now reads the Excel in the browser and shows every row with its problems before anything is sent
  (missing columns, bad dates, repeated dates, wrong holiday / pay type, dates already in the calendar). It was the only
  import without a preview; employees, leave balances, salaries, expenses and device attendance already had one.
  New core/xlsxRead.ts (no library).

Organization logo
- Company logos show round, the whole logo fitted inside the circle on white (Company details, edit picker, companies
  list). Avatar has a new `logo` prop.

Queue
- Mark attendance > Undo manual: last 30 days by default with quick ranges, Preview lists each day and why kept days
  stay, Undo only after a preview that found days (with a confirm), result and payroll warning shown after.
- Sidebar: "Attendance & leave" stayed faintly highlighted after the window had once been narrow (phone layout
  state survived). Fixed; the expanded sidebar also closes a hand-opened section when you move to another section.
- Unsaved changes: Modal has a `guard` prop; 71 form pop-ups now ask "Discard your changes?" when closed with ×, Esc
  or a click outside after something was changed.

## 67b
- Import from device: "See an example" on the upload step with the two file kinds (punch log, daily register), sample
  rows, tips and "Download example CSV" for each.
- Icons: every Import button shows the arrow pointing down into the tray; every Export button (employees, attendance
  register, gate passes, applicants, work log, company data export) the arrow pointing up. Plain downloads (templates,
  payslips, result files, report Excel) keep the down arrow.
- config/api.ts: live server on, ngrok commented (delivered this way from now on).

## 67c (backend batch 66b)
- Careers page settings > Page address: typed text becomes lowercase with dashes; recruitment/careers/slug-check/ is
  called 400 ms after typing stops. Shows "Available", or the reason (used by another company, word not allowed,
  wrong format) with a "Use <suggestion>" button. Save waits until the address is free.
- Careers page settings pop-up closes after a successful Save.

## 67d: bulk employee tools
- Employees list: tick boxes on active employees (plus "Select all on this page"). A bar shows the count with:
  - Change department, manager… (department, designation, branch, reporting manager or "remove manager", access role, effective date, "recorded as", note). Preview first, then Apply; result per person. Uses employees/bulk-transfer/.
  - Create logins (preview, then create) and Resend login email (confirm, then per-person result). Uses bulk-create-logins/ and bulk-resend-login/.
- Employee page › More › "Hand over their team…" and Team structure › person card › "Hand over team": pick the new manager, move everyone or only some, preview (shows waiting requests that move too), then Move. Uses employees/manager-handover/.
- New file: pages/employees/BulkTools.tsx.
