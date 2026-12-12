# Admin panel changes for backend batches 26-31

Batch 26 (work diary) was already fully covered. Endpoint coverage is now 313 of 313 in-scope admin APIs (see API_COVERAGE.md).

## Batch 30 and 31 (second update)
- Income tax (Payroll › Income tax): Tax declarations list with proof filters; an employee tax page with proofs (approve with an editable amount, reject with a reason), change or lock the regime, an old vs new regime worksheet, and the tax statement PDF; Form 138 (TDS return) quarterly data with Excel download; Income tax settings (TDS mode and the regime, declaration and proof windows).
- Payroll settings: new "TDS mode" (Manual / Automatic). Payslip TDS lines show their explanation.
- Exits (People › Exits): list with Pending / Serving notice / Completed / All, exit page with approval, notice and exit interview details, handover checklist (asset items return the asset), full & final settlement (calculate, add or remove lines, approve, reopen, mark paid, PDF), Complete exit (shows what is still blocking), and Exit settings.
- Employee profile: "Start exit" button and a banner when the employee has an exit in progress.
- Pay run page: "Statutory returns" card with PF ECR (.txt for EPFO and Excel), ESI, PT and LWF (view and Excel), with warnings.
- Approvals inbox: resignations / exits added.

## Approval screens made easier to read
- Approval workflows no longer show permission codes such as leave.approve. Each step lists the access roles that can approve (for example Department Manager, HR Manager, Owner) and the permission in plain words.
- (i) buttons and a "What these settings mean" box explain number of approvers, maker-checker, first and final approver, and the owner switch. The same help appears on the Approvals inbox, the approval steps on each request, the pay run "Waiting for checker" banner and Gate pass settings.

## Batch 26-29 (first update)
### New screens
- Approvals inbox (/approvals): every request waiting on you, with an Approve/Reject in place for maker-checker items. A badge in the top bar shows the count.
- Approval workflows (/approvals/workflows): one or two approval steps per module, and whether the owner may approve every step.
- Gate passes (/gatepass), Gate desk (/gatepass/desk) and Gate pass settings (/gatepass/settings).
- Probation (/employees/probation): confirm, extend and view history.
- Comp-off requests (/leave/comp-off) and Optional holiday requests (/leave/optional-holidays).
- Arrears (/payroll/arrears): calculate with a preview first, list and cancel.
- Statutory rates (/payroll/statutory-rates): rates in effect on a date, plus PT slabs.

### Changed screens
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
