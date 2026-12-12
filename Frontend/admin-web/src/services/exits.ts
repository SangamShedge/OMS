import { EP } from '../config/api';
import { post, postBlob } from '../core/http';
import { clean } from '../core/helpers';
import type { ExitDetail, ExitRow, ExitSettings, ExitType, Settlement, ChecklistItem } from '../models/exits';

/** exits app (batch 31): exits, checklist, full & final settlement. */
export interface ExitFilters { scope?: string; status?: string; exit_type?: string; employee_id?: number; from_date?: string; to_date?: string }
export const exitList = (f: ExitFilters, page: number, page_size = 25) => post<ExitRow[]>(EP.exitList, clean({ ...f, page, page_size }));
export const exitDetail = (exit_id: number) => post<ExitDetail>(EP.exitDetail, { exit_id });
export interface InitiateFields {
  employee_id: number; exit_type: ExitType; reason_category: string; reason: string; submitted_on: string;
  notice_days?: number; last_working_day?: string; is_fixed_term: boolean; approve_now: boolean;
}
export const exitInitiate = (f: InitiateFields) => post<ExitDetail>(EP.exitInitiate, clean({ ...f }));
export const exitReview = (exit_id: number, approve: boolean, last_working_day: string, review_note: string) =>
  post<ExitDetail>(EP.exitReview, clean({ exit_id, approve, last_working_day: approve ? last_working_day : undefined, review_note }));
export interface ExitUpdateFields {
  last_working_day?: string; notice_days?: number; notice_recovery_waived?: boolean; is_fixed_term?: boolean;
  is_rehire_eligible?: boolean | null; exit_interview_notes?: string;
}
export const exitUpdate = (exit_id: number, f: ExitUpdateFields) => post<ExitDetail>(EP.exitUpdate, { exit_id, ...f });
export const exitWithdraw = (exit_id: number, note: string) => post<ExitDetail>(EP.exitWithdraw, { exit_id, note });
export const exitComplete = (exit_id: number) => post<ExitDetail>(EP.exitComplete, { exit_id });
export const checklistUpdate = (item_id: number, status: ChecklistItem['status'], note = '', condition?: string) =>
  post<ChecklistItem>(EP.exitChecklistUpdate, clean({ item_id, status, note, condition }));
export const checklistAdd = (exit_id: number, title: string, owner: string) => post<ChecklistItem>(EP.exitChecklistAdd, { exit_id, title, owner });
export const exitSettings = (f: Partial<ExitSettings> = {}) => post<ExitSettings>(EP.exitSettings, f);

export const fnfDetail = (exit_id: number) => post<Settlement>(EP.fnfDetail, { exit_id });
export const fnfCalculate = (exit_id: number) => post<Settlement>(EP.fnfCalculate, { exit_id });
export const fnfLineAdd = (exit_id: number, f: { line_type: 'EARNING' | 'DEDUCTION'; name: string; amount: string; note?: string }) =>
  post<Settlement>(EP.fnfLineAdd, clean({ exit_id, code: 'MANUAL', ...f }));
export const fnfLineRemove = (exit_id: number, line_id: number) => post<Settlement>(EP.fnfLineRemove, { exit_id, line_id });
export const fnfApprove = (exit_id: number) => post<Settlement>(EP.fnfApprove, { exit_id });
export const fnfReopen = (exit_id: number) => post<Settlement>(EP.fnfReopen, { exit_id });
export const fnfMarkPaid = (exit_id: number, f: { paid_on: string; payment_mode: string; payment_reference: string }) =>
  post<Settlement>(EP.fnfMarkPaid, { exit_id, ...f });
export const fnfStatement = (exit_id: number) => postBlob(EP.fnfStatement, { exit_id }, `full_and_final_${exit_id}.pdf`);
