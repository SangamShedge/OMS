import { EP } from '../config/api';
import { post, postBlob } from '../core/http';
import { clean } from '../core/helpers';
import type { ApiResult } from '../models/common';
import type {
  AttendanceListFilters, AttendancePage, AttendanceRecord, AttendanceRegisterData, AttendanceSettings, BulkAbsentResult,
  AttendanceDevice, CancelResult, Correction, CorrectionPage, CorrectionReviewed, MissedDayResult, Shift, ShiftAssignment, ShiftSwap, ShiftSwapStatus,
} from '../models/attendance';

/** attendance app: settings, shifts, shift assignments, register, corrections. */

// ---------------------------------------------------------------- settings (POST {} reads, a body updates)
export const settingsGet = () => post<AttendanceSettings>(EP.attSettings, {});
export const settingsSave = (fields: Record<string, unknown>) => post<AttendanceSettings>(EP.attSettings, fields);

// ---------------------------------------------------------------- shifts
export const shiftList = (is_active?: boolean) => post<Shift[]>(EP.shiftList, clean({ is_active }));
export const shiftCreate = (f: Record<string, unknown>) => post<Shift>(EP.shiftCreate, f);
export const shiftUpdate = (shift_id: number, f: Record<string, unknown>) => post<Shift>(EP.shiftUpdate, { shift_id, ...f });
export const shiftDeactivate = (shift_id: number) => post(EP.shiftDeactivate, { shift_id });

// ---------------------------------------------------------------- shift assignments
export const assignList = (f: { employee_id?: number; shift_id?: number; effective_from?: string } = {}) =>
  post<ShiftAssignment[]>(EP.assignList, clean(f));
export const assignCreate = (f: Record<string, unknown>) => post<ShiftAssignment>(EP.assignCreate, f);
export const assignUpdate = (assignment_id: number, f: Record<string, unknown>) => post<ShiftAssignment>(EP.assignUpdate, { assignment_id, ...f });
export const assignBulk = (f: { employee_ids: number[]; shift_id: number; effective_from: string; effective_to?: string | null }) =>
  post<ShiftAssignment[]>(EP.assignBulk, f);
export interface PatternStep { shift_id: number; duration_days: number }
export const assignPattern = (f: { employee_ids: number[]; start_date: string; pattern: PatternStep[]; repetitions: number; auto_close_prior: boolean }) =>
  post<ShiftAssignment[]>(EP.assignPattern, f);
export const assignBulkClose = (assignment_ids: number[], effective_to: string) =>
  post<ShiftAssignment[]>(EP.assignBulkClose, { assignment_ids, effective_to });

// ---------------------------------------------------------------- register
export async function attendanceList(f: AttendanceListFilters = {}): Promise<ApiResult<AttendancePage>> {
  const r = await post<AttendanceRecord[]>(EP.attList, clean({ ...f }));
  return { ...r, data: r.ok ? { items: r.data ?? [], scopeApplied: String(r.raw.scope_applied ?? 'all') } : null };
}
export const bulkMarkAbsent = (f: { from_date: string; to_date: string; employee_ids?: number[] }) =>
  post<BulkAbsentResult>(EP.attBulkAbsent, f);

// ---------------------------------------------------------------- corrections
export async function correctionList(f: { scope?: string; employee_id?: number; status?: string; from_date?: string; to_date?: string } = {}): Promise<ApiResult<CorrectionPage>> {
  const r = await post<Correction[]>(EP.correctionList, clean(f));
  return { ...r, data: r.ok ? { items: r.data ?? [], scopeApplied: String(r.raw.scope_applied ?? 'all') } : null };
}
export const correctionMissedDay = (f: { work_date: string; check_in: string; check_out: string; reason: string; employee_id?: number }) =>
  post<MissedDayResult>(EP.correctionMissedDay, clean(f));
export const correctionCancel = (correction_id: number) => post<CancelResult>(EP.correctionCancel, { correction_id });
export const correctionReview = (correction_id: number, approve: boolean, review_note: string) =>
  post<CorrectionReviewed>(EP.correctionReview, { correction_id, approve, review_note });

// ---------------------------------------------------------------- kiosk devices (attendance.device_manage)
export const deviceList = (f: { search?: string; branch_id?: number; include_inactive?: boolean } = {}) => post<AttendanceDevice[]>(EP.deviceList, clean({ ...f }));
export const deviceCreate = (f: { name: string; branch_id?: number | null; device_code?: string; notes?: string }) => post<AttendanceDevice>(EP.deviceCreate, clean({ ...f }));
/** branch_id: null clears the branch, so it is sent as given (not cleaned away). */
export const deviceUpdate = (device_id: number, f: { name?: string; branch_id?: number | null; device_code?: string; notes?: string; is_active?: boolean }) => post<AttendanceDevice>(EP.deviceUpdate, { device_id, ...f });
export const deviceResetPassword = (device_id: number) => post<AttendanceDevice>(EP.deviceResetPassword, { device_id });
export const deviceDeactivate = (device_id: number) => post(EP.deviceDeactivate, { device_id });

export const attendanceDetail = (attendance_id: number) =>
  post<AttendanceRecord>(EP.attDetail, { attendance_id });

type RegisterFilters = Omit<AttendanceListFilters, 'status'> & { department_id?: number; branch_id?: number; search?: string };

export const attendanceRegister = (filters: RegisterFilters & { page: number; page_size: number }) =>
  post<AttendanceRegisterData>(EP.attRegister, clean({ ...filters }));

export const exportAttendanceRegister = (filters: RegisterFilters) =>
  postBlob(
    EP.attRegister,
    clean({ ...filters, format: 'xlsx' }),
    filters.from_date && filters.to_date ? `attendance_register_${filters.from_date}_${filters.to_date}.xlsx` : 'attendance_register.xlsx',
  );

export const shiftSwapList = (filters: {
  scope: string; status?: ShiftSwapStatus; employee_id?: number; from_date?: string; to_date?: string;
  page: number; page_size: number;
}) => post<ShiftSwap[]>(EP.shiftSwapList, clean(filters));

export const shiftSwapReview = (swap_id: number, approve: boolean, review_note: string) =>
  post<ShiftSwap>(EP.shiftSwapReview, { swap_id, approve, review_note });

export const shiftSwapRevoke = (swap_id: number, reason: string) =>
  post<ShiftSwap>(EP.shiftSwapRevoke, { swap_id, reason });
