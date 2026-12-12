import { EP } from '../config/api';
import { post } from '../core/http';
import { clean } from '../core/helpers';
import type { ApiResult } from '../models/common';
import type {
  BalancePage, CarryReport, LeaveAppPage, LeaveApplication, LeaveBalance, LeaveTxn, LeaveType,
} from '../models/leave';

/** leave app: types, balances, applications, transactions. */

export const leaveTypeList = () => post<LeaveType[]>(EP.leaveTypeList, {});
export const leaveTypeCreate = (f: Record<string, unknown>) => post<LeaveType>(EP.leaveTypeCreate, f);
export const leaveTypeUpdate = (leave_type_id: number, f: Record<string, unknown>) => post<LeaveType>(EP.leaveTypeUpdate, { leave_type_id, ...f });
export const leaveTypeDeactivate = (leave_type_id: number) => post(EP.leaveTypeDeactivate, { leave_type_id });

export async function balanceList(f: { scope?: string; employee_id?: number; leave_type_id?: number; leave_year?: number } = {}): Promise<ApiResult<BalancePage>> {
  const r = await post<LeaveBalance[]>(EP.leaveBalanceList, clean(f));
  return { ...r, data: r.ok ? { items: r.data ?? [], scopeApplied: String(r.raw.scope_applied ?? 'all') } : null };
}
export const balanceInitialize = (leave_year: number, leave_type_ids?: number[], employee_ids?: number[]) =>
  post<{ created: number; existing: number }>(EP.leaveBalanceInit, { leave_year, ...(leave_type_ids?.length ? { leave_type_ids } : {}), ...(employee_ids?.length ? { employee_ids } : {}) });
export const balanceCarryForward = (f: { from_year: number; dry_run: boolean; leave_type_ids?: number[]; recalculate?: boolean }) =>
  post<CarryReport>(EP.leaveBalanceCarry, { from_year: f.from_year, dry_run: f.dry_run, recalculate: !!f.recalculate, ...(f.leave_type_ids?.length ? { leave_type_ids: f.leave_type_ids } : {}) });
export const balanceAdjust = (balance_id: number, days: number, remarks: string) =>
  post<LeaveBalance>(EP.leaveBalanceAdjust, { balance_id, days, remarks });

export async function applicationList(f: { scope?: string; status?: string; employee_id?: number; leave_type_id?: number; from_date?: string; to_date?: string } = {}): Promise<ApiResult<LeaveAppPage>> {
  const r = await post<LeaveApplication[]>(EP.leaveAppList, clean(f));
  return { ...r, data: r.ok ? { items: r.data ?? [], scopeApplied: String(r.raw.scope_applied ?? 'all') } : null };
}
export const applicationReview = (application_id: number, decision: 'APPROVED' | 'REJECTED', review_remarks: string) =>
  post<LeaveApplication>(EP.leaveAppReview, { application_id, decision, review_remarks });
/** Batch 42: HR applies for an employee (past dates this year allowed, never inside a finalised payroll). */
export const applicationCreateFor = (f: { employee_id: number; leave_type_id: number; start_date: string; end_date: string; reason: string }) =>
  post<LeaveApplication>(EP.leaveAppCreateFor, f);
export const applicationCancel = (application_id: number) => post<LeaveApplication>(EP.leaveAppCancel, { application_id });

export const transactionList = (f: { employee_id?: number; leave_type_id?: number; transaction_type?: string } = {}) =>
  post<LeaveTxn[]>(EP.leaveTxnList, clean(f));

// ---------------------------------------------------------------- batch 29: comp-off and optional holiday requests
import type { CompOffRequest, OptionalHolidayRequest } from '../models/leave';
export const compOffList = (f: { scope?: string; status?: string; employee_id?: number }, page: number, page_size = 20) =>
  post<CompOffRequest[]>(EP.compOffList, clean({ ...f, page, page_size }));
export const compOffReview = (request_id: number, approve: boolean, review_note: string) =>
  post<CompOffRequest>(EP.compOffReview, { request_id, approve, review_note });
export const optionalHolidayList = (f: { scope?: string; status?: string; year?: number }, page: number, page_size = 20) =>
  post<OptionalHolidayRequest[]>(EP.optHolidayList, clean({ ...f, page, page_size }));
export const optionalHolidayReview = (request_id: number, approve: boolean, review_note: string) =>
  post<OptionalHolidayRequest>(EP.optHolidayReview, { request_id, approve, review_note });
