import { usePayOptions } from '../../components/usePayOptions';
import { QuickRange } from '../../components/DateRangeBar';
import { DirectPayDialog } from '../../components/DirectPayDialog';
import { ApprovalSteps, approvalHint } from '../../components/ApprovalSteps';
import { UpiQr } from '../../components/UpiQr';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Eye, Wallet, X } from 'lucide-react';
import { PageHeader, Card, KeyValues, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect, SearchBox } from '../../components/FilterBar';
import { StatusBadge } from '../../components/Badge';
import { FileLink } from '../../components/FileLink';
import { Modal } from '../../components/Modal';
import { TextField, SelectField, DateField } from '../../components/Field';
import { EmployeeFilter } from '../../components/EmployeePicker';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { decodeId } from '../../core/idcode';
import { explain } from '../../core/helpers';
import { fmtDate, fmtDateTime, fmtInr } from '../../core/format';
import { EXPENSE_TYPES, PAY_METHODS } from '../../models/business';
import type { Reimb, ReimbStatus } from '../../models/business';
import * as svc from '../../services/business';
import { opts, pretty, today } from './labels';

const STATUSES: ReimbStatus[] = ['PENDING', 'APPROVED', 'REJECTED', 'PAID', 'CANCELLED'];

/**
 * Employee expense claims. Pending → Approve or Reject (a reason is needed to reject) → Paid.
 * You cannot act on your own claim. `?focus=<id>` (from a notification) opens that claim.
 */
export default function Reimbursements() {
  const toast = useToast(); const { can, profile } = useAuth();
  const payDirect = usePayOptions().direct('REIMBURSEMENT');
  const [direct, setDirect] = useState<Reimb | null>(null);
  const [sp, setSp] = useSearchParams();
  const review = can('reimbursement.review'), payer = can('reimbursement.pay');
  const [search, setSearch] = useState(''); const [status, setStatus] = useState(''); const [type, setType] = useState(''); const [emp, setEmp] = useState('');
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const list = useApi(() => svc.reimbList({ search, status, expense_type: type, employee_id: emp ? Number(emp) : undefined, expense_date_from: from, expense_date_to: to }), [search, status, type, emp, from, to]);
  const rows = list.data ?? [];
  const pending = rows.filter((r) => r.status === 'PENDING').length;

  const [open, setOpen] = useState<number | null>(null);
  const det = useApi(() => (open ? svc.reimbDetail(open) : Promise.resolve({ ok: true, status: 200, message: '', data: null, errors: {}, raw: {} })), [open]);
  const d = det.data;
  const [mode, setMode] = useState<'approve' | 'reject' | 'pay' | null>(null);
  const [note, setNote] = useState(''); const [pd, setPd] = useState(today()); const [pm, setPm] = useState('upi'); const [pr, setPr] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);

  const focus = decodeId(sp.get('focus') ?? undefined);
  useEffect(() => {
    if (!focus) return;
    setOpen(focus);
    const n = new URLSearchParams(sp); n.delete('focus'); setSp(n, { replace: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  // Started from a table row (not from the details popup): closing the action must not leave the details popup behind.
  const [fromRow, setFromRow] = useState(false);
  function closeAction() { setMode(null); if (fromRow) setOpen(null); }
  function act(m: 'approve' | 'reject' | 'pay', r?: Reimb) {
    setFromRow(!!r);
    if (r) setOpen(r.id);
    setMode(m); setNote(''); setErr(''); setPd(today()); setPm('upi'); setPr('');
  }
  async function submit() {
    if (!open || !mode) return;
    if (mode === 'reject' && !note.trim()) { setErr('Write the reason. The employee will see it.'); return; }
    if (mode === 'pay' && (!pd || !pm)) { setErr('Choose the payment date and method.'); return; }
    setBusy(true);
    const r = mode === 'pay' ? await svc.reimbPay(open, { payment_date: pd, payment_method: pm, payment_reference: pr.trim() }) : await svc.reimbReview(open, mode === 'approve', note.trim());
    setBusy(false);
    if (!r.ok) { setErr(explain(r)); toast.err(explain(r)); return; }
    toast.result(r); setMode(null); setOpen(null); list.reload();
  }

  const canApprove = (r: Pick<Reimb, 'status'>) => review && r.status === 'PENDING';
  const canPay = (r: Pick<Reimb, 'status'>) => payer && r.status === 'APPROVED';
  const canDirect = (r: Reimb) => canPay(r) && payDirect && r.employee !== profile?.employee?.id;
  return (
    <div className="page">
      <PageHeader title="Reimbursements" subtitle={pending ? `${pending} waiting for your decision` : 'Expense claims from employees.'} />
      <Card flush>
        <FilterBar>
          <SearchBox onSearch={setSearch} placeholder="Search claim, title or employee" />
          <FilterSelect value={status} onChange={setStatus} placeholder="Any status" options={STATUSES.map((s) => ({ value: s, label: pretty(s) }))} />
          <FilterSelect value={type} onChange={setType} placeholder="Any type" options={opts(EXPENSE_TYPES)} />
          <EmployeeFilter value={emp} onChange={setEmp} />
          <input className="input" type="date" aria-label="From date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ width: 150 }} />
          <input className="input" type="date" aria-label="To date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} style={{ width: 150 }} />
          <QuickRange from={from} to={to} onChange={(a, b) => { setFrom(a); setTo(b); }} />
        </FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          <DataTable rows={rows} rowKey={(r) => r.id} onRowClick={(r) => setOpen(r.id)} emptyTitle="No claims found" emptyHint="Employees submit claims from their own app."
            columns={[
              { header: 'Claim', render: (r) => <div><b>{r.title}</b><div className="small muted">{r.reimbursement_number} · {r.expense_type_display}</div></div> },
              { header: 'Employee', render: (r) => <div>{r.employee_name}<div className="small muted">{r.employee_code}</div></div> },
              { header: 'Date', render: (r) => fmtDate(r.expense_date), hideOnMobile: true },
              { header: 'Amount', render: (r) => fmtInr(r.amount) },
              { header: 'Status', render: (r) => <><StatusBadge status={r.status} />{approvalHint(r.approval) && <div className="small muted">{approvalHint(r.approval)}</div>}</> },
            ]}
            actions={[
              { label: 'View', icon: <Eye size={16} />, inline: true, onClick: (r) => setOpen(r.id) },
              { label: 'Approve', icon: <Check size={16} />, hidden: (r) => !canApprove(r), onClick: (r) => act('approve', r) },
              { label: 'Reject', icon: <X size={16} />, danger: true, hidden: (r) => !canApprove(r), onClick: (r) => act('reject', r) },
              { label: 'Direct Pay', icon: <Wallet size={16} />, hidden: (r) => !canDirect(r), onClick: setDirect },
              { label: 'Manual Pay', icon: <Wallet size={16} />, hidden: (r) => !canPay(r), onClick: (r) => act('pay', r) },
            ]} />
        </Async>
      </Card>

      <Modal open={!!open && !mode} title={d ? `${d.title} · ${d.reimbursement_number}` : 'Claim'} onClose={() => setOpen(null)} width={680}
        footer={<>
          {d && canApprove(d) && <><button className="btn btn-danger" onClick={() => act('reject')}>Reject</button><button className="btn btn-primary" onClick={() => act('approve')}>Approve</button></>}
          {d && canPay(d) && <button className="btn btn-primary" onClick={() => act('pay')}>Manual Pay</button>}
          {d && canDirect(d) && <button className="btn" onClick={() => setDirect(d)}>Direct Pay</button>}
          <button className="btn" onClick={() => setOpen(null)}>Close</button></>}>
        <Async loading={det.loading} error={det.error} hasData={!!d} onRetry={det.retry}>
          {d && <div className="stack-sm">
            <KeyValues rows={[
              ['Employee', `${d.employee_name} (${d.employee_code})`], ['Status', <StatusBadge key="s" status={d.status} />], ['Type', d.expense_type_display], ['Amount', fmtInr(d.amount)],
              ['Expense date', fmtDate(d.expense_date)], ['Project', d.project_name ?? '—'], ['Details', d.description || '—'],
              ['Pay to (UPI)', d.payee_upi_id ? `${d.payee_name ?? ''} ${d.payee_upi_id}` : <span className="muted">No UPI id on the employee profile</span>],
              ...(d.reviewed_at ? [['Reviewed', `${fmtDateTime(d.reviewed_at)}${d.reviewed_by_details?.name ? ` by ${d.reviewed_by_details.name}` : ''}`] as [string, string]] : []),
              ...(d.review_notes ? [['Note', d.review_notes] as [string, string]] : []), ...(d.rejection_reason ? [['Reason for rejection', d.rejection_reason] as [string, string]] : []),
              ...(d.status === 'PAID' ? [['Paid', `${fmtDate(d.payment_date)} · ${d.payment_method_display ?? pretty(d.payment_method)}${d.payment_reference ? ` · ${d.payment_reference}` : ''}`] as [string, string]] : []),
            ]} />
            <ApprovalSteps approval={d.approval} />
            {d.upi_link && d.status === 'APPROVED' && payer && <div className="stack-sm"><UpiQr link={d.upi_link} caption={`Scan to pay ${fmtInr(d.amount)} to ${d.payee_name ?? 'the employee'}`} /><Banner kind="info">After paying, press “Manual Pay” to save the date and reference.</Banner></div>}
            {(d.documents ?? []).length > 0 && <div><b>Bills</b>{(d.documents ?? []).map((x) => <div key={x.id}><FileLink file={x.file}>{x.title}</FileLink></div>)}</div>}
          </div>}
        </Async>
      </Modal>

      <Modal guard open={!!mode} title={mode === 'approve' ? 'Approve claim' : mode === 'reject' ? 'Reject claim' : 'Manual Pay'} onClose={closeAction} width={520}
        footer={<><button className="btn" onClick={closeAction}>{fromRow ? 'Cancel' : 'Back'}</button><button className={`btn ${mode === 'reject' ? 'btn-danger' : 'btn-primary'}`} disabled={busy} onClick={submit}>{busy ? 'Saving…' : mode === 'approve' ? 'Approve' : mode === 'reject' ? 'Reject' : 'Save payment'}</button></>}>
        <div className="stack-sm">
          {mode === 'pay' ? <>
            <DateField label="Paid on" required value={pd} max={today()} onChange={setPd} />
            <SelectField label="Paid by" required allowEmpty={false} value={pm} onChange={setPm} options={opts(PAY_METHODS)} />
            {pm === 'upi' && d?.upi_link && <UpiQr link={d.upi_link} caption={`Scan to pay ${fmtInr(d.amount)} to ${d.payee_name ?? 'the employee'}`} />}
            {pm === 'upi' && d && !d.upi_link && <Banner kind="warn">No UPI id on this employee's profile, so there is no QR code. Add it on their profile, or pay another way.</Banner>}
            <TextField label="Transaction reference" value={pr} onChange={setPr} maxLength={100} hint="UPI reference or bank transaction id." />
          </> : <TextField label={mode === 'reject' ? 'Reason' : 'Note (optional)'} required={mode === 'reject'} multiline rows={3} value={note} onChange={setNote} maxLength={500} />}
          {err && <div className="err" role="alert">{err}</div>}
        </div>
      </Modal>
      {direct && <DirectPayDialog source="REIMBURSEMENT" targets={[{ id: direct.id, name: direct.employee_name, amount: direct.amount, upiAvailable: !!direct.payee_upi_id }]}
        onClose={() => setDirect(null)} onPaid={() => { list.reload(); det.reload(); }} />}
    </div>
  );
}
