import { useState } from 'react';
import { Banknote, CalendarCheck, CalendarRange, Download, IndianRupee, Plus, Repeat, Wallet } from 'lucide-react';
import { Glance, GlanceRow } from '../../../components/Detail';
import { Card, Banner } from '../../../components/Page';
import { Async, EmptyState } from '../../../components/EmptyState';
import { DataTable } from '../../../components/DataTable';
import { StatusBadge, ToneBadge } from '../../../components/Badge';
import { useAuth } from '../../../core/auth';
import { useApi } from '../../../core/useApi';
import { apiDate, fmtDate, fmtInr, fmtLpa } from '../../../core/format';
import * as svc from '../../../services/payroll';
import type { SalaryAssignment } from '../../../models/payroll';
import { AssignDialog, PackageText, ReviseDialog } from '../../payroll/salaryShared';
import { usePayslip } from '../../payroll/usePayslip';
import { YearlyStatementDialog } from '../../payroll/YearlyStatement';
import '../../payroll/payroll.css';
import { CapNote } from '../../../components/CapNote';

const today = apiDate(new Date());

/** Employee page → Salary tab: current salary and package (as saved on the assignment), salary history and payslips. */
export function SalaryTab({ employee }: { employee: { id: number; full_name: string; employee_code: string } }) {
  const { can } = useAuth();
  const canAssign = can('salary.assign');
  const canSeeAssign = canAssign || can('payroll.view_all');
  const canSeePay = can('payroll.view_all') || can('payroll.generate') || can('payroll.finalize');
  const [yearly, setYearly] = useState(false); // batch 65
  const assigns = useApi(() => (canSeeAssign ? svc.assignmentList({ employee_id: employee.id }) : Promise.resolve({ ok: true, status: 200, message: '', data: [], errors: {}, raw: {} })), [employee.id]);
  const structures = useApi(() => (canAssign ? svc.structureList() : Promise.resolve({ ok: true, status: 200, message: '', data: [], errors: {}, raw: {} })), [employee.id]);
  const records = useApi(() => (canSeePay ? svc.recordList({ employee_id: employee.id, generation_status: 'GENERATED' }) : Promise.resolve({ ok: true, status: 200, message: '', data: [], errors: {}, raw: {} })), [employee.id]);
  const { download, busyId } = usePayslip();
  const [dlg, setDlg] = useState(false);
  const [revising, setRevising] = useState<SalaryAssignment | null>(null);

  const all = (assigns.data ?? []) as SalaryAssignment[];
  const current = all.find((a) => a.effective_from <= today && (!a.effective_to || a.effective_to >= today)) ?? null;
  const upcoming = all.filter((a) => a.effective_from > today).sort((a, b) => a.effective_from.localeCompare(b.effective_from))[0];

  if (!canSeeAssign && !canSeePay) return <Card><EmptyState title="No access" hint="You do not have permission to see salary details." /></Card>;
  const recs = records.data ?? [];
  const last = [...recs].sort((a, b) => b.period_end.localeCompare(a.period_end))[0];

  return (
    <div className="stack payroll-page">
      <div className="section-title">
        <h3>Current salary</h3>
        {canAssign && <div className="row-actions">
          {current && <button className="btn" onClick={() => setRevising(current)}><Repeat size={16} /> Revise salary</button>}
          {!current && <button className="btn btn-primary" onClick={() => setDlg(true)}><Plus size={16} /> Assign salary</button>}
        </div>}
      </div>
      <Async loading={assigns.loading} error={assigns.error} hasData={!!assigns.data} onRetry={assigns.retry}>
        {current ? (
          <GlanceRow>
            <Glance icon={<Wallet size={18} />} tone="green" label="Annual CTC" value={current.annual_ctc ? fmtLpa(current.annual_ctc) : '—'} hint={current.salary_structure_name} />
            <Glance icon={<IndianRupee size={18} />} tone="blue" label="Monthly gross" value={current.monthly_gross ? fmtInr(current.monthly_gross) : '—'} />
            <Glance icon={<Banknote size={18} />} tone="teal" label="Last net pay" value={last ? fmtInr(last.net) : '—'} hint={last ? last.payroll_month : 'No payslip yet'} />
            <Glance icon={<CalendarCheck size={18} />} tone="violet" label="Effective since" value={fmtDate(current.effective_from)} hint={current.effective_to ? `Until ${fmtDate(current.effective_to)}` : 'Open-ended'} />
          </GlanceRow>
        ) : <Banner kind="warn">No salary is assigned to this employee for today. Payroll will skip them with "No salary assignment" until one is added.</Banner>}
        {upcoming && <div className="small muted" style={{ marginTop: 8 }}>Next: {upcoming.salary_structure_name} from {fmtDate(upcoming.effective_from)}.</div>}
      </Async>

      {canSeeAssign && (
        <Card flush>
          <div className="card-head"><h3>Salary history</h3></div>
          <DataTable rows={all} rowKey={(a) => a.id} emptyTitle="No salary history"
            columns={[
              { header: 'Structure', render: (a) => a.salary_structure_name },
              { header: 'Package', render: (a) => <PackageText a={a} /> },
              { header: 'From', render: (a) => fmtDate(a.effective_from) },
              { header: 'To', render: (a) => (a.effective_to ? fmtDate(a.effective_to) : <ToneBadge tone="info">Open-ended</ToneBadge>) },
              { header: 'Reason', render: (a) => a.reason ?? '—', hideOnMobile: true },
            ]} />
        </Card>
      )}

      {canSeePay && (
        <Card flush>
          <div className="card-head row-between"><h3>Payslips</h3><button className="btn btn-sm" onClick={() => setYearly(true)}><CalendarRange size={14} /> Yearly statement</button></div>
          <Async loading={records.loading} error={records.error} hasData={!!records.data} onRetry={records.retry}><CapNote raw={records.raw} what="payroll records" />
            <DataTable rows={recs} rowKey={(r) => r.id} emptyTitle="No payslips yet" emptyHint="Payslips appear here once a pay run that includes this employee is generated."
              columns={[
                { header: 'Month', render: (r) => <div><b>{r.payroll_month}</b><div className="small muted">{fmtDate(r.period_start)} – {fmtDate(r.period_end)}</div></div> },
                { header: 'Gross', render: (r) => fmtInr(r.gross_earnings), hideOnMobile: true },
                { header: 'Deductions', render: (r) => fmtInr(r.total_deductions), hideOnMobile: true },
                { header: 'Net pay', render: (r) => <b>{fmtInr(r.net)}</b> },
                { header: 'Payment', render: (r) => <StatusBadge status={r.payment_status} /> },
                { header: 'Payslip', render: (r) => <button className="btn btn-sm" disabled={busyId === r.id} onClick={(e) => { e.stopPropagation(); void download(r.id); }}><Download size={14} /> PDF</button> },
              ]} />
          </Async>
          <div className="small muted" style={{ padding: '0 18px 14px' }}>A payslip can be downloaded only after its pay run is finalized.</div>
        </Card>
      )}

      {canSeePay && <YearlyStatementDialog employee={employee} open={yearly} onClose={() => setYearly(false)} />}
      <AssignDialog open={dlg} edit={null} fixedEmployee={employee} structures={structures.data ?? []} assignments={all} onClose={() => setDlg(false)} onDone={() => { setDlg(false); assigns.reload(); }} />
      <ReviseDialog current={revising} structures={structures.data ?? []} onClose={() => setRevising(null)} onDone={() => { setRevising(null); assigns.reload(); }} />
    </div>
  );
}
