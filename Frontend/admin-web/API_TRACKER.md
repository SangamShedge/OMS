# API tracker (Batch 0 + 1 + 2)
Full per-app list with done / left counts: **API_COVERAGE.md** (generated from the backend's urls.py).
Legend: ✅ wired in the panel · ⚠ guessed field names, verify on first live run

## accounts
| Endpoint | Used by | |
|---|---|---|
| accounts/login/ | Login | ✅ |
| accounts/refresh-token/ | http.ts | ✅ |
| accounts/send-otp/, verify-otp/, forgot-password/ | Forgot password | ✅ |
| accounts/change-password/ | Change password | ✅ |
| accounts/my-profile/, my-profile update | My profile, auth bootstrap | ✅ |
| accounts/organization/my-organizations/ | Org picker, sidebar | ✅ |
| organization update | Organization | ⚠ field names from the model |
| accounts/branch/list, create, update, deactivate | Branches | ⚠ create/update body keys |
| accounts/permission/list/ | Access roles | ✅ |
| accounts/access-role/list, create, update, deactivate | Access roles | ✅ |

## employees
| Endpoint | Used by | |
|---|---|---|
| employees/list/ | Employees, Dashboard | ✅ (`scope`, filters) |
| employees/detail/ | Employee page, edit | ✅ |
| employees/my-profile/ | My profile → "My employee profile" (only for accounts with an employee record) | ✅ |
| employees/create/, update/ | Employee form (multipart) | ⚠ gender / tax_regime allowed values |
| employees/create-user/ | List, detail | ✅ |
| employees/deactivate/ | List, detail | ✅ |
| employees/document/upload, delete | Detail → Documents | ✅ |
| employees/department/*, designation/* | Departments, Designations | ✅ |

## location_master
states/list, districts/list, talukas/list → LocationPicker ✅

## attendance
| Endpoint | Used by | |
|---|---|---|
| attendance/settings/ | Attendance settings (POST {} reads, a body updates) | ✅ |
| attendance/shifts/list, create, update, deactivate | Shifts | ✅ |
| attendance/shift-assignments/list, create, update | Shift assignments | ✅ |
| attendance/shift-assignments/bulk-assign, bulk-assign-pattern, bulk-close | Shift assignments | ✅ |
| attendance/list/ | Attendance, employee Attendance tab, dashboard | ✅ (`scope`, dates, employee, status) |
| attendance/bulk-mark-absent/ | Attendance → Mark absent | ✅ |
| attendance/corrections/list, review | Corrections, dashboard | ✅ |
| attendance/detail/ | not used: list already carries the punches | – |

## leave
| Endpoint | Used by | |
|---|---|---|
| leave/types/list, create, update, deactivate | Leave types | ✅ (list returns active types only) |
| leave/balances/list, initialize, adjust | Leave balances, employee Leave tab | ✅ |
| leave/applications/list, review, cancel/organization | Applications, employee Leave tab, dashboard | ✅ |
| leave/transactions/list/ | Leave history | ✅ |

## calendar
| Endpoint | Used by | |
|---|---|---|
| calendar/weekly-offs/list, create, bulk-create, update, deactivate | Weekly offs ("End this rule" = deactivate with a date) | ✅ |
| calendar/employee | My calendar (own month; self only, the backend never takes an employee id) | ✅ |
| calendar/holidays/list, create, update, deactivate, bulk-import | Holidays | ✅ |

## Things to confirm on the first live run (Batch 2)
- `holidays/update/` only finds ACTIVE holidays and the date stays unique, so a removed holiday cannot be restored or re-created (the backend doc says update reactivates; the code does not).
- Shift grace fields are nullable in the model; the panel sends `null` when left empty (meaning "use attendance settings").
- Holiday import errors come back as `errors: [{row, errors}]` (a list); the panel reads it from the raw body.
- Leave views use the same organization lookup as other apps, so `organization_id` is sent for multi-organization users (the leave doc says it is ignored; it is not harmful).
- Whole-number leave days are a panel choice; the backend accepts decimals (half days).

## Payroll (Batch 3, admin side)
| Endpoint | Used by | |
|---|---|---|
| payroll/settings (get + save) | Payroll settings → Pay rules | ✅ |
| payroll/statutory-settings (get + save) | Payroll settings → PF, ESI, PT & other deductions | ✅ |
| payroll/components/list, create | Salary structures → Components tab (components cannot be edited or deleted; the backend has no such API) | ✅ |
| payroll/structures/list, create, update, deactivate | Salary structures (update replaces the component list; a deactivated structure cannot be reactivated) | ✅ |
| payroll/assignments/list, create, update, bulk-assign, bulk-close | Salary assignments, employee Salary tab (saved package only, no calculator call; "Revise salary" = close old + create new, rolled back on failure) | ✅ |
| payroll/runs/preview, create | Start a pay run (3-step wizard) | ✅ |
| payroll/runs/list, detail, generate, finalize | Pay runs, run page | ✅ |
| payroll/records/update-deductions | Payslip dialog (TDS, other deductions, accept with a note, recompute); "Accept all flagged" and "Recalculate flagged" call it once per payslip | ✅ |
| payroll/records/list | Employee Salary tab payslips | ✅ |
| payroll/payments/record, bulk-record, list | Payslip dialog, Pay all unpaid, Payments page | ✅ |
| payroll/payslips/download | PDF download (run page, payslip dialog, employee Salary tab) | ✅ |
| payroll/calculator | Calculator, and the live package preview in the assignment dialogs | ✅ |
| payroll/structures/detail | not used: structures/list already returns components | skipped |
| payroll/my/*, statutory rates and slabs | employee app / super admin | out of scope |

## Things to confirm on the first live run (Batch 3)
- Everything was tested only against a fixture server, never the real backend.
- `payments/list` only filters by record, run and employee. The Payments page filters mode and dates in the browser.
- The records list has no `requires_review` filter, so "Needs attention" is worked out from the run detail.
- Employee pickers in payroll use `employees/list`; a payroll-only role without employee permissions sees empty pickers.
- Recompute keeps manual TDS, other deductions and review notes, but the review flag is re-evaluated.
- The backend doc and code differ in places; the code was followed (see `claude/batch3_decisions.md` in the project).

## Business operations and communication (Batch 4)
| Area | Pages | Notes |
|---|---|---|
| recruitment (9 endpoints) | Recruitment overview, Applicants list, applicant page (Applicant / Verification / Onboarding tabs), add/edit form | Offer letters, accept/decline, checks, conversion all run from the applicant page. The candidate's own accept/decline page is built by the backend. |
| clients, vendors | Clients, Vendors | Client documents upload with the form. Vendor deactivation is final. |
| projects | Projects, project page (Overview / Team / Tasks / Payments / Chat), Team allocation, Tasks | Quick actions: change task status from the row, make project head from the team row menu. |
| expenses | Expenses, Recurring expenses (+ monthly bills), Reimbursements | Quick action "Mark as paid" on an expense. Reimbursements: approve, reject (reason required), mark paid. |
| payments | Project payments (+ transactions), Invoices and reminders | Invoice PDF download; reminder email for several projects at once. |
| communications | Announcements, Notifications (+ bell), Project chat | Notification click opens the related page (`pages/notifications/deepLink.ts`). Only read notifications can be deleted (enforced in the UI). |
| not built | social media (decision: never), audit (no API yet), device-token/register (mobile push) | |
| not called by any page | `clients/detail`, `projects/team-allocation/detail`, `project-team`, `employee-projects`, `task/detail`, `expenses/detail`, `payment-detail` | the list calls already return what the screens show; they stay wired in `services/business.ts` |

## Things to confirm on the first live run (Batch 4)
- Everything was tested only against a fixture server, never the real backend. The fixture does not read multipart bodies, so file uploads, project-chat text and attachment handling were not exercised.
- The offer form's structure picker uses the payroll structure list, which needs `salary.assign` or `payroll.generate`; a recruiter without those sees a warning.
- Task pages are in the menu for `project.manage` only. A project head without that permission cannot open them here (they use the employee app).
- Clients and vendors keep state / district / taluka as plain text because the backend stores text, not ids.
- `focus=<id>` links open the item only when it is still in the default list (pending requests, current announcements); otherwise a message says so.
- The notification delete API is called with read notifications only; the backend itself would also delete unread ones.

## Next batches
None planned.

## Follow-ups after Batch 4
- UPI links (payroll payment dialog, reimbursement page) show as a QR code, drawn by `core/qr.ts` (no library; checked by decoding). Links longer than 180 characters fall back to a plain link.
- Notifications page has All / Unread / Read tabs; "Mark all read" is always shown (disabled when nothing is unread).
- Opening a leave or correction request from a notification now searches all statuses before saying it was not found.

## Repo re-check: projects / tasks / chat
- Tasks and Project chat are open to project heads (via my-projects, my-projects-as-head, my-project-detail), not only project.manage.
- Task edit loads task/detail first because the list has no description (edit would have blanked it).
- Chat: server requires non-blank text, so file-only messages send the file names as text. Heads can delete any message, members only their own.
- Chat poll uses since_id, so deletions by others show after reload.

## Employee self-service (projects / tasks)
- `projects/task/my-tasks/` now used: Tasks page has "My tasks" for everyone; admins and project heads also get a "Project tasks" tab.
- Members change status only as the server allows (To do ↔ In progress, In progress → In review); later steps are the head's.
- "Projects" is one menu item for everybody: project.manage / payment.manage see the admin pages, everyone else sees My projects (`my-projects`) and a read-only project view (`my-project-detail`) with Overview, Team, My tasks and Chat.
- Not exercised on screen: the member project view (fixture login is an admin).

## Per-item failure reasons
- `core/http.ts` collects `reason`/`error` found on items inside `data` (e.g. payment-reminder `failed_clients`) into `errors.reasons`; `explain()` appends them, so every toast and inline message shows the real reason, also on partial success.

## Employment status
- Employee detail has a "Change status" button (Active / On leave / Inactive / Resigned / Terminated), separate from the edit form. It calls employees/update with employment_status (+ resignation_date for Resigned/Terminated).
- The backend does not close shift/salary assignments or stop the login for this change; the dialog lists those steps. Deactivate does close them but forces status Inactive, and update only works on active employees, so the two cannot be combined into one flow.
- Only Active employees can be added to projects or given tasks (projects/serializers.py).

## Backend update (24 Nov, repo quivonex-backup/office_management_test)
- employees/reactivate: "Former employees" filter (list with inactive_only), Reactivate action/button + dialog (optional joining date, shows next_steps). Deactivate now shows login_disabled and assets_held.
- Payroll late deduction: settings late_deduction_enabled + late_deduction_multiplier (Payroll settings → Late marks); late_minutes in calculator input/response, run preview, payslip days and the LATE deduction line. "Normal hours in a day" moved to Salary calculation (used for overtime and late).
- Calculator rule (services/calculator.py): FULL payslip style always needs an employee; otherwise an employee or a salary structure. The UI checks this before calling.
- Generate payroll now opens a summary dialog (created / skipped / errors with advice) instead of a one-line toast.
- Chat: a member can delete their own message only within 15 minutes (heads/admins any time).
- Layout bug fixed: .form-2 / .form-3 had no CSS, so fields stacked full width on many pages.
- New backend apps NOT built in the panel: helpdesk (tickets), assets, visitors (29 endpoints). New permission codes: ticket.manage, ticket.handle, asset.view, asset.manage, visitor.manage.

## Helpdesk, Assets, Visitors (24 Nov)
All endpoints of the three apps are wired (see `config/api.ts`, `services/helpdesk|assets|visitors.ts`).
- Helpdesk: My tickets + raise (`/helpdesk/my`), Queue with tiles (`/helpdesk/queue`), Ticket page (`/helpdesk/tickets/:id`: thread, internal notes, status moves from `allowed_actions`, assign / take it myself, priority and category), Categories (`/helpdesk/categories`).
- Assets: Register (`/assets`), Asset page with holder history (`/assets/:id`), Categories, My assets (`/my-assets`), Assets tab on the employee page, links from the exit result.
- Visitors: Front desk (`/visitors`: visit log, Inside now, check out, add / edit / remove, mobile lookup prefill), My visitors (`/my-visitors`).
- Notifications: `ticket` -> ticket page, `asset` -> My assets, `visit` -> My visitors.
- Tested only against the fixture (`mock/apps3.mjs`). Not tested on the real backend: multipart uploads (ticket attachment, comment attachment, visitor photo), and the person pickers for people without employee-view permission.

## Employee VPF, PF company-specific note, fixes (24 Nov)
- `vpf_percentage` (0-88) added to employee create/edit (Statutory & bank tab), employee overview and recruitment onboarding data.
- Payroll → Statutory: "Company specific" shows a warning that the super admin must create the company's PF rates; the server's `pf_rate_info.note` is shown under the type.
- Calculator: Full style without an employee now marks the field red, shows the message and a popup.
- Shared dialog fix: dialogs no longer pull focus back to the first field on every keystroke.

## Dashboard on the reports API (24 Nov)
- `reports/dashboard/` is the ONLY call the dashboard makes (`services/dashboard.ts`). The server filters widgets by permission; the page draws what `available_widgets` lists and shows "Could not load" on a card named in `failed_widgets`.
- Month picker sends `month=YYYY-MM`. Refresh re-calls the same endpoint.
- Hero card: shift, live worked-time counter from the punch-in time (estimate; official `worked_hours` is shown after punch-out), progress bar against shift length, "starts in" / "started ago" when not punched.
- Celebrations: floating pill bottom right, expands to a card, can be minimized (remembered for the day).
- Old per-API dashboard widgets (employee list, attendance list, leave lists) were removed. The "Get started" checklist loads its own small lookups only for new organizations (3 people or fewer).
- Dashboard menu item is open to everyone (backend: any employee/owner).
- Not built yet: `reports/list/` and the report pages (attendance, leave, payroll, recruitment, Excel download).
- Dashboard layout (24 Nov): headline numbers strip on top (built from the widgets sent), then sections (My day, People and attendance, Business, Updates). Cards wrap and stretch to fill each row. A card with nothing to show is not drawn; a failed card still shows "Could not load". The celebrations button is rendered into <body> so it stays fixed on the screen.

## Reports app (`reports/list/` + 9 reports)
- `reports/list/` → loaded once per user by `core/reportCatalog.tsx`; drives the sidebar **Reports** group (placed above Setup) and the report pages. Only reports the user may see are returned.
- One generic page `/reports/:key` (`pages/reports/ReportPage.tsx`) renders any report from its `filters` + `columns` metadata: filter form (first 6 + "More filters"), quick views (`reportMeta.ts` PRESETS), summary tiles, chart (`ApiChart`), table with totals and pager (25–500 per page), **Download Excel** (`format: "xlsx"`).
- Report keys: attendance, leave, payroll, recruitment, employees, expenses, receivables, projects, helpdesk. Request = filters + `format` + `page/page_size`.
- "Report" shortcut button on module pages (`components/ReportLink.tsx`, mapping in `reportMeta.ts` SHORTCUTS) opens the matching report prefilled via URL params.
- Excel on lists (no separate download endpoint): `visitors/visit/list/` (Front desk → Download Excel) and `assets/asset/list/` (Asset register → Download Excel), same filters + `"format":"xlsx"`.
- Notes: payroll_run filter options come from the report's `runs` (appear after the first run). Excel filename uses Content-Disposition if exposed via CORS, else `<key>_report.xlsx`.

## Navigation redesign
- Sidebar is an accordion: one group open at a time; the group holding the current page opens by itself. 9 groups: Main, Attendance & leave, Payroll, Recruitment, Projects, Money, Office (helpdesk, assets, visitors), Setup (all settings and categories), Account. Defined in `config/menu.ts`.
- Reports: single sidebar item (Main) -> `/reports` hub (`pages/reports/ReportHub.tsx`, cards grouped, search, quick-view chips). Report page has a "switch report" dropdown. "Report" shortcut buttons stay on module pages.

## Attendance devices (kiosk tablets), perm `attendance.device_manage`
- Page `/attendance-devices` (Setup group): `attendance/device/list|create|update|reset-password|deactivate/`; Reactivate = `update` with `is_active:true`.
- Password is returned by `list`, but the UI shows dots; the eye icon reveals it (copy button only while revealed), it hides itself after 30 s, and a new/reset password is auto-revealed once. Kiosk endpoints (`kiosk/login`, `kiosk/punch`) belong to the tablet app and are not in the admin panel.

## Redesign (navigation + look)
- Menu regrouped by topic (`config/menu.ts`): Home, People, Attendance, Leave & holidays | Payroll (incl. settings), Projects (incl. project payments and invoices), Expenses, Office (helpdesk, assets, visitors) | Organization. Account is hidden from the sidebar (it lives in the user menu). Groups have an icon and a `section` label.
- Five themes only (`config/themes.ts`): Indigo (default), Emerald, Sunset, Rose, Violet. Theme dots at the bottom of the sidebar switch instantly; Appearance page previews them. New derived variables `--wash`, `--bar-gradient`, `--sidebar-deep` in `core/theme.tsx`.
- `styles/premium.css`: clean standard layout: full-height sidebar, flat header with breadcrumb. No theme switcher in the sidebar (Appearance page only). Reports landing is a hero + grouped cards (`ReportHub.tsx`).
- Sidebar is now light (white with a faint theme tint) so content stays the focus. Menu items may carry a `divider` heading (config/menu.ts) to start a new block inside a group (e.g. People: Employees | Recruitment: Applicants, Recruitment overview; Expenses: Expenses, Recurring, Vendors | Staff claims: Reimbursements).

## Look: flat (option C) + 13 themes
- No gradients anywhere: neutral page, white (or dark) surfaces, one solid accent. Gradient CSS variables now hold a single colour (`core/theme.tsx`).
- Themes (`config/themes.ts`, grouped on the Appearance page): Pure = Blue (default), Aqua, Orange, Gold, Pink; Deep (natural colours, dark tone) = Crimson red, Navy blue, Forest green, Plum, Espresso brown; Dark = Midnight, Graphite, Dark forest, Dark plum. A dark theme sets `dark: true`; the theme code then sets the neutral colours, status colours and `data-mode="dark"` (`styles/dark.css` fixes the few fixed-colour spots). The login page keeps its own sky design in every theme.
- Sidebar style (Appearance page, saved as `om_nav`): Light (white, default) or Navy (deep blue, stored as 'charcoal') on light/deep themes; dark themes always have a dark sidebar. Applied with `data-nav` on <html> (`styles/premium.css`).

## Payroll components: detail, update, deactivate
| Endpoint | Where | Notes |
|---|---|---|
| `payroll/components/detail/` | Payroll > Salary structures > Components > Edit / View details | Loads `is_locked`, `locked_fields`, `used_in_structures`, `percentage_dependents` before showing the form. |
| `payroll/components/update/` | Same dialog, Save changes; row menu Reactivate (`is_active:true`) | Sends only changed fields. Locked fields (code, type, calculation, role, percentage parent) are disabled while the component is used in a structure. System (global) components are view-only. |
| `payroll/components/deactivate/` | Row menu Deactivate with confirm | Backend 400 message (structures or dependent components using it) is shown in a toast. |
Tested on the fixture only, not the real backend.

## Sidebar collapse, Dark blue, Obsidian
Design only, no API. Collapse button at the bottom of the sidebar (saved as `om_side`); icon-only mode shows a flyout with the group name and pages on hover. Default theme accent is now Dark blue #00008B. The Navy sidebar style is now Obsidian (#17122e, purple-black).

## Payroll: reopen a run, void a payment
| Endpoint | Where | Notes |
|---|---|---|
| `payroll/runs/reopen/` | Pay run page (FINALIZED), "Reopen" button, reason dialog | Needs `payroll.finalize`. On 400 with `errors.payment_ids` the dialog shows the message and a link to Payments filtered to that run. |
| `payroll/payments/void/` | Payments page, row menu "Void payment", reason dialog | Needs `payroll.finalize`. List reloads afterwards. To fix a payment: void, then record again. |
Shared `ReasonDialog`. Old copy saying finalize "cannot be undone" updated. Tested on the fixture only, not the real backend.

## Attendance corrections: missed-day pairs, withdraw, request
| Endpoint | Where | Notes |
|---|---|---|
| `attendance/corrections/review/` (changed) | Corrections page | A CHECK_IN + CHECK_OUT pair on one record (same status, same requester, created together) shows as one "Missed day" row. One Approve or Reject covers both; `paired_correction_id` comes back. Normal corrections unchanged. |
| `attendance/corrections/missed-day/` | "Request missed day" button | Own request; with `attendance.correct` the form also has an employee picker. A check out earlier than the check in is sent as the next day. |
| `attendance/corrections/cancel/` | "Mine" scope, pending rows: Withdraw | Backend only allows the requester (403 otherwise). A pair is withdrawn together. |
Not built: `corrections/create/` (change a punch on a day that has one). It is listed as employee-only in the repo notes; say if you want it added. Pairing is matched in the browser from the list, as the UI guide suggests; the list gives no pair id. Tested on the fixture only.

## Leave: year-end carry forward
| Endpoint | Where | Notes |
|---|---|---|
| `leave/balances/carry-forward/` | Leave balances > "Year-end carry forward" (needs `settings.manage`) | Pick year and types, Preview (`dry_run`), then Confirm. Confirm is disabled until 1 January of the next year (the backend also refuses). "Recalculate" option sends `recalculate`. Result table shows unused, carried, lapsed, result, with `change_days` or `error` where given. |
| `leave/types/create/`, `update/`, `list/` (changed) | Leave types | New "Carry forward unused days" toggle and "Most days to carry" (empty = no limit, sent as null). List column "Carry forward". |
| `leave/transactions/list/` (changed) | Leave history | `CARRY_FORWARD` is in the filter and shown as an info badge. |
| `leave/balances/list/` | Leave balances, employee Leave tab | Column "Opening" is now "Carried forward"; subtitle updated. |
The "most days" box takes whole numbers only (like the days-per-year box). Tested on the fixture only.

## Clean URLs
Router changed from HashRouter to BrowserRouter, so links are `/reports` instead of `/#/reports`. The host must send every path to `index.html` (README "Hosting"; `deploy/nginx.conf`, `deploy/.htaccess`, `public/_redirects`, `vercel.json` included). Old `/#/...` bookmarks open the dashboard.

## Salary assignment: package auto-filled
`assignments/create/`, `update/`, `bulk-assign/` now always store `annual_ctc` and `monthly_gross` (the server fills them when neither is sent).
UI (Assign salary, Revise salary, Assign to many):
- "(optional)" wording removed; the box is titled "Salary package".
- When the structure is chosen, the box is filled with the structure's own figure (a calculator call with no package sent, the same number the server would store). It follows the structure until the person types their own number.
- A small tinted side panel "From the structure" shows yearly CTC and monthly gross, with "Use these" when the box differs, or "In use" when it matches.
- The breakup table ends with Gross and CTC rows (the two big tiles are removed so the figures are not shown twice).
- Switching Yearly CTC / Monthly gross converts the number instead of keeping it as is.
- Package-template structures (balancing earning) still need a CTC or gross typed in; there is no recommendation for them (the server would answer 400).
Tested on the fixture only (fixture calculator figures are not real calculations).

## Reports: Assets and Visitors
| Endpoint | Where | Notes |
|---|---|---|
| `reports/assets/` | Reports hub (area "Office"), `/reports/assets` | Tabs Register / Holders / History. Date range only on History; status and "warranty ends within (days)" only on Register (hidden and not sent on other tabs). New filter types handled: `asset_category` (list from asset categories) and `number`. Quick views: Who holds what, Warranty ending (60 days), In repair. "Report" shortcut on the Asset register page. |
| `reports/visitors/` | Reports hub (area "Office"), `/reports/visitors` | Tabs Visit log / Summary; "Group by" (host, purpose, day) only on Summary. Quick views: Still inside, By host, By purpose. "Report" shortcut on the Front desk page. |
Same generic report screen as the others (filters from `reports/list/`, table, totals, chart, summary tiles, Excel). Also fixed: summary tiles lost their styling when a report page was opened directly (its CSS was only loaded with the dashboard). Tested on the fixture only.

## Batches 44–49 (admin panel)
- 44/45 payroll: off-day pay settings, variance report, accounting journal + ledger settings, attendance absent threshold + punch reminders.
- 46 employees/recruitment: employment type + end date, documents (type/expiry/acknowledge), job change, certificates, history, change requests, ending soon, expiring documents; joining link, interview scorecards + criteria, referral rewards.
- 47 performance, engagement, task rating (Tasks → Rate task).
- 48 storage policy: removed files show "File removed (storage policy)". Super-admin storage screens are NOT built here.
- Navigation: module rail + page panel + tab strip, global search (Ctrl/Cmd+K).
