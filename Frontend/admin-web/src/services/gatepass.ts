import { EP } from '../config/api';
import { post, postBlob } from '../core/http';
import { clean } from '../core/helpers';
import type { GatePass, GatePassSettings } from '../models/gatepass';

/** gatepass app (batch 27): admin list / review / issue / revoke, settings, desk. */
export interface GatePassFilters {
  scope?: string; status?: string; pass_type?: string; employee_id?: number;
  from_date?: string; to_date?: string; search?: string; awaiting_me?: boolean; overdue_only?: boolean;
}
export const gatePassList = (f: GatePassFilters, page: number, page_size = 20) =>
  post<GatePass[]>(EP.gpList, clean({ ...f, awaiting_me: f.awaiting_me || undefined, overdue_only: f.overdue_only || undefined, page, page_size }));
export const gatePassExcel = (f: GatePassFilters) =>
  postBlob(EP.gpList, clean({ ...f, awaiting_me: f.awaiting_me || undefined, overdue_only: f.overdue_only || undefined, format: 'xlsx' }), 'gate_passes.xlsx');
export const gatePassDetail = (gate_pass_id: number) => post<GatePass>(EP.gpDetail, { gate_pass_id });
export const gatePassReview = (gate_pass_id: number, approve: boolean, note: string) =>
  post<GatePass>(EP.gpReview, { gate_pass_id, approve, note });
export const gatePassRevoke = (gate_pass_id: number, reason: string) => post<GatePass>(EP.gpRevoke, { gate_pass_id, reason });
export interface IssueFields {
  employee_id: number; pass_date: string; out_time: string; returning: boolean; expected_return_time: string | null;
  pass_type: 'PERSONAL' | 'OFFICIAL'; reason: string; destination: string;
}
export const gatePassIssue = (f: IssueFields) => post<GatePass>(EP.gpIssue, { ...f });
/** empty body = read */
export const gatePassSettings = (f: Partial<GatePassSettings> = {}) => post<GatePassSettings>(EP.gpSettings, f);
export const deskList = (section: string, search: string, page = 1) =>
  post<GatePass[]>(EP.gpDeskList, clean({ section, search, page, page_size: 100 }));
export const deskMarkOut = (gate_pass_id: number) => post<GatePass>(EP.gpDeskOut, { gate_pass_id });
export const deskMarkIn = (gate_pass_id: number) => post<GatePass>(EP.gpDeskIn, { gate_pass_id });
