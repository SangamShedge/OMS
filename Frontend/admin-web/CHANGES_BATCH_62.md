# Batch 62 (admin web)

Built on repo commit 95f1fdd (batch 61). Backend: OMS-TEST-BACKEND 76290da (batches 61b and 62). Type check passes; all 492 admin endpoints wired.

## Wording: two-factor authentication (2FA)
- One term everywhere: "Two-factor authentication (2FA)" in titles, "2FA" in buttons and short text. "OTP" stays only for the forgot-password code.
- Company page renamed **Security & 2FA** (/settings/security). Personal page renamed **My security & 2FA** (/security).
- Employee page: **Reset 2FA**. Login code screen: "Two-factor authentication" and "2FA code".

## Finding Billing and key settings
- Sidebar › Admin: new **Company account** entry with tabs Plan & billing, Storage, Security & 2FA.
- Settings page: **Quick access** tiles at the top (Plan & billing with live plan status, Security & 2FA, Storage with % used, Company details, Access roles), plus a sticky **Areas** list on the left that jumps to each section.
- Account menu: **Plan & billing** and **All settings** (owners and settings.manage only).
- Ctrl+K: "Plan & billing: pay a bill", "Upgrade or change plan", "Check storage used", "Turn on 2FA for the company", "Post a job opening", "Open the org chart".
- Everything still follows permissions.

## Fixes
- Recruitment › **Job openings** tab added (the page existed, but nothing linked to it).

## Batch 61b
- Employee page › More: **Remove photo** (confirm). My profile: **Remove picture** (confirm).
- Employee form: changing the login email shows "Google sign-in will need to be connected again with the new email."

## Batch 62
- **Interviews**: schedule form with meeting link (video), place (in person), length, note for the candidate, and "Email the candidate and interviewer". Interviewer clash asks "Save anyway?". Server warnings show as a yellow note.
- **Rounds strip** on the applicant page. **Mark result** (Pass / Fail / On hold / No-show + feedback), then a suggested next step with one button. Nothing changes until it is clicked.
- **Job opening form**: interview rounds list (add, reorder, remove; max 10).
- **Applicant list**: checkboxes plus a bulk bar (Shortlist / Reject / Schedule / Email) with "X done, Y skipped" and reasons. New columns: Next interview, Rounds. **Export** to Excel.
- **Reject**: "Email the candidate" tick. **Recruitment settings** (renamed from Interview criteria): "Always email rejected candidates" switch.
- **Onboarding**: red box when the login email or mobile is already taken, with "Use a work email for the login" / "Convert without a login". New Work email and Login uses fields.
- **Careers page**: brand colour picker and tagline.
- **Employees**: Work email and "Login uses: Personal / Work" on the form and profile.
- **Org chart** page (People › Org chart): tree with today's status dots, "+N" to open a team, pending badges, search, "No manager set", "Reporting loops" with Fix, and a side panel with Open profile and Change manager.
- **Approval workflows**: read-only "How approvals work" (steps, roles, reporting manager, warnings) and "Check for an employee".
- **Recurring expenses**: fixed or variable amount, due day, reminder days, make bills automatically, auto-debit, new frequencies (every 2 / 6 months), next due column. Bills without an amount show "Enter amount"; auto-made bills show "Auto"; paying needs an amount.
- **Exits**: "Deceased" (DECEASED). Old DEATH records still show as Deceased.
- **Updated terms**: banner for everyone who must accept, an accept screen from subscriptions/legal/my/ (what changed, text or link), and a blocking screen when any request answers 428.

## Update (62b): Job openings redesign, Team structure
- **Org chart renamed Team structure** (sidebar, search, page title "Team structure · Who reports to whom").
- Team structure is now a **top-down tree with connector lines**; each card shows photo, name, role, department and today's status dot. The pill under a card opens or closes that person's team.
- Person details open in a **pop-up** (same as other pages), with "Change" next to the manager.
- **Job openings**: list first, with All / Open / Draft / Closed tiles (click to filter), a careers-page strip, and cleaner rows (meta, link with Copy, application count that opens Applicants).
- Careers page settings open in a **pop-up** from the "Careers page" button.
- **Opening form** in sections (Basics, Role details, Pay and dates, Application form, Interview rounds), with every backend field (department, designation, branch, experience range, positions, closing date, résumé required, custom questions) and an example or hint in each field.

## 62c: Team structure for large companies (200+ people)
- The tree sits in a zoomable box: zoom buttons (−, %, +), Fit to screen, Reset view, Ctrl + mouse wheel zooms at the pointer, + / − / 0 keys.
- Drag to move around the tree like a map; plain mouse wheel / trackpad scroll pans.
- "Expand a level" opens the next level for everyone (loads teams 8 at a time); "Collapse all" folds back to the top.
- Teams with more than 8 direct reports show as a neat 5-column grid in a dashed "Name's team · N people" box, instead of one very long row.
- Person pop-up has "Show in tree": opens the path to that person, moves the view to them and briefly highlights the card.
- Opens at 100% with the top person centred; stays centred while the first teams load.
- Files: pages/employees/OrgChart.tsx, pages/employees/orgchart.css. No new API calls.

## 62d: one search result per page, new address
- Ctrl+K search: a shortcut that opens a page already in the list now only adds its search words to that page's row, so each page shows once (e.g. typing "team structure" or "org chart" shows one "Team structure" row).
- Team structure address is now /employees/team-structure; the old /employees/org-chart link redirects to it.
- Files: components/CommandPalette.tsx, config/searchActions.ts, config/nav.ts, config/menu.ts, App.tsx.
