/** Batch 64: project payment plan, receive payment, automatic reminders. */
export type PlanFrequency = 'MONTHLY' | 'QUARTERLY' | 'WEEKLY' | 'DAYS';
export interface PlanRow {
  id?: number; payment_type: 'ADVANCE' | 'INSTALLMENT'; installment_number: number | null; title: string; amount: string;
  paid_amount?: string; outstanding_amount?: string; due_date: string | null; status?: string;
}
export interface PlanResult {
  total_cost: string; kept_total: string; planned_total: string;
  kept: PlanRow[]; cancel: PlanRow[]; new: PlanRow[]; created?: PlanRow[]; preview: boolean;
}
export interface PlanBody {
  project: number; advance_amount?: string; advance_due_date?: string | null;
  installment_count?: number; first_due_date?: string; frequency?: PlanFrequency; interval_days?: number; round_to?: string;
  rows?: { amount: string; due_date: string; title?: string }[]; title_prefix?: string; preview: boolean;
}
export interface SplitRow {
  payment_id: number; title: string; due_date: string | null; outstanding_before: string; amount_applied: string;
  status_after?: string; outstanding_after?: string;
}
export interface ReceiveResult {
  receipt?: string; amount: string; split: SplitRow[]; project_outstanding: string; outstanding_after?: string; preview: boolean;
}
export interface RemindSwitch { project_id: number; enabled: boolean; is_self_client: boolean; note: string | null }
export interface RemindSettings {
  auto_reminders: boolean; days_before: number; on_due_date: boolean; overdue_every_days: number;
  include_transaction_history: boolean; how_it_works?: string;
}
export type RemindTrigger = 'BEFORE_DUE' | 'DUE_TODAY' | 'OVERDUE' | 'MANUAL';
export interface RemindLog {
  id: number; project_id: number; project_name: string; payment_id: number | null; payment_title: string | null;
  trigger: RemindTrigger; run_date: string; email: string; status: 'SENT' | 'FAILED' | 'SKIPPED'; reason: string; created_at: string;
}
