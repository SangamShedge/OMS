import { EP } from '../config/api';
import { post, postForm } from '../core/http';
import type { SupportOptions, SupportTicketDetail, SupportTicketRow } from '../models/support';

export const supportOptions = () => post<SupportOptions>(EP.spOptions, {});
export const ticketList = (f: { status?: string; category?: string; search?: string; page?: number; page_size?: number }) =>
  post<SupportTicketRow[]>(EP.spList, f);
export const ticketDetail = (ticket_id: number) => post<SupportTicketDetail>(EP.spDetail, { ticket_id });
export const ticketCreate = (f: Record<string, unknown>, files: File[]) =>
  files.length ? postForm<SupportTicketDetail>(EP.spCreate, f, files.map((file) => ({ field: 'attachments', file })))
    : post<SupportTicketDetail>(EP.spCreate, f);
export const ticketReply = (ticket_id: number, body: string, files: File[]) =>
  files.length ? postForm<SupportTicketDetail>(EP.spReply, { ticket_id, body }, files.map((file) => ({ field: 'attachments', file })))
    : post<SupportTicketDetail>(EP.spReply, { ticket_id, body });
export const ticketClose = (ticket_id: number, action: 'close' | 'reopen') => post<SupportTicketDetail>(EP.spClose, { ticket_id, action });
export const ticketRate = (ticket_id: number, rating: number, feedback: string) => post<SupportTicketDetail>(EP.spRate, { ticket_id, rating, feedback });
