# Admin web: batch 63d + 64 + queued fixes

## Batch 63d
- **Team structure**: branch and department filters, and search now runs on the server (name, employee code or designation), so people inside closed teams are found. Matches show with their managers (faded). "N found · Clear".
- **Approvals › Reporting managers card**: new "Employees can see in Team structure" choice (Whole company, Their branch, Their department, Their line and peers, Only their reporting line). Saved on change.

## Batch 64
- **Forgot password**: after the email code, people with an authenticator app also enter its 6-digit code, or a recovery code ("Use a recovery code instead"). Wrong codes show the tries left; after 5 it starts again from the email step.
- **Clients**: the Self client shows a "Your company" tag, is always first, and has no Deactivate.
- **Projects**: client is optional. Empty means "Your company (in-house)".
- **Project › Payments** (payment.manage):
  - Set payment plan: advance + date, then split the rest evenly (count, first due date, monthly / 3-monthly / weekly / every N days, rounding) or enter each instalment. Preview shows kept / cancelled / new, then Save plan.
  - Receive payment: one amount for the whole project, applied oldest first. Preview shows the split; after saving you see the receipt number and the new outstanding.
  - Automatic reminders switch (hidden for in-house projects) and a Reminder log pop-up.
- **Settings › Payments** (new, /payments/settings): automatic reminders on/off, days before, on the due date, every N days while overdue, include payments received; "how it works" text; reminder log for all projects. Save bar + leave warning.
- **Assets**: Documents section on the asset page (upload in a pop-up: type, title, expiry, notes; delete; Expired / Expires in N days badges). "Documents expiring" list on the Assets page (hidden when there are none).
- **Attendance register**: totals at the end of each row (P, HD, A, L, Late days + time, OT days + time) and an "Everyone" footer row.
- **Dashboard**: "N late · N with overtime" under the today ring; overtime badge on my today; overtime in my month. The trend's new Overtime line comes from the server.
- **Employee › Attendance › late card**: Overtime added.
- Reports › attendance: nothing to change in the UI (columns come from the server, OT is now always sent).

## Queued fixes
- Unsaved-changes warning on Company details (Organisation), My profile, Employee add/edit and Applicant add/edit: sidebar links, closing the tab and the Cancel button ask "Leave without saving?".
- Sidebar: Mark attendance is now an Attendance tab (Attendance › Daily no longer lights up for it); Income tax gets a Challans tab.

## Backend needs
- Migrations from batch 64 (assets 0003, clients 0005, payments 0004, projects 0009).
- Asset document upload needs working file storage (S3) on the server.

## Batch 64b
- **Settings › Security & 2FA**: new switch "Ask the authenticator code when someone resets a forgotten password" (off by default; shown only while the authenticator app is allowed). Off = forgot password is email code + new password for everyone. The forgot-password screen already follows the server, so it asks for the app code only when this is on.
- Backend migration: accounts 0016.
