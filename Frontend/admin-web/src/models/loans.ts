import type { ApprovalBlock } from './approvals';

/** Loans and salary advances (backend batch 39) + payroll one-time lines. */
export type LoanType = 'ADVANCE' | 'LOAN';
export type LoanStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'ACTIVE' | 'CLOSED';
export interface PersonRef { id: number; employee_code: string; name: string }

export interface LoanPolicy {
  id: number; name: string; loan_type: LoanType; loan_type_label: string; description: string;
  max_amount: string | null; max_salary_multiple: string | null; max_installments: number; interest_rate: string;
  min_service_months: number; max_active: number; allow_employee_request: boolean; is_active: boolean; open_count?: number;
}
export interface LoanRow {
  id: number; number: string | null; loan_type: LoanType; loan_type_label: string; employee: PersonRef;
  policy: { id: number; name: string }; amount_requested: string; installments_requested: number;
  amount: string; installments: number; interest_rate: string; emi: string; outstanding: string;
  status: LoanStatus; status_label: string; first_due_on: string | null; disbursed_on: string | null;
  closed_on: string | null; closed_reason: string | null; approval: ApprovalBlock | null; created_at: string;
}
export interface Installment {
  id: number; sequence: number; due_on: string; principal: string; interest: string; amount: string;
  status: 'PENDING' | 'PAID' | 'SKIPPED' | 'CANCELLED'; paid_via: string | null; paid_on: string | null; note: string; adjustment_id: number | null;
}
export interface LoanPreviewRow { sequence?: number; due_on?: string; principal: string; interest: string; amount: string }
export interface LoanPreview { emi: string; total_interest?: string; total?: string; schedule?: LoanPreviewRow[] }
export interface LoanDetail extends LoanRow {
  reason: string; review_note: string | null; reviewed_by_name: string | null; reviewed_at: string | null;
  disbursement_mode: string | null; disbursement_reference: string | null; disbursed_by_name: string | null;
  schedule: Installment[]; recovered: string; pending_installments: number;
  repayments: { id: number; kind: string; amount: string; paid_on: string; mode: string; reference: string; note: string; is_reversed: boolean }[];
  preview: LoanPreview | null; perquisite_note: string | null;
  can_review?: boolean; can_disburse?: boolean; can_change?: boolean; can_cancel?: boolean; can_direct_pay?: boolean;
}
export interface LoanSummary {
  by_status?: Record<string, number>; pending_requests: number; to_pay_out: number; active: number;
  outstanding: string; paid_out?: string; due_this_month?: { count: number; amount: string };
  by_type?: Record<string, { count?: number; outstanding?: string } | number>;
}

export const LOAN_STATUS: Record<LoanStatus, { tone: 'amber' | 'blue' | 'green' | 'rose' | 'slate' | 'violet'; label: string }> = {
  PENDING: { tone: 'amber', label: 'Waiting for approval' },
  APPROVED: { tone: 'blue', label: 'Approved, to pay out' },
  ACTIVE: { tone: 'violet', label: 'Being recovered' },
  CLOSED: { tone: 'green', label: 'Closed' },
  REJECTED: { tone: 'rose', label: 'Rejected' },
  CANCELLED: { tone: 'slate', label: 'Cancelled' },
};
export const CLOSED_REASON: Record<string, string> = { REPAID: 'Repaid', PREPAID: 'Prepaid', FNF: 'Recovered in final settlement', WAIVED: 'Waived' };

export interface Adjustment {
  id: number; employee: PersonRef; adjustment_type: 'EARNING' | 'DEDUCTION'; code: string; name: string; amount: string;
  due_on: string; is_taxable: boolean; source_type: 'MANUAL' | 'LOAN' | 'BONUS'; source_id: number | null;
  status: 'PENDING' | 'APPLIED' | 'CANCELLED'; applied_via: string | null; applied_at: string | null;
  applied_in_record_id: number | null; applied_in_run_id: number | null; note: string; can_cancel: boolean; created_at: string;
}
