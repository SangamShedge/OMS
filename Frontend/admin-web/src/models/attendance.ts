/** Types for the attendance app (read from backend/app/attendance/serializers.py). */

export type AttendanceStatus =
  | 'PRESENT' | 'HALF_DAY' | 'INCOMPLETE' | 'PENDING_REVIEW' | 'ABSENT' | 'ON_LEAVE' | 'WEEKLY_OFF' | 'HOLIDAY';

export const ATTENDANCE_STATUSES: { value: AttendanceStatus; label: string }[] = [
  { value: 'PRESENT', label: 'Present' }, { value: 'HALF_DAY', label: 'Half day' },
  { value: 'INCOMPLETE', label: 'Incomplete' }, { value: 'PENDING_REVIEW', label: 'Pending review' },
  { value: 'ABSENT', label: 'Absent' }, { value: 'ON_LEAVE', label: 'On leave' },
  { value: 'WEEKLY_OFF', label: 'Weekly off' }, { value: 'HOLIDAY', label: 'Holiday' },
];

export interface AttendanceSettings {
  shift_swap_enabled?: boolean;
  shift_swap_requires_approval?: boolean;
  shift_swap_peer_scope?: 'BRANCH_DEPARTMENT' | 'BRANCH' | 'DEPARTMENT' | 'ORGANIZATION';
  id: number;
  photo_required: boolean;
  location_required: boolean;
  allowed_radius_meters: number;
  max_gps_accuracy_meters: number;
  face_match_threshold: string; // decimal as text, 0 to 100
  default_start_time: string; // HH:mm:ss
  default_end_time: string;
  late_grace_minutes: number;
  early_departure_grace_minutes: number;
  half_day_threshold_minutes: number;
  early_departure_half_day_threshold_minutes: number;
  late_half_day_threshold_minutes: number;
  overtime_minimum_minutes: number;
  overtime_include_threshold: boolean;
  auto_mark_absent: boolean;
  absent_after_minutes: number;
  updated_at: string;
  /** batch 29 */
  deduct_unpaid_breaks?: boolean;
  comp_off_enabled?: boolean;
  /** batch 44: 0 = off */
  absent_threshold_minutes?: number;
  /** batch 44, read-only */
  payroll_off_day_options?: { weekly_off_work_adjustment_enabled: boolean; off_day_extra_pay_enabled: boolean };
  /** batch 48 */
  punch_reminders_enabled?: boolean;
  comp_off_expiry_days?: number;
  comp_off_request_window_days?: number;
  max_optional_holidays_per_year?: number;
  /** batch 60: PUNCH | MANUAL | BOTH */
  attendance_mode?: 'PUNCH' | 'MANUAL' | 'BOTH';
  /** batch 63 */
  device_import_merge?: 'MERGE' | 'KEEP_APP' | 'DEVICE_WINS';
  kiosk_face_identify?: boolean; kiosk_match_scope?: 'BRANCH' | 'COMPANY'; kiosk_liveness_required?: boolean; kiosk_code_fallback?: boolean;
  kiosk_identify_threshold?: number; kiosk_identify_margin?: number; kiosk_undo_seconds?: number;
}

export interface Shift {
  id: number;
  name: string;
  start_time: string;
  end_time: string;
  crosses_midnight: boolean;
  late_grace_minutes: number | null;
  early_departure_grace_minutes: number | null;
  is_active: boolean;
  /** batch 29: breaks inside the shift */
  breaks?: ShiftBreak[];
}
export interface ShiftBreak { id?: number; name: string; break_type: 'LUNCH' | 'TEA' | 'OTHER'; start_time: string; end_time: string; is_paid: boolean }

export interface ShiftAssignment {
  id: number;
  employee: number;
  employee_code: string;
  employee_name: string;
  shift: number;
  shift_name: string;
  effective_from: string;
  effective_to: string | null;
  /** batch 29 */
  shift_breaks?: ShiftBreak[];
}

export interface Punch {
  id: number;
  punch_type: 'CHECK_IN' | 'CHECK_OUT';
  punched_at: string;
  latitude: string | null;
  longitude: string | null;
  gps_accuracy_meters: string | number | null;
  office_distance_meters: string | number | null;
  location_verified: boolean | null;
  selfie: string | null;
  face_similarity: string | number | null;
  face_verified: boolean | null;
  verification_status: 'PENDING' | 'VERIFIED' | 'FAILED' | 'MANUAL';
  verification_details: Record<string, unknown> | null;
  is_manual: boolean;
}

export interface AttendanceRecord {
  id: number;
  employee: number;
  employee_code: string;
  employee_name: string;
  shift: number | null;
  shift_name: string | null;
  work_date: string;
  scheduled_start: string | null;
  scheduled_end: string | null;
  check_in: string | null;
  check_out: string | null;
  net_work_minutes: number;
  /** batch 29: unpaid break minutes taken off worked time */
  break_minutes_deducted?: number;
  overtime_minutes: number;
  late_minutes: number;
  early_departure_minutes: number;
  status: AttendanceStatus;
  punches: Punch[];
  /** batch 59 */
  entry_source?: 'PUNCH' | 'MANUAL' | 'BULK' | 'DEVICE';
  manual_note?: string | null;
}

export interface AttendanceListFilters {
  scope?: string;
  employee_id?: number;
  status?: string;
  from_date?: string;
  to_date?: string;
}

export interface AttendancePage { items: AttendanceRecord[]; scopeApplied: string }

export interface Correction {
  /** batch 28: approval steps (1 or 2 levels) */
  approval?: import('./approvals').ApprovalBlock | null;
  id: number;
  attendance: number;
  work_date: string;
  employee_code: string;
  employee_name: string;
  field_name: 'CHECK_IN' | 'CHECK_OUT' | 'STATUS';
  old_value: string | null;
  new_value: string | null;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'APPLIED';
  requested_by: number | null;
  reviewed_by: number | null;
  reviewed_at: string | null;
  review_note: string;
  created_at: string;
}
/** Review reply: paired_correction_id is only present for a missed-day pair. */
export type CorrectionReviewed = Correction & { paired_correction_id?: number };
export interface MissedDayResult { attendance_id: number; work_date: string; corrections: Correction[] }
export interface CancelResult { withdrawn_correction_ids: number[]; attendance_record_removed: boolean }
export interface CorrectionPage { items: Correction[]; scopeApplied: string }

export interface BulkAbsentResult {
  created_count: number;
  skipped_existing: number;
  skipped_non_working: number;
  employees_processed: number;
  from_date: string;
  to_date: string;
}

/** Kiosk tablet (attendance/device/*). The list returns the password; the screen keeps it hidden until the eye icon is used. */
export interface AttendanceDevice {
  id: number;
  name: string;
  device_code: string;
  password: string;
  branch: { id: number; name: string } | null;
  notes: string | null;
  is_active: boolean;
  logged_in: boolean;
  token_issued_at: string | null;
  locked_until: string | null;
  last_login_at: string | null;
  last_seen_at: string | null;
  last_ip: string | null;
  created_at: string;
  updated_at: string;
}

export interface RegisterCell {
  status: AttendanceStatus;
  record_id?: number;
  in?: string | null;
  out?: string | null;
  manual?: boolean;
  leave_type?: string | null;
  day_off?: 'WEEKLY_OFF' | 'HOLIDAY';
  holiday_name?: string;
  pay_type?: string;
}

export interface AttendanceRegisterData {
  from_date: string;
  to_date: string;
  dates: string[];
  employees: {
    employee_id: number;
    employee_code: string;
    name: string;
    department: string | null;
    days: Record<string, RegisterCell | undefined>;
    totals: RegisterTotals;
  }[];
  holidays: { date: string; name: string; pay_type: string; is_optional: boolean }[];
  /** batch 64: everyone listed added up (footer row) */
  summary?: RegisterTotals & { employees?: number };
}
/** Per-employee totals for the range. batch 64 adds late / overtime (time as "1 h 55 min"). */
export type RegisterTotals = Partial<Record<AttendanceStatus, number>> & {
  late_days?: number; late_minutes?: number; late_time?: string; overtime_days?: number; overtime_minutes?: number; overtime_time?: string;
};

export interface RegisterPagination { page: number; page_size: number; total: number; total_pages: number }

export type ShiftSwapStatus = 'PENDING_PEER' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'EXPIRED';

interface ShiftSwapPerson { id: number; employee_code: string; name: string }
interface ShiftSwapShift { id: number; name: string; start_time: string; end_time: string; crosses_midnight: boolean }

export interface ShiftSwap {
  /** batch 28: approval steps (1 or 2 levels) */
  approval?: import('./approvals').ApprovalBlock | null;
  id: number;
  swap_date: string;
  status: ShiftSwapStatus;
  status_display: string;
  requester: ShiftSwapPerson;
  requester_shift: ShiftSwapShift;
  peer: ShiftSwapPerson;
  peer_shift: ShiftSwapShift;
  reason: string;
  reviewed_by_name: string | null;
}
