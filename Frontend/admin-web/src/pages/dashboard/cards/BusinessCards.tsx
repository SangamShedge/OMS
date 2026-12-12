import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { ToneBadge } from '../../../components/Badge';
import { fmtDate } from '../../../core/format';
import type { AssetsWidget, ExpensesWidget, HelpdeskWidget, PayrollSummary, ProjectsWidget, RecruitmentPipeline, Receivables, VisitorsToday } from '../../../models/dashboard';
import { ApiChart, Panel, Ring, Tile, nice, ringOf, short } from './charts';

/** Compact money for tiles: 2850000 -> ₹28.5L (the exact figure is on the money pages). */
const fmtInr = (n: number) => `₹${short(Math.round(n))}`;

const Open = ({ to }: { to: string }) => { const nav = useNavigate(); return <button className="link" onClick={() => nav(to)}>Open <ArrowRight size={13} /></button>; };

export function PayrollCard({ p, failed }: { p?: PayrollSummary; failed?: boolean }) {
  const r = p?.last_run;
  return (
    <Panel title="Payroll" hint={r ? `${fmtDate(r.period_start)} – ${fmtDate(r.period_end)}` : undefined} failed={failed} className="span-2" right={<Open to="/payroll" />}>
      {p && (!r ? <div className="muted small">No pay run yet.</div> : <>
        <div className="d-tiles">
          <Tile label="Gross" value={fmtInr(r.gross)} /><Tile label="Deductions" value={fmtInr(r.deductions)} tone="warn" /><Tile label="Net pay" value={fmtInr(r.net)} tone="good" />
          <Tile label="Employees" value={r.employees} /><Tile label="Status" value={nice(r.status)} tone="info" />
        </div>
        {p.trend && <ApiChart chart={p.trend} money height={190} />}
      </>)}
    </Panel>
  );
}

export function RecruitmentCard({ r, failed }: { r?: RecruitmentPipeline; failed?: boolean }) {
  return (
    <Panel title="Hiring" hint="Applicants in each stage" failed={failed} className="span-2" right={<Open to="/recruitment" />}>
      {r && <>
        <div className="d-tiles">
          <Tile label="Open applicants" value={r.open_applicants} /><Tile label="Joining this month" value={r.joining_this_month} tone="good" />
          <Tile label="Offers sent" value={r.offers_this_month.created} tone="info" /><Tile label="Accepted" value={r.offers_this_month.accepted} tone="good" /><Tile label="Declined" value={r.offers_this_month.declined} tone={r.offers_this_month.declined ? 'warn' : 'neutral'} />
        </div>
        <ApiChart chart={r.funnel} height={190} />
      </>}
    </Panel>
  );
}

export function HelpdeskCard({ h, failed }: { h?: HelpdeskWidget; failed?: boolean }) {
  const nav = useNavigate();
  return (
    <Panel title="Helpdesk" failed={failed} right={<Open to="/helpdesk/queue" />}>
      {h && <>
        <div className="d-tiles"><Tile label="Open" value={h.open} onClick={() => nav('/helpdesk/queue')} /><Tile label="Unassigned" value={h.unassigned} tone={h.unassigned ? 'warn' : 'neutral'} onClick={() => nav('/helpdesk/queue')} /></div>
        <Ring size={130} data={ringOf(h.by_status)} center={<><b>{Object.values(h.by_status).reduce((a, b) => a + b, 0)}</b><span>tickets</span></>} />
        {h.open_by_category.labels.length > 0 && <><div className="mini-head">Open by category</div><ApiChart chart={h.open_by_category} height={140} /></>}
      </>}
    </Panel>
  );
}

export function AssetsCard({ a, failed }: { a?: AssetsWidget; failed?: boolean }) {
  return (
    <Panel title="Assets" failed={failed} right={<Open to="/assets" />}>
      {a && <>
        <Ring size={130} data={ringOf(a.by_status)} center={<><b>{a.total}</b><span>assets</span></>} />
        <div className="d-tiles"><Tile label="Warranty ends in 30 days" value={a.warranty_ending_30_days} tone={a.warranty_ending_30_days ? 'warn' : 'neutral'} /></div>
      </>}
    </Panel>
  );
}

export function VisitorsCard({ v, failed }: { v?: VisitorsToday; failed?: boolean }) {
  return (
    <Panel title="Visitors today" failed={failed} right={<Open to="/visitors" />}>
      {v && <>
        <div className="d-tiles"><Tile label="Visited today" value={v.total} /><Tile label="Inside now" value={v.inside} tone={v.inside ? 'good' : 'neutral'} /></div>
        {v.latest.length === 0 ? <div className="muted small">No visitors yet today.</div> : (
          <div className="mini-list">{v.latest.map((x) => (
            <div className="mini-row static" key={x.id}>
              <span className="mini-main"><b>{x.visitor_name}</b><small>{x.company ? `${x.company} · ` : ''}to meet {x.host || 'front desk'}</small></span>
              <span className="small muted">{x.check_in} {x.inside && <ToneBadge tone="good">In</ToneBadge>}</span>
            </div>
          ))}</div>
        )}
      </>}
    </Panel>
  );
}

export function ProjectsCard({ p, failed }: { p?: ProjectsWidget; failed?: boolean }) {
  return (
    <Panel title="Projects" failed={failed} right={<Open to="/projects" />}>
      {p && <>
        <Ring size={130} data={ringOf(p.by_status)} center={<><b>{Object.values(p.by_status).reduce((a, b) => a + b, 0)}</b><span>projects</span></>} />
        <div className="d-tiles"><Tile label="Open tasks" value={p.open_tasks} /><Tile label="Overdue" value={p.overdue_tasks} tone={p.overdue_tasks ? 'bad' : 'neutral'} /><Tile label="Due this week" value={p.due_this_week} tone="info" /></div>
      </>}
    </Panel>
  );
}

export function ReceivablesCard({ r, failed }: { r?: Receivables; failed?: boolean }) {
  return (
    <Panel title="Money to collect" failed={failed} className="span-2" right={<Open to="/payments" />}>
      {r && <>
        <div className="d-tiles"><Tile label="Billed" value={fmtInr(r.billed)} /><Tile label="Received" value={fmtInr(r.received)} tone="good" /><Tile label="Outstanding" value={fmtInr(r.outstanding)} tone="info" /><Tile label="Overdue" value={fmtInr(r.overdue)} tone={r.overdue ? 'bad' : 'neutral'} /></div>
        <div className="mini-head">Collected, last 6 months</div>
        <ApiChart chart={r.collection_trend} money height={170} />
      </>}
    </Panel>
  );
}

export function ExpensesCard({ e, failed }: { e?: ExpensesWidget; failed?: boolean }) {
  return (
    <Panel title="Expenses" hint={e?.month} failed={failed} right={<Open to="/expenses" />}>
      {e && <>
        <div className="d-tiles"><Tile label="This month" value={fmtInr(e.total)} /><Tile label="Unpaid" value={fmtInr(e.unpaid)} tone={e.unpaid ? 'warn' : 'neutral'} /></div>
        <ApiChart chart={e.by_category} money height={170} />
      </>}
    </Panel>
  );
}
