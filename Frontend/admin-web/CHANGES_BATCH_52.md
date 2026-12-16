# Batch 52 in the admin panel (Dec 17, 2026)

Backend: OMS-TEST-BACKEND (batch 52). Built on the repo version of Dec 17 (commit 7c99fcf); nothing else changed.

## Lists capped at 500 rows
Without `page` these lists answer as before, but never with more than 500 rows; then `pagination.truncated` is true.
New `components/CapNote.tsx` shows nothing normally and, when the cap is hit, a warning above the list:
"Showing the first 500 of N <things>. <how to narrow it>". Added to:
- Attendance corrections, Shift assignments
- Payroll runs, Payments, Salary assignments, Employee > Salary tab (payroll records)
- Leave balances, Leave transactions, Employee > Leave tab (balances)
- Applicants
- Projects, Tasks, Team allocation, Clients, Vendors, Project payments
- Announcements
(Social media publications is not in this panel.)

## PT slabs by gender
Statutory rates > Professional tax slabs: new "Applies to" column (Everyone / Men / Women), and a short note when a
state has separate slabs for men and women. `models/payroll.ts` pt_slabs + `gender`.

## Nothing to build
New companies now start with a shift, leave types and categories; the screens just show them.

Checked: tsc clean; browser check against the batch 52 backend with the cap set low (Clients note) and
gendered PT slabs.
