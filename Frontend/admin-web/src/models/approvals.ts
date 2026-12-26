/** Approval engine (backend batches 28-29). Every record that can need approval carries an `approval` block. */
export interface ApprovalStage {
  stage: number;
  label: string | null;
  /** engine modules (leave, reimbursement, ...): APPROVED | REJECTED | PENDING | null */
  action?: string | null;
  /** gate pass: PENDING | WAITING | APPROVED | REJECTED | NOT_REACHED */
  status?: string | null;
  by_name: string | null;
  at: string | null;
  note: string | null;
}
export interface ApprovalBlock {
  levels: number;
  current_stage: number | null;
  status?: string | null;
  final_approver?: string | null;
  request_id?: number;
  stages: ApprovalStage[];
  /** gate pass only */
  issued?: boolean;
  awaiting_you?: boolean;
}

export type ApprovalModule =
  | 'LEAVE' | 'REIMBURSEMENT' | 'ATTENDANCE_REQUEST' | 'SHIFT_SWAP' | 'WORKLOG'
  | 'PAYROLL_FINALIZE' | 'PAYOUT' | 'GATEPASS' | 'COMP_OFF' | 'OPTIONAL_HOLIDAY' | 'EXIT' | 'LOAN' | 'BONUS' | 'PROFILE_CHANGE';

export interface Workflow {
  module: ApprovalModule;
  label: string;
  levels: number;
  maker_checker: boolean;
  stage1_permission: string[];
  final_permission: string | null;
  final_approver: string | null;
  allowed_levels?: number[];
  owner_override?: boolean;
  updated_at: string | null;
}

export interface InboxRow {
  request_id: number;
  module: ApprovalModule;
  module_label: string;
  object_key: string;
  summary: string;
  employee: { id: number; employee_code?: string; name: string } | null;
  requested_by_name: string | null;
  maker_checker: boolean;
  review_endpoint: string | null;
  approval: ApprovalBlock | null;
  can_act: boolean;
  created_at: string;
}
export interface InboxDetail extends InboxRow {
  actions: { stage: number; action: string; note: string | null; by_name: string | null; at: string }[];
  payload: Record<string, unknown> | null;
}

/** batch 32: first-step team approvals (reporting managers and role holders) */
export type TeamModule = 'LEAVE' | 'ATTENDANCE_REQUEST' | 'SHIFT_SWAP' | 'COMP_OFF' | 'OPTIONAL_HOLIDAY' | 'GATEPASS' | 'WORKLOG' | 'EXIT';
export interface TeamItem {
  module: TeamModule; label: string; id: number;
  employee: { id: number; employee_code: string; name: string };
  summary: string; submitted_at: string | null; details: Record<string, unknown>;
  review_endpoint: string;
  approve_request: Record<string, unknown>; reject_request: Record<string, unknown>;
}
export interface TeamSummary { total: number; counts: { module: TeamModule; label: string; pending: number }[] }
export type OrgChartView = 'COMPANY' | 'BRANCH' | 'DEPARTMENT' | 'LINE_AND_PEERS' | 'MY_LINE';
export interface ManagerSettings { enabled: boolean; reach: 'DIRECT' | 'ALL_LEVELS'; updated_at?: string | null; codes?: string[];
  /** batch 63d */ org_chart_employee_view?: OrgChartView; org_chart_employee_view_choices?: { value: OrgChartView; label: string }[] }
export interface TeamMember {
  id: number; employee_code: string; name: string; designation: string | null; department: string | null;
  profile_photo: string | null; is_direct: boolean; today: { attendance_status: string | null; on_leave: boolean };
}
