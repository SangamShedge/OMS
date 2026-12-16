/** Types for the leave app (backend/app/leave). Day counts arrive as text like "12.00". */

export interface LeaveType {
  prorate_for_joiners?: boolean;
  /** batch 46: empty = everyone */
  employment_types?: string[];
  applies_to_me?: boolean | null;
  /** Batch 42: how many days back an employee may apply (0 = from today only). */
  backdate_days?: number;
  id: number;
  name: string;
  code: string;
  description: string;
  annual_allocation: string;
  is_paid: boolean;
  is_active: boolean;
  carry_forward_enabled: boolean;
  /** null = no limit */
  max_carry_forward_days: string | null;
}

export interface LeaveBalance {
  id: number;
  employee: number;
  employee_code: string;
  employee_name: string;
  leave_type: number;
  leave_type_name: string;
  leave_year: number;
  opening_balance: string;
  allocated_days: string;
  used_days: string;
  pending_days: string;
  available_days: string;
}
export interface BalancePage { items: LeaveBalance[]; scopeApplied: string }

export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface LeaveApplication {
  /** batch 28: approval steps (1 or 2 levels) */
  approval?: import('./approvals').ApprovalBlock | null;
  id: number;
  employee: number;
  employee_code: string;
  employee_name: string;
  leave_type: number;
  leave_type_name: string;
  start_date: string;
  end_date: string;
  total_days: string;
  reason: string;
  status: LeaveStatus;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  review_remarks: string;
  created_at: string;
}
export interface LeaveAppPage { items: LeaveApplication[]; scopeApplied: string }

export type TxnType = 'ALLOCATION' | 'PENDING_RESERVE' | 'APPROVAL' | 'REJECTION' | 'CANCELLATION' | 'ADJUSTMENT' | 'CARRY_FORWARD';
export const TXN_TYPES: TxnType[] = ['ALLOCATION', 'PENDING_RESERVE', 'APPROVAL', 'REJECTION', 'CANCELLATION', 'ADJUSTMENT', 'CARRY_FORWARD'];

export interface LeaveTxn {
  id: number;
  employee: number;
  employee_code: string;
  employee_name: string;
  leave_type_name: string;
  leave_application: number | null;
  transaction_type: TxnType;
  days: string;
  remarks: string;
  created_at: string;
}

/** Year-end carry forward (leave/balances/carry-forward/). */
export type CarryResult = 'CARRIED' | 'NOTHING_TO_CARRY' | 'ALREADY_DONE' | 'UPDATED' | 'ERROR';
export interface CarryRow {
  employee_id: number; employee_code: string; leave_type_id: number; leave_type: string;
  unused_days: string; carry_forward_days: string; lapsed_days: string;
  result: CarryResult; change_days?: string; error?: string;
}
export interface CarryReport {
  from_year: number; to_year: number; dry_run: boolean;
  leave_types: { id: number; name: string; max_carry_forward_days: string | null }[];
  summary: { carried: number; updated: number; skipped_already_done: number; nothing_to_carry: number; errors: number; total_days_carried: string; total_days_lapsed: string };
  rows: CarryRow[];
}

// ---------------------------------------------------------------- batch 29: comp-off, optional holidays
import type { ApprovalBlock } from './approvals';
export interface CompOffRequest {
  id: number; work_date: string; day_type: string; days: string; reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  employee: { id: number; employee_code: string; name: string };
  reviewed_by_name: string | null; reviewed_at: string | null; review_note: string;
  credited_on: string | null; expires_on: string | null; expired_days: string;
  approval: ApprovalBlock | null; created_at: string;
}
export interface OptionalHolidayRequest {
  id: number; status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'; reason: string;
  holiday: { id: number; date: string; name: string; holiday_type: string };
  employee: { id: number; employee_code: string; name: string };
  reviewed_by_name: string | null; reviewed_at: string | null; review_note: string;
  approval: ApprovalBlock | null; created_at: string;
}
