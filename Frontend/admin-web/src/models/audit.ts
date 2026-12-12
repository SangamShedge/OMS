/** Audit log (backend batch 41). */
export interface AuditUser { id: number; username: string; name: string; employee_id: number | null; employee_code: string | null }
export interface AuditRow {
  id: number; created_at: string; action: string; action_label: string; module: string; object_type: string | null; object_id: string | number | null;
  description: string; user: AuditUser | null; ip_address: string | null; device: string | null; has_changes: boolean;
}
export interface AuditChange { field: string; old: unknown; new: unknown }
export interface AuditDetail extends AuditRow {
  old_data: Record<string, unknown> | null; new_data: Record<string, unknown> | null; changes: AuditChange[];
  user_agent: string | null; request_method: string | null; request_path: string | null;
}
export interface AuditSummary {
  total: number; by_action: Record<string, number>; by_module: { module: string; count: number }[];
  top_users: { user_id?: number; name: string; count: number }[]; by_day: { date: string; count: number }[];
  sign_ins: number; failed_sign_ins: number; failed_by_ip: { ip_address: string; count: number }[];
}
