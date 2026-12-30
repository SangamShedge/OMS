/** Data import (batch 51): employees, leave opening balances, salaries from an Excel / CSV file. */
export type ImportKind = 'EMPLOYEES' | 'LEAVE_BALANCES' | 'SALARY' | 'EXPENSES';
export type ImportStatus = 'PREVIEW' | 'QUEUED' | 'RUNNING' | 'DONE' | 'FAILED' | 'CANCELLED' | 'UNDONE';

export interface ImportJob {
  id: number; kind: ImportKind; kind_label: string; status: ImportStatus; status_label: string; file_name: string; create_logins: boolean;
  total_rows: number; valid_rows: number; error_rows: number; done_rows: number; failed_rows: number; error: string | null;
  ignored_columns: string[]; created_by_name: string | null; created_at: string; started_at: string | null; finished_at: string | null;
}
export interface ImportRowError { row: number; label: string; errors: Record<string, string[]> }
export interface ImportSample { row: number; label: string; data: Record<string, unknown> }
export interface ImportResult { row: number; status: 'DONE' | 'FAILED' | 'SKIPPED'; label: string; message?: string; ref?: { employee_id?: number; employee_code?: string; login?: boolean } }
export interface ImportJobDetail extends ImportJob { errors: ImportRowError[]; sample: ImportSample[]; results: ImportResult[] }

export const IMPORT_KINDS: Record<ImportKind, { title: string; perm: string; what: string; note?: string }> = {
  EMPLOYEES: { title: 'Import employees', perm: 'employee.update', what: 'employees',
    note: 'Employee codes are given automatically. Departments, designations, branches and access roles must already exist. A reporting manager can be an employee code, an old staff number, or a row above in the same file.' },
  LEAVE_BALANCES: { title: 'Import opening balances', perm: 'settings.manage', what: 'leave balances',
    note: 'Sets each person’s opening balance for the leave year and records it in the leave ledger. Leave types must already exist.' },
  SALARY: { title: 'Import salaries', perm: 'salary.assign', what: 'salary assignments',
    note: 'Payroll settings must be saved first, and “Effective from” must be the first day of a payroll cycle. Salary structures must already exist; overlapping assignments are errors.' },
  // batch 66
  EXPENSES: { title: 'Import expenses', perm: 'expense.manage', what: 'company expenses',
    note: 'Up to 1,000 bills per file. Vendors and projects must already exist. Rows that look like a bill already saved (same date, amount, vendor and reference or title) are errors. A finished import can be undone.' },
};
export interface ImportUndo { undone: number; skipped: { expense_number: string; reason: string }[] }
export const ACTIVE_IMPORT: ImportStatus[] = ['QUEUED', 'RUNNING'];
