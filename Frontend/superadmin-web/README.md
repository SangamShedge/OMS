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

## Screens and APIs (61)

| Screen | Endpoints |
| --- | --- |
| Login | `accounts/login`, `refresh-token`, `send-otp`, `verify-otp`, `forgot-password`, `logout` |
| Overview | organization list, user list, `support/su/summary`, `pincode/status`, backup list |
| Organizations | `organization/create` (pincode auto-fill), `list`, `detail`, `assign-owner`, `assign-user` |
| Users | `register`, `user/list`, `user/detail`, `user/update`, `user/deactivate` |
| Roles | `role/create`, `role/list`, `role/detail`, `role/update`, `role/delete` |
| Support | `support/su/tickets/list`, `detail`, `reply` (reply or internal note, attachments, then-status), `assign`, `update`, `su/summary`, `su/settings` |
| Locations | `states/*`, `districts/*`, `talukas/*` (list with `include_inactive`, create, update, deactivate; taluka update can move it to another district), `pincode/lookup`, `pincode/search`, `pincode/status` |
| Statutory Rates | `payroll/statutory-rate-configs/list|create|update`, `payroll/statutory-slabs/list|create|update` |
| Tax Rules | `tax/rules/list`, `tax/rules/save` |
| Audit Log | `audit/su/list` (every company or platform only, user, action, module, dates, paging) |
| Backups | `database/backup/create|list|download|restore` |
| My Profile | `my-profile`, `my-profile/update`, `change-password`, `logout-all`, `organization/my-organizations` |

All paths live in `src/config/api.ts`; one function per endpoint in `src/services/api.ts`.

## Backend notes

- Organization profile edit and deactivate are owner-only in the backend (`#A`), so organizations are read only here apart from owner and member assignment.
- There is no endpoint to list an organization's members or deactivated users.
- Database backup and restore need MySQL on the server (`mysqldump` / `mysql`).
