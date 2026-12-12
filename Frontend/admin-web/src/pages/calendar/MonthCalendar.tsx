import { useEffect, useMemo, useState } from 'react';
import { addDays, addMonths, endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { Async } from '../../components/EmptyState';
import { ToneBadge } from '../../components/Badge';
import { apiDate, fmtMinutes, fmtTime } from '../../core/format';
import type { ApiResult } from '../../models/common';
import type { CalendarDay } from '../../models/calendar';
import type { AttendanceRecord, ShiftAssignment } from '../../models/attendance';
import type { LeaveApplication } from '../../models/leave';
import * as cal from '../../services/calendar';
import * as att from '../../services/attendance';
import * as leave from '../../services/leave';
import './calendar.css';

/**
 * Month calendar with a mark on every day: P present, HD half day, A absent, L leave, H holiday, WO weekly off.
 *
 * Two ways to get the day types:
 *  - own calendar (no employeeId): the backend's calendar/employee/ (it only ever answers for the logged-in employee).
 *  - another employee (employeeId): calendar/employee/ cannot be used, so the same rules are applied here from
 *    holidays + weekly-off rules + that employee's shift assignments (same logic as calendar_app/services.py).
 * Attendance and leave are layered on top. A call the user is not allowed to make just leaves its marks out.
 */

type Mark = { code: string; tone: string; label: string };
interface Cell { day: CalendarDay | null; rec?: AttendanceRecord; lv?: LeaveApplication; inMonth: boolean; date: string }

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const PHASE: Record<string, Mark> = {
  PRESENT: { code: 'P', tone: 'present', label: 'Present' }, HALF_DAY: { code: 'HD', tone: 'half', label: 'Half day' },
  ABSENT: { code: 'A', tone: 'absent', label: 'Absent' }, ON_LEAVE: { code: 'L', tone: 'leave', label: 'On leave' },
  INCOMPLETE: { code: '!', tone: 'warn', label: 'Incomplete' }, PENDING_REVIEW: { code: '!', tone: 'warn', label: 'Pending review' },
  HOLIDAY: { code: 'H', tone: 'holiday', label: 'Holiday' }, WEEKLY_OFF: { code: 'WO', tone: 'off', label: 'Weekly off' },
};

/** Same rule as the backend: rule matches the weekday, is active and in its dates; week_of_month is the nth occurrence (day-1)//7+1. */
function build(from: string, to: string, hol: { date: string; name: string; holiday_type: string; pay_type: string; is_optional: boolean; is_active: boolean }[],
  rules: { shift: number; day_of_week: number; week_of_month: number | null; effective_from: string; effective_to: string | null; is_active: boolean }[],
  asg: ShiftAssignment[] | null, shiftNames: Record<number, string>): CalendarDay[] {
  const out: CalendarDay[] = [];
  for (let d = parseISO(from); apiDate(d) <= to; d = addDays(d, 1)) {
    const date = apiDate(d);
    const base = { date, shift_name: null, holiday_name: null, holiday_type: null, pay_type: null, is_optional: false, week_of_month: null };
    const h = hol.find((x) => x.is_active && x.date === date);
    const a = asg?.find((x) => x.effective_from <= date && (!x.effective_to || x.effective_to >= date));
    if (h) { out.push({ ...base, day_type: 'HOLIDAY', shift_name: a?.shift_name ?? null, holiday_name: h.name, holiday_type: h.holiday_type, pay_type: h.pay_type, is_optional: h.is_optional }); continue; }
    if (!asg) { out.push({ ...base, day_type: 'UNKNOWN' }); continue; } // assignments not readable by this user
    if (!a) { out.push({ ...base, day_type: 'NO_SHIFT_ASSIGNED' }); continue; }
    const dow = (d.getDay() + 6) % 7, nth = Math.floor((d.getDate() - 1) / 7) + 1;
    const rule = rules.filter((r) => r.shift === a.shift && r.is_active && r.day_of_week === dow && r.effective_from <= date && (!r.effective_to || r.effective_to >= date) && (r.week_of_month == null || r.week_of_month === nth))
      .sort((x, y) => (y.week_of_month ?? 0) - (x.week_of_month ?? 0))[0];
    out.push({ ...base, day_type: rule ? 'WEEKLY_OFF' : 'WORKING_DAY', shift_name: a.shift_name ?? shiftNames[a.shift] ?? null, week_of_month: rule?.week_of_month ?? null });
  }
  return out;
}

export function MonthCalendar({ employeeId }: { employeeId?: number }) {
  const [tick, setTick] = useState(0);
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [open, setOpen] = useState<Cell | null>(null);
  const gridFrom = apiDate(startOfWeek(month, { weekStartsOn: 1 }));
  const gridTo = apiDate(endOfWeek(endOfMonth(month), { weekStartsOn: 1 }));
  const today = apiDate(new Date());
  const [state, setState] = useState<{ loading: boolean; error: string | null; days: CalendarDay[]; recs: AttendanceRecord[]; leaves: LeaveApplication[]; partial: boolean }>(
    { loading: true, error: null, days: [], recs: [], leaves: [], partial: false });

  useEffect(() => {
    let live = true;
    (async () => {
      setState((s) => ({ ...s, loading: true, error: null }));
      const scope = employeeId ? 'all' : 'self';
      const [daysR, attR, lvR] = await Promise.all([
        (async (): Promise<ApiResult<CalendarDay[]>> => {
          if (!employeeId) return cal.myCalendar(gridFrom, gridTo);
          const [h, w, a, s] = await Promise.all([cal.holidayList({ date_from: gridFrom, date_to: gridTo }), cal.weeklyOffList(), att.assignList({ employee_id: employeeId }), att.shiftList()]);
          if (!h.ok) return { ...h, data: null } as ApiResult<CalendarDay[]>;
          const names: Record<number, string> = {}; (s.data ?? []).forEach((x) => { names[x.id] = x.name; });
          return { ...h, data: build(gridFrom, gridTo, h.data ?? [], w.data ?? [], a.ok ? a.data ?? [] : null, names) };
        })(),
        att.attendanceList({ scope, from_date: gridFrom, to_date: gridTo, employee_id: employeeId }),
        leave.applicationList({ scope, from_date: gridFrom, to_date: gridTo, employee_id: employeeId }),
      ]);
      if (!live) return;
      if (!daysR.ok) { setState({ loading: false, error: daysR.message, days: [], recs: [], leaves: [], partial: false }); return; }
      setState({
        loading: false, error: null, days: daysR.data ?? [],
        recs: attR.ok ? attR.data?.items ?? [] : [],
        leaves: lvR.ok ? (lvR.data?.items ?? []).filter((l) => l.status === 'APPROVED' || l.status === 'PENDING') : [],
        partial: !attR.ok || !lvR.ok,
      });
    })();
    return () => { live = false; };
  }, [employeeId, gridFrom, gridTo, tick]);

  const cells: Cell[] = useMemo(() => {
    const byDay = new Map(state.days.map((d) => [d.date, d]));
    const byRec = new Map(state.recs.map((r) => [r.work_date, r]));
    const out: Cell[] = [];
    for (let d = parseISO(gridFrom); apiDate(d) <= gridTo; d = addDays(d, 1)) {
      const date = apiDate(d);
      const lv = state.leaves.find((l) => l.start_date <= date && l.end_date >= date && (l.status === 'APPROVED' || !state.leaves.some((o) => o.status === 'APPROVED' && o.start_date <= date && o.end_date >= date)));
      out.push({ date, day: byDay.get(date) ?? null, rec: byRec.get(date), lv, inMonth: d.getMonth() === month.getMonth() });
    }
    return out;
  }, [state, gridFrom, gridTo, month]);

  /** The big mark: what happened (attendance) wins, then approved leave, then the kind of day. */
  function markOf(c: Cell): Mark | null {
    if (c.rec) {
      const m = PHASE[c.rec.status];
      if (m) return m;
    }
    if (c.lv?.status === 'APPROVED') return PHASE.ON_LEAVE;
    if (c.day?.day_type === 'HOLIDAY') return PHASE.HOLIDAY;
    if (c.day?.day_type === 'WEEKLY_OFF') return PHASE.WEEKLY_OFF;
    if (c.lv?.status === 'PENDING') return { code: 'L?', tone: 'leave-pending', label: 'Leave pending approval' };
    return null;
  }

  const count = useMemo(() => {
    const t = { P: 0, HD: 0, A: 0, L: 0, H: 0, WO: 0, late: 0, ot: 0 };
    cells.filter((c) => c.inMonth).forEach((c) => {
      const m = markOf(c);
      if (m && m.code in t) (t as Record<string, number>)[m.code]++;
      if (c.rec && c.rec.late_minutes > 0) t.late++;
      if (c.rec) t.ot += c.rec.overtime_minutes;
    });
    return t;
  }, [cells]); // eslint-disable-line react-hooks/exhaustive-deps

  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  return (
    <div className="mcal">
      <div className="mcal-head">
        <div className="mcal-nav">
          <button className="icon-btn" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft size={18} /></button>
          <h2>{format(month, 'MMMM yyyy')}</h2>
          <button className="icon-btn" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}><ChevronRight size={18} /></button>
        </div>
        <div className="mcal-tools">
          <input type="month" className="input" aria-label="Jump to month" value={format(month, 'yyyy-MM')}
            onChange={(e) => e.target.value && setMonth(startOfMonth(parseISO(`${e.target.value}-01`)))} />
          <button className="btn" onClick={() => setMonth(startOfMonth(new Date()))}>Today</button>
        </div>
      </div>

      <div className="mcal-stats">
        <span className="st present"><b>{count.P}</b> Present</span>
        <span className="st half"><b>{count.HD}</b> Half day</span>
        <span className="st absent"><b>{count.A}</b> Absent</span>
        <span className="st leave"><b>{count.L}</b> Leave</span>
        <span className="st holiday"><b>{count.H}</b> Holidays</span>
        <span className="st off"><b>{count.WO}</b> Weekly offs</span>
        {count.late > 0 && <span className="st warn"><b>{count.late}</b> Late</span>}
        {count.ot > 0 && <span className="st present"><b>{fmtMinutes(count.ot)}</b> Overtime</span>}
      </div>

      <Async loading={state.loading} error={state.error} hasData onRetry={() => setTick((n) => n + 1)}>
        <div className="mcal-grid" role="grid" aria-label={format(month, 'MMMM yyyy')}>
          {WEEK.map((w) => <div key={w} className="mcal-dow" role="columnheader">{w}</div>)}
          {weeks.flat().map((c) => {
            const m = markOf(c);
            const off = c.day?.day_type === 'WEEKLY_OFF' || c.day?.day_type === 'HOLIDAY';
            return (
              <button key={c.date} role="gridcell" className={`mcal-cell ${c.inMonth ? '' : 'out'} ${c.date === today ? 'today' : ''} ${c.day?.day_type === 'HOLIDAY' ? 'is-holiday' : ''} ${off && c.day?.day_type === 'WEEKLY_OFF' ? 'is-off' : ''}`}
                onClick={() => setOpen(c)} aria-label={`${format(parseISO(c.date), 'd MMMM')}${m ? `, ${m.label}` : ''}`}>
                <span className="mcal-num">{parseISO(c.date).getDate()}</span>
                {m && <span className={`mcal-mark ${m.tone}`} title={m.label}>{m.code}</span>}
                {c.day?.holiday_name && <span className="mcal-note">{c.day.holiday_name}</span>}
                {!c.day?.holiday_name && c.rec?.check_in && <span className="mcal-note time">{fmtTime(c.rec.check_in)}{c.rec.check_out ? ` – ${fmtTime(c.rec.check_out)}` : ''}</span>}
                {c.rec && c.rec.late_minutes > 0 && <span className="mcal-dot" title={`Late ${fmtMinutes(c.rec.late_minutes)}`} />}
              </button>
            );
          })}
        </div>
        <div className="mcal-legend">
          {[PHASE.PRESENT, PHASE.HALF_DAY, PHASE.ABSENT, PHASE.ON_LEAVE, PHASE.HOLIDAY, PHASE.WEEKLY_OFF, PHASE.INCOMPLETE].map((m) => (
            <span key={m.label}><i className={`mcal-mark sm ${m.tone}`}>{m.code}</i>{m.label}</span>
          ))}
          <span><i className="mcal-dot static" />Late</span>
        </div>
        {state.partial && <p className="small muted" style={{ marginTop: 8 }}>Some details (attendance or leave) are not available for your access, so those marks are left out.</p>}
        {state.days.length > 0 && state.days.every((d) => d.day_type === 'NO_SHIFT_ASSIGNED' || d.day_type === 'UNKNOWN' || d.day_type === 'HOLIDAY') && state.days.some((d) => d.day_type === 'NO_SHIFT_ASSIGNED') &&
          <p className="small muted" style={{ marginTop: 8 }}>No shift is assigned for this period, so weekly offs cannot be shown. Holidays still apply.</p>}
      </Async>

      <Modal open={!!open} title={open ? format(parseISO(open.date), 'EEEE, d MMMM yyyy') : ''} onClose={() => setOpen(null)} width={460}
        footer={<button className="btn" onClick={() => setOpen(null)}>Close</button>}>
        {open && <DayDetail c={open} mark={markOf(open)} />}
      </Modal>
    </div>
  );
}

function DayDetail({ c, mark }: { c: Cell; mark: Mark | null }) {
  const d = c.day, r = c.rec, l = c.lv;
  const type = d ? ({ HOLIDAY: 'Holiday', WEEKLY_OFF: 'Weekly off', WORKING_DAY: 'Working day', NO_SHIFT_ASSIGNED: 'No shift assigned', UNKNOWN: '—' } as Record<string, string>)[d.day_type] : '—';
  return (
    <div className="mcal-detail">
      <div className="row-between">
        <span className="muted">Day</span><b>{type}</b>
      </div>
      {d?.shift_name && <div className="row-between"><span className="muted">Shift</span><b>{d.shift_name}{d.shift_start_time ? ` · ${d.shift_start_time.slice(0, 5)}–${(d.shift_end_time ?? '').slice(0, 5)}` : ''}</b></div>}
      {d?.holiday_name && <div className="row-between"><span className="muted">Holiday</span><b>{d.holiday_name} {d.is_optional && <ToneBadge tone="neutral">Optional</ToneBadge>} {d.pay_type && <ToneBadge tone={d.pay_type === 'PAID' ? 'good' : 'pending'}>{d.pay_type === 'PAID' ? 'Paid' : 'Unpaid'}</ToneBadge>}</b></div>}
      {d?.week_of_month && <div className="row-between"><span className="muted">Weekly off</span><b>{['', '1st', '2nd', '3rd', '4th', '5th'][d.week_of_month]} occurrence of this weekday</b></div>}
      {mark && <div className="row-between"><span className="muted">Mark</span><span><i className={`mcal-mark sm ${mark.tone}`}>{mark.code}</i> {mark.label}</span></div>}
      {r && <>
        <hr />
        <div className="row-between"><span className="muted">Check-in</span><b>{r.check_in ? fmtTime(r.check_in) : '—'}</b></div>
        <div className="row-between"><span className="muted">Check-out</span><b>{r.check_out ? fmtTime(r.check_out) : '—'}</b></div>
        <div className="row-between"><span className="muted">Worked</span><b>{fmtMinutes(r.net_work_minutes)}</b></div>
        {r.late_minutes > 0 && <div className="row-between"><span className="muted">Late by</span><b>{fmtMinutes(r.late_minutes)}</b></div>}
        {r.early_departure_minutes > 0 && <div className="row-between"><span className="muted">Left early by</span><b>{fmtMinutes(r.early_departure_minutes)}</b></div>}
        {r.overtime_minutes > 0 && <div className="row-between"><span className="muted">Overtime</span><b>{fmtMinutes(r.overtime_minutes)}</b></div>}
      </>}
      {l && <>
        <hr />
        <div className="row-between"><span className="muted">Leave</span><b>{l.leave_type_name} <ToneBadge tone={l.status === 'APPROVED' ? 'good' : 'pending'}>{l.status === 'APPROVED' ? 'Approved' : 'Pending'}</ToneBadge></b></div>
        {l.reason && <div className="small muted">{l.reason}</div>}
      </>}
      {!r && !l && d?.day_type === 'WORKING_DAY' && c.date <= apiDate(new Date()) && <div className="small muted">No attendance record for this day.</div>}
    </div>
  );
}
