# Office Manager — Admin Panel (Batch 0 + 1 + 2)

React 18 + Vite + TypeScript (strict), plain CSS, React Router 6 (BrowserRouter, clean URLs), axios, Recharts, date-fns, lucide-react.
Admin side only. Pure employee self-service stays in the mobile app; super admin is a separate site.

## Run it
```
npm install
npm run dev        # http://localhost:5173
npm run build      # type-checks, then builds to dist/
```
Set the backend address in `src/config/api.ts` (`API_BASE_URL`). Django must allow CORS from the panel's address.

## Status — read this first
Type-checked (`tsc --strict`), built, and viewed in a browser against a **fixture server I wrote**, not your real backend.
It has **not** been run against the live Django API. Expect small field-name mismatches on first contact; the places to check are listed in API_TRACKER.md.

## Where do I change X?
| I want to change… | File |
|---|---|
| Backend address, endpoints, media base URL | `src/config/api.ts` |
| App name, page size, date/time formats | `src/config/appConfig.ts` |
| Sidebar items, their permissions, route guards | `src/config/menu.ts` |
| Colour themes (add a row = new theme) | `src/config/themes.ts` |
| Money / date / time display | `src/core/format.ts` |
| Image URL handling (full URL vs path, S3) | `src/core/media.ts` + `MEDIA_BASE_URL` |
| Login, refresh-token, org picking | `src/core/auth.tsx`, `src/core/http.ts` |
| A table's look / row menu / paging | `src/components/DataTable.tsx` |
| State → district → taluka dropdowns | `src/components/LocationPicker.tsx` |
| Global look (buttons, cards, tables…) | `src/styles/components.css` |
| The glossy / glass look (cards, buttons, toasts, sidebar) | `src/styles/gloss.css` (remove its import in `main.tsx` for a flat look) |
| Field rules (mobile digits only, PAN, IFSC, pincode…) | `src/core/validate.ts` |
| Map for latitude / longitude | `src/components/GeoFields.tsx` |
| Popup messages | `src/components/Toast.tsx` |
| Attendance register, punch detail, corrections, settings, shifts, assignments | `src/pages/attendance/` |
| Leave types, balances, applications, history | `src/pages/leave/` |
| Holidays (incl. Excel import), weekly offs | `src/pages/calendar/` |
| Employee page Attendance / Leave tabs | `src/pages/employees/tabs/` |
| Attendance / leave blocks on the dashboard | `src/pages/dashboard/widgets/` |
| Payroll: settings, structures, assignments, calculator, pay runs, run page, payments | `src/pages/payroll/` (shared salary dialogs in `salaryShared.tsx`, advice for backend messages in `payrollLabels.ts`) |
| The small "i" help icon and the collapsible how-to boxes / steppers | `src/components/InfoTip.tsx`, `src/components/Guide.tsx` |
| Employee page Salary tab | `src/pages/employees/tabs/SalaryTab.tsx` |
| Employee drop-downs and "tick many employees" | `src/components/EmployeePicker.tsx` |
| Month calendar with P / A / L / HD / H / WO marks (My calendar page and the employee Calendar tab) | `src/pages/calendar/MonthCalendar.tsx` |
| Today / Yesterday / Last week / Last month / Custom bar | `src/components/DateRangeBar.tsx` |
| Which backend endpoints are done | `API_COVERAGE.md` (regenerate: `node tools/api-coverage.mjs <backend folder>`) |
| One page's look | that page's `.css` beside it |
| What an API call sends | `src/services/*.ts` |
| Shape of an API response | `src/models/*.ts` |

Every page lives in `src/pages/<area>/` with its own CSS file. Services call the API, models describe the data, pages only show it.

## Rules the code follows
- Every API is POST. Success is judged by the envelope `status`, not only HTTP code. Backend messages are shown exactly as received.
- 401 → refresh once (shared promise), store BOTH new tokens, retry once; if refresh fails go to Login. Tokens are kept in localStorage when "Remember me" is ticked (default), so the login survives closing the browser; unticked, they end with the tab.
- Buttons, menu items and routes are hidden by permission (`can()`); the server still enforces and its 403 message is shown.
- Employee `state/district/taluka` are TEXT names, `work_state` is an id, branches use `state_id`, the organization uses TEXT names.
- Media: full `http(s)` URLs are used as is; relative paths are joined to `MEDIA_BASE_URL`; empty shows initials.
- Clean URLs (no `#`): the host must serve `index.html` for every path, or a refresh on `/reports` gives a 404. See Hosting below.
- `/patterns` (design reference page) exists only in `npm run dev`.

## Themes
A theme is a matched set of colours (sidebar, accent, highlight, optional chart/background); everything else is derived. Status colours never change. Saved per browser. Per-user or per-organization themes need a backend field (see Backend requests).

## Backend requests (not blockers)
1. A theme field on the organization or user if themes should follow the account.
2. If media is in a private bucket (documents return 403), signed URLs.
3. Confirm forgot-password: that `forgot-password` checks the OTP was verified server-side.
4. Confirm branch create/update field names (`state_id`, `allowed_radius_meters`).

## Staying logged in
With Remember me (default on) the login survives closing the browser and restarting the computer. Each refresh issues a new 7-day refresh token (backend setting `REFRESH_TOKEN_LIFETIME`), so the user stays in as long as they open the panel at least once every 7 days. After that, or after Log out, they sign in again. Several tabs share one login. Trade-off: tokens in localStorage can be read by any script running on the page, so never add untrusted third-party scripts to this site.

## No ids in URLs
Links carry a short code (`#/employees/17e2bm9o9`), made by `src/core/idcode.ts` with keys in `ID_CODE_KEYS` (`config/appConfig.ts`). Change the keys once before go-live, not afterwards. This hides ids from the address bar, history and shared links only; the API responses still contain ids, and the server enforces access on every request.

## Messages
Server replies: the backend `message` is shown exactly as received (popup card). Messages the panel writes itself: field checks before saving ("Mobile must be 10 digits…"), network/timeout errors, "Your session has expired", "Password updated. Please log in.", and confirmation dialogs.

## Branches are optional
An organization may have no branches. Attendance location (same rule as the backend, `attendance/services.py`): an employee whose branch has its own latitude/longitude uses that branch; everyone else uses the organization's latitude/longitude. The radius comes from the branch, otherwise from the attendance setting. Nothing in the panel requires a branch.

## Map
Layers: Street, Satellite, Hybrid, Terrain (top-right switch). Live Traffic needs a provider key: put a tile URL in `MAP_TRAFFIC_TILE_URL` in `src/config/appConfig.ts`. The "Leaflet" flag is hidden; the OpenStreetMap / Esri credit stays because their licences require it.

Uses Leaflet + OpenStreetMap tiles and Nominatim place search, loaded by the browser, so the user's browser needs internet access to tile.openstreetmap.org and nominatim.openstreetmap.org. No API key.

## Batch 2: attendance, leave, calendar
Menu groups **Attendance**, **Leave**, **Calendar** (each item shows only with its permission, see `src/config/menu.ts`). Order to set up a new organization: Shifts → Weekly offs → Holidays → Shift assignments → Attendance settings → Leave types → Leave balances (Initialize year).

- **Attendance** opens on *Today*. Counts above the table are of the rows shown. Click a row for every punch: selfie, map link, distance from the office, GPS accuracy, face match, which office (branch or organization) was used.
- **Mark absent** needs "Auto mark absent" ON in Attendance settings, an end date of yesterday or earlier, at most 62 days; it never overwrites a record.
- **Corrections** and **Leave applications**: the *Pending* view shows the whole queue (no date limit); other statuses use the date range. Review buttons need `attendance.approve_correction` / `leave.approve`; reviewing your own request or someone outside your team is refused by the backend and the message is shown.
- **Shift assignments**: assign one, assign many (all or nothing), rotating pattern, end several at once. An employee cannot have overlapping assignments.
- **Holidays**: a removed holiday keeps its date reserved (backend unique rule) and cannot be re-created or restored through the API; use Edit to change a holiday instead. Excel import has a downloadable template built in the browser.
- **Leave days** are entered as whole numbers (types and adjustments), as decided earlier; the backend also accepts decimals.
- The employee page has **Attendance** (opens on this month) and **Leave** tabs for people with the matching view permission. Salary is still "coming next".
- The dashboard shows an attendance block (today's counts, present per day for 7 days, status split, corrections waiting) and a leave block (waiting for approval, who is away this week, approved leave by type). All counted in the browser from the list endpoints; no summary endpoint exists.

## Not in this batch
Salary tab on the employee page. Payroll, recruitment, projects, clients, vendors, expenses, payments, communications, social media (see `API_COVERAGE.md` for exactly what is left).


## Batch 4 (business operations and communication)
Recruitment, clients, vendors, projects (team, tasks, payments, chat), expenses, recurring expenses, reimbursements, invoices and reminders, announcements and notifications. See `API_TRACKER.md` for the endpoint map and what to confirm on a live run. Social media is intentionally not part of this panel; the audit app has no API.


## Hosting (clean URLs)
The app is a single page, so the web server must send any path that is not a real file to `index.html`.
- Nginx: `location / { try_files $uri /index.html; }` (a ready file is in `deploy/nginx.conf`).
- Apache: `deploy/.htaccess` (needs mod_rewrite).
- Netlify / Cloudflare Pages: `public/_redirects` is included and is copied into `dist/`.
- Vercel: `vercel.json` is included.
- Vite dev and `vite preview` already do this.
If the app is served from a sub-folder (for example `/admin/`), set `base: '/admin/'` in `vite.config.ts` and `<BrowserRouter basename="/admin">` in `src/main.tsx`.

## Firebase desktop notifications

1. In the Firebase project Django uses to send FCM, open **Project settings → General → Your apps**. Add or select a Web app (the `</>` icon). Under **SDK setup and configuration**, copy `apiKey`, `appId`, `projectId`, and `messagingSenderId`.
2. In **Project settings → Cloud Messaging → Web configuration → Web Push certificates**, generate or select a key pair and copy the **public key** into `VITE_FIREBASE_VAPID_KEY`.
3. Copy `.env.example` to `.env.local` beside `package.json`, enter the matching public values, and restart Vite or rebuild the production app. Keep Firebase Admin service-account files and the private VAPID key on the server.
4. Serve the panel over HTTPS or run it on localhost. After signing in, open the bell, select **Enable desktop notifications**, and grant browser permission. The browser registers its token with `POST /communications/device-token/register/` using `device_type: WEB`.

Vite serves `public/firebase-messaging-sw.js` as `/firebase-messaging-sw.js`. The bell keeps its visible-tab polling fallback when push is unconfigured or registration fails. When push is registered it refreshes on delivery, from the database. Desktop alerts show generic text and open the notifications list.
