import { useEffect, useMemo, useState } from 'react';
import { BellRing, CalendarRange, History, Plus, ReceiptIndianRupee, Trash2 } from 'lucide-react';
import { Banner } from '../../components/Page';
import { Modal } from '../../components/Modal';
import { DataTable } from '../../components/DataTable';
import { FilterSelect } from '../../components/FilterBar';
import { ServerPager } from '../../components/ServerPager';
import type { Pagination } from '../../models/gatepass';
import { Async } from '../../components/EmptyState';
import { TextField, DateField, SelectField, Toggle } from '../../components/Field';
import { ToneBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { explain, fieldErrors } from '../../core/helpers';
import { fmtDate, fmtDateTime, fmtInr, num } from '../../core/format';
import type { FieldErrors } from '../../models/common';
import { TX_METHODS } from '../../models/business';
import type { PlanFrequency, PlanResult, PlanRow, ReceiveResult, RemindLog } from '../../models/payments64';
import * as p64 from '../../services/payments64';
import { pretty, today, money } from './labels';
import './payment-tools.css';

/* ------------------------------------------------------------ how it was paid (shared) */
export const txBlank = { amount: '', payment_method: 'BANK_TRANSFER', transaction_date: today(), utr_number: '', bank_name: '', cheque_number: '', cheque_date: '', gateway_transaction_id: '', reference_number: '', notes: '' };
export type TxState = typeof txBlank;

export function txCheck(t: TxState): FieldErrors {
  const e: FieldErrors = {}; const m = t.payment_method;
  if (!t.amount || Number(t.amount) <= 0) e.amount = 'Enter the amount received.';
  if (!t.transaction_date) e.transaction_date = 'Choose the date.';
  if ((m === 'UPI' || m === 'BANK_TRANSFER') && !t.utr_number.trim()) e.utr_number = 'UTR / reference number is needed.';
  if ((m === 'BANK_TRANSFER' || m === 'CHEQUE') && !t.bank_name.trim()) e.bank_name = 'Enter the bank name.';
  if (m === 'CHEQUE') { if (!t.cheque_number.trim()) e.cheque_number = 'Enter the cheque number.'; if (!t.cheque_date) e.cheque_date = 'Choose the cheque date.'; }
  if ((m === 'CARD' || m === 'ONLINE') && !t.gateway_transaction_id.trim()) e.gateway_transaction_id = 'Enter the gateway transaction id.';
  if ((m === 'CASH' || m === 'OTHER') && !t.reference_number.trim()) e.reference_number = 'Enter a receipt or reference number.';
  return e;
}
export function txBody(t: TxState): Record<string, unknown> {
  const m = t.payment_method;
  const b: Record<string, unknown> = { amount: money(t.amount), payment_method: m, transaction_date: t.transaction_date, notes: t.notes.trim() };
  if (m === 'UPI' || m === 'BANK_TRANSFER') b.utr_number = t.utr_number.trim();
  if (m === 'BANK_TRANSFER' || m === 'CHEQUE') b.bank_name = t.bank_name.trim();
  if (m === 'CHEQUE') { b.cheque_number = t.cheque_number.trim(); b.cheque_date = t.cheque_date; }
  if (m === 'CARD' || m === 'ONLINE') b.gateway_transaction_id = t.gateway_transaction_id.trim();
  if (m === 'CASH' || m === 'OTHER') b.reference_number = t.reference_number.trim();
  return b;
}
export function TxFields({ t, set, errs, amountHint }: { t: TxState; set: (k: keyof TxState) => (v: string) => void; errs: FieldErrors; amountHint?: string }) {
  const m = t.payment_method;
  return (
    <div className="form-2">
      <TextField label="Amount (₹)" required kind="decimal" maxLength={12} value={t.amount} onChange={set('amount')} error={errs.amount} hint={amountHint} placeholder="e.g. 50000" />
      <DateField label="Date received" required value={t.transaction_date} max={today()} onChange={set('transaction_date')} error={errs.transaction_date} />
      <SelectField label="How was it paid" allowEmpty={false} value={m} onChange={set('payment_method')} options={TX_METHODS.map((x) => ({ value: x, label: pretty(x) }))} />
      {(m === 'UPI' || m === 'BANK_TRANSFER') && <TextField label="UTR number" required value={t.utr_number} onChange={set('utr_number')} error={errs.utr_number} maxLength={50} placeholder="From the bank statement" />}
      {(m === 'BANK_TRANSFER' || m === 'CHEQUE') && <TextField label="Bank name" required value={t.bank_name} onChange={set('bank_name')} error={errs.bank_name} maxLength={100} placeholder="e.g. HDFC Bank" />}
      {m === 'CHEQUE' && <><TextField label="Cheque number" required kind="digits" maxLength={10} value={t.cheque_number} onChange={set('cheque_number')} error={errs.cheque_number} /><DateField label="Cheque date" required value={t.cheque_date} onChange={set('cheque_date')} error={errs.cheque_date} /></>}
      {(m === 'CARD' || m === 'ONLINE') && <TextField label="Gateway transaction id" required value={t.gateway_transaction_id} onChange={set('gateway_transaction_id')} error={errs.gateway_transaction_id} maxLength={100} />}
      {(m === 'CASH' || m === 'OTHER') && <TextField label="Receipt / reference number" required value={t.reference_number} onChange={set('reference_number')} error={errs.reference_number} maxLength={100} />}
    </div>
  );
}

/* ------------------------------------------------------------ payment plan */
const FREQ: { value: PlanFrequency; label: string }[] = [
  { value: 'MONTHLY', label: 'Every month' }, { value: 'QUARTERLY', label: 'Every 3 months' },
  { value: 'WEEKLY', label: 'Every week' }, { value: 'DAYS', label: 'Every few days' },
];
const ROUND = [{ value: '0.01', label: 'Exact (paise)' }, { value: '1', label: 'Whole rupees' }, { value: '10', label: 'Nearest ₹10' }, { value: '100', label: 'Nearest ₹100' }];
const planBlank = { advance_amount: '', advance_due_date: '', installment_count: '3', first_due_date: '', frequency: 'MONTHLY' as PlanFrequency, interval_days: '15', round_to: '1', title_prefix: '' };
type ManualRow = { amount: string; due_date: string; title: string };

const rowName = (r: PlanRow) => r.title || (r.payment_type === 'ADVANCE' ? 'Advance' : `Instalment ${r.installment_number}`);

function PlanTable({ rows, tone, label }: { rows: PlanRow[]; tone: 'good' | 'bad' | 'info'; label: string }) {
  if (!rows.length) return null;
  return (
    <div className={`pt-group pt-${tone}`}>
      <div className="pt-group-head"><ToneBadge tone={tone}>{label}</ToneBadge><span className="small muted">{rows.length} · {fmtInr(rows.reduce((a, r) => a + num(r.amount), 0))}</span></div>
      <table className="mini-table"><thead><tr><th>Payment</th><th>Due</th><th className="num">Amount</th>{tone !== 'info' && <th className="num">Received</th>}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={r.id ?? `n${i}`}><td>{rowName(r)}</td><td>{fmtDate(r.due_date)}</td><td className="num">{fmtInr(r.amount)}</td>{tone !== 'info' && <td className="num">{fmtInr(r.paid_amount ?? 0)}</td>}</tr>)}</tbody>
      </table>
    </div>
  );
}

/** "Set payment plan": advance + every instalment at once. Preview first (shows kept / cancelled / new), then save. */
export function PaymentPlanDialog({ projectId, totalCost, open, onClose, onSaved }: { projectId: number; totalCost?: string | number; open: boolean; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [mode, setMode] = useState<'even' | 'rows'>('even');
  const [f, setF] = useState(planBlank);
  const [rows, setRows] = useState<ManualRow[]>([{ amount: '', due_date: '', title: '' }]);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<PlanResult | null>(null);
  useEffect(() => { if (open) { setMode('even'); setF({ ...planBlank, first_due_date: today() }); setRows([{ amount: '', due_date: '', title: '' }]); setErrs({}); setPreview(null); } }, [open]);
  const set = (k: keyof typeof planBlank) => (v: string) => { setF((p) => ({ ...p, [k]: v })); setPreview(null); };
  const setRow = (i: number, k: keyof ManualRow, v: string) => { setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r))); setPreview(null); };
  const rowsSum = useMemo(() => rows.reduce((a, r) => a + num(r.amount), 0), [rows]);

  function body(isPreview: boolean) {
    const b: Record<string, unknown> = { project: projectId, preview: isPreview, title_prefix: f.title_prefix.trim() || undefined };
    if (num(f.advance_amount) > 0) { b.advance_amount = money(f.advance_amount); b.advance_due_date = f.advance_due_date || null; }
    if (mode === 'rows') b.rows = rows.filter((r) => r.amount || r.due_date).map((r) => ({ amount: money(r.amount), due_date: r.due_date, ...(r.title.trim() ? { title: r.title.trim() } : {}) }));
    else {
      b.installment_count = Number(f.installment_count || 0); b.first_due_date = f.first_due_date; b.frequency = f.frequency; b.round_to = f.round_to;
      if (f.frequency === 'DAYS') b.interval_days = Number(f.interval_days || 0);
    }
    return b;
  }
  function check() {
    const e: FieldErrors = {};
    if (mode === 'even') {
      if (Number(f.installment_count) > 0 && !f.first_due_date) e.first_due_date = 'Choose when the first instalment is due.';
      if (f.frequency === 'DAYS' && Number(f.interval_days) < 1) e.interval_days = 'Enter 1 or more days.';
    } else if (rows.some((r) => (r.amount || r.due_date) && (!r.amount || !r.due_date))) e.rows = 'Each row needs an amount and a due date.';
    setErrs(e); return !Object.keys(e).length;
  }
  async function run(isPreview: boolean) {
    if (!check()) return;
    setBusy(true);
    const r = await p64.paymentPlan(body(isPreview) as never);
    setBusy(false);
    if (!r.ok || !r.data) { setErrs(fieldErrors(r)); toast.err(explain(r)); setPreview(null); return; }
    if (isPreview) { setPreview(r.data); return; }
    toast.result(r); onSaved(); onClose();
  }

  return (
    <Modal guard open={open} title="Set payment plan" onClose={onClose} width={760}
      footer={<>
        <button className="btn" onClick={onClose}>Cancel</button>
        {!preview && <button className="btn btn-primary" disabled={busy} onClick={() => void run(true)}>{busy ? 'Working…' : 'Preview plan'}</button>}
        {preview && <button className="btn btn-primary" disabled={busy} onClick={() => void run(false)}>{busy ? 'Saving…' : 'Save plan'}</button>}
      </>}>
      <div className="stack-sm">
        <div className="small muted">Plan the advance and every instalment at once. They always add up to the project value{totalCost ? <> of <b>{fmtInr(totalCost)}</b></> : null}; any rounding goes on the last instalment. Payments that already have money received are kept as they are.</div>
        <div className="form-2">
          <TextField label="Advance (₹)" kind="decimal" maxLength={12} value={f.advance_amount} onChange={set('advance_amount')} error={errs.advance_amount} placeholder="Leave empty for no advance" />
          <DateField label="Advance due on" value={f.advance_due_date} onChange={set('advance_due_date')} error={errs.advance_due_date} />
        </div>
        <div className="seg pt-mode" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'even'} className={mode === 'even' ? 'active' : ''} onClick={() => { setMode('even'); setPreview(null); }}>Split the rest evenly</button>
          <button type="button" role="tab" aria-selected={mode === 'rows'} className={mode === 'rows' ? 'active' : ''} onClick={() => { setMode('rows'); setPreview(null); }}>Enter each instalment</button>
        </div>
        {mode === 'even' ? (
          <div className="form-2">
            <TextField label="Number of instalments" kind="digits" maxLength={3} value={f.installment_count} onChange={set('installment_count')} error={errs.installment_count} hint="0 to 120. Use 0 if the advance covers everything." />
            <DateField label="First instalment due on" value={f.first_due_date} onChange={set('first_due_date')} error={errs.first_due_date} />
            <SelectField label="Then due" allowEmpty={false} value={f.frequency} onChange={set('frequency')} options={FREQ} error={errs.frequency} />
            {f.frequency === 'DAYS' ? <TextField label="Every how many days" kind="digits" maxLength={3} value={f.interval_days} onChange={set('interval_days')} error={errs.interval_days} placeholder="e.g. 15" />
              : <SelectField label="Round each amount to" allowEmpty={false} value={f.round_to} onChange={set('round_to')} options={ROUND} />}
            {f.frequency === 'DAYS' && <SelectField label="Round each amount to" allowEmpty={false} value={f.round_to} onChange={set('round_to')} options={ROUND} />}
            <TextField label="Name each instalment" value={f.title_prefix} onChange={set('title_prefix')} maxLength={100} placeholder="Installment" hint="Shown as “Installment 1”, “Installment 2”…" />
          </div>
        ) : (
          <div className="pt-rows">
            <table className="mini-table"><thead><tr><th>#</th><th>Amount (₹)</th><th>Due on</th><th>Name (optional)</th><th /></tr></thead>
              <tbody>{rows.map((r, i) => (
                <tr key={i}><td className="muted">{i + 1}</td>
                  <td><input className="input" inputMode="decimal" value={r.amount} placeholder="0" onChange={(e) => setRow(i, 'amount', e.target.value.replace(/[^\d.]/g, ''))} /></td>
                  <td><input className="input" type="date" value={r.due_date} onChange={(e) => setRow(i, 'due_date', e.target.value)} /></td>
                  <td><input className="input" value={r.title} maxLength={150} placeholder={`Instalment ${i + 1}`} onChange={(e) => setRow(i, 'title', e.target.value)} /></td>
                  <td>{rows.length > 1 && <button type="button" className="icon-btn" aria-label="Remove row" onClick={() => { setRows((rs) => rs.filter((_, j) => j !== i)); setPreview(null); }}><Trash2 size={15} /></button>}</td></tr>))}</tbody>
            </table>
            <div className="row-between"><button type="button" className="btn btn-sm" onClick={() => setRows((rs) => [...rs, { amount: '', due_date: '', title: '' }])}><Plus size={14} /> Add row</button>
              <span className="small muted">These add up to <b>{fmtInr(rowsSum)}</b>{totalCost ? <> · with the advance they must make {fmtInr(num(totalCost))} minus anything already received</> : null}</span></div>
            {errs.rows && <span className="err" role="alert">{errs.rows}</span>}
          </div>
        )}
        {preview && (
          <div className="pt-preview">
            <div className="stats-row"><span>Project value <b>{fmtInr(preview.total_cost)}</b></span><span>Kept <b>{fmtInr(preview.kept_total)}</b></span><span>Planned in total <b>{fmtInr(preview.planned_total)}</b></span></div>
            <PlanTable rows={preview.kept} tone="good" label="Kept (money received)" />
            <PlanTable rows={preview.cancel} tone="bad" label="Will be cancelled" />
            <PlanTable rows={preview.new} tone="info" label="New payments" />
            <Banner kind="info">Nothing is saved yet. Check the dates and amounts, then press Save plan.</Banner>
          </div>
        )}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------ receive payment */
/** "Receive payment": any amount for the whole project, applied oldest first (advance, then by due date). */
export function ReceivePaymentDialog({ projectId, outstanding, open, onClose, onSaved }: { projectId: number; outstanding?: number; open: boolean; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [t, setT] = useState<TxState>(txBlank);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<ReceiveResult | null>(null);
  const [done, setDone] = useState<ReceiveResult | null>(null);
  useEffect(() => { if (open) { setT({ ...txBlank, transaction_date: today() }); setErrs({}); setPreview(null); setDone(null); } }, [open]);
  const set = (k: keyof TxState) => (v: string) => { setT((p) => ({ ...p, [k]: v })); setPreview(null); };

  async function run(isPreview: boolean) {
    const e = txCheck(t); setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    const r = await p64.receivePayment({ project: projectId, ...txBody(t), preview: isPreview });
    setBusy(false);
    if (!r.ok || !r.data) { setErrs(fieldErrors(r)); toast.err(explain(r)); setPreview(null); return; }
    if (isPreview) { setPreview(r.data); return; }
    toast.result(r); setDone(r.data); onSaved();
  }
  const shown = done ?? preview;

  return (
    <Modal guard open={open} title={done ? 'Payment recorded' : 'Receive payment'} onClose={onClose} width={680}
      footer={done ? <button className="btn btn-primary" onClick={onClose}>Done</button> : <>
        <button className="btn" onClick={onClose}>Cancel</button>
        {!preview && <button className="btn btn-primary" disabled={busy} onClick={() => void run(true)}>{busy ? 'Working…' : 'See how it is applied'}</button>}
        {preview && <button className="btn btn-primary" disabled={busy} onClick={() => void run(false)}>{busy ? 'Saving…' : 'Save payment'}</button>}
      </>}>
      <div className="stack-sm">
        {!done && <>
          <div className="small muted">Enter what the client paid for this project. It is applied to the oldest dues first: the advance, then instalments by due date.</div>
          <TxFields t={t} set={set} errs={errs} amountHint={outstanding != null ? `Outstanding now: ${fmtInr(outstanding)}` : undefined} />
          <TextField label="Notes" multiline rows={2} value={t.notes} onChange={set('notes')} placeholder="Anything to remember about this payment" />
        </>}
        {done && <div className="pt-receipt"><ReceiptIndianRupee size={22} /><div><div className="small muted">Receipt number</div><b>{done.receipt}</b></div>
          <div><div className="small muted">Received</div><b>{fmtInr(done.amount)}</b></div><div><div className="small muted">Still outstanding</div><b className={num(done.project_outstanding) > 0 ? 'text-bad' : 'text-good'}>{fmtInr(done.project_outstanding)}</b></div></div>}
        {shown && (
          <table className="mini-table"><thead><tr><th>Payment</th><th>Due</th><th className="num">Was due</th><th className="num">Applied</th>{done ? <><th className="num">Left</th><th>Status</th></> : null}</tr></thead>
            <tbody>{shown.split.map((s) => <tr key={s.payment_id}><td>{s.title}</td><td>{fmtDate(s.due_date)}</td><td className="num">{fmtInr(s.outstanding_before)}</td><td className="num"><b>{fmtInr(s.amount_applied)}</b></td>
              {done ? <><td className="num">{fmtInr(s.outstanding_after ?? 0)}</td><td>{s.status_after ? pretty(s.status_after) : '—'}</td></> : null}</tr>)}</tbody></table>
        )}
        {preview && !done && <Banner kind="info">Outstanding goes from {fmtInr(preview.project_outstanding)} to <b>{fmtInr(preview.outstanding_after ?? 0)}</b>. Nothing is saved yet.</Banner>}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------ reminders */
/** Per-project switch for automatic payment reminder emails. Hidden for in-house (Self client) projects. */
export function ReminderSwitch({ projectId }: { projectId: number }) {
  const toast = useToast();
  const q = useApi(() => p64.remindSwitch(projectId), [projectId]);
  const [busy, setBusy] = useState(false);
  if (!q.data || q.data.is_self_client) return null;
  async function flip(v: boolean) {
    setBusy(true); const r = await p64.remindSwitch(projectId, v); setBusy(false);
    toast.result(r); if (r.ok) q.reload();
  }
  return <div className="pt-switch"><BellRing size={16} /><Toggle label="Automatic reminders" checked={q.data.enabled} disabled={busy} onChange={(v) => void flip(v)}
    info="Emails the client before and after due dates, as set in Settings › Payments. Saved as soon as you switch it." /></div>;
}

const TRIG: Record<string, string> = { BEFORE_DUE: 'Before due date', DUE_TODAY: 'Due today', OVERDUE: 'Overdue', MANUAL: 'Sent by hand' };
const ST_TONE = { SENT: 'good', FAILED: 'bad', SKIPPED: 'neutral' } as const;

/** Reminder emails sent / failed / skipped, newest first. */
export function ReminderLogDialog({ projectId, open, onClose }: { projectId?: number; open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} title="Reminder log" onClose={onClose} width={860} footer={<button className="btn" onClick={onClose}>Close</button>}>
      {open && <ReminderLog projectId={projectId} />}
    </Modal>
  );
}

export function ReminderLog({ projectId }: { projectId?: number }) {
  const [status, setStatus] = useState(''); const [trigger, setTrigger] = useState(''); const [page, setPage] = useState(1);
  const q = useApi(() => p64.remindLog({ project: projectId, status, trigger, page }), [projectId, status, trigger, page]);
  return (
    <div className="stack-sm">
      <div className="pt-filters">
        <FilterSelect value={status} onChange={(v) => { setStatus(v); setPage(1); }} placeholder="Any result" options={[{ value: 'SENT', label: 'Sent' }, { value: 'FAILED', label: 'Failed' }, { value: 'SKIPPED', label: 'Skipped' }]} />
        <FilterSelect value={trigger} onChange={(v) => { setTrigger(v); setPage(1); }} placeholder="Any reason" options={Object.entries(TRIG).map(([value, label]) => ({ value, label }))} />
      </div>
      <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
        <DataTable rows={q.data ?? []} rowKey={(r) => r.id} emptyTitle="No reminders yet" emptyHint="Reminder emails appear here once they are sent."
          columns={[
            { header: 'When', render: (r) => <div>{fmtDate(r.run_date)}<div className="small muted">{fmtDateTime(r.created_at)}</div></div> },
            ...(projectId ? [] : [{ header: 'Project', render: (r: RemindLog) => r.project_name }]),
            { header: 'Payment', render: (r) => r.payment_title || '—', hideOnMobile: true },
            { header: 'Reason', render: (r) => TRIG[r.trigger] ?? pretty(r.trigger) },
            { header: 'Sent to', render: (r) => r.email || '—', hideOnMobile: true },
            { header: 'Result', render: (r) => <div><ToneBadge tone={ST_TONE[r.status] ?? 'neutral'}>{pretty(r.status)}</ToneBadge>{r.reason && <div className="small muted">{r.reason}</div>}</div> },
          ]} />
        <ServerPager pagination={q.raw.pagination as Pagination | undefined} page={page} onPage={setPage} noun="reminders" />
      </Async>
    </div>
  );
}

export const PlanIcon = CalendarRange;
export const LogIcon = History;
