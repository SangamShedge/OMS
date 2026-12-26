/** Batch 63 / 63c: late summary, attendance file import from any device, face index. */
import type { ImportJob } from './imports';

export interface LateDay { work_date: string; late_minutes: number; status: string; overtime_minutes?: number }
export interface LateSummary {
  period_start: string; period_end: string; mode: 'NONE' | 'PER_MINUTE' | 'COUNT_RULE';
  late_free_count: number; late_penalty: 'HALF_DAY' | 'FULL_DAY'; overtime_covers_late: boolean;
  late_ot_basis?: 'SAME_DAY' | 'PERIOD' | null;
  late_minutes: number; days: LateDay[]; message: string;
  counted_late_days?: number; penalty_count?: number; penalty_days?: string[]; covered_by_overtime?: string[];
  block_size?: number; free_left?: number; next_late_is_penalty?: boolean;
  overtime_minutes?: number; overtime_used_for_late?: number; late_minutes_after_overtime?: number; overtime_minutes_paid?: number;
}

export type ImportField = 'person' | 'name' | 'datetime' | 'date' | 'time' | 'in_time' | 'out_time' | 'direction' | 'status';
export type ImportShape = 'PUNCH_LOG' | 'DAILY_SUMMARY';
export type DateOrder = 'DMY' | 'MDY' | 'YMD';
export type MatchBy = 'AUTO' | 'DEVICE_ID' | 'EMPLOYEE_CODE';
export interface ImportProfile {
  id: number; name: string; shape: ImportShape; mapping: Partial<Record<ImportField, string>>; date_order: DateOrder;
  match_by: MatchBy; preset: string | null; updated_at?: string;
}
export interface InspectResult {
  headers: string[]; sample: unknown[][]; rows: number; first_data_row?: number;
  mapping: Partial<Record<ImportField, string>>; shape: ImportShape; preset: string | null; date_order: DateOrder;
  fields: Record<ImportField, string>; profiles: ImportProfile[]; matching_profile_id: number | null;
}
export interface ImportDayRow {
  employee_code?: string; name?: string; date: string; in?: string | null; out?: string | null; punches?: number;
  action: string; reason?: string; reason_label?: string; flags?: string[]; was?: unknown;
}
export interface AttendanceImportInfo {
  shape?: ImportShape; mapping?: Record<string, string>; date_order?: DateOrder; match_by?: MatchBy; overwrite?: boolean;
  summary?: Record<string, number>; unmatched?: { ref: string; name?: string | null; rows: number }[];
  bad_rows?: unknown[] | number; file_rows?: number; draft_payrolls?: unknown[]; date_from?: string | null; date_to?: string | null;
  profile_id?: number | null; undo?: unknown;
}
export interface AttendanceImportJob extends Omit<ImportJob, 'kind' | 'status'> {
  kind: string; status: string;
  attendance?: AttendanceImportInfo; days?: ImportDayRow[];
}
export interface FaceIndexState {
  employees: number; ready: number; no_photo: number; not_built: number; index_ready?: boolean;
  problems: { employee_id?: number; employee_code: string; name: string; status: 'NO_FACE' | 'MANY_FACES' | 'ERROR' | 'NOT_BUILT' | string; message: string }[];
}

/** Summary keys from the preview, in plain words. good = will be saved. */
export const DAY_ACTIONS: Record<string, { label: string; good?: boolean }> = {
  ADD: { label: 'Added', good: true }, MERGE: { label: 'Merged with app punches', good: true },
  ABSENT: { label: 'Marked absent (from the file)', good: true }, REPLACE: { label: 'Replace hand-marked days', good: true },
  FUTURE: { label: 'Future dates' }, NOT_EMPLOYED: { label: 'Before joining / after leaving' },
  PAYROLL_FINALIZED: { label: 'Payroll already finalised' }, ON_LEAVE: { label: 'On approved leave' },
  PENDING_REQUEST: { label: 'Correction waiting' }, ALREADY_MARKED: { label: 'Marked by hand (kept)' },
  APP_PUNCHES: { label: 'App punches kept' }, NO_CHANGE: { label: 'No change' }, NO_TIMES: { label: 'No times in the file' },
  LEAVE_IN_FILE: { label: 'Leave code in file (not imported)' }, OFF_IN_FILE: { label: 'Off day in file (not imported)' },
  UNMATCHED: { label: 'Unknown person ID' },
};
