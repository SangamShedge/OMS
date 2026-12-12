import type { ApprovalBlock } from './approvals';

/** Gate pass (backend batch 27, approval engine from batch 29). */
export type GatePassStatus = 'PENDING' | 'APPROVED' | 'OUT' | 'CLOSED' | 'REJECTED' | 'CANCELLED' | 'EXPIRED';
export type ExitTracking = 'NONE' | 'SELF' | 'DESK';

export interface GatePass {
  id: number;
  pass_number: string;
  pass_date: string;
  pass_type: 'PERSONAL' | 'OFFICIAL';
  pass_type_display: string;
  status: GatePassStatus;
  status_display: string;
  employee: { id: number; employee_code: string; name: string; department: string | null };
  out_time: string | null;
  returning: boolean;
  expected_return_time: string | null;
  planned_minutes: number | null;
  reason: string;
  destination: string;
  approval: ApprovalBlock | null;
  issued_by_name: string | null;
  movement: {
    actual_out_at: string | null; out_method: string | null; out_marked_by_name: string | null;
    actual_in_at: string | null; in_method: string | null; in_marked_by_name: string | null;
    late_return_minutes: number; return_not_recorded: boolean;
  };
  overdue: boolean;
  cancel_reason: string;
  actions: { can_cancel: boolean; can_review: boolean; can_revoke: boolean; can_mark_out: boolean; can_mark_in: boolean };
  created_at: string;
  updated_at: string;
  history?: { action: string; stage: number | null; from_status: string; to_status: string; note: string; by_name: string | null; at: string }[];
}

export interface GatePassSettings {
  approval_levels: number;
  exit_tracking: ExitTracking;
  max_passes_per_month: number;
  max_minutes_per_pass: number;
  same_day_only: boolean;
  overdue_grace_minutes: number;
  require_location_on_self_mark: boolean;
}

export interface DeskCounts { expected: number; out: number; returned: number; overdue: number }

export interface Pagination { page: number; page_size: number; total: number; total_pages: number }
