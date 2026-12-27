import { EP } from '../config/api';
import { post, postBlob } from '../core/http';

/** Batch 65: annual salary statement. financial_year = starting year (2026 = Apr 2026 - Mar 2027). */
export interface StatementMonth {
  month: string; payroll_record_id: number | null; period_start?: string; period_end?: string;
  gross?: string; deductions?: string; net?: string; paid?: string; lop_days?: string; payment_status?: string;
}
export interface Statement {
  financial_year: number; label: string; from: string; to: string; employee_id: number; employee_code: string; employee_name: string;
  payslip_mode: string; payslips: number; months: StatementMonth[];
  components: { type: 'EARNING' | 'DEDUCTION'; name: string; months: (string | null)[]; total: string }[];
  totals: { gross: string; deductions: string; net: string; paid: string; lop_days: string; pf_employer: string; esi_employer: string };
}
export const statement = (employee_id: number, financial_year: number) =>
  post<Statement>(EP.salaryStatement, { employee_id, financial_year, format: 'json' });
export const statementFile = (employee_id: number, financial_year: number, format: 'pdf' | 'zip') =>
  postBlob(EP.salaryStatement, { employee_id, financial_year, format }, `salary-statement-${financial_year}.${format}`);
export const statementBulk = (financial_year: number, employee_ids?: number[]) =>
  postBlob(EP.salaryStatementBulk, { financial_year, ...(employee_ids?.length ? { employee_ids } : {}) }, `salary-statements-${financial_year}.zip`);

/** Current financial year's starting year (April onwards = this year). */
export const currentFy = (d = new Date()) => (d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1);
/** Picker options: this year and the 5 before it, as "2026-27 (Apr 2026 – Mar 2027)". */
export const fyOptions = (n = 6) => Array.from({ length: n }, (_, i) => currentFy() - i)
  .map((y) => ({ value: String(y), label: `${y}-${String((y + 1) % 100).padStart(2, '0')} (Apr ${y} – Mar ${y + 1})` }));
