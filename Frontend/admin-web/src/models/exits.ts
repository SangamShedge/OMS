import type { ApprovalBlock } from './approvals';

/** Exits and full & final settlement (backend batch 31). */
export type ExitType = 'RESIGNATION' | 'TERMINATION' | 'RETIREMENT' | 'END_OF_CONTRACT' | 'ABSCONDING' | 'DECEASED' | 'DEATH';
export type ExitStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN' | 'COMPLETED';
export type SettlementStatus = 'DRAFT' | 'APPROVED' | 'PAID';

export interface ChecklistItem {
  id: number; title: string; owner: string; status: 'PENDING' | 'DONE' | 'NOT_APPLICABLE'; note: string;
  asset_assignment_id: number | null; done_by_name: string | null; done_at: string | null;
}
export interface FnfLine {
  id: number; code: string; name: string; line_type: 'EARNING' | 'DEDUCTION'; amount: string; is_manual: boolean;
  details: { explanation?: string; note?: string; [k: string]: unknown } | null;
}
export interface Settlement {
  id: number; exit_id: number; status: SettlementStatus; total_earnings: string; total_deductions: string; net_payable: string;
  due_date: string | null; overdue: boolean; warnings: string[]; calculated_at: string | null; calculated_by_name: string | null;
  approved_at: string | null; approved_by_name: string | null; paid_on: string | null; payment_mode: string; payment_reference: string;
  notes: string; lines?: FnfLine[];
  /** batch 33: direct pay is on for settlements, a provider is set up and no payout is open */
  can_direct_pay?: boolean;
}
export interface ExitRow {
  id: number; employee: { id: number; employee_code: string; name: string; joining_date: string | null };
  exit_type: ExitType; initiated_by: 'EMPLOYEE' | 'ORGANIZATION'; reason_category: string; reason: string;
  submitted_on: string; notice_days: number; requested_last_day: string | null; last_working_day: string | null;
  notice_shortfall_days: number; notice_recovery_waived: boolean; is_fixed_term: boolean; status: ExitStatus;
  reviewed_by_name: string | null; reviewed_at: string | null; review_note: string | null; completed_on: string | null;
  approval: ApprovalBlock | null; settlement_status: SettlementStatus | null; created_at: string;
}
export interface ExitDetail extends ExitRow {
  is_rehire_eligible: boolean | null; exit_interview_notes: string; checklist: ChecklistItem[]; checklist_pending: number;
  settlement: Settlement | null;
}
export interface ExitSettings {
  allow_employee_resignation: boolean; default_notice_days: number; probation_notice_days: number;
  recover_notice_shortfall: boolean; pay_notice_in_lieu: boolean; gratuity_enabled: boolean; gratuity_min_years: number;
  gratuity_min_years_fixed_term: number; gratuity_cap: string; leave_encashment_enabled: boolean; encashable_leave_type_ids: number[];
  encashment_basis: 'BASIC' | 'GROSS'; encashment_divisor: number; fnf_due_working_days: number;
  checklist_template: { title: string; owner: string }[];
}
/** employees/detail "exit" (batch 31) */
export interface EmployeeExitSummary {
  id: number; exit_type: ExitType; status: ExitStatus; submitted_on: string; last_working_day: string | null; settlement_status: SettlementStatus | null;
}

export const EXIT_TYPES: { value: ExitType; label: string }[] = [
  { value: 'RESIGNATION', label: 'Resignation' }, { value: 'TERMINATION', label: 'Termination' }, { value: 'RETIREMENT', label: 'Retirement' },
  { value: 'END_OF_CONTRACT', label: 'End of contract' }, { value: 'ABSCONDING', label: 'Absconding' }, { value: 'DECEASED', label: 'Deceased' },
];
export const EXIT_REASONS = [
  { value: 'BETTER_OPPORTUNITY', label: 'Better opportunity' }, { value: 'HIGHER_STUDIES', label: 'Higher studies' },
  { value: 'PERSONAL', label: 'Personal reasons' }, { value: 'RELOCATION', label: 'Relocation' }, { value: 'HEALTH', label: 'Health' },
  { value: 'COMPENSATION', label: 'Compensation' }, { value: 'WORK_ENVIRONMENT', label: 'Work environment' },
  { value: 'PERFORMANCE', label: 'Performance' }, { value: 'MISCONDUCT', label: 'Misconduct' }, { value: 'OTHER', label: 'Other' },
];
export const EXIT_STATUS: Record<ExitStatus, { tone: string; label: string }> = {
  PENDING: { tone: 'PENDING', label: 'Pending approval' }, APPROVED: { tone: 'SCHEDULED', label: 'Serving notice' },
  COMPLETED: { tone: 'COMPLETED', label: 'Exit completed' }, REJECTED: { tone: 'REJECTED', label: 'Rejected' },
  WITHDRAWN: { tone: 'WITHDRAWN', label: 'Withdrawn' },
};
export const SETTLEMENT_STATUS: Record<SettlementStatus, { tone: string; label: string }> = {
  DRAFT: { tone: 'CANCELLED', label: 'Settlement draft' }, APPROVED: { tone: 'SCHEDULED', label: 'Settlement approved' }, PAID: { tone: 'PAID', label: 'Settlement paid' },
};
export const exitTypeLabel = (t: string) => (t === 'DEATH' ? 'Deceased' : EXIT_TYPES.find((x) => x.value === t)?.label ?? t);
export const reasonLabel = (t: string) => EXIT_REASONS.find((x) => x.value === t)?.label ?? t;
