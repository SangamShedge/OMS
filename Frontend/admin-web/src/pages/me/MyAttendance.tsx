import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addMonths, endOfMonth, format, startOfMonth } from 'date-fns';
import { Card, PageHeader } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { StatusBadge } from '../../components/Badge';
import { InfoTip } from '../../components/InfoTip';
import { useApi } from '../../core/useApi';
import { apiDate, fmtDate, fmtMinutes, fmtTime } from '../../core/format';
import { ATTENDANCE_STATUSES } from '../../models/attendance';
import * as svc from '../../services/self';
import './me.css';

const label = (s: string) => ATTENDANCE_STATUSES.find((x) => x.value === s)?.label ?? s;

/** My attendance: one month of the signed-in employee's own days. */
export default function MyAttendance() {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const from = apiDate(month), to = apiDate(endOfMonth(month));
  const q = useApi(() => svc.myAttendance(from, to), [from, to]);
  const rows = useMemo(() => [...(q.data ?? [])].sort((a, b) => b.work_date.localeCompare(a.work_date)), [q.data]);
  const count = (s: string[]) => rows.filter((r) => s.includes(r.status)).length;
  const late = rows.filter((r) => r.late_minutes > 0).length;
  const worked = rows.reduce((t, r) => t + (r.net_work_minutes || 0), 0);
  const thisMonth = startOfMonth(new Date()).getTime() === month.getTime();
  return (
    <div>
      <PageHeader title="My attendance" subtitle="Your punches, hours and day status for the month."
        actions={<div className="me-month">
          <button className="icon-btn" aria-label="Previous month" onClick={() => setMonth((m) => addMonths(m, -1))}><ChevronLeft size={18} /></button>
          <b>{format(month, 'MMMM yyyy')}</b>
          <button className="icon-btn" aria-label="Next month" disabled={thisMonth} onClick={() => setMonth((m) => addMonths(m, 1))}><ChevronRight size={18} /></button>
        </div>} />
      <div className="me-sum">
        <div><span>Present</span><b>{count(['PRESENT'])}</b></div>
        <div><span>Half days</span><b>{count(['HALF_DAY'])}</b></div>
        <div><span>Absent</span><b>{count(['ABSENT'])}</b></div>
        <div><span>On leave</span><b>{count(['ON_LEAVE'])}</b></div>
        <div><span>Late days</span><b>{late}</b></div>
        <div><span>Hours worked <InfoTip>Net time between punches, after unpaid breaks are taken off.</InfoTip></span><b>{fmtMinutes(worked)}</b></div>
      </div>
      <Card flush>
        <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
          <DataTable rows={rows} rowKey={(r) => r.id} emptyTitle="No attendance this month" emptyHint="Days appear here once you punch in, or when a holiday, weekly off or leave is marked."
            columns={[
              { header: 'Date', render: (r) => <b>{fmtDate(r.work_date)}</b> },
              { header: 'Status', render: (r) => <StatusBadge status={r.status} label={label(r.status)} /> },
              { header: 'In', render: (r) => fmtTime(r.check_in) },
              { header: 'Out', render: (r) => fmtTime(r.check_out), hideOnMobile: true },
              { header: 'Worked', render: (r) => (r.net_work_minutes ? fmtMinutes(r.net_work_minutes) : '—'), hideOnMobile: true },
              { header: 'Late', render: (r) => (r.late_minutes ? <span className="text-bad">{fmtMinutes(r.late_minutes)}</span> : '—'), hideOnMobile: true },
              { header: 'Shift', render: (r) => r.shift_name ?? '—', hideOnMobile: true },
            ]} />
        </Async>
      </Card>
      <p className="small muted" style={{ marginTop: 10 }}>Punch in and out from the mobile app. If a day is wrong, ask your reporting manager or HR to correct it.</p>
    </div>
  );
}
