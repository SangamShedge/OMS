import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { eachDayOfInterval, format, subDays } from 'date-fns';
import { CalendarX2, Clock, FileClock, Palmtree, UserCheck, UserX } from 'lucide-react';
import { Async } from '../../../components/EmptyState';
import { DonutCard, LineCard, StatCard } from '../../../components/Charts';
import { useAuth } from '../../../core/auth';
import { useApi } from '../../../core/useApi';
import { apiDate } from '../../../core/format';
import * as svc from '../../../services/attendance';
import { ATTENDANCE_STATUSES } from '../../../models/attendance';

/**
 * Attendance block of the dashboard. Source: attendance/list/ for the last 7 days (one call, counted in the browser)
 * and attendance/corrections/list/ (pending). Shown only with attendance.view_all or attendance.view_team.
 */
export function AttendanceWidgets() {
  const { can } = useAuth();
  const nav = useNavigate();
  const now = new Date();
  const today = apiDate(now);
  const from = apiDate(subDays(now, 6));
  const scope = can('attendance.view_all') ? 'all' : 'team';
  const att = useApi(() => svc.attendanceList({ scope, from_date: from, to_date: today }), []);
  const pend = useApi(() => (can('attendance.approve_correction') ? svc.correctionList({ scope, status: 'PENDING' }) : Promise.resolve({ ok: true, status: 200, message: '', data: null, errors: {}, raw: {} })), []);

  const rows = att.data?.items ?? [];
  const todayRows = useMemo(() => rows.filter((r) => r.work_date === today), [rows, today]);
  const c = (s: string) => todayRows.filter((r) => r.status === s).length;
  const trend = useMemo(() => eachDayOfInterval({ start: subDays(now, 6), end: now }).map((d) => ({
    name: format(d, 'EEE d'), value: rows.filter((r) => r.work_date === apiDate(d) && (r.status === 'PRESENT' || r.status === 'HALF_DAY')).length,
  })), [rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const donut = useMemo(() => ATTENDANCE_STATUSES.map((s) => ({ name: s.label, value: c(s.value) })).filter((d) => d.value > 0), [todayRows]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="dash-section">
      <h2 className="section-h">Attendance today</h2>
      <Async loading={att.loading} error={att.error} hasData={!!att.data} onRetry={att.retry}>
        <div className="stat-grid">
          <StatCard icon={UserCheck} label="Present" value={c('PRESENT')} tone="ok" onClick={() => nav('/attendance')} />
          <StatCard icon={Clock} label="Late" value={todayRows.filter((r) => r.late_minutes > 0).length} tone="warn" onClick={() => nav('/attendance')} />
          <StatCard icon={FileClock} label="Half day" value={c('HALF_DAY')} tone="warn" />
          <StatCard icon={UserX} label="Absent" value={c('ABSENT')} tone="danger" />
          <StatCard icon={Palmtree} label="On leave" value={c('ON_LEAVE')} tone="info" />
          {can('attendance.approve_correction') && <StatCard icon={CalendarX2} label="Corrections to review" value={(pend.data as { items: unknown[] } | null)?.items.length ?? '—'} tone="warn" onClick={() => nav('/attendance/corrections')} />}
        </div>
        <div className="chart-grid">
          <LineCard title="Present per day" period="Last 7 days (present + half day)" data={trend} total={trend.reduce((n, d) => n + d.value, 0)} />
          <DonutCard title="Today by status" period={today} data={donut} total={todayRows.length} />
        </div>
      </Async>
    </section>
  );
}
