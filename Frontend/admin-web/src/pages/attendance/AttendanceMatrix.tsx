import { useEffect, useState } from 'react';
import { CalendarDays, Download, Maximize2, Minimize2 } from 'lucide-react';
import { Card } from '../../components/Page';
import { Async, EmptyState } from '../../components/EmptyState';
import { Modal } from '../../components/Modal';
import { Pager } from '../../components/ServerPager';
import type { DateRange } from '../../components/DateRangeBar';
import type { AttendanceStatus, RegisterCell, RegisterPagination, RegisterTotals } from '../../models/attendance';

import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { downloadBlob } from '../../core/xlsx';
import { useApi } from '../../core/useApi';
import { post } from '../../core/http';
import { EP } from '../../config/api';
import { attendanceDetail, attendanceRegister, exportAttendanceRegister } from '../../services/attendance';
import { PunchDetail } from './PunchDetail';
import './manualAttendance.css';

const badges = {
  PRESENT: { code: 'P', label: 'Present', tone: 'present' },
  ABSENT: { code: 'A', label: 'Absent', tone: 'absent' },
  HALF_DAY: { code: 'HD', label: 'Half day', tone: 'half' },
  WEEKLY_OFF: { code: 'WO', label: 'Weekly off', tone: 'off' },
  HOLIDAY: { code: 'H', label: 'Holiday', tone: 'holiday' },
  ON_LEAVE: { code: 'L', label: 'On leave', tone: 'leave' },
  INCOMPLETE: { code: 'I', label: 'Incomplete', tone: 'incomplete' },
  PENDING_REVIEW: { code: 'PR', label: 'Pending review', tone: 'review' },
  MISSING: { code: 'M', label: 'Missing record', tone: 'missing' },
} satisfies Record<AttendanceStatus | 'MISSING', { code: string; label: string; tone: string }>;

/** batch 64: totals at the end of each row (status counts, then late and overtime for the range). */
const TOTAL_COLS = [
  { key: 'PRESENT', label: 'P', title: 'Present days' }, { key: 'HALF_DAY', label: 'HD', title: 'Half days' },
  { key: 'ABSENT', label: 'A', title: 'Absent days' }, { key: 'ON_LEAVE', label: 'L', title: 'Days on leave' },
] as const;
function TotalCells({ t }: { t: RegisterTotals }) {
  const time = (d?: number, txt?: string, min?: number) => (d ? <><b>{d}</b><span className="att-matrix-time">{txt || `${min ?? 0} min`}</span></> : <span className="muted">—</span>);
  return <>
    {TOTAL_COLS.map((c, i) => <td key={c.key} className={`att-matrix-total ${i === 0 ? 'first' : ''}`}>{t[c.key] ? <b>{t[c.key]}</b> : <span className="muted">0</span>}</td>)}
    <td className="att-matrix-total time late">{time(t.late_days, t.late_time, t.late_minutes)}</td>
    <td className="att-matrix-total time ot">{time(t.overtime_days, t.overtime_time, t.overtime_minutes)}</td>
  </>;
}

const dayFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const weekdayFormat = new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' });
const fullDateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: 'UTC' });
const asDate = (value: string) => new Date(`${value}T00:00:00Z`);

export function AttendanceMatrix({ range, scope, employeeId }: {
  range: DateRange;
  scope: string;
  employeeId?: number;
}) {
  const toast = useToast();
  const { can } = useAuth();
  const [marking, setMarking] = useState(false);
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (!expanded) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.overlay, .cp-back')) setExpanded(false); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [expanded]);
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [selected, setSelected] = useState<{ employeeId: number; name: string; date: string; dateKey: string; cell?: RegisterCell } | null>(null);

  async function quickMark(status: 'P' | 'HD' | 'A') {
    if (!selected || marking) return;
    setMarking(true);
    const r = await post(EP.attManualSave, {
      date: selected.dateKey,
      rows: [{ employee_id: selected.employeeId, status }],
    });
    setMarking(false);
    toast.result(r);
    if (r.ok) { setSelected(null); register.retry(); }
  }
  const filters = { scope, employee_id: employeeId, from_date: range.from_date, to_date: range.to_date };
  const register = useApi(() => attendanceRegister({ ...filters, page, page_size: 50 }),
    [scope, employeeId, range.from_date, range.to_date, page]);

  async function download() {
    if (exporting) return;
    setExporting(true);
    try {
      const result = await exportAttendanceRegister(filters);
      if (result.ok && result.data) downloadBlob(result.data.blob, result.data.filename);
      else toast.result(result);
    } finally {
      setExporting(false);
    }
  }

  const pagination = register.raw.pagination as RegisterPagination | undefined;
  const employees = register.data?.employees ?? [];
  const days = (register.data?.dates ?? []).map((key) => {
    const date = asDate(key);
    return { key, date: dayFormat.format(date), weekday: weekdayFormat.format(date), full: fullDateFormat.format(date) };
  });
  const first = days[0];
  const last = days[days.length - 1];

  return (
    <Card className={`att-matrix ${expanded ? 'maximized' : ''}`} flush>
      <header className="att-matrix-header">
        <div className="att-matrix-title">
          <span className="att-matrix-icon"><CalendarDays size={22} aria-hidden="true" /></span>
          <div>
            <h2>Attendance register</h2>
            {first && <div className="muted small">{first.full}{last.key !== first.key && ` – ${last.full}`}</div>}
          </div>
        </div>
        <div className="row-actions">
          <span className="att-matrix-count">{pagination?.total ?? employees.length} {(pagination?.total ?? employees.length) === 1 ? 'employee' : 'employees'}</span>
          <button type="button" className="btn btn-sm" disabled={exporting || register.loading || !!register.error || !pagination?.total}
            onClick={() => void download()} title="Download all employees in the selected range and scope">
            <Download size={15} aria-hidden="true" /> {exporting ? 'Exporting…' : 'Download Excel'}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${expanded ? 'btn-primary' : ''}`}
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? 'Minimize (Esc)' : 'Maximize attendance register'}
            aria-label={expanded ? 'Minimize attendance register' : 'Maximize attendance register'}
          >
            {expanded ? <Minimize2 size={15} aria-hidden="true" /> : <Maximize2 size={15} aria-hidden="true" />}
            <span>{expanded ? 'Minimize' : 'Maximize'}</span>
          </button>
        </div>
      </header>
      <ul className="att-matrix-legend" aria-label="Attendance status key">
        {Object.values(badges).map((badge) => (
          <li key={badge.code}><span className={`att-matrix-badge ${badge.tone}`}>{badge.code}</span>{badge.label}</li>
        ))}
      </ul>
      <Async loading={register.loading} error={register.error}
        hasData={!!register.data && !register.loading && !register.error} onRetry={register.retry}>
      {!first || !employees.length ? <EmptyState title="No attendance in this range" hint="No employees match the selected filters." /> : (
        <div className="att-matrix-scroll" role="region" aria-label="Scrollable attendance register" tabIndex={0}>
          <table aria-label="Attendance by employee and date">
            <thead>
              <tr>
                <th scope="col" className="att-matrix-person">Employee</th>
                {days.map((day) => (
                  <th key={day.key} scope="col" title={day.full}><span>{day.weekday}</span><strong>{day.date}</strong></th>
                ))}
                {TOTAL_COLS.map((c, i) => <th key={c.key} scope="col" className={`att-matrix-total ${i === 0 ? 'first' : ''}`} title={c.title}><span>Total</span><strong>{c.label}</strong></th>)}
                <th scope="col" className="att-matrix-total time" title="Days late, and late time added up"><span>Days · time</span><strong>Late</strong></th>
                <th scope="col" className="att-matrix-total time" title="Days with overtime, and overtime added up"><span>Days · time</span><strong>OT</strong></th>
              </tr>
            </thead>
            <tbody>
              {employees.map((employee) => (
                <tr key={employee.employee_id} className={highlighted === employee.employee_id ? 'att-matrix-highlighted' : undefined}>
                  <th scope="row" className="att-matrix-person">
                    <button type="button" className="att-matrix-employee" aria-pressed={highlighted === employee.employee_id}
                      aria-label={`Highlight row for ${employee.name}, ${employee.employee_code}`}
                      onClick={() => setHighlighted((current) => current === employee.employee_id ? null : employee.employee_id)}>
                      <strong>{employee.name}</strong><span>{employee.employee_code}{employee.department ? ` · ${employee.department}` : ''}</span>
                    </button>
                  </th>
                  {days.map((day) => {
                    const record = employee.days[day.key];
                    const badge = (record && badges[record.status]) || badges.MISSING;
                    const label = `${employee.name}, ${day.full}, ${badge.label}`;
                    return (
                      <td key={day.key}>
                        <button type="button" className={`att-matrix-badge ${badge.tone}`} aria-label={label} title={label}
                          onClick={() => setSelected({ employeeId: employee.employee_id, name: employee.name, date: day.full, dateKey: day.key, cell: record })}>
                          {badge.code}{record?.day_off && record.status !== record.day_off && <small className="att-matrix-off-note">{badges[record.day_off].code}</small>}
                        </button>
                      </td>
                    );
                  })}
                  <TotalCells t={employee.totals} />
                </tr>
              ))}
            </tbody>
            {register.data?.summary && employees.length > 1 && (
              <tfoot>
                <tr>
                  <th scope="row" className="att-matrix-person"><strong>{pagination && pagination.total_pages > 1 ? 'Everyone on this page' : 'Everyone'}</strong><span>{register.data.summary.employees ?? employees.length} employees</span></th>
                  {days.map((day) => <td key={day.key} />)}
                  <TotalCells t={register.data.summary} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
      {pagination && pagination.total_pages > 1 && (
        <Pager page={page} totalPages={pagination.total_pages} total={pagination.total} pageSize={pagination.page_size} onPage={setPage} noun="employees" />
      )}
      </Async>
      {selected?.cell?.record_id ? <RegisterRecord id={selected.cell.record_id} onClose={() => setSelected(null)} /> : selected && (
        <Modal open title={selected.cell ? badges[selected.cell.status].label : 'Missing attendance record'}
          width={420} onClose={() => setSelected(null)}>
          <div className="stack-sm">
            <strong>{selected.name}</strong>
            <span>{selected.date}</span>
            <span>{selected.cell ? (selected.cell.holiday_name || badges[selected.cell.status].label) : 'No attendance record for this date.'}</span>
            {selected.cell?.pay_type && <span className="muted small">{selected.cell.pay_type}</span>}
            {!selected.cell && can('attendance.correct') && (
              <div style={{ marginTop: 8, paddingTop: 12, borderTop: '1px solid var(--line, #e2e8f0)' }}>
                <div className="small muted" style={{ marginBottom: 8 }}>Mark this missing day</div>
                <div className="att-pills" role="group" aria-label="Quick mark attendance">
                  {(['P', 'HD', 'A'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={marking}
                      className={`att-pill active-${st}`}
                      style={{ opacity: marking ? 0.6 : 1, minWidth: 48 }}
                      onClick={() => void quickMark(st)}
                    >
                      {st === 'P' ? 'Present' : st === 'HD' ? 'Half Day' : 'Absent'}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </Card>
  );
}

function RegisterRecord({ id, onClose }: { id: number; onClose: () => void }) {
  const detail = useApi(() => attendanceDetail(id), [id]);
  if (detail.data) return <PunchDetail row={detail.data} onClose={onClose} />;
  return (
    <Modal open title="Attendance details" width={460} onClose={onClose}>
      <Async loading={detail.loading} error={detail.error || (!detail.loading ? 'Attendance details are unavailable.' : null)}
        hasData={false} onRetry={detail.retry}>{null}</Async>
    </Modal>
  );
}
