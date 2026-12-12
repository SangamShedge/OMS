import { EP } from '../config/api';
import { post, postForm } from '../core/http';
import { clean } from '../core/helpers';
import type { ApiResult } from '../models/common';
import type { CalendarDay, Holiday, ImportResult, WeeklyOffRule } from '../models/calendar';

/** calendar app: weekly-off rules (per shift) and holidays (per organization). */

export const weeklyOffList = (shift_id?: number) => post<WeeklyOffRule[]>(EP.weeklyOffList, clean({ shift_id }));
export const weeklyOffCreate = (f: Record<string, unknown>) => post<WeeklyOffRule>(EP.weeklyOffCreate, f);
/** Same rule for EVERY active shift (all or nothing). */
export const weeklyOffBulkCreate = (f: Record<string, unknown>) => post<WeeklyOffRule[]>(EP.weeklyOffBulkCreate, f);
export const weeklyOffUpdate = (rule_id: number, f: Record<string, unknown>) => post<WeeklyOffRule>(EP.weeklyOffUpdate, { rule_id, ...f });
/** Closes the rule on `effective_to` (rules are never deleted). */
export const weeklyOffClose = (rule_id: number, effective_to: string) => post(EP.weeklyOffDeactivate, { rule_id, effective_to });

export const holidayList = (f: { date_from?: string; date_to?: string; search?: string } = {}) => post<Holiday[]>(EP.holidayList, clean(f));
export const holidayCreate = (f: Record<string, unknown>) => post<Holiday>(EP.holidayCreate, f);
export const holidayUpdate = (holiday_id: number, f: Record<string, unknown>) => post<Holiday>(EP.holidayUpdate, { holiday_id, ...f });
export const holidayDeactivate = (holiday_id: number) => post(EP.holidayDeactivate, { holiday_id });
export const holidayImport = (file: File) => postForm<ImportResult>(EP.holidayImport, {}, [{ field: 'file', file }]);

/** calendar/employee/: the LOGGED-IN employee's own days (the backend never takes an employee id here). */
export async function myCalendar(date_from: string, date_to: string): Promise<ApiResult<CalendarDay[]>> {
  const r = await post<{ calendar: CalendarDay[] }>(EP.calendarEmployee, { date_from, date_to });
  return { ...r, data: r.ok ? r.data?.calendar ?? [] : null };
}
