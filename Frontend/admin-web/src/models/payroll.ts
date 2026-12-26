/** Types for the payroll app (read from backend/app/payroll/serializers.py). Money comes as strings like "28000.00". */

export type SalaryBasis = 'CALENDAR_DAYS' | 'FIXED_30' | 'WORKING_DAYS';
export type MissingAction = 'REVIEW' | 'ABSENT' | 'SKIP';
export type PayslipMode = 'SIMPLE' | 'FULL';

export interface PayrollSettings {
  cycle_start_day: number;
  default_pay_day: number;
  currency: string;
  salary_basis: SalaryBasis;
  absent_deduction_multiplier: string;
  half_day_deduction_multiplier: string;
  unpaid_leave_multiplier: string;
  overtime_enabled: boolean;
  adjust_late_with_overtime?: boolean;
  weekly_off_work_adjustment_enabled?: boolean;
  /** batch 44 */
  off_day_extra_pay_enabled?: boolean;
  off_day_weekly_off_multiplier?: string;
  off_day_holiday_multiplier?: string;
  /** read-only here: set in attendance settings */
  comp_off_enabled?: boolean;
  /** batch 30: MANUAL (typed per payslip) | AUTO (tax app) */
  tds_mode?: 'MANUAL' | 'AUTO';
  overtime_rate_multiplier: string;
  /** Late mark deduction: late minutes (after grace) × per-minute pay × multiplier */
  late_deduction_enabled: boolean;
  late_deduction_multiplier: string;
  /** batch 63: the late rule (replaces late_deduction_enabled + adjust_late_with_overtime) */
  late_penalty_mode?: 'NONE' | 'PER_MINUTE' | 'COUNT_RULE';
  late_free_count?: number;
  late_penalty?: 'HALF_DAY' | 'FULL_DAY';
  overtime_covers_late?: boolean;
  /** batch 63c */
  late_ot_basis?: 'SAME_DAY' | 'PERIOD';
  standard_work_hours_per_day: string;
  missing_attendance_action: MissingAction;
  payslip_mode: PayslipMode;
  payroll_enabled: boolean;
  ctc_includes_employer_contributions: boolean;
}

export interface StatutorySettings {
  is_pf_applicable: boolean; pf_establishment_code: string | null; pf_org_name: string | null; pf_contribution_type: 'STATUTORY' | 'VPF' | 'COMPANY_SPECIFIC';
  is_esi_applicable: boolean; esi_employer_code: string | null; esi_org_name: string | null;
  is_pt_applicable: boolean; pt_state: number | null; pt_state_name: string | null; pt_registration_number: string | null;
  is_tds_applicable: boolean; tan_number: string | null; tds_deductor_name: string | null; tds_deductor_address: string | null;
  is_lwf_applicable: boolean; lwf_state: number | null; lwf_state_name: string | null; lwf_registration_number: string | null;
  /** read-only: which PF rates really apply, with a plain-words note from the server */
  pf_rate_info?: { rates_used: 'STANDARD' | 'COMPANY'; standard_rate_configs: number; company_rate_configs: number; vpf_employees: number; note: string };
}

export type ComponentType = 'EARNING' | 'DEDUCTION';
export type CalcType = 'FIXED' | 'PERCENTAGE';
export const COMPONENT_ROLES = ['BASIC', 'DA', 'HRA', 'ALLOWANCE', 'BONUS', 'OT', 'PF_EMPLOYEE', 'PF_EMPLOYER', 'ESI_EMPLOYEE', 'ESI_EMPLOYER', 'PT', 'TDS', 'LWF', 'OTHER'] as const;
/** Roles the system calculates itself (statutory). A balancing earning can never be one of these. */
export const STATUTORY_ROLES = ['PF_EMPLOYEE', 'PF_EMPLOYER', 'ESI_EMPLOYEE', 'ESI_EMPLOYER', 'PT', 'TDS', 'LWF'];

export interface SalaryComponent {
  id: number;
  organization: number | null; // null = system component (read-only)
  name: string;
  code: string;
  description: string | null;
  component_type: ComponentType;
  calculation_type: CalcType;
  component_role: string;
  percentage_of_component: number | null;
  is_taxable: boolean;
  is_pf_eligible: boolean;
  is_esi_eligible: boolean;
  is_active: boolean;
  display_order: number;
}

/** payroll/components/detail/: the component plus where it is used. */
export interface SalaryComponentDetail extends SalaryComponent {
  is_global: boolean;
  /** used in any salary structure: the fields in locked_fields cannot change any more */
  is_locked: boolean;
  locked_fields: string[];
  used_in_structures: { id: number; name: string; code: string; is_active: boolean }[];
  /** active components that are a percentage of this one */
  percentage_dependents: { id: number; name: string; code: string }[];
}

export interface StructureComponent {
  id: number;
  salary_component: number;
  component_code: string;
  component_name: string;
  component_type: ComponentType;
  component_role: string;
  amount: string | null;
  percentage: string | null;
  is_balancing: boolean;
}

export interface SalaryStructure {
  id: number;
  name: string;
  code: string;
  description: string | null;
  is_active: boolean;
  components: StructureComponent[];
  total_gross: string;
  /** batch 46: off = that deduction is not calculated for people on this structure (default on) */
  apply_pf?: boolean; apply_esi?: boolean; apply_pt?: boolean; apply_lwf?: boolean;
}

export interface SalaryAssignment {
  id: number;
  employee: number;
  employee_code: string;
  employee_name: string;
  salary_structure: number;
  salary_structure_name: string;
  effective_from: string;
  effective_to: string | null;
  annual_ctc: string | null;
  monthly_gross: string | null;
  reason: string | null;
}

export type RunStatus = 'DRAFT' | 'GENERATED' | 'FINALIZED';
export interface PayrollRun {
  id: number;
  period_start: string;
  period_end: string;
  status: RunStatus;
  total_employees: number;
  total_gross: string;
  total_deductions: string;
  total_net: string;
  finalized_at: string | null;
  created_at: string;
  /** batch 28: maker-checker finalisation */
  approval?: import('./approvals').ApprovalBlock | null;
}

export interface LineItem {
  id?: number;
  component_code: string;
  component_name: string;
  component_type: 'EARNING' | 'DEDUCTION' | 'LOP';
  amount: string;
  calculation_details?: Record<string, unknown> & {
    recorded_late_minutes?: string | number;
    recorded_overtime_minutes?: string | number;
    late_overtime_adjusted_minutes?: string | number;
    /** batch 29: PF / ESI / PT / LWF explanation */
    explanation?: string;
    wage_base?: string | number; ceiling?: string | number; rate?: string | number; slab?: string; effective_from?: string; source?: string;
  };
}

/** batch 63: COUNT_RULE outcome on the payslip */
export interface LateRuleOut {
  free: number; penalty: 'HALF_DAY' | 'FULL_DAY'; late_days: number; free_used: number;
  penalty_days: string[]; covered_by_overtime: string[];
  ot_basis?: 'SAME_DAY' | 'PERIOD' | null; ot_used_minutes?: number;
}
export interface Breakdown {
  adjust_late_with_overtime?: boolean;
  late_penalty_mode?: 'NONE' | 'PER_MINUTE' | 'COUNT_RULE';
  late_rule?: LateRuleOut | null;
  /** batch 63c: PERIOD | SAME_DAY | COUNT_RULE_PERIOD | COUNT_RULE_SAME_DAY */
  late_overtime_basis?: string | null;
  late_overtime_adjusted_minutes?: number;
  late_minutes_after_adjustment?: number;
  overtime_minutes_after_adjustment?: number;
  weekly_off_work_adjustment_enabled?: boolean;
  absent_days_before_adjustment?: string;
  weekly_off_worked_days?: string;
  weekly_off_credit_days?: string;
  warnings?: string[];
  attendance_notes?: string[];
  base_days?: string;
  payable_days?: string;
  working_days?: string;
  per_day_rate?: string;
  earned_ratio?: string;
  effective_absent_equivalent?: string;
  not_employed_days?: string;
  payslip_mode?: string;
  salary_basis?: string;
  employer_costs?: Record<string, string>;
}

export type GenStatus = 'GENERATED' | 'SKIPPED' | 'ERROR';
export type PayStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID';
export interface PayrollRecord {
  id: number;
  payroll_run: number;
  employee: number;
  employee_code: string;
  employee_name: string;
  period_start: string;
  period_end: string;
  payroll_month: string;
  present_days: string; half_days: string; absent_days: string; paid_leave_days: string; unpaid_leave_days: string;
  holiday_days: string; weekly_off_days: string; overtime_hours: string; late_minutes?: number;
  monthly_salary: string; per_day_rate: string;
  pf_employee: string; pf_employer: string; eps: string; edli: string; esi_employee: string; esi_employer: string;
  pt: string; tds: string; lwf_employee: string; lwf_employer: string; other_deductions: string;
  gross_earnings: string; total_deductions: string; net: string;
  payment_status: PayStatus; paid_amount: string; remaining: string; upi_link: string | null;
  generation_status: GenStatus; generation_notes: string | null;
  requires_review: boolean; review_notes: string | null;
  breakdown: Breakdown | null;
  line_items: LineItem[];
}

export interface RunDetail extends PayrollRun { records: PayrollRecord[] }

export type PayMode = 'BANK_TRANSFER' | 'CASH' | 'UPI' | 'CHEQUE';
export const PAY_MODES: { value: PayMode; label: string }[] = [
  { value: 'BANK_TRANSFER', label: 'Bank transfer' }, { value: 'UPI', label: 'UPI' }, { value: 'CHEQUE', label: 'Cheque' }, { value: 'CASH', label: 'Cash' },
];
export interface Payment {
  id: number;
  payroll_record: number;
  employee_code: string;
  employee_name: string;
  amount: string;
  payment_date: string;
  payment_mode: PayMode;
  transaction_reference: string | null;
  notes: string | null;
  created_at: string;
}

export interface PreviewEmployee {
  employee_id: number; employee_code: string; employee_name: string;
  present_days: string; half_days: string; absent_days: string; paid_leave_days: string; unpaid_leave_days: string;
  holiday_days: string; weekly_off_days: string; overtime_hours: string; late_minutes?: number;
  gross_earnings: string; total_deductions: string; net: string; requires_review: boolean;
  breakdown?: Breakdown | null;
  line_items: LineItem[];
}
export interface Preview {
  period_start: string; period_end: string; total_employees: number; employees_requiring_review: number;
  total_gross: string; total_deductions: string; total_net: string;
  errors: { employee_id: number; employee_code?: string; employee_name?: string; message: string }[];
  employees: PreviewEmployee[];
}

export interface CtcBreakup {
  monthly_gross: string; annual_gross: string;
  earnings: { code: string; name: string; monthly: string; annual: string }[];
  employer_contributions: { pf_employer: string; edli: string; esi_employer: string; lwf_employer: string; total: string };
  ctc_includes_employer_contributions: boolean;
  monthly_ctc: string; annual_ctc: string;
}

export interface CalcResult {
  gross_earnings: string; total_deductions: string; net: string; per_day_rate: string; monthly_salary: string;
  late_minutes?: number; late_deduction?: string;
  line_items: LineItem[]; warnings: string[];
  breakdown: Breakdown;
  settings_used: Record<string, string | boolean>;
  period: { period_start: string; period_end: string; period_days: string };
  structure: { id: number; name: string } | null;
  ctc_breakup?: CtcBreakup | null;
  pf_employee: string; esi_employee: string; pt: string; lwf_employee: string; tds: string; other_deductions: string;
}

// ---------------------------------------------------------------- batch 29: statutory rates in effect, arrears
export interface EffectiveRates {
  as_of_date: string;
  applies: { pf: boolean; esi: boolean; pt: boolean; lwf: boolean; tds: boolean };
  rates: { component_code: string; rate: string | null; wage_ceiling: string | null; calculation_base: string | null;
    effective_from: string | null; effective_to: string | null; set_by: 'organization' | 'platform' | null; notification_reference: string | null }[];
  pt_slabs: { state: string | null; income_from: string; income_to: string | null; amount: string | null; february_override: boolean; additional_amount: string; effective_from: string; gender?: '' | 'MALE' | 'FEMALE' | null }[];
  pt_default_state: string | null;
}
export interface ArrearPreviewRow { run_id: number; period: string; paid_gross?: string; revised_gross?: string; difference?: string; arrear_id?: number; skipped?: string }
export interface ArrearResult { rows: ArrearPreviewRow[]; total: string; created: number; dry_run: boolean }
export interface ArrearEntry {
  id: number; employee: { id: number; employee_code: string; name: string };
  source_run_id: number; period_start: string; period_end: string; paid_gross: string; revised_gross: string; amount: string;
  reason: string; status: 'PENDING' | 'PAID' | 'CANCELLED'; paid_in_record_id: number | null; paid_in_run_id: number | null; created_at: string;
}
