import { EP } from '../config/api';
import { post, postForm } from '../core/http';
import { clean } from '../core/helpers';
import type { ApiResult } from '../models/common';
import type { CategoryOption, Ticket, TicketCategory, TicketDetail, TicketSummary } from '../models/helpdesk';

/** helpdesk app: one function per endpoint. Ticket create / comment take an optional file (then multipart). */

// ---- categories (ticket.manage; list also ticket.handle) and the short list for the raise form (any employee)
export const categoryOptions = () => post<CategoryOption[]>(EP.tkCatOptions, {});
export const categoryList = (include_inactive = false) => post<TicketCategory[]>(EP.tkCatList, include_inactive ? { include_inactive: true } : {});
export const categoryCreate = (f: Record<string, unknown>) => post<TicketCategory>(EP.tkCatCreate, f);
/** Send department_id / default_assignee_id = null to clear them (so nothing is dropped here). */
export const categoryUpdate = (category_id: number, f: Record<string, unknown>) => post<TicketCategory>(EP.tkCatUpdate, { category_id, ...f });
export const categoryDeactivate = (category_id: number) => post(EP.tkCatDeactivate, { category_id });

// ---- tickets
export function ticketCreate(f: Record<string, unknown>, file?: File | null) {
  const body = clean(f);
  return file ? postForm<TicketDetail>(EP.tkCreate, body, [{ field: 'attachment', file }]) : post<TicketDetail>(EP.tkCreate, body);
}
export const myTickets = (view: 'raised' | 'assigned' = 'raised', status?: string) => post<Ticket[]>(EP.tkMy, clean({ view, status }));

export interface TicketPage { items: Ticket[]; summary: TicketSummary }
/** The queue: the list plus the tile numbers (summary follows only "search", so the tiles stay steady while filtering). */
export async function ticketList(f: Record<string, unknown> = {}): Promise<ApiResult<TicketPage>> {
  const r = await post<Ticket[]>(EP.tkList, clean(f));
  const empty: TicketSummary = { total: 0, by_status: {}, unassigned_open: 0 };
  return { ...r, data: r.ok ? { items: r.data ?? [], summary: (r.raw.summary as TicketSummary | undefined) ?? empty } : null };
}
export const ticketDetail = (ticket_id: number) => post<TicketDetail>(EP.tkDetail, { ticket_id });
/** assignee_id null removes the assignee. */
export const ticketAssign = (ticket_id: number, assignee_id: number | null) => post<TicketDetail>(EP.tkAssign, { ticket_id, assignee_id });
export const ticketUpdate = (ticket_id: number, f: { priority?: string; category_id?: number }) => post<TicketDetail>(EP.tkUpdate, { ticket_id, ...f });
export const ticketStatus = (ticket_id: number, status: string, note?: string) => post<TicketDetail>(EP.tkStatus, clean({ ticket_id, status, note }));
export function ticketComment(ticket_id: number, message: string, is_internal = false, file?: File | null) {
  const body = { ticket_id, message, ...(is_internal ? { is_internal: true } : {}) };
  return file ? postForm<TicketDetail>(EP.tkComment, body, [{ field: 'attachment', file }]) : post<TicketDetail>(EP.tkComment, body);
}
