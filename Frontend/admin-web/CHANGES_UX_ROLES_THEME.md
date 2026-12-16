# UX, roles and theme pass (Dec 2026)

## Roles and layout
- Layout comes from `permissions` in my-profile. Only the self-service codes (dashboard.view, attendance.view_self, leave.apply, payroll.view_self; same list as backend `SELF_SERVICE_CODES`) and not the owner: **self-service layout** (one simple sidebar, no rail, no Settings hub). Anything more: **admin layout** (module rail + page panel).
- New self-service pages: **My attendance** `/me/attendance`, **My leave** `/me/leave` (balances, requests, apply, cancel), **My payslips** `/me/payslips` (download). New "Me" module.
- Menu items can declare `scope`: pages whose list API is scope-filtered (employee/leave/attendance lists) are hidden when the person has no team/all scope, so nobody lands on a list showing only themselves.
- Employees page for a create-only role (`employee.update` without view): a focused "Add employee" screen.
- `core/canOpen.ts`: one rule for the route guard, dashboard links, approvals inbox, search actions. Links to pages the person cannot open are hidden or sent to the Approvals inbox.
- "All organizations" is hidden for single-org users (sidebar, settings hub, search). "Company details" needs an admin code.
- Reports hidden when the catalog is empty.
- Help: questions filtered by permission, org count and employee record; ticket tab/button only with support.raise / support.view_all / owner (the API refuses others too).

## Navigation
- Active module follows the module that owns the page (fixes Payout provider highlighting Settings).
- Collapsed rail: hovering a module opens its page list as a flyout you can move into and click; Esc closes.
- One search (top bar), no shortcut hints; the search window has a close (X) button.
- When only one tab of a group is allowed, the sidebar shows that tab's name.

## Theme
- New dark themes: **Charcoal** (neutral grey, Firebase-console style) and **Obsidian** (blue-black).
- Dark themes always get a dark sidebar (the default "light sidebar" no longer forces white in dark).
- Removed `!important` light overrides in pro.css; hard-coded whites/greys replaced with tokens; badge tone pairs (`--tone-*-fg/bg`) have dark values. Help/Report headers, today card, celebration card restyled for dark.
- Rail active icon readable on white sidebars.

## Density and guidance
- `styles/density.css`: compact scale for laptop (1280–1440) and phone.
- Settings hub: compact grouped lists in columns.
- Text fields get a format example when none is given (email, mobile, PAN, IFSC, UPI, GST, PIN, amounts); selects say "Choose …".
- Page title (i) with "what this page is for": `config/pageInfo.ts`.
- `components/PageBoundary.tsx`: a crash in one page shows a recoverable message; the shell stays.

# Round 2 (Dec 15, 2026)

## Sidebar and header
- One sidebar for every role (`components/SideNav.tsx`). Main sections only; a section with one allowed page is a plain link,
  a section with more opens a floating card (hover after a short delay, or click) listing exactly the allowed pages, with its
  settings under a divider. No permanent second column, so no empty space for narrow roles.
- Collapsed: icons with name tooltips; cards work the same. Phone: drawer with sections that expand in place.
- Keyboard: Up/Down between sections, Right/Enter opens the card, Esc closes.
- Home pages (Dashboard, Approvals, Reports, Announcements) are direct rows; Notifications stay on the bell.
- Header: the brand block in the sidebar has the top bar's height and shares one bottom line; notifications and company sit in
  their own group on the right.
- "Time off and attendance" renamed "Attendance & leave".

## Roles
- Company details (`/organization`) is readable by everyone (header company button); only the owner can edit; it is listed in
  the sidebar's Admin section only for admin roles (`navAnyOf`).
- "All settings" link on a page header shows only to people who can open Settings.

## Appearance
- Removed the sidebar colour and colour-line options (they no longer apply).
- Mode: Light, Dark, Match my device. One chosen palette per mode; all palettes kept (5 light, 6 dark incl. Charcoal and Obsidian).
- Palette cards show a miniature of the real layout.

## Page (i)
- Only on pages that need explaining (settings and complex workflows); removed from Home, Approvals, the "My" pages and simple lists.

## Surveys and polls
- Builder: "Save as draft" and "Publish now" (save, then publish; if publishing fails it stays a saved draft and says so).

## Batch 50: company status
- Company details: "Company status" card for the owner (status, impact, open request with Cancel, history,
  request deactivation / closure from can_request; form with reason, optional date up to 90 days, optional document).
- All organizations: "Deactivate" became "Request deactivation"; status badge on each company.
- Stopped company: the owner sees only a "Company suspended / closed" page with "Request reactivation"; everyone else is
  signed out with the server's message (login 403, or any 403 carrying organization_status).
- Notifications for company status open Company details → status.

## Filters and tables
- Employee picker list floats above the page (portal), opens upward when there is no room below, never clipped by a card;
  search by any part of the name or the code (e.g. "emp003").
- Phones: every DataTable row becomes a compact card (title line, then label/value lines; actions at the top right).
  Other tables scroll sideways with single-line cells.
- Phones: filter bars with more than two filters fold the extras behind a "Filters (n)" button.

# Round 3 (Dec 15, 2026)
- Approvals (sidebar row and top-bar badge) only for reporting managers (my-profile reporting_manager.is_reporting_manager)
  or people with an approval code (`APPROVER_CODES` in config/menu.ts). The badge no longer polls for others.
- Palettes: every palette has a light and a dark version (`PALETTES` in config/themes.ts); the mode picks the version.
  Midnight ↔ Obsidian, My Office ↔ My Office Night, Graphite (new) ↔ Charcoal, Emerald ↔ Emerald dark (new, replaces
  Emerald Night), Rose, Orange. New multi-colour palettes with gradient accents: Aurora, Sunset, Ocean.
- Sidebar: company name under the product name, small group headings (Work, Company), accent marker on the active row,
  section card title with an icon. Header: page title with breadcrumb, pill search, rounded account button.
