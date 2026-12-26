import { useMemo, useState } from 'react';
import { CalendarDays, CalendarRange, CalendarX2, ChevronRight, Clock, FileClock, LayoutGrid, List, Palmtree, UserRound, UserCheck, UserX } from 'lucide-react';
import { Card } from '../../components/Page';
import { Async, EmptyState } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect, ScopeSwitch } from '../../components/FilterBar';
import { StatusBadge, ToneBadge } from '../../components/Badge';
import { StatCard } from '../../components/Charts';
import { DateRangeBar, rangeOf } from '../../components/DateRangeBar';
import type { DateRange } from '../../components/DateRangeBar';
import { EmployeeFilter } from '../../components/EmployeePicker';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { allowedScopes } from '../../core/helpers';
import { fmtDate, fmtMinutes, fmtTime } from '../../core/format';
import { mediaUrl } from '../../core/media';
import * as svc from '../../services/attendance';
import { ATTENDANCE_STATUSES } from '../../models/attendance';
import type { AttendanceRecord } from '../../models/attendance';
import { AttendanceMatrix } from './AttendanceMatrix';
import { PunchDetail } from './PunchDetail';
import './attendance.css';

const emptyTitle = 'No attendance in this range';
const emptyHint = 'Try another date range or filter. Employees appear here once they punch in, are marked absent, or are on leave.';

function AttendanceCard({ row, onOpen }: { row: AttendanceRecord; onOpen: () => void }) {
  const latestPhoto = (row.punches ?? []).reduce<AttendanceRecord['punches'][number] | undefined>((latest, punch) => {
    if (!punch.selfie) return latest;
    return !latest || Date.parse(punch.punched_at) >= Date.parse(latest.punched_at) ? punch : latest;
  }, undefined);
  const photo = mediaUrl(latestPhoto?.selfie);

  return (
    <button type="button" className="att-record-card" onClick={onOpen}
      aria-label={`View attendance for ${row.employee_name}, ${row.employee_code}, ${fmtDate(row.work_date)}`}>
      <span className="att-record-top">
        <span className="att-record-photo">
          <UserRound size={18} aria-hidden="true" />
          {photo && <img src={photo} alt="" loading="lazy" decoding="async" onError={(event) => { event.currentTarget.hidden = true; }} />}
        </span>
        <span className="att-record-person">
          <strong>{row.employee_name}</strong>
          <span className="small muted">{row.employee_code}</span>
        </span>
        <ChevronRight className="att-record-arrow" size={16} aria-hidden="true" />
      </span>
      <span className="att-record-foot">
        <StatusBadge status={row.status} />
        <span className="att-record-date small">
          <CalendarDays size={14} aria-hidden="true" />
          <time dateTime={row.work_date}>{fmtDate(row.work_date)}</time>
        </span>
        {latestPhoto && <span className="att-record-punch small muted">{latestPhoto.punch_type === 'CHECK_IN' ? 'In' : 'Out'} · {fmtTime(latestPhoto.punched_at)}</span>}
      </span>
    </button>
  );
}

/**
 * The attendance list used by the Attendance page (everybody) and by the Attendance tab of one employee (employeeId set).
 * Opens on TODAY. Counts above the table are of the rows currently shown.
 */
export function AttendanceView({ employeeId, defaultRange = 'today' }: { employeeId?: number; defaultRange?: 'today' | 'lastMonth' }) {
  const { can, profile } = useAuth();
  const scopes = useMemo(() => allowedScopes(can, { all: 'attendance.view_all', team: 'attendance.view_team', self: 'attendance.view_self' }, !!profile?.employee), [can, profile]);
  const [scope, setScope] = useState<string>(scopes[0].value);
  const [dailyRange, setDailyRange] = useState<DateRange>(() => rangeOf(defaultRange));
  const [registerRange, setRegisterRange] = useState<DateRange>(() => rangeOf('lastSevenDays'));
  const [emp, setEmp] = useState('');
  const [status, setStatus] = useState('');
  const [statFilter, setStatFilter] = useState<'present' | 'late' | 'half' | 'absent' | 'leave' | 'attention' | ''>('');
  const [view, setView] = useState<'table' | 'cards' | 'register'>(employeeId ? 'table' : 'register');
  const [open, setOpen] = useState<AttendanceRecord | null>(null);

  const register = !employeeId && view === 'register';
  const range = register ? registerRange : dailyRange;
  const scopedEmployee = employeeId ?? (emp ? Number(emp) : undefined);
  const list = useApi(() => register ? Promise.resolve({ ok: true, status: 200, message: '', data: null, errors: {}, raw: {} }) : svc.attendanceList({
    scope: employeeId ? 'all' : scope, from_date: range.from_date, to_date: range.to_date,
    employee_id: scopedEmployee, status: status || undefined,
  }), [scope, range.from_date, range.to_date, scopedEmployee, status, employeeId, register]);
  const rows = list.data?.items ?? [];

  const n = useMemo(() => {
    const c = (f: (r: AttendanceRecord) => boolean) => rows.filter(f).length;
    return {
      present: c((r) => r.status === 'PRESENT'), late: c((r) => r.late_minutes > 0), half: c((r) => r.status === 'HALF_DAY'),
      absent: c((r) => r.status === 'ABSENT'), leave: c((r) => r.status === 'ON_LEAVE'),
      attention: c((r) => r.status === 'INCOMPLETE' || r.status === 'PENDING_REVIEW'),
    };
  }, [rows]);
  const multiDay = range.from_date !== range.to_date;
  const shown = useMemo(() => {
    if (!statFilter) return rows;
    switch (statFilter) {
      case 'present': return rows.filter((r) => r.status === 'PRESENT');
      case 'late': return rows.filter((r) => r.late_minutes > 0);
      case 'half': return rows.filter((r) => r.status === 'HALF_DAY');
      case 'absent': return rows.filter((r) => r.status === 'ABSENT');
      case 'leave': return rows.filter((r) => r.status === 'ON_LEAVE');
      case 'attention': return rows.filter((r) => r.status === 'INCOMPLETE' || r.status === 'PENDING_REVIEW');
      default: return rows;
    }
  }, [rows, statFilter]);
  const pickStat = (key: typeof statFilter) => setStatFilter((cur) => (cur === key ? '' : key));

  return (
    <div className="att-view">
      <FilterBar>
        {!employeeId && <ScopeSwitch options={scopes} value={scope} onChange={setScope} />}
        <DateRangeBar value={range} onChange={register ? setRegisterRange : setDailyRange} showLastSevenDays={register} />
        {!employeeId && <EmployeeFilter value={emp} onChange={setEmp} />}
        {!register && <FilterSelect value={status} onChange={setStatus} placeholder="All statuses" options={ATTENDANCE_STATUSES} />}
        {!employeeId && (
          <div className="segmented att-view-toggle" role="group" aria-label="Attendance view">
            <button type="button" className={view === 'table' ? 'active' : ''} aria-pressed={view === 'table'}
              title="Table view" aria-label="Table view" onClick={() => setView('table')}><List size={18} aria-hidden="true" /></button>
            <button type="button" className={view === 'cards' ? 'active' : ''} aria-pressed={view === 'cards'}
              title="Card view" aria-label="Card view" onClick={() => setView('cards')}><LayoutGrid size={17} aria-hidden="true" /></button>
            <button type="button" className={register ? 'active' : ''} aria-pressed={register}
              title="Register view" aria-label="Register view" onClick={() => setView('register')}><CalendarRange size={17} aria-hidden="true" /></button>
          </div>
        )}
      </FilterBar>
      {register ? <AttendanceMatrix key={JSON.stringify([scope, scopedEmployee, range.from_date, range.to_date])}
        range={range} scope={scope} employeeId={scopedEmployee} /> : <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        <div className="stat-grid">
          <div role="button" tabIndex={0} className={statFilter === 'present' ? 'stat-picked' : ''} onClick={() => pickStat('present')} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickStat('present'); } }}><StatCard icon={UserCheck} label="Present" value={n.present} tone="ok" /></div>
          <div role="button" tabIndex={0} className={statFilter === 'late' ? 'stat-picked' : ''} onClick={() => pickStat('late')} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickStat('late'); } }}><StatCard icon={Clock} label="Late" value={n.late} tone="warn" /></div>
          <div role="button" tabIndex={0} className={statFilter === 'half' ? 'stat-picked' : ''} onClick={() => pickStat('half')} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickStat('half'); } }}><StatCard icon={FileClock} label="Half day" value={n.half} tone="warn" /></div>
          <div role="button" tabIndex={0} className={statFilter === 'absent' ? 'stat-picked' : ''} onClick={() => pickStat('absent')} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickStat('absent'); } }}><StatCard icon={UserX} label="Absent" value={n.absent} tone="danger" /></div>
          <div role="button" tabIndex={0} className={statFilter === 'leave' ? 'stat-picked' : ''} onClick={() => pickStat('leave')} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickStat('leave'); } }}><StatCard icon={Palmtree} label="On leave" value={n.leave} tone="info" /></div>
          <div role="button" tabIndex={0} className={statFilter === 'attention' ? 'stat-picked' : ''} onClick={() => pickStat('attention')} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickStat('attention'); } }}><StatCard icon={CalendarX2} label="Needs attention" value={n.attention} tone={n.attention ? 'danger' : 'info'} /></div>
        </div>
        {!employeeId && view === 'cards' && shown.length > 0 ? (
          <div className="att-record-grid">
            {shown.map((row) => <AttendanceCard key={row.id} row={row} onOpen={() => setOpen(row)} />)}
          </div>
        ) : <Card flush>
          {view === 'cards' && !employeeId ? <EmptyState title={emptyTitle} hint={emptyHint} /> : <DataTable rows={shown} rowKey={(r) => r.id} onRowClick={setOpen}
            emptyTitle={emptyTitle} emptyHint={emptyHint}
            columns={[
              ...(employeeId ? [] : [{ header: 'Employee', render: (r: AttendanceRecord) => <><b>{r.employee_name}</b><div className="small muted">{r.employee_code}</div></> }]),
              ...(multiDay || employeeId ? [{ header: 'Date', render: (r: AttendanceRecord) => fmtDate(r.work_date) }] : []),
              { header: 'Shift', render: (r) => r.shift_name ?? '—', hideOnMobile: true },
              { header: 'In', render: (r) => fmtTime(r.check_in) },
              { header: 'Out', render: (r) => (r.check_out ? fmtTime(r.check_out) : '—') },
              { header: 'Worked', render: (r) => fmtMinutes(r.net_work_minutes), hideOnMobile: true },
              { header: 'Flags', render: (r) => (
                <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  {r.entry_source === 'DEVICE' && <span title={r.manual_note || 'Imported from an attendance device file'}><ToneBadge tone="neutral">Device import</ToneBadge></span>}
                  {(r.entry_source === 'MANUAL' || r.entry_source === 'BULK') && (
                    <span title={r.manual_note || (r.entry_source === 'BULK' ? 'Bulk marked by HR' : 'Manually marked by HR')}>
                      <ToneBadge tone="info">{r.entry_source === 'BULK' ? 'Bulk' : 'Manual'}</ToneBadge>
                    </span>
                  )}
                  {r.late_minutes > 0 && <ToneBadge tone="pending">Late {fmtMinutes(r.late_minutes)}</ToneBadge>}
                  {r.early_departure_minutes > 0 && <ToneBadge tone="pending">Early {fmtMinutes(r.early_departure_minutes)}</ToneBadge>}
                  {r.overtime_minutes > 0 && <ToneBadge tone="info">OT {fmtMinutes(r.overtime_minutes)}</ToneBadge>}
                </span>
              ), hideOnMobile: true },
              { header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            ]} />}
        </Card>}
      </Async>}
      <PunchDetail row={open} onClose={() => setOpen(null)} />
    </div>
  );
}
