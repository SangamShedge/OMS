/** Platform support (batch 34): tickets an organization sends to the product team. */
export type SupportStatus = 'OPEN' | 'IN_PROGRESS' | 'WAITING_ON_CUSTOMER' | 'RESOLVED' | 'CLOSED';
export type SupportPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export type SupportCategory = 'BILLING' | 'BUG' | 'FEATURE_REQUEST' | 'DATA_CORRECTION' | 'ACCESS' | 'OTHER';

export interface SupportOptions {
  categories: { code: SupportCategory; label: string }[];
  priorities: { code: SupportPriority; label: string; first_response_hours: number; resolution_hours: number }[];
  sources?: { code: string; label: string }[] | string[];
  can_view_all: boolean; max_files: number; max_file_mb: number; allowed_extensions: string[]; auto_close_days: number;
}
export interface SupportAttachment { id: number; file_name: string; file_size: number; content_type: string; url: string | null; created_at: string }
export interface SupportTicketRow {
  id: number; number: string; subject: string; category: SupportCategory; category_label: string; priority: SupportPriority;
  status: SupportStatus; status_label: string; module: string; source: string;
  raised_by: { id: number; name: string } | string | null; assigned_to_name: string | null;
  first_response_due: string | null; resolution_due: string | null; first_responded_at: string | null;
  resolved_at: string | null; closed_at: string | null; closed_reason: string | null;
  is_overdue: boolean; overdue_type: string | null; rating: number | null; created_at: string; last_activity_at: string | null;
}
export interface SupportMessage { id: number; author_name: string; from_support: boolean; body: string; created_at: string; attachments: SupportAttachment[] }
export interface SupportTicketDetail extends SupportTicketRow {
  description: string; page_url: string; app_version: string; attachments: SupportAttachment[]; messages: SupportMessage[];
  can_reply: boolean; can_reopen: boolean; can_rate: boolean; rating_feedback: string | null;
}
