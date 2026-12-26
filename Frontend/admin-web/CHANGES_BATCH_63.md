# Admin web: backend batch 63 + 63c

## Payroll settings › Late marks (63, 63c)
- One "Late rule" choice replaces the two old switches ("Deduct pay for late arrival", "Adjust late minutes against overtime"):
  Record only / Deduct for every late minute (rate) / Allow some late days, then count one as a half or full day.
- Count rule: "Late days allowed before a penalty" (0 to 31, live hint "Every 4th late day … counts as a half day") and "That late day counts as" Half day / Full day.
- "Overtime cancels late" switch for every rule, with "Which overtime counts": Whole pay period (default) / Same day only. Help: overtime used to cancel late is not paid as overtime.
- The old keys are no longer sent (the backend still answers them for old screens).

## Payslip detail / new run (63, 63c)
- Under the payslip: "Half day (late rule): 21 Nov, 24 Nov", late days and free days used, "Late cancelled by overtime: …", and "N overtime min used to cancel late (same day / whole pay period; not paid as overtime)".

## Employee › Attendance tab (63, 63c)
- New "Late this pay period" card (attendance/late-summary/): late days, late time, counted, half/full days cut, free late days left, overtime used on late, red "Next late day is deducted" badge.

## Attendance settings (63)
- "Files from attendance devices": what to do when a file has days with app punches (Merge / Keep app punches / Use the file).
- "Face-only kiosk": on/off, where to look (branch / company), liveness check, employee-code fallback, match strictness (30–90), lead over the next person (0–30), undo seconds (0–120), biometric-notice warning, link to Face index.

## Attendance › Import from device (new page, 63)
- Wizard in a pop-up: 1 Upload (.xlsx/.csv/.txt/.dat, 10 MB) → 2 Match columns (dropdown above each column, layout chip, what the file holds, date order, find people by, saved layouts, save this layout, replace hand-marked days + reason) → 3 Check & import (counts, skipped reasons, draft payroll warning, Unknown IDs with an employee picker → saved as Device ID and checked again, day table) → Import.
- History of attendance imports with Open, Result file and Undo import (confirm). Register template download.
- Import history (Admin) opens attendance imports on this page; filters gain "Attendance from devices" and "Undone".

## Attendance › Settings › Face index (new page, 63)
- Ready / employees / no photo / not built / problem counts, problem list with how to fix and "Change photo" link, Build now / Build missing only / Refresh.

## Employees (63)
- "Device ID (optional)" on the employee form (Job tab), shown on Overview and next to the code in the list.
- Attendance list: "Device import" badge for entry_source DEVICE (also in Mark attendance).

## Navigation
- Attendance tabs: Import from device. Attendance settings list + Settings hub: Face index. Ctrl+K finds both.

Files: config/api.ts, nav.ts, menu.ts, searchActions.ts, settingsHub.ts, App.tsx; models/attendance63.ts (new), attendance.ts, payroll.ts, employees.ts, imports.ts; services/attendance63.ts (new);
pages/payroll/PayrollSettings.tsx, AttendanceAdjustments.tsx; pages/attendance/AttendanceSettings.tsx, AttendanceView.tsx, ManualAttendance.tsx, AttendanceImport.tsx (new), FaceIndex.tsx (new), attendance-import.css (new);
pages/employees/EmployeeForm.tsx, EmployeeOverview.tsx, EmployeeList.tsx, employees.css, tabs/AttendanceTab.tsx, tabs/LateCard.tsx (new); pages/imports/ImportHistory.tsx, ImportDialog.tsx.
