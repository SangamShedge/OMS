# Admin web: batch 65 + queued UI fixes (27 Dec 2026)

Includes everything in CHANGES_BATCH_64.md (batch 63d, 64, 64b).

## Batch 65
- **Employee › Salary › Payslips: "Yearly statement"** pop-up with a financial year picker (Apr–Mar). It shows 12 months (gross, deductions, net, payment) and totals, and offers **Download statement (PDF)** and **All payslips (ZIP)**.
- **Payroll › Pay runs: "Yearly statements"** downloads one ZIP with every employee's statement for a financial year (up to 500 people).
- Roles screen: nothing to change (it builds from the server's permission list, which now hides switched-off modules).

## Face index moved into Attendance settings
- Face-only kiosk card: a status line ("212 of 251 ready · 39 need a photo") with **Manage face index**, which opens the list, Build now / Build missing only, and the photos with problems in a pop-up. The line turns amber when face-only is on but nobody can be recognised.
- The separate Face index page is gone from the sidebar, the Settings page and Ctrl+K; the old link redirects to Attendance settings.

## Attendance mode wording
- Punch only (app / kiosk) · Manual entry only (HR marks attendance) · Both (app / kiosk punch + HR can mark days), with a hint under the box that explains the choice.
- Kiosk card warns "Kiosks can't punch while attendance mode is Manual entry only."

## Contact support easier to find
- Help: **Contact support** button always at the top (next to the search, on both tabs).
- A search with no answers offers Contact support, with your search words as the ticket subject.
- Profile menu (top right): **Help & answers** and **Contact support**.
- Ctrl+K: "ticket", "support", "problem", "issue" … open the Contact support pop-up.

## Ticket conversations
- Help › support ticket and Office › Helpdesk ticket: the conversation scrolls inside its card (height fits the screen), opens at the newest message and keeps the reply box in view. Phones scroll the whole page as before.

## Quick date ranges
- Every Today / Yesterday … bar (attendance daily, register, employee attendance tab, corrections, leave applications, work diary, front desk): **Today · Yesterday · Last 7 days · Last 30 days · This month · Last month · Custom**.
- Pages with optional From / To boxes get chips **Any time · Last 7 days · Last 30 days · This month · Last month**: shift swaps, gate passes, company expenses, reimbursements, payout history, audit log.
- Reports with From / To: **Dates: Last 7 days · Last 30 days · This month · Last month** chips that apply straight away.
