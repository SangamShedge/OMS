import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Ban, Banknote, CalendarX, Check, CircleDollarSign, FileText, HandCoins, Landmark, ListOrdered, X } from 'lucide-react';
import { ApprovalSteps } from '../../components/ApprovalSteps';
import { StatusBadge } from '../../components/Badge';
import { DetailHero, Glance, GlanceRow, InfoSection } from '../../components/Detail';
import { DirectPayDialog } from '../../components/DirectPayDialog';
import { Async } from '../../components/EmptyState';
import { DateField, SelectField, TextField } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { BackLink, Banner, Card } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { usePayOptions } from '../../components/usePayOptions';
import { useAuth } from '../../core/auth';
import { fmtDate, fmtDateTime, fmtInr, localIso } from '../../core/format';
import { explain, fieldErrors } from '../../core/helpers';
import { decodeId } from '../../core/idcode';
import { useApi } from '../../core/useApi';
import type { ApiResult, FieldErrors } from '../../models/common';
import { CLOSED_REASON, LOAN_STATUS } from '../../models/loans';
import type { Installment, LoanDetail as Loan } from '../../models/loans';
import * as svc from '../../services/loans';
import './loans.css';

const today = () => localIso();

/** One loan / advance: approval, payout, repayment schedule and changes (skip, prepay, waive). */
export default function LoanDetail() {
  const { id: raw } = useParams();
  const id = decodeId(raw);
  const { can } = useAuth();
  const pay = usePayOptions();
  const d = useApi(() => (id ? svc.detail(id) : Promise.resolve({ ok: false, status: 404, message: 'Loan not found.', data: null, errors: {}, raw: {} } as ApiResult<Loan>)), [id]);
  const [dlg, setDlg] = useState<null | 'approve' | 'reject' | 'disburse' | 'direct' | 'prepay' | 'waive' | 'cancel'>(null);
  const [skip, setSkip] = useState<Installment | null>(null);
  const l = d.data;
  const manage = can('loan.manage');
  const done = () => { setDlg(null); setSkip(null); void d.reload(); };

  return <div className="page stack">
    <BackLink to="/payroll/loans">Loans and advances</BackLink>
    <Async loading={d.loading} error={d.error} hasData={!!l} onRetry={d.retry}>
      {l && <>
        <DetailHero icon={l.loan_type === 'ADVANCE' ? <HandCoins size={22} /> : <Landmark size={22} />} tone={l.status === 'CLOSED' ? 'green' : l.status === 'PENDING' ? 'amber' : 'violet'}
          title={`${fmtInr(l.amount)} ${l.loan_type === 'ADVANCE' ? 'salary advance' : 'loan'}`}
          subtitle={<>{l.employee.name} · {l.employee.employee_code} · {l.policy.name}</>}
          tags={<><span className="tag-code">{l.number ?? `#${l.id}`}</span><StatusBadge status={l.status} label={LOAN_STATUS[l.status]?.label ?? l.status_label} />
            {l.closed_reason && <span className="badge info">{CLOSED_REASON[l.closed_reason] ?? l.closed_reason}</span>}</>}
          actions={<div className="row-actions">
            {l.can_review && <>
              <button className="btn btn-primary" onClick={() => setDlg('approve')}><Check size={16} /> Approve</button>
              <button className="btn" onClick={() => setDlg('reject')}><X size={16} /> Reject</button>
            </>}
            {l.can_disburse && manage && <>
              {l.can_direct_pay && pay.direct('LOAN') && <button className="btn btn-primary" onClick={() => setDlg('direct')}><Banknote size={16} /> Pay directly</button>}
              <button className={`btn ${l.can_direct_pay && pay.direct('LOAN') ? '' : 'btn-primary'}`} onClick={() => setDlg('disburse')}><FileText size={16} /> Record manual payout</button>
            </>}
            {l.can_change && manage && <>
              <button className="btn" onClick={() => setDlg('prepay')}><CircleDollarSign size={16} /> Prepay</button>
              <button className="btn btn-ghost danger-text" onClick={() => setDlg('waive')}><Ban size={16} /> Waive</button>
            </>}
            {l.can_cancel && manage && <button className="btn btn-ghost danger-text" onClick={() => setDlg('cancel')}><X size={16} /> Cancel</button>}
          </div>}
          facts={[['Requested', `${fmtInr(l.amount_requested)} in ${l.installments_requested}`], ['Approved', `${fmtInr(l.amount)} in ${l.installments}`],
            ['Monthly', fmtInr(l.emi)], ['Interest', Number(l.interest_rate) > 0 ? `${l.interest_rate}% a year` : 'None'],
            ['Paid out', fmtDate(l.disbursed_on)], ['First recovery', fmtDate(l.first_due_on)]]} />

        {l.status === 'ACTIVE' && <GlanceRow>
          <Glance icon={<HandCoins size={18} />} tone="violet" label="Outstanding" value={fmtInr(l.outstanding)} />
          <Glance icon={<Check size={18} />} tone="green" label="Recovered" value={fmtInr(l.recovered)} />
          <Glance icon={<ListOrdered size={18} />} tone="blue" label="Instalments left" value={l.pending_installments} hint={`${fmtInr(l.emi)} each`} />
        </GlanceRow>}
        {l.perquisite_note && <Banner kind="info">{l.perquisite_note}</Banner>}
        {l.status === 'APPROVED' && <Banner kind="info">Approved. Pay it out to start recovery: one deduction is added to each payroll run from the first recovery month.</Banner>}

        <div className="two-col ln-cols">
          <InfoSection icon={<FileText size={16} />} title="Request" rows={[
            ['Reason', l.reason || '—', true],
            ['Decision note', l.review_note || '—'], ['Decided by', l.reviewed_by_name ? `${l.reviewed_by_name}, ${fmtDateTime(l.reviewed_at)}` : '—'],
            ['Payout', l.disbursement_mode ? `${l.disbursement_mode.replace('_', ' ').toLowerCase()}${l.disbursement_reference ? ` · ${l.disbursement_reference}` : ''}` : '—'],
            ['Paid out by', l.disbursed_by_name || '—'],
          ]}>
            {l.approval && <div style={{ marginTop: 14 }}><b className="small">Approval</b><ApprovalSteps approval={l.approval} /></div>}
          </InfoSection>
          {l.repayments.length > 0 ? <Card><h3>Extra repayments</h3>
            <div className="table-wrap"><table className="table"><thead><tr><th>Date</th><th>Kind</th><th>Amount</th><th>Reference</th></tr></thead>
              <tbody>{l.repayments.map((r) => <tr key={r.id} className={r.is_reversed ? 'muted' : ''}><td>{fmtDate(r.paid_on)}</td><td>{r.kind === 'FNF' ? 'Final settlement' : 'Prepayment'}{r.is_reversed ? ' (reversed)' : ''}</td><td>{fmtInr(r.amount)}</td><td>{r.reference || r.note || '—'}</td></tr>)}</tbody>
            </table></div></Card>
            : <Card className="ln-help"><h3>How recovery works</h3>
              <ul className="small">
                <li>Each month's instalment is deducted in that month's payroll run.</li>
                <li>If net pay is too low, the deduction waits for the next run.</li>
                <li>Skip moves one month to the end. Prepay reduces the rest. Waive writes it off.</li>
                <li>If the employee leaves, the balance is recovered in the full and final settlement.</li>
              </ul></Card>}
        </div>

        <Card flush>
          <div className="card-head"><h3>{l.schedule.length ? 'Repayment schedule' : 'Planned schedule'}</h3></div>
          {l.schedule.length > 0 ? <div className="table-wrap"><table className="table">
            <thead><tr><th>#</th><th>Month</th><th>Principal</th><th>Interest</th><th>Amount</th><th>Status</th><th /></tr></thead>
            <tbody>{l.schedule.map((i) => <tr key={i.id}>
              <td>{i.sequence}</td><td>{fmtDate(i.due_on)}</td><td>{fmtInr(i.principal)}</td><td>{fmtInr(i.interest)}</td><td><b>{fmtInr(i.amount)}</b></td>
              <td><StatusBadge status={i.status} label={i.status === 'PAID' ? `Recovered${i.paid_via === 'FNF' ? ' (F&F)' : ''}` : undefined} />{i.note && <div className="small muted">{i.note}</div>}</td>
              <td className="right">{i.status === 'PENDING' && l.can_change && manage && <button className="btn btn-sm btn-ghost" onClick={() => setSkip(i)}><CalendarX size={14} /> Skip</button>}</td>
            </tr>)}</tbody>
          </table></div> : l.preview?.schedule?.length ? <div className="table-wrap"><table className="table">
            <thead><tr><th>#</th><th>Principal</th><th>Interest</th><th>Amount</th></tr></thead>
            <tbody>{l.preview.schedule.map((r, n) => <tr key={n}><td>{r.sequence ?? n + 1}</td><td>{fmtInr(r.principal)}</td><td>{fmtInr(r.interest)}</td><td><b>{fmtInr(r.amount)}</b></td></tr>)}</tbody>
          </table></div> : <div className="muted small" style={{ padding: 16 }}>The schedule is made when the loan is paid out.</div>}
        </Card>

        {(dlg === 'approve' || dlg === 'reject') && <ReviewDialog loan={l} approve={dlg === 'approve'} onClose={() => setDlg(null)} onDone={done} />}
        {dlg === 'disburse' && <DisburseDialog loan={l} onClose={() => setDlg(null)} onDone={done} />}
        {dlg === 'direct' && <DirectPayDialog source="LOAN" targets={[{ id: l.id, name: l.employee.name, amount: l.amount }]} onClose={() => setDlg(null)} onPaid={done} />}
        {dlg === 'prepay' && <PrepayDialog loan={l} onClose={() => setDlg(null)} onDone={done} />}
        {(dlg === 'waive' || dlg === 'cancel') && <NoteDialog title={dlg === 'waive' ? 'Waive the rest of this loan' : 'Cancel this request'}
          intro={dlg === 'waive' ? `The outstanding ${fmtInr(l.outstanding)} is written off and payroll deductions stop.` : 'The request is closed and nothing is paid.'}
          confirm={dlg === 'waive' ? 'Waive' : 'Cancel request'} required={dlg === 'waive'}
          run={(note) => (dlg === 'waive' ? svc.waive(l.id, note) : svc.cancel(l.id, note))} onClose={() => setDlg(null)} onDone={done} />}
        {skip && <NoteDialog title={`Skip instalment ${skip.sequence}`} intro={`Nothing is deducted in ${fmtDate(skip.due_on)}. One instalment is added at the end instead.`}
          confirm="Skip this month" run={(note) => svc.skip(l.id, skip.id, note)} onClose={() => setSkip(null)} onDone={done} />}
      </>}
    </Async>
  </div>;

}

function ReviewDialog({ loan, approve, onClose, onDone }: { loan: Loan; approve: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [amount, setAmount] = useState(loan.amount);
  const [inst, setInst] = useState(String(loan.installments));
  const [note, setNote] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  async function go() {
    if (!approve && !note.trim()) { setErrs({ review_note: 'Say why it is rejected.' }); return; }
    setBusy(true);
    const r = await svc.review(loan.id, approve, note.trim(), approve ? { amount: amount !== loan.amount ? amount : undefined, installments: inst !== String(loan.installments) ? Number(inst) : undefined } : {});
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.err(explain(r)); return; }
    toast.result(r); onDone();
  }
  return <Modal open title={approve ? 'Approve request' : 'Reject request'} width={500} onClose={() => { if (!busy) onClose(); }}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Back</button><button className={`btn ${approve ? 'btn-primary' : 'btn-danger'}`} disabled={busy} onClick={() => void go()}>{busy ? 'Saving…' : approve ? 'Approve' : 'Reject'}</button></>}>
    <div className="stack">
      {approve && <div className="two-col">
        <TextField label="Amount" kind="decimal" value={amount} onChange={setAmount} error={errs.amount} hint="You can approve a lower amount." />
        <TextField label="Instalments" kind="digits" maxLength={3} value={inst} onChange={setInst} error={errs.installments} />
      </div>}
      <TextField label={approve ? 'Note (optional)' : 'Reason'} required={!approve} multiline rows={2} value={note} onChange={setNote} error={errs.review_note} />
      {errs.non_field_errors && <Banner kind="error">{errs.non_field_errors}</Banner>}
    </div>
  </Modal>;
}

function DisburseDialog({ loan, onClose, onDone }: { loan: Loan; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [paidOn, setPaidOn] = useState(today());
  const [mode, setMode] = useState('BANK_TRANSFER');
  const [ref, setRef] = useState('');
  const [first, setFirst] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    const r = await svc.disburse({ loan_id: loan.id, paid_on: paidOn, mode, reference: ref.trim(), first_due_on: first || undefined });
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.err(explain(r)); return; }
    toast.result(r); onDone();
  }
  return <Modal open title="Record manual payout" width={520} onClose={() => { if (!busy) onClose(); }}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Back</button><button className="btn btn-primary" disabled={busy} onClick={() => void go()}>{busy ? 'Saving…' : `Mark ${fmtInr(loan.amount)} paid`}</button></>}>
    <div className="stack">
      <span className="small muted">Use this when you paid the employee outside the app (bank, UPI, cash or cheque). Recovery starts after this.</span>
      <div className="two-col">
        <DateField label="Paid on" required value={paidOn} onChange={setPaidOn} error={errs.paid_on} />
        <SelectField label="Paid by" value={mode} onChange={setMode} options={svc.PAY_MODES} allowEmpty={false} error={errs.mode} />
      </div>
      <TextField label="Reference" value={ref} onChange={setRef} error={errs.reference} placeholder="UTR, cheque number…" />
      <DateField label="First recovery month (optional)" info="The payroll month in which the first instalment is deducted. Leave empty to start the month after the payout." value={first} onChange={setFirst} error={errs.first_due_on} hint="Empty = the month after the payout." />
      {errs.non_field_errors && <Banner kind="error">{errs.non_field_errors}</Banner>}
    </div>
  </Modal>;
}

function PrepayDialog({ loan, onClose, onDone }: { loan: Loan; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [amount, setAmount] = useState('');
  const [paidOn, setPaidOn] = useState(today());
  const [mode, setMode] = useState('BANK_TRANSFER');
  const [ref, setRef] = useState('');
  const [note, setNote] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  async function go() {
    if (!(Number(amount) > 0)) { setErrs({ amount: 'Enter the amount received.' }); return; }
    setBusy(true);
    const r = await svc.prepay({ loan_id: loan.id, amount, paid_on: paidOn, mode, reference: ref.trim(), note: note.trim() });
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.err(explain(r)); return; }
    toast.result(r); onDone();
  }
  return <Modal guard open title="Record a prepayment" width={520} onClose={() => { if (!busy) onClose(); }}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Back</button><button className="btn btn-primary" disabled={busy} onClick={() => void go()}>{busy ? 'Saving…' : 'Save prepayment'}</button></>}>
    <div className="stack">
      <span className="small muted">Money the employee paid back directly. Outstanding now: <b>{fmtInr(loan.outstanding)}</b>. Paying all of it closes the loan; otherwise the rest is spread over the remaining instalments.</span>
      <div className="two-col">
        <TextField label="Amount" required kind="decimal" value={amount} onChange={setAmount} error={errs.amount} right={<button type="button" className="btn btn-sm btn-ghost ln-full" onClick={() => setAmount(loan.outstanding)}>All</button>} />
        <DateField label="Received on" required value={paidOn} onChange={setPaidOn} error={errs.paid_on} />
      </div>
      <div className="two-col">
        <SelectField label="Received by" info="How the employee paid the money back (bank transfer, UPI, cash or cheque). Only recorded for reference." value={mode} onChange={setMode} options={svc.PAY_MODES} allowEmpty={false} />
        <TextField label="Reference" value={ref} onChange={setRef} error={errs.reference} />
      </div>
      <TextField label="Note" value={note} onChange={setNote} />
      {errs.non_field_errors && <Banner kind="error">{errs.non_field_errors}</Banner>}
    </div>
  </Modal>;
}

function NoteDialog({ title, intro, confirm, required = false, run, onClose, onDone }: {
  title: string; intro: string; confirm: string; required?: boolean; run: (note: string) => Promise<ApiResult<unknown>>; onClose: () => void; onDone: () => void;
}) {
  const toast = useToast();
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function go() {
    if (required && !note.trim()) { setErr('Add a note.'); return; }
    setBusy(true);
    const r = await run(note.trim());
    setBusy(false);
    if (!r.ok) { setErr(explain(r)); return; }
    toast.result(r); onDone();
  }
  return <Modal open title={title} width={480} onClose={() => { if (!busy) onClose(); }}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Back</button><button className="btn btn-danger" disabled={busy} onClick={() => void go()}>{busy ? 'Saving…' : confirm}</button></>}>
    <div className="stack">
      <span className="small muted">{intro}</span>
      <TextField label={required ? 'Note' : 'Note (optional)'} required={required} multiline rows={2} value={note} onChange={setNote} error={err} />
    </div>
  </Modal>;
}
