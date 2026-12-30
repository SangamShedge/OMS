import { useState } from 'react';
import { Minus, Plus, XCircle } from 'lucide-react';
import { StatusBadge } from '../../components/Badge';
import { useConfirm } from '../../components/ConfirmDialog';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { EmployeeFilter, EmployeeSelect } from '../../components/EmployeePicker';
import { DateField, TextField, Toggle } from '../../components/Field';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { Modal } from '../../components/Modal';
import { Banner, Card, PageHeader } from '../../components/Page';
import { ServerPager } from '../../components/ServerPager';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { fmtDate, fmtInr, localIso } from '../../core/format';
import { explain, fieldErrors } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import type { FieldErrors } from '../../models/common';
import type { Pagination } from '../../models/gatepass';
import * as svc from '../../services/loans';

const STATUSES = [{ value: 'PENDING', label: 'Waiting for the next run' }, { value: 'APPLIED', label: 'Applied' }, { value: 'CANCELLED', label: 'Cancelled' }];
const SOURCES = [{ value: 'MANUAL', label: 'Added by hand' }, { value: 'LOAN', label: 'Loan recovery' }, { value: 'BONUS', label: 'Bonus' }, { value: 'REFERRAL', label: 'Referral reward' }];
const KINDS = [{ value: 'EARNING', label: 'Earnings' }, { value: 'DEDUCTION', label: 'Deductions' }];
const SOURCE_LABEL: Record<string, string> = { MANUAL: 'By hand', LOAN: 'Loan', BONUS: 'Bonus', REFERRAL: 'Referral reward' };

/** One-time payroll lines (batch 39): an incentive or recovery for one employee in one month. */
export default function OneTimeLines() {
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const gen = can('payroll.generate');
  const [status, setStatus] = useState('PENDING');
  const [source, setSource] = useState('');
  const [kind, setKind] = useState('');
  const [employee, setEmployee] = useState('');
  const [page, setPage] = useState(1);
  const [add, setAdd] = useState<null | 'EARNING' | 'DEDUCTION'>(null);
  const list = useApi(() => svc.adjList({ status, source_type: source, adjustment_type: kind, employee_id: employee ? Number(employee) : undefined, page, page_size: 25 }), [status, source, kind, employee, page]);
  const reset = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };

  async function cancel(id: number) {
    if (!await confirm({ title: 'Cancel this line', message: 'It will not be added to any pay run.', confirmText: 'Cancel line', danger: true })) return;
    const r = await svc.adjCancel(id); toast.result(r); if (r.ok) void list.reload();
  }

  return <div className="page stack">
    <PageHeader title="One-time lines" subtitle="An extra earning (incentive, reward) or deduction (recovery, fine) for one employee, added to the next pay run on or after its date."
      actions={gen && <div className="row-actions">
        <button className="btn" onClick={() => setAdd('DEDUCTION')}><Minus size={16} /> Add deduction</button>
        <button className="btn btn-primary" onClick={() => setAdd('EARNING')}><Plus size={16} /> Add earning</button>
      </div>} />
    <Card><FilterBar>
      <FilterSelect value={status} onChange={reset(setStatus)} options={STATUSES} placeholder="All statuses" />
      <FilterSelect value={kind} onChange={reset(setKind)} options={KINDS} placeholder="Earnings and deductions" />
      <FilterSelect value={source} onChange={reset(setSource)} options={SOURCES} placeholder="All sources" />
      <EmployeeFilter value={employee} onChange={reset(setEmployee)} />
    </FilterBar></Card>
    <Card flush>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        <DataTable rows={list.data ?? []} rowKey={(r) => r.id} pageSize={1000} emptyTitle="No one-time lines"
          emptyHint="Loan instalments and bonus payouts appear here automatically. Add an earning or deduction for anything else."
          columns={[
            { header: 'Employee', render: (r) => <div><b>{r.employee.name}</b><div className="small muted">{r.employee.employee_code}</div></div> },
            { header: 'Line', render: (r) => <div><b>{r.name}</b><div className="small muted">{r.adjustment_type === 'EARNING' ? `Earning${r.is_taxable ? ', taxable' : ', not taxable'}` : 'Deduction'} · {SOURCE_LABEL[r.source_type] ?? r.source_type}</div></div> },
            { header: 'Amount', render: (r) => <b className={r.adjustment_type === 'DEDUCTION' ? 'danger-text' : ''}>{r.adjustment_type === 'DEDUCTION' ? '−' : '+'}{fmtInr(r.amount)}</b> },
            { header: 'From', hideOnMobile: true, render: (r) => fmtDate(r.due_on) },
            { header: 'Status', render: (r) => <div><StatusBadge status={r.status} label={r.status === 'PENDING' ? 'Waiting' : undefined} />{r.applied_via && <div className="small muted">{r.applied_via === 'FNF' ? 'In final settlement' : 'In payroll'}</div>}</div> },
            { header: 'Note', hideOnMobile: true, render: (r) => r.note || '—' },
          ]}
          actions={gen ? [{ label: 'Cancel', icon: <XCircle size={16} />, danger: true, hidden: (r) => !r.can_cancel, onClick: (r) => void cancel(r.id) }] : []} />
        <ServerPager pagination={list.raw.pagination as Pagination | undefined} page={page} onPage={setPage} noun="lines" />
      </Async>
    </Card>
    <div className="small muted">Taxable earnings are counted before TDS. A deduction that would make net pay negative waits for the next run.</div>
    {add && <AddDialog kind={add} onClose={() => setAdd(null)} onDone={() => { setAdd(null); void list.reload(); }} />}
  </div>;
}

function AddDialog({ kind, onClose, onDone }: { kind: 'EARNING' | 'DEDUCTION'; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const earn = kind === 'EARNING';
  const [employee, setEmployee] = useState('');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [due, setDue] = useState(localIso());
  const [taxable, setTaxable] = useState(true);
  const [note, setNote] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  async function save() {
    const e: FieldErrors = {};
    if (!employee) e.employee_id = 'Choose the employee.';
    if (!name.trim()) e.name = 'Name the line, as it should read on the payslip.';
    if (!(Number(amount) > 0)) e.amount = 'Enter the amount.';
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    const r = await svc.adjCreate({ employee_id: Number(employee), adjustment_type: kind, name: name.trim(), amount, due_on: due, is_taxable: earn ? taxable : undefined, note: note.trim() });
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.err(explain(r)); return; }
    toast.result(r); onDone();
  }

  return <Modal guard open title={earn ? 'Add a one-time earning' : 'Add a one-time deduction'} width={520} onClose={() => { if (!busy) onClose(); }}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Add line'}</button></>}>
    <div className="stack">
      <EmployeeSelect value={employee} onChange={setEmployee} required allowEmpty={false} error={errs.employee_id} />
      <TextField label="Name on the payslip" info="The exact text the employee sees on their payslip for this line, for example Sales incentive or Laptop damage recovery." required value={name} onChange={setName} error={errs.name} maxLength={100} placeholder={earn ? 'e.g. Sales incentive' : 'e.g. Laptop damage recovery'} />
      <div className="two-col">
        <TextField label="Amount" required kind="decimal" value={amount} onChange={setAmount} error={errs.amount} />
        <DateField label="Pay run from" value={due} onChange={setDue} error={errs.due_on} hint="Added to the first run ending on or after this date." />
      </div>
      {earn && <Toggle label="Taxable" checked={taxable} onChange={setTaxable} hint="Counted for TDS. Turn off only for tax-free reimbursements." />}
      <TextField label="Note" value={note} onChange={setNote} error={errs.note} />
      {errs.code && <Banner kind="error">{errs.code}</Banner>}
      {errs.non_field_errors && <Banner kind="error">{errs.non_field_errors}</Banner>}
    </div>
  </Modal>;
}
