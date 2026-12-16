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

## Screens and APIs (87)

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
| Platform Setup | `accounts/platform/setup/status`, `setup/run` (fill in missing, PF ceiling update), `platform/renumber` (developer PC only) |
| My Profile | `my-profile`, `my-profile/update`, `change-password`, `logout-all`, `organization/my-organizations` |

All paths live in `src/config/api.ts`; one function per endpoint in `src/services/api.ts`.

## Backend notes

- Organization profile edit and deactivate are owner-only in the backend (`#A`), so organizations are read only here apart from owner and member assignment.
- There is no endpoint to list an organization's members or deactivated users.
- `organization/detail` does not return `code_prefix` yet; the console reads the letters from the company code (e.g. QS261023) until it does.
- Organization, user and backup lists are capped at 500 rows by the backend unless paged.
- Database backup and restore need MySQL on the server (`mysqldump` / `mysql`).
