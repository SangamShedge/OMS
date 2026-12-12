import type { ApprovalBlock } from './approvals';
import type { PersonRef } from './loans';

/** Bonus (backend batch 40). */
export type BonusType = 'ACCRUAL' | 'STATUTORY' | 'ONE_TIME';
export interface BonusPlan {
  id: number; name: string; bonus_type: BonusType; bonus_type_label: string; description: string;
  accrual_mode: 'FIXED' | 'PERCENT_BASIC'; accrual_value: string; prorate: boolean; rate_percent: string;
  wage_ceiling: string; calculation_ceiling: string; min_working_days: number; payout_month: number | null;
  on_exit: 'PAY' | 'FORFEIT'; min_service_months: number; is_active: boolean; member_count?: number;
}
export interface PlanDetail extends BonusPlan { totals?: Record<string, string>; payouts?: PayoutRow[] }
export interface Member { id: number; employee: PersonRef; accrual_value: string | null; joined_on: string | null; left_on: string | null; is_active?: boolean }
export interface Balance { employee: PersonRef; accrued: string; paid: string; forfeited: string; adjusted: string; balance: string; reserved: string; available: string }
export interface LedgerEntry { entry_type: 'ACCRUAL' | 'PAYOUT' | 'FORFEIT' | 'ADJUST'; amount: string; entry_date: string; period_start: string | null; period_end: string | null; note: string }
export interface PayoutRow {
  id: number; number: string | null; title: string; plan: { id: number; name: string; bonus_type: BonusType };
  due_on: string; financial_year: number | null; total: string; status: 'PENDING' | 'APPROVED' | 'PAID' | 'REJECTED' | 'CANCELLED';
  status_label: string; employees: number; approval: ApprovalBlock | null; created_by_name: string | null; created_at: string;
}
export interface PayoutLine { id: number; employee: PersonRef; amount: string; status: string; paid_via: string | null; paid_on: string | null; details: Record<string, unknown> | null }
export interface PayoutDetail extends PayoutRow {
  note: string; basis: Record<string, unknown> | null; review_note: string | null; reviewed_by_name: string | null; reviewed_at: string | null;
  paid: string; lines: PayoutLine[]; can_review?: boolean; can_cancel?: boolean;
}
export interface PreparePreview { title: string; due_on: string; total: string; count: number; lines: { employee_id: number; employee_code: string; name: string; amount: string; details?: Record<string, unknown> }[]; skipped: { employee_id: number; reason: string }[] }
export interface BonusSummary { plans?: number | Record<string, number>; accrued_balance?: string; payouts_by_status?: Record<string, number>; pending_payouts?: number; financial_year?: number; paid_this_year?: string }
export interface StatPreview { eligible: boolean; amount: string; salary_counted: string; paid_days: number; rate_percent: string; months: { month: string; basic_da: string; earned: string; eligible: boolean; counted: string; paid_days: number }[]; reasons: string[] }

export const PAYOUT_TONE: Record<string, 'amber' | 'blue' | 'green' | 'rose' | 'slate'> = { PENDING: 'amber', APPROVED: 'blue', PAID: 'green', REJECTED: 'rose', CANCELLED: 'slate' };
export const TYPE_TONE: Record<BonusType, 'teal' | 'violet' | 'amber'> = { ACCRUAL: 'teal', STATUTORY: 'violet', ONE_TIME: 'amber' };
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
