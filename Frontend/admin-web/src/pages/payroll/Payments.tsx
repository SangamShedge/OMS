import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Undo2 } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { EmployeeSelect } from '../../components/EmployeePicker';
import { DateField } from '../../components/Field';
import { Guide } from '../../components/Guide';
import { useApi } from '../../core/useApi';
import { useAuth } from '../../core/auth';
import { ReasonDialog } from './ReasonDialog';
import { fmtDate, fmtInr, num } from '../../core/format';
import * as svc from '../../services/payroll';
import { PAY_MODES } from '../../models/payroll';
import type { Payment } from '../../models/payroll';
import './payroll.css';
import { CapNote } from '../../components/CapNote';

/** Payroll → Payments: every salary payment recorded. Run and employee are filtered by the server; mode and dates here in the browser. */
export default function Payments() {
  const { can } = useAuth();
  const canVoid = can('payroll.finalize');
  const [sp] = useSearchParams();
  const [runId, setRunId] = useState(sp.get('run') ?? '');
  const [voiding, setVoiding] = useState<Payment | null>(null);
  const [emp, setEmp] = useState('');
  const [mode, setMode] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const runs = useApi(() => svc.runList('FINALIZED'), []);
  const list = useApi(() => svc.paymentList({ payroll_run_id: runId ? Number(runId) : undefined, employee_id: emp ? Number(emp) : undefined }), [runId, emp]);
  const rows = useMemo(() => (list.data ?? []).filter((p) =>
    (!mode || p.payment_mode === mode) && (!from || p.payment_date >= from) && (!to || p.payment_date <= to)), [list.data, mode, from, to]);
  const total = rows.reduce((n, p) => n + num(p.amount), 0);
  const modeLabel = (m: string) => PAY_MODES.find((x) => x.value === m)?.label ?? m;
  return (
    <div className="page payroll-page">
      <PageHeader title="Payments" subtitle="Salary payments you have recorded." />
      <div className="stack">
        <Guide title="Where do I record a payment?"><p>Open a finalized pay run and use <b>Pay all unpaid</b> or the payment action on a payslip. This page is the history. Payments cannot be edited. If one was recorded wrongly, void it with a reason and record it again.</p></Guide>
        {list.error && <Banner kind="error">{list.error}</Banner>}
        <Card flush>
          <FilterBar>
            <FilterSelect value={runId} onChange={setRunId} placeholder="Any pay run" options={(runs.data ?? []).map((r) => ({ value: String(r.id), label: `${fmtDate(r.period_start)} – ${fmtDate(r.period_end)}` }))} />
            <div style={{ minWidth: 220 }}><EmployeeSelect value={emp} onChange={setEmp} labelText="" placeholder="Any employee" activeOnly={false} /></div>
            <FilterSelect value={mode} onChange={setMode} placeholder="Any mode" options={PAY_MODES.map((m) => ({ value: m.value, label: m.label }))} />
            <DateField label="" value={from} onChange={setFrom} max={to || undefined} />
            <DateField label="" value={to} onChange={setTo} min={from || undefined} />
          </FilterBar>
          <Async loading={list.loading} error={null} hasData={!!list.data} onRetry={list.retry}><CapNote raw={list.raw} what="payments" hint="Pick a payroll run to see the rest." />
            <DataTable rows={rows} rowKey={(p) => p.id} emptyTitle="No payments found" emptyHint="Payments appear here after you record them on a finalized pay run."
              columns={[
                { header: 'Date', render: (p) => fmtDate(p.payment_date) },
                { header: 'Employee', render: (p) => <div><b>{p.employee_name}</b><div className="small muted">{p.employee_code}</div></div> },
                { header: 'Amount', render: (p) => <b>{fmtInr(p.amount)}</b> },
                { header: 'Mode', render: (p) => modeLabel(p.payment_mode) },
                { header: 'Reference', render: (p) => p.transaction_reference || '—', hideOnMobile: true },
                { header: 'Notes', render: (p) => p.notes || '—', hideOnMobile: true },
              ]}
              actions={canVoid ? [{ label: 'Void payment', icon: <Undo2 size={16} />, danger: true, onClick: setVoiding }] : []} />
            {rows.length > 0 && <div className="row-between" style={{ padding: '12px 16px' }}><span className="muted small">{rows.length} payment(s){(mode || from || to) ? ' (mode and date filters apply to this list)' : ''}</span><b>Total {fmtInr(total)}</b></div>}
          </Async>
        </Card>
      </div>
      <ReasonDialog open={!!voiding} danger title="Void this payment" confirmText="Void payment" onClose={() => setVoiding(null)} onDone={() => { setVoiding(null); list.reload(); }}
        intro={voiding && <>Remove the {fmtInr(voiding.amount)} payment to <b>{voiding.employee_name}</b> made on {fmtDate(voiding.payment_date)}. The payslip's paid amount and status are recalculated. To correct it, record the payment again afterwards.</>}
        onSubmit={(reason) => svc.paymentVoid((voiding as Payment).id, reason)} />
    </div>
  );
}
