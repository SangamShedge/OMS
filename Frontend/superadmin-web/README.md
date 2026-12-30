# My Office – Platform Console (Super Admin)

React + TypeScript + Vite. Separate app from the company admin panel. Covers every backend endpoint tagged `#SU`.

## Run

```bash
npm install
cp .env.example .env.local      # set VITE_API_BASE_URL (backend root, trailing slash)
npm run dev                     # http://localhost:5174
npm run build                   # type check + production build into dist/
```

Deploy `dist/` as a single-page app (send unknown paths to `index.html`).

## Access

Sign in with a user that has `is_superuser = true`. The login response doesn't say whether someone is a super admin,
so after login the console calls `support/su/settings/` (read only) and signs anyone else out.

## Screens and APIs (86)

| Screen | Endpoints |
| --- | --- |
| Login | `accounts/login`, `refresh-token`, `send-otp`, `verify-otp`, `forgot-password`, `logout` |
| Overview | organization list, user list, `support/su/summary`, `pincode/status`, backup list |
| Organizations | `organization/create` (pincode auto-fill, company letters), `list` (status filter), `detail`, `assign-owner`, `assign-user` |
| Company Status | `organization/su/status-requests`, `status-requests/review`, `set-status`, `status-history` |
| Company Code And Defaults | `organization/su/code-check`, `set-code`, `renumber-employees`, `apply-defaults` (all preview first, then confirm) |
| Users | `register`, `user/list`, `user/detail`, `user/update`, `user/deactivate` |
| Roles | `role/create`, `role/list`, `role/detail`, `role/update`, `role/delete` |
| Support | `support/su/tickets/list`, `detail`, `reply` (reply or internal note, attachments, then-status), `assign`, `update`, `su/summary`, `su/settings` |
| Locations | `states/*`, `districts/*`, `talukas/*` (list with `include_inactive`, create, update, deactivate; taluka update can move it to another district), `pincode/lookup`, `pincode/search`, `pincode/status`; Post Offices `pincode/list|detail|create|update|delete`; `export` (xlsx or csv file), `import` (preview, then confirm) |
| Statutory Rates | `payroll/statutory-rate-configs/list|create|update`, `payroll/statutory-slabs/list|create|update` (PT slabs by gender) |
| Tax Rules | `tax/rules/list`, `tax/rules/save` |
| Audit Log | `audit/su/list` (every company or platform only, user, action, module, dates, paging) |
| Backups | `database/backup/create|list|download|restore` |
| Storage | `storage/su/usage`, `usage/refresh`, `policies` (get and save), `cleanup/preview`, `cleanup/run`, `orphans`, `orphans/delete`, `logs` |
| Platform Setup | `accounts/platform/setup/status`, `setup/run` (fill in missing, PF ceiling update) |
| My Profile | `my-profile`, `my-profile/update`, `change-password`, `logout-all`, `organization/my-organizations` |

All paths live in `src/config/api.ts`; one function per endpoint in `src/services/api.ts`.

## Backend notes

- Organization profile edit and deactivate are owner-only in the backend (`#A`), so organizations are read only here apart from owner and member assignment.
- There is no endpoint to list an organization's members or deactivated users.
- `organization/detail` does not return `code_prefix` yet; the console reads the letters from the company code (e.g. QS261023) until it does.
- Organization, user and backup lists are capped at 500 rows by the backend unless paged.
- Database backup and restore need MySQL on the server (`mysqldump` / `mysql`).

## Batch 61: Google sign-in, authenticator app, 2-step reset

- `.env.local`: `VITE_GOOGLE_CLIENT_ID=<web client ID>` (public; no client secret in any frontend). Empty hides the Google button.
  Add the site address (and `http://localhost:5174`) to the web client's Authorized JavaScript origins in Google Cloud.
- Run `npm install` once: adds `qrcode.react` for the authenticator QR code.
- Login: "Continue with Google" (`accounts/login/google/`); the 2-step screen handles app codes, "Send code by email instead" and recovery codes.
- My Security (`/my-security`): 2-step on / off, authenticator app setup / off, recovery codes, Google unlink, trusted devices (`accounts/security/my/*`).
- Platform Security: Google sign-in / sign-up switches; the super admin 2-step setting is now a proper on / off switch.
- Users: shield button -> Unlock login (`security/unlock/`) and Reset 2-step sign-in (`security/two-factor/reset/`).

## Design refresh (mobile, help, plans)

- Login: mobile layout, plain "Continue with Google" button (Google's account chooser opens on click), 6-box code input with paste and phone autofill.
- Mobile: compact header with search icon, pages fit the screen, dialogs open as bottom sheets.
- Every main page has a "How it works" button (text in `src/layout/help.tsx`); `InfoTip` gives short "i" explanations on fields.
- Sidebar regrouped: Companies, People & Access, Billing, Master Data, Compliance, System.
- Plans show "per employee / year" or "/ month" and a sample total in the form.
- Storage Clean Now: 7-day minimum, clear messages, "size unknown until a scan" note.

## Batches 61b and 62

- Users -> Edit and My Profile: "Remove Picture" (`remove_profile_photo: true` on save). My Security explains reconnecting Google after a login email change.
- App Versions page (`accounts/su/app-versions/`): latest / minimum version, store link and messages per app (employee, admin, kiosk on Android / iOS).
- Legal: new document types (Billing, DPA, User Terms, Biometric), who must accept, effective date, grace days, major change, what changed; Acceptance report per document (`subscriptions/su/legal/report/`); "Block Until Accepted" switch (`enforce_legal_acceptance`).
- Plans: Quarterly and Half-Yearly billing cycles; prices read "per quarter" / "per half-year".

## Input checks

- Number fields (all): no mouse-wheel or arrow-key changes, no minus sign or "e", no spinner arrows (`installNumberGuards` in `src/core/validate.ts`).
- Forms check values in the browser with the same rules as the backend before sending: email, web links, mobile, phone, PIN code, PAN, GSTIN, app versions, plan codes, number ranges, date order and matching passwords (`rules` / `checkAll` in `src/core/validate.ts`).

## Batch 64 and queued items

- Forgot password: when the account has an authenticator app, step 3 asks for the app code (or a recovery code) with the new password (`totp_code` / `recovery_code`); 5 wrong codes start again from the email step.
- Pagination (`Pagination` / `Pager` in `src/components/ui.tsx`): First / Previous / page numbers with gaps / Next / Last, "Go to page", rows per page, "Showing a–b of N". Used on every paged list.
- Unsaved changes (`src/core/unsaved.tsx`): settings forms show a bottom bar (Discard / Save) when changed; leaving the page asks first; closing the tab shows the browser warning.

## Batch 64b

- Sign-In Security: new switch "Ask the security code on forgot password (super admins)" (`superadmin_reset_app_code`, off by default).
- Forgot password follows `second_step.required` from verify-otp, so with the switch off it is email code + new password only.

## Batch 65 + queue (27 Dec 2026)

- Support ticket: real chat view (customer left, support right, internal notes in yellow, day separators, docked reply box, picture thumbnails).
- Security Rules (`/security/:tab`): Super Admins, Companies, Passwords, Google tabs, each with "Applies to".
- My Account (`/account/profile`, `/account/security`): profile + own security in one place; Change Password and Sign Out Everywhere moved to Security. `/profile` and `/my-security` redirect.
- Users: edit modal has Details / Security tabs (Unlock Login, Reset 2-Step Sign-In).
- Page numbers + Go to page: Storage cleanup log (server total), Locations search and post offices, Statutory rates and slabs.
- Plans > modules: hint on what switching a module off hides (backend batch 65).

## 30 Dec 2026

- Tab rows: no browser scrollbar (hidden, 1px overflow fixed); on narrow screens tabs swipe, the active tab scrolls into view and a soft fade shows when more tabs are off-screen. Same for chip rows.
- Backend batch 66 (careers pages, expense import): no super admin change.
