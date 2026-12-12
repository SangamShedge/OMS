import { EmployeeChoiceChecklist } from '../../components/EmployeePicker';
import { UpiQr } from '../../components/UpiQr';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Modal } from '../../components/Modal';
import { Banner } from '../../components/Page';
import { DateField, SelectField, TextField } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { explain, fieldErrors } from '../../core/helpers';
import { apiDate, fmtInr, num } from '../../core/format';
import type { FieldErrors } from '../../models/common';
import { PAY_MODES } from '../../models/payroll';
import type { PayMode, PayrollRecord } from '../../models/payroll';
import * as svc from '../../services/payroll';
import { hintFor } from './payrollLabels';
import './payroll.css';

const MODE_INFO = 'Bank transfer, UPI and cheque need the employee\'s bank account number and IFSC in their profile; otherwise the payment is refused. Cash has no such requirement.';

/** Record a payment you already made against one finalized payslip. Part payments are allowed. */
export function PayDialog({ record, onClose, onDone }: { record: PayrollRecord | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [amount, setAmount] = useState(''); const [date, setDate] = useState(apiDate(new Date())); const [mode, setMode] = useState<PayMode>('BANK_TRANSFER');
  const [ref, setRef] = useState(''); const [notes, setNotes] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false); const [fail, setFail] = useState<string | null>(null);
  const [seen, setSeen] = useState<PayrollRecord | null>(null);
  if (record !== seen) { setSeen(record); if (record) { setAmount(String(num(record.remaining))); setDate(apiDate(new Date())); setMode('BANK_TRANSFER'); setRef(''); setNotes(''); setErrs({}); setFail(null); } }
  const remaining = num(record?.remaining);

  async function save() {
    if (!record) return;
    const e: FieldErrors = {};
    if (!(num(amount) > 0)) e.amount = 'Enter an amount above 0.';
    else if (num(amount) > remaining + 0.001) e.amount = `The amount cannot be more than the remaining ${fmtInr(remaining)}.`;
    if (!date) e.payment_date = 'Choose the payment date.';
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true); setFail(null);
    const r = await svc.paymentRecord({ payroll_record_id: record.id, amount, payment_date: date, payment_mode: mode, transaction_reference: ref.trim() || null, notes: notes.trim() || null });
    setBusy(false);
    if (r.ok) { toast.result(r); onDone(); } else { setFail(explain(r)); setErrs(fieldErrors(r)); }
  }
  const h = fail ? hintFor(fail) : null;
  return (
    <Modal open={!!record} title="Manual Pay" onClose={onClose} width={520}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Record payment'}</button></>}>
      {record && <div className="stack-sm">
        <div className="who-line"><b>{record.employee_name}</b> <span className="muted small">{record.employee_code} · {record.payroll_month}</span>
          <div className="small">Net {fmtInr(record.net)} · paid {fmtInr(record.paid_amount)} · <b>remaining {fmtInr(record.remaining)}</b></div></div>
        <Banner kind="info">This only <b>records</b> a payment you have already made outside the system. It does not move money. The employee is notified.</Banner>
        {fail && <Banner kind="error">{fail}{h && <div className="small">What to do: {h.text} {h.to && <Link to={h.to}>{h.toLabel}</Link>}</div>}</Banner>}
        <TextField label="Amount paid" kind="decimal" value={amount} onChange={setAmount} error={errs.amount} required left={<span>₹</span>} hint="Less than the remaining amount records a part payment." />
        <div className="two-col">
          <DateField label="Payment date" value={date} onChange={setDate} required error={errs.payment_date} />
          <SelectField label="Paid by" allowEmpty={false} value={mode} onChange={(v) => setMode(v as PayMode)} options={PAY_MODES} error={errs.payment_mode} info={MODE_INFO} />
        </div>
        <TextField label="Transaction reference" value={ref} onChange={setRef} placeholder="UTR / cheque number" error={errs.transaction_reference} />
        {record.upi_link && mode === 'UPI' && <div><UpiQr link={record.upi_link} caption={`Scan to pay the remaining ${fmtInr(record.remaining)}`} />{Number(amount) !== Number(record.remaining) && <div className="hint">The code is for the full remaining amount. Change the amount in your UPI app for a part payment.</div>}</div>}
        <TextField label="Notes" value={notes} onChange={setNotes} error={errs.notes} />
      </div>}
    </Modal>
  );
}

/** Pay every unpaid payslip of a run at its full remaining amount (or only the ticked ones). */
export function BulkPayDialog({ open, runId, records, onClose, onDone }: { open: boolean; runId: number; records: PayrollRecord[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const unpaid = useMemo(() => records.filter((r) => r.generation_status === 'GENERATED' && r.payment_status !== 'PAID' && num(r.remaining) > 0), [records]);
  const [picked, setPicked] = useState<number[]>([]);
  const [date, setDate] = useState(apiDate(new Date())); const [mode, setMode] = useState<PayMode>('BANK_TRANSFER'); const [ref, setRef] = useState(''); const [notes, setNotes] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [result, setResult] = useState<{ done: number; errors: { employee_id: number; employee_code?: string; message: string }[] } | null>(null);
  const [was, setWas] = useState(false);
  if (open !== was) { setWas(open); if (open) { setPicked(unpaid.map((r) => r.employee)); setDate(apiDate(new Date())); setMode('BANK_TRANSFER'); setRef(''); setNotes(''); setErrs({}); setResult(null); setFailure(''); } }
  const total = unpaid.filter((r) => picked.includes(r.employee)).reduce((n, r) => n + num(r.remaining), 0);
  const nameOf = (id: number) => records.find((r) => r.employee === id)?.employee_name ?? `Employee ${id}`;

  async function save() {
    const e: FieldErrors = {};
    if (picked.length === 0) e.employee_ids = 'Select at least one employee.';
    if (!date) e.payment_date = 'Choose the payment date.';
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true); setFailure('');
    const r = await svc.paymentBulk({ payroll_run_id: runId, payment_date: date, payment_mode: mode, transaction_reference: ref.trim() || null, notes: notes.trim() || null, employee_ids: picked });
    setBusy(false);
    if (!r.ok || !r.data) { setFailure(explain(r)); setErrs(fieldErrors(r)); return; }
    setResult({ done: r.data.payments_recorded, errors: r.data.errors });
    toast.result(r);
    onDone();
  }

  if (result) return (
    <Modal open={open} title="Payments recorded" onClose={onClose} width={520} footer={<button className="btn btn-primary" onClick={onClose}>Done</button>}>
      <div className="stack-sm">
        <Banner kind={result.errors.length ? 'warn' : 'success'}><b>{result.done} payment(s) recorded.</b>{result.errors.length > 0 && ` ${result.errors.length} could not be recorded:`}</Banner>
        {result.errors.length > 0 && <ul className="issue-list">{result.errors.map((e) => { const h = hintFor(e.message); return <li key={e.employee_id}><b>{nameOf(e.employee_id)}</b><div className="err-text">{e.message}</div>{h && <div className="small">What to do: {h.text} {h.to && <Link to={h.to}>{h.toLabel}</Link>}</div>}</li>; })}</ul>}
      </div>
    </Modal>
  );

  return (
    <Modal open={open} title="Bulk Manual Pay" onClose={onClose} width={640}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy || picked.length === 0} onClick={save}>{busy ? 'Saving…' : `Record ${picked.length} payment(s) · ${fmtInr(total)}`}</button></>}>
      <div className="stack-sm">
        <Banner kind="info">Each ticked employee is recorded as paid the full remaining amount. This only <b>records</b> payments you have already made; employees are notified. For part payments use <b>Record payment</b> on a single payslip. If one employee fails (for example no bank details) the others are still recorded and the failures are listed.</Banner>
        {failure && <Banner kind="error">{failure}</Banner>}
        <EmployeeChoiceChecklist value={picked} onChange={setPicked} error={errs.employee_ids}
          items={unpaid.map((record) => ({
            id: record.employee, full_name: record.employee_name, employee_code: record.employee_code,
            detail: fmtInr(record.remaining),
          }))} />
        <div className="two-col">
          <DateField label="Payment date" value={date} onChange={setDate} required error={errs.payment_date} />
          <SelectField label="Paid by" allowEmpty={false} value={mode} onChange={(v) => setMode(v as PayMode)} options={PAY_MODES} info={MODE_INFO} />
        </div>
        <TextField label="Reference for all" value={ref} onChange={setRef} placeholder="e.g. bulk UTR / batch number" />
        <TextField label="Notes" value={notes} onChange={setNotes} />
      </div>
    </Modal>
  );
}
