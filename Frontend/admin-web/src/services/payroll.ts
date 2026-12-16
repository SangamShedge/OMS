import { EP } from '../config/api';
import { post, postBlob } from '../core/http';
import { clean } from '../core/helpers';
import type { ApiResult } from '../models/common';
import type {
  CalcResult, PayrollRecord, PayrollRun, PayrollSettings, Payment, Preview, RunDetail, SalaryAssignment, SalaryComponent, SalaryComponentDetail,
  SalaryStructure, StatutorySettings,
} from '../models/payroll';

/** payroll app (admin side). One function per endpoint. Statutory rate/slab (super admin) and my/* (employee app) are not used here. */

// ---------------------------------------------------------------- settings
export const settingsGet = () => post<PayrollSettings>(EP.payrollSettings, {});
export const settingsSave = (f: Record<string, unknown>) => post<PayrollSettings>(EP.payrollSettings, f);
export const statutoryGet = () => post<StatutorySettings>(EP.payrollStatutory, {});
export const statutorySave = (f: Record<string, unknown>) => post<StatutorySettings>(EP.payrollStatutory, f);

// ---------------------------------------------------------------- components / structures
export const componentList = (f: { component_type?: string; is_active?: boolean } = {}) => post<SalaryComponent[]>(EP.componentList, clean(f));
export const componentCreate = (f: Record<string, unknown>) => post<SalaryComponent>(EP.componentCreate, f);
export const componentDetail = (component_id: number) => post<SalaryComponentDetail>(EP.componentDetail, { component_id });
/** send only the fields that changed; { is_active: true } reactivates */
export const componentUpdate = (component_id: number, f: Record<string, unknown>) => post<SalaryComponentDetail>(EP.componentUpdate, { component_id, ...f });
export const componentDeactivate = (component_id: number) => post(EP.componentDeactivate, { component_id });
export const structureList = (is_active?: boolean) => post<SalaryStructure[]>(EP.structureList, clean({ is_active }));
export const structureCreate = (f: Record<string, unknown>) => post<SalaryStructure>(EP.structureCreate, f);
export const structureUpdate = (structure_id: number, f: Record<string, unknown>) => post<SalaryStructure>(EP.structureUpdate, { structure_id, ...f });
export const structureDeactivate = (structure_id: number) => post(EP.structureDeactivate, { structure_id });

// ---------------------------------------------------------------- assignments
export const assignmentList = (f: { employee_id?: number; as_of_date?: string } = {}) => post<SalaryAssignment[]>(EP.salaryAssignList, clean(f));
export const assignmentCreate = (f: Record<string, unknown>) => post<SalaryAssignment>(EP.salaryAssignCreate, f);
export const assignmentUpdate = (assignment_id: number, f: Record<string, unknown>) => post<SalaryAssignment>(EP.salaryAssignUpdate, { assignment_id, ...f });
export const assignmentBulk = (f: Record<string, unknown>) => post<{ created_count: number; assignments: SalaryAssignment[] }>(EP.salaryAssignBulk, f);
export const assignmentBulkClose = (assignment_ids: number[], effective_to: string) =>
  post<{ closed_count: number }>(EP.salaryAssignBulkClose, { assignment_ids, effective_to });

// ---------------------------------------------------------------- runs
export type PreviewInput = { period_start: string; period_end: string } | { reference_month: string };
export const runPreview = (f: PreviewInput) => post<Preview>(EP.runPreview, f as unknown as Record<string, unknown>);
export const runCreate = (period_start: string, period_end: string) => post<PayrollRun>(EP.runCreate, { period_start, period_end });
export const runList = (status?: string) => post<PayrollRun[]>(EP.runList, clean({ status }));
export const runDetail = (payroll_run_id: number) => post<RunDetail>(EP.runDetail, { payroll_run_id });
export interface GenerateResult {
  payroll_run_id: number; status: string; generated_count: number; skipped_count: number; error_count: number;
  errors: { employee_id: number; employee_code?: string; employee_name?: string; message: string }[];
  totals?: { total_employees: number; total_gross: string; total_deductions: string; total_net: string };
}
export const runGenerate = (payroll_run_id: number) => post<GenerateResult>(EP.runGenerate, { payroll_run_id });
export const runReopen = (payroll_run_id: number, reason: string) => post<PayrollRun>(EP.runReopen, { payroll_run_id, reason });
export const paymentVoid = (payment_id: number, reason: string) => post<{ voided_payment_id: number; payroll_record_id: number; paid_amount: string; payment_status: string }>(EP.paymentVoid, { payment_id, reason });
export const runFinalize = (payroll_run_id: number) => post<PayrollRun>(EP.runFinalize, { payroll_run_id });

// ---------------------------------------------------------------- records, payments, payslips
export const recordList = (f: { payroll_run_id?: number; employee_id?: number; payment_status?: string; generation_status?: string } = {}) => post<PayrollRecord[]>(EP.recordList, clean(f));
export const recordUpdate = (f: { payroll_record_id: number; tds?: string; other_deductions?: string; review_notes?: string; recompute?: boolean }) =>
  post<PayrollRecord>(EP.recordUpdate, clean(f as unknown as Record<string, unknown>));
export const paymentRecord = (f: Record<string, unknown>) => post<{ payment: Payment; record_status: { remaining: string; payment_status: string } }>(EP.paymentRecord, f);
export const paymentBulk = (f: Record<string, unknown>) =>
  post<{ payments_recorded: number; payments: Payment[]; errors: { employee_id: number; employee_code?: string; message: string }[] }>(EP.paymentBulk, f);
export const paymentList = (f: { payroll_record_id?: number; payroll_run_id?: number; employee_id?: number } = {}) => post<Payment[]>(EP.paymentList, clean(f));
export const payslipDownload = (payroll_record_id: number) => postBlob(EP.payslipDownload, { payroll_record_id });

// ---------------------------------------------------------------- calculator
export const calculate = (f: Record<string, unknown>): Promise<ApiResult<CalcResult>> => post<CalcResult>(EP.payrollCalculator, clean(f));

// ---------------------------------------------------------------- batch 29: statutory rates in effect, arrears, one structure
import type { ArrearEntry, ArrearResult, EffectiveRates } from '../models/payroll';
export const statutoryEffective = (as_of_date?: string) => post<EffectiveRates>(EP.statutoryEffective, clean({ as_of_date }));
export const structureDetail = (structure_id: number) => post<SalaryStructure>(EP.structureDetail, { structure_id });
export const arrearsCalculate = (f: { employee_id: number; from_date: string; dry_run: boolean; reason?: string }) =>
  post<ArrearResult>(EP.arrearsCalculate, { ...f });
export const arrearsList = (f: { employee_id?: number; status?: string } = {}) => post<ArrearEntry[]>(EP.arrearsList, clean(f));
export const arrearsCancel = (arrear_id: number) => post<ArrearEntry>(EP.arrearsCancel, { arrear_id });

// ---------------------------------------------------------------- batch 31: monthly statutory returns from a GENERATED / FINALIZED run
export type StatutoryReturn = 'pf-ecr' | 'esi' | 'pt' | 'lwf';
export interface StatutoryReport {
  report: string; title: string; filters: Record<string, string | number>;
  columns: { key: string; label: string; type: string }[]; rows: Record<string, unknown>[];
  totals: Record<string, unknown> | null; warnings: string[]; by_state?: Record<string, unknown>[] | Record<string, unknown>;
}
const RETURN_EP: Record<StatutoryReturn, keyof typeof EP> = { 'pf-ecr': 'pfEcr', esi: 'esiReturn', pt: 'ptReturn', lwf: 'lwfReturn' };
export const statutoryReturn = (kind: StatutoryReturn, run_id: number) => post<StatutoryReport>(EP[RETURN_EP[kind]], { run_id, format: 'json' });
export const statutoryReturnFile = (kind: StatutoryReturn, run_id: number, format: 'xlsx' | 'txt') =>
  postBlob(EP[RETURN_EP[kind]], { run_id, format }, `${kind}_${run_id}.${format}`);

// ---------------------------------------------------------------- batch 49: variance report + accounting journal
export interface VarianceChange { previous: string; current: string; change: string; change_percent: string | null }
export interface VarianceRow {
  employee_id: number; employee_code: string; name: string; department: string | null; status: 'NEW' | 'LEFT' | 'CHANGED' | 'MINOR' | 'SAME';
  previous_gross: string; current_gross: string; previous_net: string; current_net: string; net_change: string; net_change_percent: string | null;
  previous_unpaid_days?: string; current_unpaid_days?: string; reasons: string[]; reasons_text: string;
}
export interface VarianceReport {
  run: { id: number; period_start: string; period_end: string; status: string } & Record<string, unknown>;
  compared_run: ({ id: number; period_start: string; period_end: string; status: string } & Record<string, unknown>) | null;
  threshold_percent: string | number;
  summary: null | {
    previous: Record<string, string>; current: Record<string, string>; change: Record<string, string>;
    change_percent: Record<'employees' | 'gross' | 'deductions' | 'net' | 'employer_cost', string | null>;
    counts: Record<'NEW' | 'LEFT' | 'CHANGED' | 'MINOR' | 'SAME', number>;
  };
  components: { component_code: string; component_name: string; component_type: string; previous: string; current: string; change: string; change_percent: string | null }[];
  rows: VarianceRow[]; warnings: string[];
}
export type VarianceInput = { run_id: number; compare_run_id?: number; threshold_percent?: number; only_changes?: boolean };
export const varianceReport = (f: VarianceInput) => post<VarianceReport>(EP.payrollVariance, { ...clean(f), format: 'json' });
export const varianceFile = (f: VarianceInput) => postBlob(EP.payrollVariance, { ...clean(f), format: 'xlsx' }, `payroll_variance_${f.run_id}.xlsx`);

export type JournalGroup = 'none' | 'department' | 'branch';
export interface Journal {
  run: Record<string, unknown>; voucher_no: string; voucher_date: string; narration: string; group_by: JournalGroup; employees: number;
  entries: { ledger: string; cost_centre: string | null; debit: string; credit: string }[];
  total_debit: string; total_credit: string; balanced: boolean; warnings: string[];
}
export const journalGet = (f: { run_id: number; group_by: JournalGroup }) => post<Journal>(EP.accountingJournal, { ...f, format: 'json' });
export const journalFile = (f: { run_id: number; group_by: JournalGroup; tally_company?: string }, format: 'xlsx' | 'csv' | 'tally') =>
  postBlob(EP.accountingJournal, { ...clean(f), format }, `payroll_journal_${f.run_id}.${format === 'tally' ? 'xml' : format}`);
export interface AccountingSettings {
  voucher_prefix: string; ledgers: { head: string; label: string; ledger: string; default: string }[];
  component_ledgers: Record<string, string>; known_component_codes: string[]; updated_at?: string;
}
export const accountingSettingsGet = () => post<AccountingSettings>(EP.accountingSettings, {});
export const accountingSettingsSave = (f: { voucher_prefix?: string; ledgers?: Record<string, string>; component_ledgers?: Record<string, string> }) => post<AccountingSettings>(EP.accountingSettings, f);
