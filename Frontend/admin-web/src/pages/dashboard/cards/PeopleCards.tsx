import { useNavigate } from 'react-router-dom';
import { useCanOpen } from '../../../core/canOpen';
import { ArrowRight, LogIn, LogOut } from 'lucide-react';
import { ToneBadge } from '../../../components/Badge';
import { fmtDate } from '../../../core/format';
import type { ApiChartData, Approvals, DayCounts, Headcount, OrgToday, RecentLeaveRequests } from '../../../models/dashboard';
import { ApiChart, Panel, Ring, Tile, nice } from './charts';

/** Who is in today. Same card for "my team" (attendance.view_team) and "everyone" (attendance.view_all). */
export function AttendanceTodayCard({ d, title, hint, failed }: { d?: DayCounts & Partial<OrgToday>; title: string; hint?: string; failed?: boolean }) {
  const nav = useNavigate();
  return (
    <Panel title={title} hint={hint} failed={failed} right={<button className="link" onClick={() => nav('/attendance')}>Open <ArrowRight size={13} /></button>}>
      {d && <>
        <Ring size={150} center={<><b>{d.present}</b><span>of {d.total}</span></>}
          data={[{ name: 'On time', value: Math.max(d.present - d.late, 0) }, { name: 'Late', value: d.late }, { name: 'On leave', value: d.on_leave }, { name: 'Absent', value: d.absent }, { name: 'Day off', value: d.day_off }, { name: 'Not punched yet', value: d.not_punched }]} />
        {(d.late > 0 || (d.overtime ?? 0) > 0) && <div className="today-extra">
          {d.late > 0 && <span className="te-late"><b>{d.late}</b> late</span>}
          {(d.overtime ?? 0) > 0 && <span className="te-ot"><b>{d.overtime}</b> with overtime</span>}
        </div>}
        {d.recent_punches && d.recent_punches.length > 0 && <>
          <div className="mini-head">Latest punches</div>
          <div className="mini-list">{d.recent_punches.map((p, i) => (
            <div className="mini-row static" key={i}>
              <span className="mini-main"><b>{p.employee}</b><small>{p.employee_code}</small></span>
              <span className="punch">{p.punch_type === 'CHECK_OUT' || p.punch_type === 'OUT' ? <LogOut size={13} /> : <LogIn size={13} />}{p.time}</span>
            </div>
          ))}</div>
        </>}
      </>}
    </Panel>
  );
}

export function TrendCard({ chart, failed }: { chart?: ApiChartData; failed?: boolean }) {
  return <Panel title="Attendance trend" hint="Last 30 days" failed={failed} className="span-2">{chart && <ApiChart chart={chart} height={230} />}</Panel>;
}

/** Leave requests and attendance corrections that wait for this user, each with a shortcut. */
export function ApprovalsCard({ a, failed }: { a?: Approvals; failed?: boolean }) {
  const nav = useNavigate(); const canOpen = useCanOpen();
  const dest = (to: string) => (canOpen(to) ? to : '/approvals');
  const sections = a ? ([
    a.leave && { key: 'leave', label: 'Leave requests', count: a.leave.count, to: '/leave/applications', rows: a.leave.latest.map((x) => ({ id: x.id, main: x.employee, sub: `${x.leave_type} · ${fmtDate(x.from)}${x.to !== x.from ? ` – ${fmtDate(x.to)}` : ''} · ${x.days}d` })) },
    a.attendance_corrections && { key: 'corr', label: 'Attendance corrections', count: a.attendance_corrections.count, to: '/attendance/corrections', rows: a.attendance_corrections.latest.map((x) => ({ id: x.id, main: x.employee, sub: `${fmtDate(x.work_date)} · ${nice(x.field)}` })) },
  ].filter(Boolean) as { key: string; label: string; count: number; to: string; rows: { id: number; main: string; sub: string }[] }[]) : [];
  const nothing = sections.every((s) => s.count === 0);
  return (
    <Panel title="Waiting for your approval" failed={failed}>
      {a && (nothing ? <div className="muted small">All clear. Nothing is waiting for you.</div> : sections.map((s) => (
        <div key={s.key} className="appr-sec">
          <button type="button" className="appr-head" onClick={() => nav(dest(s.to))}><span>{s.label}</span><ToneBadge tone={s.count ? 'pending' : 'neutral'}>{s.count}</ToneBadge></button>
          <div className="mini-list">{s.rows.map((r) => <div className="mini-row static" key={r.id}><span className="mini-main"><b>{r.main}</b><small>{r.sub}</small></span></div>)}</div>
        </div>
      )))}
    </Panel>
  );
}

export function RecentLeaveCard({ d, failed }: { d?: RecentLeaveRequests; failed?: boolean }) {
  const nav = useNavigate(); const canOpen = useCanOpen(); const open = canOpen('/leave/applications');
  return (
    <Panel title="Leave requests" failed={failed} right={d ? <ToneBadge tone={d.pending ? 'pending' : 'neutral'}>{d.pending} pending</ToneBadge> : undefined}>
      {d && (d.latest.length === 0 ? <div className="muted small">No leave requests yet.</div> : (
        <div className="mini-list">{d.latest.map((x) => (
          <button type="button" className="mini-row" key={x.id} disabled={!open} onClick={() => nav('/leave/applications')}>
            <span className="mini-main"><b>{x.employee}</b><small>{x.leave_type} · {fmtDate(x.from)} · {x.days}d</small></span>
            <ToneBadge tone={x.status === 'APPROVED' ? 'good' : x.status === 'PENDING' ? 'pending' : x.status === 'REJECTED' ? 'bad' : 'neutral'}>{nice(x.status)}</ToneBadge>
          </button>
        ))}</div>
      ))}
    </Panel>
  );
}

export function HeadcountCard({ h, failed }: { h?: Headcount; failed?: boolean }) {
  const nav = useNavigate();
  return (
    <Panel title="People" hint="Active employees" failed={failed} className="span-2" right={<button className="link" onClick={() => nav('/employees')}>Open <ArrowRight size={13} /></button>}>
      {h && <>
        <div className="d-tiles">
          <Tile label="Employees" value={h.total} onClick={() => nav('/employees')} /><Tile label="Joined this month" value={h.joined_this_month} tone="good" />
          <Tile label="Left this month" value={h.exited_this_month} tone={h.exited_this_month ? 'warn' : 'neutral'} /><Tile label="Remote" value={h.remote} tone="info" />
        </div>
        {(h.by_department || h.by_branch) && <div className="two-charts">
          {h.by_department && <div><div className="mini-head">By department</div><ApiChart chart={h.by_department} height={170} /></div>}
          {h.by_branch && <div><div className="mini-head">By branch</div><ApiChart chart={h.by_branch} height={170} /></div>}
        </div>}
      </>}
    </Panel>
  );
}
