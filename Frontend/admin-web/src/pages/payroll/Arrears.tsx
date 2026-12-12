import { useState } from 'react';
import { Calculator, XCircle } from 'lucide-react';
import { StatusBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { EmployeeFilter, EmployeeSelect } from '../../components/EmployeePicker';
import { DateField, TextField } from '../../components/Field';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { Modal } from '../../components/Modal';
import { Banner, Card, PageHeader } from '../../components/Page';
import { useConfirm } from '../../components/ConfirmDialog';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { fmtDate, fmtInr } from '../../core/format';
import { explain } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import type { ArrearResult } from '../../models/payroll';
import * as svc from '../../services/payroll';

const STATUSES = [{ value: 'PENDING', label: 'Pending (paid in the next run)' }, { value: 'PAID', label: 'Paid' }, { value: 'CANCELLED', label: 'Cancelled' }];

/** Arrears (batch 29): after a backdated salary change, pay the difference for runs already finalised. */
export default function Arrears() {
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [employee, setEmployee] = useState('');
  const [status, setStatus] = useState('');
  const [calc, setCalc] = useState(false);
  const list = useApi(() => svc.arrearsList({ employee_id: employee ? Number(employee) : undefined, status }), [employee, status]);
  const canGen = can('payroll.generate');

  async function cancel(id: number) {
    if (!await confirm({ title: 'Cancel arrear', message: 'This arrear will not be paid in the next run.', confirmText: 'Cancel arrear', danger: true })) return;
    const r = await svc.arrearsCancel(id);
    toast.result(r);
    if (r.ok) void list.reload();
  }

  return <div className="page stack">
    <PageHeader title="Arrears" subtitle="When a salary change applies to months already paid, the increase is paid as an “Arrears” earning in the next pay run."
      actions={canGen && <button className="btn btn-primary" onClick={() => setCalc(true)}><Calculator size={16} /> Calculate arrears</button>} />
    <Card><FilterBar>
      <EmployeeFilter value={employee} onChange={setEmployee} />
      <FilterSelect value={status} onChange={setStatus} options={STATUSES} placeholder="All statuses" />
    </FilterBar></Card>
    <Card flush>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        <DataTable rows={list.data ?? []} rowKey={(r) => r.id} emptyTitle="No arrears yet"
          emptyHint="Change the salary assignment with a past start date, then calculate arrears for that employee."
          columns={[
            { header: 'Employee', render: (r) => <div><b>{r.employee.name}</b><div className="small muted">{r.employee.employee_code}</div></div> },
            { header: 'Period', render: (r) => `${fmtDate(r.period_start)} – ${fmtDate(r.period_end)}` },
            { header: 'Paid then', hideOnMobile: true, render: (r) => fmtInr(r.paid_gross) },
            { header: 'Should be', hideOnMobile: true, render: (r) => fmtInr(r.revised_gross) },
            { header: 'Arrear', render: (r) => <b>{fmtInr(r.amount)}</b> },
            { header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            { header: 'Reason', hideOnMobile: true, render: (r) => r.reason || '—' },
          ]}
          actions={canGen ? [{ label: 'Cancel', icon: <XCircle size={16} />, danger: true, hidden: (r) => r.status !== 'PENDING', onClick: (r) => void cancel(r.id) }] : []} />
      </Async>
    </Card>
    <div className="small muted">Arrears are not counted as PF or ESI wages. Decreases are not recovered automatically.</div>
    {calc && <CalculateDialog onClose={() => setCalc(false)} onDone={() => { setCalc(false); void list.reload(); }} />}
  </div>;
}

function CalculateDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [employee, setEmployee] = useState('');
  const [from, setFrom] = useState('');
  const [reason, setReason] = useState('');
  const [preview, setPreview] = useState<ArrearResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const changed = () => setPreview(null);

  async function run(dry: boolean) {
    if (!employee || !from) { setError('Choose the employee and the date the salary change applies from.'); return; }
    setBusy(true); setError('');
    const r = await svc.arrearsCalculate({ employee_id: Number(employee), from_date: from, dry_run: dry, reason: reason.trim() });
    setBusy(false);
    if (!r.ok || !r.data) { setError(explain(r)); return; }
    if (dry) { setPreview(r.data); return; }
    toast.result(r);
    onDone();
  }
  const payable = preview ? preview.rows.filter((x) => !x.skipped) : [];
  return <Modal open title="Calculate arrears" width={720} onClose={() => { if (!busy) onClose(); }}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button>
      {!preview ? <button className="btn btn-primary" disabled={busy} onClick={() => void run(true)}>{busy ? 'Calculating…' : 'Preview'}</button>
        : <button className="btn btn-primary" disabled={busy || payable.length === 0} onClick={() => void run(false)}>{busy ? 'Saving…' : `Confirm ${fmtInr(preview.total)}`}</button>}</>}>
    <div className="stack">
      <EmployeeSelect value={employee} onChange={(v) => { setEmployee(v); changed(); }} required allowEmpty={false} activeOnly={false} />
      <DateField label="Salary change applies from" required value={from} onChange={(v) => { setFrom(v); changed(); }} />
      <TextField label="Reason" value={reason} onChange={setReason} placeholder="e.g. Annual increment backdated to 1 Nov" />
      {preview && <>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Run</th><th>Paid</th><th>Should be</th><th>Difference</th></tr></thead>
          <tbody>{preview.rows.map((x) => <tr key={x.run_id}>
            <td>{x.period}</td>
            {x.skipped ? <td colSpan={3} className="muted small">{x.skipped}</td> : <>
              <td>{fmtInr(x.paid_gross)}</td><td>{fmtInr(x.revised_gross)}</td><td><b>{fmtInr(x.difference)}</b></td></>}
          </tr>)}</tbody>
        </table></div>
        {payable.length ? <Banner kind="info">Total arrears {fmtInr(preview.total)}. Confirming adds them to the next generated pay run.</Banner>
          : <Banner kind="warn">Nothing to pay: no finalised run since that date pays less than the current salary.</Banner>}
      </>}
      {error && <Banner kind="error">{error}</Banner>}
    </div>
  </Modal>;
}
