import { useNavigate } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { ToneBadge } from '../../../components/Badge';
import { fmtDate } from '../../../core/format';
import { encodeId } from '../../../core/idcode';
import type { LeaveBalanceRow, MyLeave, MyMonth, MyWork } from '../../../models/dashboard';
import { ApiChart, Panel, Tile, nice } from './charts';

const leaveTone = (s: string) => (s === 'APPROVED' ? 'good' : s === 'PENDING' ? 'pending' : s === 'REJECTED' ? 'bad' : 'neutral') as 'good' | 'pending' | 'bad' | 'neutral';

/** Month so far: counts + a worked-hours-per-day bar chart (from my_month). */
export function MyMonthCard({ m, failed }: { m?: MyMonth; failed?: boolean }) {
  return (
    <Panel title="My month" hint={m?.month} failed={failed} className="span-2">
      {m && <>
        <div className="d-tiles">
          <Tile label="Present" value={m.present} tone="good" /><Tile label="Half days" value={m.half_days} tone="info" />
          <Tile label="Absent" value={m.absent} tone={m.absent ? 'bad' : 'neutral'} /><Tile label="On leave" value={m.on_leave} tone="info" />
          <Tile label="Late days" value={m.late_days} tone={m.late_days ? 'warn' : 'neutral'} />
          <Tile label="Overtime (h)" value={m.overtime_hours} />
        </div>
        <ApiChart chart={m.chart} height={190} />
        {(m.late_minutes > 0 || (m.overtime_minutes ?? 0) > 0) && <div className="muted small">{[m.late_minutes > 0 && `Late this month: ${m.late_minutes} min`, (m.overtime_minutes ?? 0) > 0 && `Overtime: ${m.overtime_minutes} min over ${m.overtime_days ?? 0} day(s)`].filter(Boolean).join(' · ')}.</div>}
      </>}
    </Panel>
  );
}

/** One progress bar per leave type: used out of allocated, with what is left. */
export function LeaveBalanceCard({ rows, failed }: { rows?: LeaveBalanceRow[]; failed?: boolean }) {
  return (
    <Panel title="My leave balance" hint="This year" failed={failed}>
      {rows && (rows.length === 0 ? <div className="muted small">No leave types set up for you yet.</div> : (
        <div className="bal-list">{rows.map((r) => {
          const pct = r.allocated ? Math.min(100, Math.round(((r.used + r.pending) / r.allocated) * 100)) : 0;
          return (
            <div className="bal-row" key={r.code}>
              <div className="bal-top"><span>{r.leave_type}</span><b>{r.available} <small>left</small></b></div>
              <div className="bal-bar"><span style={{ width: `${pct}%` }} /></div>
              <div className="bal-sub">{r.used} used{r.pending ? ` · ${r.pending} pending` : ''} · {r.allocated} total</div>
            </div>
          );
        })}</div>
      ))}
    </Panel>
  );
}

/** Open tickets, assets and tasks that are due soon or late. */
export function MyWorkCard({ w, failed }: { w?: MyWork; failed?: boolean }) {
  const nav = useNavigate();
  return (
    <Panel title="My work" failed={failed}>
      {w && <>
        <div className="d-tiles">
          <Tile label="My open tickets" value={w.open_tickets} onClick={() => nav('/helpdesk/my')} />
          <Tile label="Assigned to me" value={w.assigned_tickets} tone={w.assigned_tickets ? 'info' : 'neutral'} onClick={() => nav('/helpdesk/my')} />
          <Tile label="Assets with me" value={w.assets_held} onClick={() => nav('/my-assets')} />
        </div>
        <div className="mini-head">Tasks due in 7 days</div>
        {w.tasks_due.length === 0 ? <div className="muted small">Nothing due. Nice.</div> : (
          <div className="mini-list">{w.tasks_due.map((t) => (
            <button type="button" className="mini-row" key={t.id} onClick={() => nav(`/projects/tasks?focus=${encodeId(t.id)}`)}>
              <span className="mini-main"><b>{t.title}</b><small>{t.project}</small></span>
              {t.overdue ? <ToneBadge tone="bad"><AlertTriangle size={11} /> Overdue</ToneBadge> : <span className="small muted">{fmtDate(t.due_date)}</span>}
            </button>
          ))}</div>
        )}
      </>}
    </Panel>
  );
}

export function MyLeavesCard({ rows, failed }: { rows?: MyLeave[]; failed?: boolean }) {
  return (
    <Panel title="My recent leave" failed={failed}>
      {rows && (rows.length === 0 ? <div className="muted small">You have not applied for leave yet.</div> : (
        <div className="mini-list">{rows.map((l) => (
          <div className="mini-row static" key={l.id}>
            <span className="mini-main"><b>{l.leave_type}</b><small>{fmtDate(l.from)}{l.to !== l.from ? ` – ${fmtDate(l.to)}` : ''} · {l.days} day{l.days === 1 ? '' : 's'}</small></span>
            <ToneBadge tone={leaveTone(l.status)}>{nice(l.status)}</ToneBadge>
          </div>
        ))}</div>
      ))}
    </Panel>
  );
}
