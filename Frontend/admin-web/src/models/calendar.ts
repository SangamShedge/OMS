/** Types for the calendar app: weekly-off rules and holidays. */

export interface WeeklyOffRule {
  id: number;
  shift: number;
  shift_name: string;
  day_of_week: number; // Monday = 0 ... Sunday = 6
  week_of_month: number | null; // null = every week, 1 to 5 = that occurrence
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
}

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export type HolidayType = 'PUBLIC' | 'NATIONAL' | 'FESTIVAL' | 'COMPANY' | 'OTHER';
export const HOLIDAY_TYPES: { value: HolidayType; label: string }[] = [
  { value: 'PUBLIC', label: 'Public' }, { value: 'NATIONAL', label: 'National' }, { value: 'FESTIVAL', label: 'Festival' },
  { value: 'COMPANY', label: 'Company' }, { value: 'OTHER', label: 'Other' },
];

export interface Holiday {
  id: number;
  date: string;
  name: string;
  holiday_type: HolidayType;
  pay_type: 'PAID' | 'UNPAID';
  is_optional: boolean;
  description: string;
  is_active: boolean;
  /** batch 29: empty = every branch */
  branches?: { id: number; name: string }[];
}

export interface ImportResult { created_count: number; holidays: Holiday[] }
export interface ImportRowError { row: number; errors: Record<string, string> }

/** One day of the merged calendar (shape of calendar/employee/, also built locally for other employees). */
export type DayType = 'WORKING_DAY' | 'WEEKLY_OFF' | 'HOLIDAY' | 'NO_SHIFT_ASSIGNED' | 'UNKNOWN';
export interface CalendarDay {
  date: string;
  day_type: DayType;
  shift_name: string | null;
  shift_start_time?: string | null;
  shift_end_time?: string | null;
  holiday_name: string | null;
  holiday_type: string | null;
  pay_type: string | null;
  is_optional: boolean;
  week_of_month: number | null;
}
