/** Types for the helpdesk app (read from backend/app/helpdesk/serializers.py and admin.txt / employee.txt). */

export const TICKET_STATUSES = ['OPEN', 'IN_PROGRESS', 'ON_HOLD', 'RESOLVED', 'CLOSED'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];
export const TICKET_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export interface EmpRef { id: number; employee_code: string; full_name: string }
export interface Ref { id: number; name: string }

export interface TicketCategory {
  id: number; name: string; description: string | null; department: Ref | null; default_assignee: EmpRef | null;
  open_tickets: number; is_active: boolean; created_at: string; updated_at: string;
}
export interface CategoryOption { id: number; name: string; description: string | null }

export interface Ticket {
  id: number; ticket_code: string; subject: string; category: Ref | null; priority: TicketPriority; status: TicketStatus;
  raised_by: EmpRef | null; assigned_to: EmpRef | null; created_at: string; updated_at: string; resolved_at: string | null; closed_at: string | null;
  description?: string; attachment?: string | null;
}
export interface TicketComment {
  id: number; author: { id: number; name: string } | null; message: string; attachment: string | null; is_internal: boolean; is_system: boolean; created_at: string;
}
export interface TicketDetail {
  ticket: Ticket; comments: TicketComment[]; my_roles: ('HANDLER' | 'MANAGER' | 'RAISER')[];
  allowed_actions: { status_moves: TicketStatus[]; assign: boolean; update: boolean; comment: boolean; internal_note: boolean };
}
export interface TicketSummary { total: number; by_status: Partial<Record<TicketStatus, number>>; unassigned_open: number }
