import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Circle, Users, Wallet, FileText, AlertTriangle } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { StatCard, BarCard } from '../../components/Charts';
import { StatusBadge } from '../../components/Badge';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { encodeId } from '../../core/idcode';
import { fmtDate, fmtInr, num } from '../../core/format';
import * as svc from '../../services/payroll';
import './payroll.css';

/** Payroll → Overview: setup checklist, what to do next, and the latest runs. Tolerates 403s (each part simply hides). */
export default function PayrollOverview() {
  const nav = useNavigate();
  const { can } = useAuth();
  const seeRuns = can('payroll.view_all') || can('payroll.generate') || can('payroll.finalize');
  const seeSetup = can('salary.assign') || can('payroll.generate');
  const seeSettings = can('settings.manage') || can('payroll.generate');
  const runs = useApi(() => (seeRuns ? svc.runList() : Promise.resolve({ ok: true as const, status: 200, message: '', data: [], errors: {}, raw: {} })), [seeRuns]);
  const settings = useApi(() => (seeSettings ? svc.settingsGet() : Promise.resolve(null as never)), [seeSettings]);
  const comps = useApi(() => (seeSetup ? svc.componentList({ is_active: true }) : Promise.resolve(null as never)), [seeSetup]);
  const structs = useApi(() => (seeSetup ? svc.structureList(true) : Promise.resolve(null as never)), [seeSetup]);
  const assigns = useApi(() => (seeSetup || can('payroll.view_all') ? svc.assignmentList({ as_of_date: new Date().toISOString().slice(0, 10) }) : Promise.resolve(null as never)), [seeSetup]);

  const rs = (runs.data ?? []).slice().sort((a, b) => b.period_start.localeCompare(a.period_start));
  const done = rs.filter((r) => r.status !== 'DRAFT');
  const latest = done[0];
  const open = rs.find((r) => r.status !== 'FINALIZED');
  const checks = [
    { done: !!settings.data, label: 'Payroll settings saved', hint: 'Pay cycle, salary basis, missing-attendance rule.', to: '/payroll/settings', show: seeSettings },
    { done: (comps.data?.length ?? 0) > 0, label: 'Salary components created', hint: 'Basic, HRA, allowances and deductions.', to: '/payroll/structures', show: seeSetup },
    { done: (structs.data?.length ?? 0) > 0, label: 'A salary structure exists', hint: 'A template that groups components.', to: '/payroll/structures', show: seeSetup },
    { done: (assigns.data?.length ?? 0) > 0, label: 'Employees have salaries assigned', hint: 'Without a salary an employee is skipped in the run.', to: '/payroll/assignments', show: seeSetup || can('payroll.view_all') },
    { done: rs.length > 0, label: 'First pay run started', hint: 'Preview, generate, finalize, pay.', to: '/payroll/runs', show: seeRuns },
  ].filter((c) => c.show);
  const remaining = checks.filter((c) => !c.done);
  const loading = runs.loading || settings.loading || comps.loading || structs.loading || assigns.loading;

  return (
    <div className="page payroll-page">
      <PageHeader title="Payroll" subtitle="Set up once, then run payroll each month." />
      <Async loading={loading} error={null} hasData={!loading} onRetry={() => { runs.reload(); }}>
        <div className="stack">
          {settings.data && !settings.data.payroll_enabled && <Banner kind="warn"><AlertTriangle size={16} /> Payroll is turned off, so runs cannot be generated. <Link to="/payroll/settings">Turn it on in settings</Link>.</Banner>}
          {open && (
            <Banner kind={open.status === 'DRAFT' ? 'info' : 'warn'}>
              <b>{fmtDate(open.period_start)} – {fmtDate(open.period_end)} is {open.status === 'DRAFT' ? 'waiting to be generated' : 'generated but not finalized'}.</b>{' '}
              <Link to={`/payroll/runs/${encodeId(open.id)}`}>Continue this run</Link>
            </Banner>
          )}
          {!open && remaining.length === 0 && seeRuns && can('payroll.generate') && (
            <Banner kind="success">Everything is up to date. <Link to="/payroll/runs/new">Start the next pay run</Link> when the period ends.</Banner>
          )}
          {remaining.length > 0 && (
            <Card>
              <h3>Get ready for payroll</h3>
              <ul className="checklist">
                {checks.map((c) => (
                  <li key={c.label} className={c.done ? 'done' : ''}>
                    {c.done ? <CheckCircle2 size={18} className="ok" /> : <Circle size={18} />}
                    <div><Link to={c.to}><b>{c.label}</b></Link><div className="small muted">{c.hint}</div></div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {seeRuns && rs.length > 0 && (
            <>
              <div className="grid-cards">
                <StatCard icon={FileText} label="Latest run" value={<StatusBadge status={rs[0].status} />} tone="info" />
                {latest && <StatCard icon={Users} label="Employees paid, last generated run" value={latest.total_employees} />}
                {latest && <StatCard icon={Wallet} label="Net pay, last generated run" value={fmtInr(latest.total_net)} tone="ok" />}
                {assigns.data && <StatCard icon={Users} label="With a salary today" value={assigns.data.length} tone="warn" />}
              </div>
              <BarCard title="Net pay per run (₹ thousand)" data={done.slice(0, 6).reverse().map((r) => ({ name: fmtDate(r.period_start), value: Math.round(num(r.total_net) / 1000) }))} />
              <Card flush>
                <div className="row-between" style={{ padding: '12px 16px' }}><h3>Recent pay runs</h3><Link to="/payroll/runs">See all</Link></div>
                <DataTable rows={rs.slice(0, 5)} rowKey={(r) => r.id} onRowClick={(r) => nav(`/payroll/runs/${encodeId(r.id)}`)} emptyTitle="No runs"
                  columns={[
                    { header: 'Period', render: (r) => `${fmtDate(r.period_start)} – ${fmtDate(r.period_end)}` },
                    { header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
                    { header: 'Net pay', render: (r) => <b>{fmtInr(r.total_net)}</b> },
                  ]} />
              </Card>
            </>
          )}
        </div>
      </Async>
    </div>
  );
}
