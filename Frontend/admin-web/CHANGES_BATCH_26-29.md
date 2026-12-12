# Admin panel changes for backend batches 26-29

Batch 26 (work diary) was already fully covered. Endpoint coverage is now 283 of 283 in-scope admin APIs (see API_COVERAGE.md).

## New screens
- Approvals inbox (/approvals): every request waiting on you, with an Approve/Reject in place for maker-checker items. A badge in the top bar shows the count.
- Approval workflows (/approvals/workflows): one or two approval steps per module, and whether the owner may approve every step.
- Gate passes (/gatepass), Gate desk (/gatepass/desk) and Gate pass settings (/gatepass/settings).
- Probation (/employees/probation): confirm, extend and view history.
- Comp-off requests (/leave/comp-off) and Optional holiday requests (/leave/optional-holidays).
- Arrears (/payroll/arrears): calculate with a preview first, list and cancel.
- Statutory rates (/payroll/statutory-rates): rates in effect on a date, plus PT slabs.

## Changed screens
- Leave, reimbursements, attendance corrections, shift swaps and work diary now show the approval steps (step N of 2) returned in the new `approval` block.
- Payroll runs: "Waiting for checker" state, confirm finalisation by a second person, and withdraw.
- Payout history: new AWAITING_APPROVAL and CANCELLED statuses, plus withdraw.
- Shifts: unpaid breaks editor and a Breaks column. Punch detail shows the break deduction.
- Attendance settings: deduct unpaid breaks, comp-off, comp-off expiry and window days, optional holidays per year.
- Holidays: limit a holiday to some branches.
- Employee form and overview: probation end date and status.
- Payslip record: deduction explanation and arrears note.
- Salary structures: Edit loads the full structure first.

## Not included
- Social media and organization list/detail/deactivate/assign-user (left out as agreed earlier).
- The employee list still pages in the browser; server paging is optional in batch 29.
