# Super admin console: batches 48, 50, 51 (Dec 15, 2026)

All new screens follow the console's existing components (PageHead, Card, Modal, Badge, Stat, Tabs, chips, table).

## Batch 50: company status
- New page **Company Requests** (`/company-requests`, sidebar under Tenants, red count of pending requests, refreshed every
  2 minutes and after each review): filter by status (Pending default) and type; company with owner and current status,
  request, effective date, reason, document, requested by/when; Approve (optional note; says whether it applies now or on
  the effective date) / Reject (note required, min 3).
- Organization page: **Status** card (status, since, active employees, people with login, reason, open request with a link
  to the queue, history of changes and earlier requests) with Suspend / Close / Reactivate (reason 5-2000; pending owner
  requests are cancelled by the server).
- Organizations list: status filter (Active default, Suspended, Closed, All Statuses); non-active companies show a badge.
- Ticket category "Company Settings" (COMPANY_SETTINGS) in the Support filter.

## Batch 51: company codes
- New Organization form: **Code Letters** (2-4, live check while typing, "Use <suggestion>"; empty = suggested from the name).
- Organization page: **Company Code** card (code, letters, how new employee codes look) with
  **Change Letters** (live check -> preview: old/new letters and company code, next employee code, warning -> confirm) and
  **Renumber Employees** (preview table old code -> new code -> confirm; the server's message is shown when the company
  already has a finalised payroll).
- Note: organization/detail/ does not return code_prefix; the letters are read from the company code (QS261023 -> QS).
  Older codes in another format show "Not set". Adding code_prefix to OrganizationSerializer would make this exact.

## Batch 48: storage
- New page **Storage** (`/storage`, sidebar under System), tabs:
  - Usage: total size, files, orphans, last scan; Scan Now (checks every 30 s while a scan runs); by file type (cleanable vs
    kept, Clean button); trend of the last scans; by company (sortable; platform and unlinked rows explained);
    empty state before the first scan.
  - Retention Rules: switch + days / keep last N backups per file type, rule text, last run, Default, Clean Now; Save sends
    only changed rows; range checks (7-3650 days, 1-100 backups) and server errors per row.
  - Clean Now dialog: days or keep-last, optional company -> preview (files, estimated size, by company, examples) ->
    red confirm -> log.
  - Orphan Files: count, size, scan time, note, by folder, examples, Delete Orphan Files (confirm).
  - Clean-up Log: filters run type / file type / status; Manual blue, Automatic grey, Orphans purple; running spinner
    (refreshes every 15 s), failed with error; "~" before estimated sizes.
