import { useMemo, useState } from 'react';
import { Ban, Eye, Pencil, Plus, ReceiptIndianRupee } from 'lucide-react';
import { Card, Banner, KeyValues } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect, SearchBox } from '../../components/FilterBar';
import { StatusBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { TextField, DateField, SelectField } from '../../components/Field';
import { DocsEdit } from '../../components/DocsEdit';
import { FileLink } from '../../components/FileLink';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { fieldErrors, explain } from '../../core/helpers';
import { fmtDate, fmtInr, num } from '../../core/format';
import { downloadBlob } from '../../core/xlsx';
import type { FieldErrors } from '../../models/common';
import { TX_METHODS } from '../../models/business';
import type { ProjectPayment } from '../../models/business';
import * as svc from '../../services/business';
import { opts, pretty, today, money } from './labels';
import { useProjectOptions } from './useLookups';
import { CapNote } from '../../components/CapNote';
import { LogIcon, PaymentPlanDialog, PlanIcon, ReceivePaymentDialog, ReminderLogDialog, ReminderSwitch } from './PaymentTools';

const STATUS = ['PENDING', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'CANCELLED'];
const blank = { project: '', payment_type: 'INSTALLMENT', installment_number: '', title: '', amount: '', due_date: '', notes: '' };
const txBlank = { amount: '', payment_method: 'BANK_TRANSFER', transaction_date: today(), utr_number: '', bank_name: '', cheque_number: '', cheque_date: '', gateway_transaction_id: '', reference_number: '', notes: '' };

/**
 * Money expected from clients, per project: advance and instalments, with each amount received.
 * With `projectId` it is one project's ledger; without it, all projects. Click a row to see transactions and record money received.
 */
export function PaymentsView({ projectId, totalCost }: { projectId?: number; totalCost?: string }) {
  const toast = useToast(); const confirm = useConfirm(); const { can } = useAuth();
  const manage = can('payment.manage');
  const projects = useProjectOptions();
  const [search, setSearch] = useState(''); const [proj, setProj] = useState(''); const [status, setStatus] = useState(''); const [type, setType] = useState('');
  const pid = projectId ?? (proj ? Number(proj) : undefined);
  const list = useApi(() => svc.ppList({ search, project_id: pid, status, payment_type: type }), [search, pid, status, type]);
  const rows = useMemo(() => (list.data ?? []).filter((p) => p.is_active), [list.data]);
  const tot = useMemo(() => rows.filter((p) => p.status !== 'CANCELLED').reduce((a, p) => ({ due: a.due + num(p.amount), got: a.got + num(p.paid_amount), left: a.left + num(p.outstanding_amount) }), { due: 0, got: 0, left: 0 }), [rows]);

  const [edit, setEdit] = useState<ProjectPayment | 'new' | null>(null);
  const [f, setF] = useState(blank); const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<File[]>([]); const [removed, setRemoved] = useState<number[]>([]);
  const [view, setView] = useState<number | null>(null);
  const [dlg, setDlg] = useState<'plan' | 'receive' | 'log' | null>(null); // batch 64
  const cur = rows.find((p) => p.id === view) ?? null;
  const [tx, setTx] = useState(false); const [t, setT] = useState(txBlank); const [tErr, setTErr] = useState<FieldErrors>({});
  const set = (k: keyof typeof blank) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const setTf = (k: keyof typeof txBlank) => (v: string) => setT((p) => ({ ...p, [k]: v }));

  function open(p: ProjectPayment | 'new') {
    setErrs({}); setFiles([]); setRemoved([]); setEdit(p);
    setF(p === 'new' ? { ...blank, project: projectId ? String(projectId) : proj } : { project: String(p.project), payment_type: p.payment_type, installment_number: String(p.installment_number ?? ''), title: p.title ?? '', amount: String(Number(p.amount)), due_date: p.due_date ?? '', notes: p.notes ?? '' });
  }
  async function save() {
    const e: FieldErrors = {};
    if (!f.project) e.project = 'Choose a project.';
    if (!f.amount || Number(f.amount) <= 0) e.amount = 'Enter an amount above 0.';
    if (f.payment_type === 'INSTALLMENT' && !f.installment_number) e.installment_number = 'Enter the instalment number (1, 2, 3…).';
    setErrs(e); if (Object.keys(e).length) return;
    const body: Record<string, unknown> = { payment_type: f.payment_type, title: f.title.trim(), amount: money(f.amount), due_date: f.due_date || null, notes: f.notes.trim(), ...(f.payment_type === 'INSTALLMENT' ? { installment_number: Number(f.installment_number) } : {}) };
    setBusy(true);
    const r = edit === 'new' ? await svc.ppCreate({ project: Number(f.project), ...body }, files) : await svc.ppUpdate((edit as ProjectPayment).id, { ...body, ...(removed.length ? { delete_document_ids: removed } : {}) }, files);
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); setEdit(null); list.reload();
  }
  async function cancel(p: ProjectPayment) {
    if (!(await confirm({ title: 'Cancel payment', message: `Cancel “${p.title || pretty(p.payment_type)}” of ${fmtInr(p.amount)}? This is blocked if money was already received.`, confirmText: 'Cancel payment', danger: true }))) return;
    const r = await svc.ppCancel(p.id); toast.result(r); if (r.ok) list.reload();
  }
  async function saveTx() {
    if (!cur) return;
    const e: FieldErrors = {}; const m = t.payment_method;
    if (!t.amount || Number(t.amount) <= 0) e.amount = 'Enter the amount received.';
    if (!t.transaction_date) e.transaction_date = 'Choose the date.';
    if ((m === 'UPI' || m === 'BANK_TRANSFER') && !t.utr_number.trim()) e.utr_number = 'UTR / reference number is needed.';
    if ((m === 'BANK_TRANSFER' || m === 'CHEQUE') && !t.bank_name.trim()) e.bank_name = 'Enter the bank name.';
    if (m === 'CHEQUE') { if (!t.cheque_number.trim()) e.cheque_number = 'Enter the cheque number.'; if (!t.cheque_date) e.cheque_date = 'Choose the cheque date.'; }
    if ((m === 'CARD' || m === 'ONLINE') && !t.gateway_transaction_id.trim()) e.gateway_transaction_id = 'Enter the gateway transaction id.';
    if ((m === 'CASH' || m === 'OTHER') && !t.reference_number.trim()) e.reference_number = 'Enter a receipt or reference number.';
    setTErr(e); if (Object.keys(e).length) return;
    const body: Record<string, unknown> = { payment_id: cur.id, amount: money(t.amount), payment_method: m, transaction_date: t.transaction_date, notes: t.notes.trim() };
    if (m === 'UPI' || m === 'BANK_TRANSFER') body.utr_number = t.utr_number.trim();
    if (m === 'BANK_TRANSFER' || m === 'CHEQUE') body.bank_name = t.bank_name.trim();
    if (m === 'CHEQUE') { body.cheque_number = t.cheque_number.trim(); body.cheque_date = t.cheque_date; }
    if (m === 'CARD' || m === 'ONLINE') body.gateway_transaction_id = t.gateway_transaction_id.trim();
    if (m === 'CASH' || m === 'OTHER') body.reference_number = t.reference_number.trim();
    setBusy(true); const r = await svc.txCreate(body); setBusy(false);
    if (!r.ok) { setTErr(fieldErrors(r)); toast.err(explain(r)); return; }
    toast.result(r); setTx(false); list.reload();
  }
  async function txStatus(id: number, s: 'REFUNDED' | 'CANCELLED') {
    if (!(await confirm({ title: s === 'REFUNDED' ? 'Mark as refunded' : 'Cancel transaction', message: s === 'REFUNDED' ? 'The amount is taken off what was received.' : 'Use this for a wrong entry. The amount is taken off what was received.', confirmText: 'Yes, continue', danger: true }))) return;
    const r = await svc.txUpdate(id, s); toast.result(r); if (r.ok) list.reload();
  }

  return (
    <Card flush>
      <div className="stats-row" style={{ padding: '12px 16px' }}>
        <span>Expected <b>{fmtInr(tot.due)}</b></span><span>Received <b className="text-good">{fmtInr(tot.got)}</b></span><span>Outstanding <b className={tot.left > 0 ? 'text-bad' : ''}>{fmtInr(tot.left)}</b></span>
      </div>
      {manage && <div className="pt-bar">
        {projectId && <>
          <button className="btn btn-primary btn-sm" onClick={() => setDlg('receive')} disabled={tot.left <= 0} title={tot.left <= 0 ? 'Nothing is due on this project.' : undefined}><ReceiptIndianRupee size={15} /> Receive payment</button>
          <button className="btn btn-sm" onClick={() => setDlg('plan')}><PlanIcon size={15} /> Set payment plan</button>
          <ReminderSwitch projectId={projectId} />
        </>}
        <button className="btn btn-sm btn-ghost" style={{ marginLeft: 'auto' }} onClick={() => setDlg('log')}><LogIcon size={15} /> Reminder log</button>
      </div>}
      <FilterBar>
        <SearchBox onSearch={setSearch} placeholder="Search title or project" />
        {!projectId && <FilterSelect value={proj} onChange={setProj} placeholder="All projects" options={projects} />}
        <FilterSelect value={type} onChange={setType} placeholder="Advance and instalments" options={opts(['ADVANCE', 'INSTALLMENT'])} />
        <FilterSelect value={status} onChange={setStatus} placeholder="Any status" options={opts(STATUS)} />
        {manage && <button className="btn btn-primary" style={{ marginLeft: 'auto' }} onClick={() => open('new')}><Plus size={16} /> Add payment</button>}
      </FilterBar>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}><CapNote raw={list.raw} what="payments" />
        <DataTable rows={rows} rowKey={(p) => p.id} onRowClick={(p) => setView(p.id)}
          emptyTitle="No payments yet" emptyHint={manage ? (projectId ? 'Set a payment plan to add the advance and every instalment at once.' : 'Add the advance first, then instalments.') : undefined} emptyAction={manage ? (projectId ? { label: 'Set payment plan', onClick: () => setDlg('plan') } : { label: 'Add payment', onClick: () => open('new') }) : undefined}
          columns={[
            { header: 'Payment', render: (p) => <div><b>{p.title || (p.payment_type === 'ADVANCE' ? 'Advance' : `Instalment ${p.installment_number}`)}</b>{!projectId && <div className="small muted">{p.project_name}</div>}</div> },
            { header: 'Due', render: (p) => fmtDate(p.due_date), hideOnMobile: true },
            { header: 'Amount', render: (p) => fmtInr(p.amount) },
            { header: 'Received', render: (p) => fmtInr(p.paid_amount), hideOnMobile: true },
            { header: 'Outstanding', render: (p) => fmtInr(p.outstanding_amount), hideOnMobile: true },
            { header: 'Status', render: (p) => <StatusBadge status={p.status} /> },
          ]}
          actions={[
            { label: 'Transactions', icon: <Eye size={16} />, inline: true, onClick: (p) => setView(p.id) },
            { label: 'Edit', icon: <Pencil size={16} />, hidden: (p) => !manage || p.status === 'CANCELLED', onClick: open },
            { label: 'Cancel payment', icon: <Ban size={16} />, danger: true, hidden: (p) => !manage || p.status === 'CANCELLED' || num(p.paid_amount) > 0, onClick: cancel },
          ]} />
      </Async>

      {projectId && <PaymentPlanDialog projectId={projectId} totalCost={totalCost} open={dlg === 'plan'} onClose={() => setDlg(null)} onSaved={list.reload} />}
      {projectId && <ReceivePaymentDialog projectId={projectId} outstanding={tot.left} open={dlg === 'receive'} onClose={() => setDlg(null)} onSaved={list.reload} />}
      <ReminderLogDialog projectId={projectId} open={dlg === 'log'} onClose={() => setDlg(null)} />

      <Modal guard open={edit !== null} title={edit === 'new' ? 'Add payment' : 'Edit payment'} onClose={() => setEdit(null)} width={640}
        footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
        <div className="stack-sm">
          <div className="form-2">
            <SelectField label="Project" required value={f.project} onChange={set('project')} error={errs.project} options={projects} disabled={edit !== 'new' || !!projectId} placeholder="Choose project…" />
            <SelectField label="Type" allowEmpty={false} value={f.payment_type} onChange={set('payment_type')} options={[{ value: 'ADVANCE', label: 'Advance (one per project)' }, { value: 'INSTALLMENT', label: 'Instalment' }]} error={errs.payment_type} />
            {f.payment_type === 'INSTALLMENT' && <TextField label="Instalment number" required kind="digits" maxLength={3} value={f.installment_number} onChange={set('installment_number')} error={errs.installment_number} />}
            <TextField label="Title" value={f.title} onChange={set('title')} error={errs.title} placeholder="e.g. On design approval" maxLength={150} />
            <TextField label="Amount (₹)" required kind="decimal" maxLength={12} value={f.amount} onChange={set('amount')} error={errs.amount} hint="All payments together cannot go above the project value." />
            <DateField label="Due date" value={f.due_date} onChange={set('due_date')} error={errs.due_date} />
          </div>
          <TextField label="Notes" multiline rows={2} value={f.notes} onChange={set('notes')} error={errs.notes} />
          <DocsEdit existing={edit && edit !== 'new' ? edit.documents : []} removed={removed} onRemoved={setRemoved} files={files} onFiles={setFiles} />
        </div>
      </Modal>

      <Modal open={!!cur} title={cur ? `${cur.title || pretty(cur.payment_type)} · ${cur.project_name}` : ''} onClose={() => setView(null)} width={760}
        footer={<button className="btn" onClick={() => setView(null)}>Close</button>}>
        {cur && <div className="stack-sm">
          <KeyValues rows={[['Amount', fmtInr(cur.amount)], ['Received', fmtInr(cur.paid_amount)], ['Outstanding', fmtInr(cur.outstanding_amount)], ['Due', fmtDate(cur.due_date)], ['Status', <StatusBadge key="s" status={cur.status} />], ['Notes', cur.notes || '—']]} />
          {cur.documents.length > 0 && <div>{cur.documents.map((d) => <div key={d.id}><FileLink file={d.file}>{d.title}</FileLink></div>)}</div>}
          <div className="row-between"><h3 style={{ margin: 0 }}>Money received</h3>
            {manage && cur.status !== 'CANCELLED' && cur.status !== 'PAID' && <button className="btn btn-sm btn-primary" onClick={() => { setT({ ...txBlank, amount: String(num(cur.outstanding_amount)) }); setTErr({}); setTx(true); }}><ReceiptIndianRupee size={14} /> Record money received</button>}</div>
          {cur.transactions.length === 0 ? <p className="muted">Nothing received yet.</p> : (
            <table className="mini-table"><thead><tr><th>Date</th><th>Amount</th><th>How</th><th>Reference</th><th>Status</th><th></th></tr></thead>
              <tbody>{cur.transactions.map((x) => (
                <tr key={x.id}><td>{fmtDate(x.transaction_date)}</td><td>{fmtInr(x.amount)}</td><td>{pretty(x.payment_method)}</td>
                  <td>{x.utr_number || x.cheque_number || x.gateway_transaction_id || x.reference_number || '—'}{x.bank_name ? <div className="small muted">{x.bank_name}</div> : null}</td>
                  <td><StatusBadge status={x.status} /></td>
                  <td>{manage && x.status === 'SUCCESS' && <><button className="btn btn-sm" onClick={() => txStatus(x.id, 'REFUNDED')}>Refund</button> <button className="btn btn-sm" onClick={() => txStatus(x.id, 'CANCELLED')}>Cancel</button></>}</td></tr>))}</tbody></table>)}
        </div>}
      </Modal>

      <Modal guard open={tx} title="Record money received" onClose={() => setTx(false)} width={560}
        footer={<><button className="btn" onClick={() => setTx(false)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={saveTx}>{busy ? 'Saving…' : 'Save'}</button></>}>
        <div className="form-2">
          <TextField label="Amount (₹)" required kind="decimal" maxLength={12} value={t.amount} onChange={setTf('amount')} error={tErr.amount} />
          <DateField label="Date received" required value={t.transaction_date} max={today()} onChange={setTf('transaction_date')} error={tErr.transaction_date} />
          <SelectField label="How was it paid" allowEmpty={false} value={t.payment_method} onChange={setTf('payment_method')} options={TX_METHODS.map((m) => ({ value: m, label: pretty(m) }))} />
          {(t.payment_method === 'UPI' || t.payment_method === 'BANK_TRANSFER') && <TextField label="UTR number" required value={t.utr_number} onChange={setTf('utr_number')} error={tErr.utr_number} maxLength={50} />}
          {(t.payment_method === 'BANK_TRANSFER' || t.payment_method === 'CHEQUE') && <TextField label="Bank name" required value={t.bank_name} onChange={setTf('bank_name')} error={tErr.bank_name} maxLength={100} />}
          {t.payment_method === 'CHEQUE' && <><TextField label="Cheque number" required kind="digits" maxLength={10} value={t.cheque_number} onChange={setTf('cheque_number')} error={tErr.cheque_number} /><DateField label="Cheque date" required value={t.cheque_date} onChange={setTf('cheque_date')} error={tErr.cheque_date} /></>}
          {(t.payment_method === 'CARD' || t.payment_method === 'ONLINE') && <TextField label="Gateway transaction id" required value={t.gateway_transaction_id} onChange={setTf('gateway_transaction_id')} error={tErr.gateway_transaction_id} maxLength={100} />}
          {(t.payment_method === 'CASH' || t.payment_method === 'OTHER') && <TextField label="Receipt / reference number" required value={t.reference_number} onChange={setTf('reference_number')} error={tErr.reference_number} maxLength={100} />}
        </div>
        <div style={{ marginTop: 12 }}><TextField label="Notes" multiline rows={2} value={t.notes} onChange={setTf('notes')} /></div>
        <Banner kind="info">If this makes the total received equal the payment amount, the payment becomes Paid automatically.</Banner>
      </Modal>
    </Card>
  );
}

/** Download a project's invoice PDF. Used by the project page and the invoices page. */
export async function downloadInvoice(projectId: number, toast: { err: (m: string) => void; ok: (m: string) => void }) {
  const r = await svc.ppInvoice(projectId);
  if (!r.ok || !r.data) { toast.err(explain(r)); return; }
  downloadBlob(r.data.blob, r.data.filename || 'invoice.pdf'); toast.ok('Invoice downloaded.');
}

/** /payments */
export default function PaymentsPage() {
  return (
    <div className="page">
      <div className="page-header"><div><h1>Project payments</h1><div className="sub">What clients owe and have paid. Click a payment to record money received.</div></div></div>
      <PaymentsView />
    </div>
  );
}
