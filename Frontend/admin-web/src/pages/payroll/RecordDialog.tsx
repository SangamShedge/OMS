import { AttendanceAdjustments } from './AttendanceAdjustments';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { Banner } from '../../components/Page';
import { TextField } from '../../components/Field';
import { InfoTip } from '../../components/InfoTip';
import { StatusBadge, ToneBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import { fmtDate, fmtInr, num } from '../../core/format';
import type { FieldErrors } from '../../models/common';
import type { PayrollRecord } from '../../models/payroll';
import * as svc from '../../services/payroll';
import { hintFor } from './payrollLabels';
import { usePayslip } from './usePayslip';
import './payroll.css';

/**
 * One payslip: why it was flagged, the attendance counted, every earning and deduction, and (while the run is
 * still open) TDS / other deductions / review note, accept and recalculate. After finalization it is read-only
 * and shows the payments made.
 */
export function RecordDialog({ record, runStatus, canEdit, onClose, onChanged }: {
  record: PayrollRecord | null; runStatus: string; canEdit: boolean; onClose: () => void; onChanged: () => void;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const { download, busyId } = usePayslip();
  const [tds, setTds] = useState(''); const [other, setOther] = useState(''); const [note, setNote] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const [cur, setCur] = useState<PayrollRecord | null>(null);
  useEffect(() => { setCur(record); if (record) { setTds(String(num(record.tds))); setOther(String(num(record.other_deductions))); setNote(record.review_notes ?? ''); setErrs({}); } }, [record]);
  const r = cur;
  const finalized = runStatus === 'FINALIZED';
  const editable = canEdit && !!r && !finalized && r.generation_status === 'GENERATED' && num(r.paid_amount) === 0;
  const pays = useApi(() => (r && finalized ? svc.paymentList({ payroll_record_id: r.id }) : Promise.resolve({ ok: true, status: 200, message: '', data: [], errors: {}, raw: {} })), [r?.id, finalized]);

  if (!r) return <Modal open={false} title="" onClose={onClose}><span /></Modal>;
  const reasons = Array.from(new Set([...(r.breakdown?.warnings ?? []), ...(r.generation_notes ? [r.generation_notes] : [])]));
  const apply = (res: { ok: boolean; message: string; data: PayrollRecord | null }) => { if (res.ok && res.data) { setCur(res.data); onChanged(); } };

  async function save() {
    if (!r) return;
    const e: FieldErrors = {};
    if (tds.trim() === '' || !(num(tds) >= 0)) e.tds = 'Enter 0 or more.';
    if (other.trim() === '' || !(num(other) >= 0)) e.other_deductions = 'Enter 0 or more.';
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    const body: { payroll_record_id: number; tds?: string; other_deductions?: string } = { payroll_record_id: r.id };
    if (num(tds) !== num(r.tds)) body.tds = tds;
    if (num(other) !== num(r.other_deductions)) body.other_deductions = other;
    if (Object.keys(body).length === 1) { setBusy(false); toast.ok('Nothing to save: no values were changed.'); return; }
    const res = await svc.recordUpdate(body);
    setBusy(false); toast.result(res); apply(res); if (!res.ok) setErrs(fieldErrors(res));
  }
  async function accept() {
    if (!r) return;
    if (!note.trim()) { setErrs({ review_notes: 'Write a short note saying why this payslip is correct as it is.' }); return; }
    setBusy(true);
    const res = await svc.recordUpdate({ payroll_record_id: r.id, review_notes: note.trim() });
    setBusy(false); toast.result(res); apply(res); if (!res.ok) setErrs(fieldErrors(res));
  }
  async function recompute() {
    if (!r) return;
    if (!(await confirm({ title: 'Recalculate this payslip', message: 'The payslip is rebuilt from the latest attendance, leave and salary. Your TDS, other deductions and review note are kept. If something is still unusual, the payslip will be flagged again and you will need to accept it again.', confirmText: 'Recalculate' }))) return;
    setBusy(true);
    const res = await svc.recordUpdate({ payroll_record_id: r.id, recompute: true });
    setBusy(false); toast.result(res); apply(res);
  }

  const lines = (t: string) => r.line_items.filter((l) => l.component_type === t);
  const days: [string, string][] = [['Present', r.present_days], ['Half days', r.half_days], ['Absent (payroll)', r.absent_days], ['Paid leave', r.paid_leave_days], ['Unpaid leave', r.unpaid_leave_days], ['Holidays', r.holiday_days], ['Weekly offs', r.weekly_off_days], ['Recorded OT (hrs)', r.overtime_hours], ...((r.late_minutes ?? 0) > 0 ? [['Recorded late (min)', String(r.late_minutes)] as [string, string]] : [])];

  return (
    <Modal open={!!record} title={`${r.employee_name} · ${r.payroll_month || ''}`} onClose={onClose} width={760}
      footer={<>
        {finalized && r.generation_status === 'GENERATED' && <button className="btn" disabled={busyId === r.id} onClick={() => void download(r.id)}><Download size={16} /> Payslip PDF</button>}
        <button className="btn" onClick={onClose}>Close</button>
      </>}>
      <div className="stack-sm">
        <div className="row-actions">
          <ToneBadge tone="neutral">{r.employee_code}</ToneBadge>
          {r.generation_status !== 'GENERATED' ? <StatusBadge status={r.generation_status} /> : r.requires_review ? <ToneBadge tone="pending">Needs review</ToneBadge> : <ToneBadge tone="good">Reviewed</ToneBadge>}
          {finalized && r.generation_status === 'GENERATED' && <StatusBadge status={r.payment_status} />}
        </div>

        {(r.requires_review || r.generation_status !== 'GENERATED') && reasons.length > 0 && (
          <Banner kind={r.generation_status === 'ERROR' ? 'error' : 'warn'}>
            <b>{r.generation_status === 'GENERATED' ? 'Why this payslip needs review' : r.generation_status === 'ERROR' ? 'Why this payslip could not be calculated' : 'Why this employee was skipped'}</b>
            <ul className="issue-ul">{reasons.map((w) => { const h = hintFor(w); return <li key={w}>{w}{h && <div className="small">→ {h.text} {h.to && <Link to={h.to}>{h.toLabel}</Link>}</div>}</li>; })}</ul>
          </Banner>
        )}
        {r.review_notes && !r.requires_review && r.generation_status === 'GENERATED' && <div className="small muted">Review note: {r.review_notes}</div>}

        {r.generation_status === 'GENERATED' && <>
          <div className="day-chips">{days.map(([k, v]) => <span key={k}><span className="muted small">{k}</span><b>{num(v)}</b></span>)}</div>
          <AttendanceAdjustments breakdown={r.breakdown} />
          <table className="mini-table full">
            <thead><tr><th>Line</th><th>Amount</th></tr></thead>
            <tbody>
              {lines('EARNING').map((l, i) => <tr key={`e${i}`}><td>{l.component_name}{l.component_code === 'ARREARS' && <span className="muted small"> (backdated salary change)</span>}{l.component_code === 'OFF_DAY_PAY' && <OffDayDetail d={l.calculation_details} />}</td><td>{fmtInr(l.amount)}</td></tr>)}
              {lines('LOP').map((l, i) => <tr key={`l${i}`} className="neg"><td>{l.component_name} <InfoTip>Pay cut for absent, half and unpaid days.</InfoTip></td><td>− {fmtInr(l.amount)}</td></tr>)}
              {lines('DEDUCTION').map((l, i) => <tr key={`d${i}`} className="neg"><td>{l.component_name}{(l.calculation_details as { source?: string } | undefined)?.source === 'manual' ? <span className="muted small"> (entered by you)</span> : ''}{l.calculation_details?.explanation && <div className="muted small">{l.calculation_details.explanation}</div>}</td><td>− {fmtInr(l.amount)}</td></tr>)}
            </tbody>
            <tfoot><tr><td>Net pay</td><td>{fmtInr(r.net)}</td></tr></tfoot>
          </table>
          <div className="small muted">Gross {fmtInr(r.gross_earnings)} · deductions {fmtInr(r.total_deductions)} · one day's pay {fmtInr(r.per_day_rate)}{num(r.pf_employer) + num(r.esi_employer) + num(r.lwf_employer) > 0 ? ` · employer costs ${fmtInr(num(r.pf_employer) + num(r.esi_employer) + num(r.lwf_employer))}` : ''}</div>
        </>}

        {editable && (
          <div className="edit-box">
            <b>Adjust this payslip <InfoTip>TDS and other deductions are not calculated automatically. Enter what should be cut for this month. They are kept if you recalculate or regenerate.</InfoTip></b>
            <div className="two-col">
              <TextField label="TDS (income tax)" kind="decimal" value={tds} onChange={setTds} error={errs.tds} left={<span>₹</span>} />
              <TextField label="Other deductions" kind="decimal" value={other} onChange={setOther} error={errs.other_deductions} left={<span>₹</span>} hint="Advance recovery, fines, etc." />
            </div>
            <TextField label={r.requires_review ? 'Review note (needed to accept)' : 'Review note'} value={note} onChange={setNote} multiline rows={2} error={errs.review_notes}
              placeholder={r.requires_review ? 'e.g. Checked with manager: 2 days were on a client visit' : ''} disabled={!r.requires_review}
              hint={r.requires_review ? 'Accepting clears the "needs review" flag so the run can be finalized.' : 'Notes are only needed to accept a flagged payslip.'} />
            <div className="row-actions">
              <button className="btn btn-primary" disabled={busy} onClick={save}><Save size={16} /> Save TDS / deductions</button>
              {r.requires_review && <button className="btn" disabled={busy} onClick={accept}><ShieldCheck size={16} /> Accept payslip as it is</button>}
              <button className="btn" disabled={busy} onClick={recompute}><RefreshCw size={16} /> Recalculate</button>
            </div>
          </div>
        )}
        {!editable && !finalized && r.generation_status === 'GENERATED' && <div className="small muted">{canEdit ? 'This payslip cannot be edited because a payment exists.' : 'You can view this payslip but not change it.'}</div>}

        {finalized && r.generation_status === 'GENERATED' && (
          <div>
            <b>Payments</b>
            <div className="small muted">Paid {fmtInr(r.paid_amount)} of {fmtInr(r.net)} · remaining {fmtInr(r.remaining)}</div>
            {(pays.data ?? []).length === 0 ? <div className="small muted" style={{ marginTop: 6 }}>No payment recorded yet.</div> :
              <table className="mini-table full" style={{ marginTop: 6 }}><thead><tr><th>Date</th><th>Mode</th><th>Amount</th></tr></thead>
                <tbody>{(pays.data ?? []).map((p) => <tr key={p.id}><td>{fmtDate(p.payment_date)}{p.transaction_reference ? ` · ${p.transaction_reference}` : ''}</td><td>{p.payment_mode.replace('_', ' ').toLowerCase()}</td><td>{fmtInr(p.amount)}</td></tr>)}</tbody></table>}
          </div>
        )}
      </div>
    </Modal>
  );
}

interface OffDay { days?: { date: string; day_type: string; days: string | number; multiplier: string | number; amount: string | number }[]; skipped_for_comp_off?: { date: string; comp_off?: string }[]; per_day_rate?: string | number; explanation?: string }
/** Extra pay for work on a weekly off / paid holiday (payslip line OFF_DAY_PAY): which days, at what rate. */
function OffDayDetail({ d }: { d?: Record<string, unknown> }) {
  const x = (d ?? {}) as OffDay;
  const days = x.days ?? [];
  const skipped = x.skipped_for_comp_off ?? [];
  if (!days.length && !skipped.length && !x.explanation) return null;
  const type = (t: string) => (t === 'HOLIDAY' ? 'Paid holiday' : 'Weekly off');
  return (
    <div className="off-detail small muted">
      {x.explanation && <div>{x.explanation}</div>}
      {days.length > 0 && <ul>{days.map((r) => <li key={r.date}>{fmtDate(r.date)} · {type(r.day_type)} · {num(String(r.days))} day × {num(String(r.multiplier))} = {fmtInr(String(r.amount))}</li>)}</ul>}
      {skipped.length > 0 && <div>Not paid, taken as comp-off: {skipped.map((r) => fmtDate(r.date)).join(', ')}</div>}
    </div>
  );
}
