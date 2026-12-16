# Batch 51 in the admin panel (Dec 15, 2026)

Built on your updated version; your design and your own changes are untouched. Coverage: 417/417 admin endpoints wired.

## Employees
- Create/edit form: "Old staff number (optional)" (max 30, unique; the server's duplicate message shows on the field;
  emptying it on edit clears it). No employee code field (codes are automatic).
- List: "Old staff no." column when any employee has one; search hint mentions old staff numbers.
- Employee page (Overview): **Login** box: username, login email sent, temporary password still in use or set,
  last sign-in; "Resend login email" (employee.create_user, confirm first) -> POST employees/resend-login/.
- Old staff number also shown in the Job section.
- End date before joining date and VPF outside 0-88 on create now come back from the server and show on the fields.

## Imports (new)  -> /imports/*
- One flow for every kind (`pages/imports/ImportDialog.tsx`): 1 template download + file (+ "Create logins and email
  them" for employees, needs employee.create_user) -> 2 check: rows in file / ready / with errors, ignored columns,
  error table (row, name, column: message), first good rows -> Import N rows / Upload again / Cancel ->
  3 progress (checked every 3 s while queued or running; can be closed) -> imported / failed, rows not imported,
  Download result.
- Entry points (each hidden without its permission): Employees "Import employees" (employee.update; also on the
  add-only screen), Leave balances "Import opening balances" (settings.manage), Salary assignments "Import salaries"
  (salary.assign; the dialog warns that Payroll settings must exist and dates must start a payroll cycle).
- **Import history** (`/imports`): Admin section, Settings hub; filters kind / status; open any job; ?job=<id> opens
  one. Bell: IMPORT_FINISHED (reference_type import_job) opens that job.

## Other
- Temporary-password reminder banner (my-profile password_is_temporary) linking to Change password; can be closed
  for the tab; never forced.
- Sign-in already says "Username or email"; ticket categories come from the server, so COMPANY_SETTINGS appears.
- Codes are shown exactly as the server sends them.

## Import examples
- Step 1 of every import has "See an example": 2-3 filled rows for that kind (employees, leave balances, salaries),
  the main rules, and "Download example CSV" (a filled sample to edit; UTF-8 so Excel shows it correctly).
  The rows live in `pages/imports/examples.ts`; keep them in step with backend data_import COLUMNS.
