import { ChoiceButtons } from './ChoiceButtons';
import { useEffect, useState } from 'react';
import { Download, FilePlus2, Mail, Plus, Repeat, ShieldCheck, XCircle } from 'lucide-react';
import { Card, Banner } from '../../components/Page';
import { StatusBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { Guide } from '../../components/Guide';
import { TextField, SelectField, DateField, Toggle } from '../../components/Field';
import { useRefs } from '../../components/useRefs';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useApi } from '../../core/useApi';
import { explain, fieldErrors } from '../../core/helpers';
import { downloadBlob } from '../../core/xlsx';
import { apiDate, fmtDate, fmtDateTime, fmtInr, fmtLpa, num } from '../../core/format';
import * as svc from '../../services/recruitment';
import * as pay from '../../services/payroll';
import type { ApiResult, FieldErrors } from '../../models/common';
import type { ApplicantDetail, Check, CheckStatus, Offer } from '../../models/recruitment';
import { CHECK_HINT, pretty } from './recruitLabels';

export type Apply = (r: ApiResult<ApplicantDetail>, quiet?: boolean) => ApplicantDetail | null;
const CHECK_OPTS: { value: CheckStatus; label: string }[] = [{ value: 'PENDING', label: 'Pending' }, { value: 'DONE', label: 'Done' }, { value: 'WAIVED', label: 'Waived' }, { value: 'REJECTED', label: 'Rejected' }];

/** Checklist rows. System rows (offer, acceptance) tick themselves; the rest are set by hand. */
export function Checklist({ checks, canEdit, onSet, extra }: { checks: Check[]; canEdit: boolean; onSet: (key: string, status: CheckStatus) => void; extra?: React.ReactNode }) {
  return (
    <div>
      {checks.map((c) => (
        <div className="check-row" key={c.key}>
          <div className="lbl"><b>{c.label}</b><span className="small muted">{CHECK_HINT[c.key] ?? c.note ?? ''}{c.is_system ? ' (automatic)' : ''}</span></div>
          {c.is_system || !canEdit
            ? <StatusBadge status={c.status} />
            : <ChoiceButtons inline label={`${c.label} status`} value={c.status}
                options={CHECK_OPTS} onChange={(status) => onSet(c.key, status)} />}
        </div>
      ))}
      {extra}
    </div>
  );
}

/** The snapshot of the offer's salary breakup as it was when the offer was created (never recalculated here). */
export function BreakupTable({ offer }: { offer: Offer }) {
  const b = offer.breakup;
  if (!b) return null;
  return (
    <table className="mini-table">
      <thead><tr><th>Earning</th><th>Monthly</th><th>Yearly</th></tr></thead>
      <tbody>{b.earnings.map((e) => <tr key={e.code}><td>{e.name}</td><td>{fmtInr(e.monthly)}</td><td>{fmtInr(e.annual)}</td></tr>)}</tbody>
      <tfoot>
        <tr><td>Gross</td><td>{fmtInr(b.monthly_gross)}</td><td>{fmtInr(b.annual_gross)}</td></tr>
        {num(b.employer_contributions?.total) > 0 && <tr><td>Employer contributions</td><td>{fmtInr(b.employer_contributions.total)}</td><td>{fmtInr(num(b.employer_contributions.total) * 12)}</td></tr>}
        <tr><td>CTC</td><td>{fmtInr(b.monthly_ctc)}</td><td>{fmtInr(b.annual_ctc)} ({fmtLpa(b.annual_ctc)})</td></tr>
      </tfoot>
    </table>
  );
}

function OfferDialog({ open, d, base, onClose, onDone }: { open: boolean; d: ApplicantDetail; base: Offer | null; onClose: () => void; onDone: Apply }) {
  const refs = useRefs();
  const structs = useApi(() => pay.structureList(true), []);
  const [f, setF] = useState<Record<string, string>>({});
  const [mode, setMode] = useState<'annual_ctc' | 'monthly_gross'>('annual_ctc');
  const [errs, setErrs] = useState<FieldErrors>({}); const [top, setTop] = useState(''); const [busy, setBusy] = useState(false);
  const a = d.applicant;
  useEffect(() => {
    if (!open) return;
    setErrs({}); setTop('');
    setMode(base && !base.annual_ctc && base.monthly_gross ? 'monthly_gross' : 'annual_ctc');
    setF({
      salary_structure_id: base?.salary_structure ? String(base.salary_structure.id) : '',
      amount: base?.annual_ctc ?? base?.monthly_gross ?? '', joining_date: base?.joining_date ?? a.joining_date ?? '',
      probation_months: base?.probation_months != null ? String(base.probation_months) : '', notice_period_days: base?.notice_period_days != null ? String(base.notice_period_days) : '',
      valid_until: base?.valid_until ?? '', notes: base?.notes ?? '',
      designation_id: String(base?.designation?.id ?? a.designation?.id ?? ''), department_id: String(base?.department?.id ?? a.department?.id ?? ''), branch_id: String(base?.branch?.id ?? a.branch?.id ?? ''),
    });
  }, [open, base, a]);
  const set = (k: string) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  async function save() {
    const e: FieldErrors = {};
    if (!f.salary_structure_id) e.salary_structure_id = 'Choose a salary structure.';
    if (!f.amount || num(f.amount) <= 0) e.amount = mode === 'annual_ctc' ? 'Enter the yearly CTC.' : 'Enter the monthly gross.';
    if (!f.joining_date) e.joining_date = 'Choose the joining date.';
    setErrs(e); setTop('');
    if (Object.keys(e).length) return;
    const offer: Record<string, unknown> = { salary_structure_id: Number(f.salary_structure_id), joining_date: f.joining_date, [mode]: f.amount };
    (['designation_id', 'department_id', 'branch_id'] as const).forEach((k) => { if (f[k]) offer[k] = Number(f[k]); });
    if (f.probation_months) offer.probation_months = Number(f.probation_months);
    if (f.notice_period_days) offer.notice_period_days = Number(f.notice_period_days);
    if (f.valid_until) offer.valid_until = f.valid_until;
    if (f.notes.trim()) offer.notes = f.notes.trim();
    setBusy(true);
    const r = await svc.applicantVerification(a.id, { offer });
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); setTop(explain(r)); return; }
    onDone(r); onClose();
  }
  const noStructPerm = structs.error && !structs.loading;
  return (
    <Modal guard open={open} title={base ? `Revise offer (new version ${base.version + 1})` : 'Create offer'} onClose={onClose} width={680}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : base ? 'Create new version' : 'Create offer'}</button></>}>
      <div className="stack-sm">
        {base && <Banner kind="info">An offer cannot be edited. This creates version {base.version + 1} and marks version {base.version} as superseded.</Banner>}
        {noStructPerm && <Banner kind="warn">Salary structures could not be loaded ({structs.error}). Choosing a structure needs the “Salary structures” permission (salary.assign or payroll.generate).</Banner>}
        {top && <Banner kind="error">{top}</Banner>}
        <div className="form-2">
          <SelectField label="Salary structure" required value={f.salary_structure_id ?? ''} onChange={set('salary_structure_id')} error={errs.salary_structure_id}
            options={(structs.data ?? []).map((s) => ({ value: String(s.id), label: s.name }))} info="The template of salary components (Basic, HRA…) the package is split into." />
          <DateField label="Joining date" required value={f.joining_date ?? ''} onChange={set('joining_date')} error={errs.joining_date} min={apiDate(new Date())}
            info="Salary starts on the payroll cycle start that contains this date. Days before the joining date are unpaid automatically." />
        </div>
        <div className="seg" role="group" aria-label="Package type">
          <button type="button" className={mode === 'annual_ctc' ? 'active' : ''} onClick={() => setMode('annual_ctc')}>Yearly CTC</button>
          <button type="button" className={mode === 'monthly_gross' ? 'active' : ''} onClick={() => setMode('monthly_gross')}>Monthly gross</button>
        </div>
        <TextField label={mode === 'annual_ctc' ? 'Yearly CTC (₹)' : 'Monthly gross (₹)'} required kind="decimal" value={f.amount ?? ''} onChange={set('amount')} error={errs[mode] ?? errs.amount}
          hint={mode === 'annual_ctc' && num(f.amount) > 0 ? fmtLpa(f.amount) : 'The other figure is worked out by the server when you save.'} />
        <div className="form-3">
          <TextField label="Probation (months)" kind="digits" maxLength={2} value={f.probation_months ?? ''} onChange={set('probation_months')} error={errs.probation_months} />
          <TextField label="Notice period (days)" kind="digits" maxLength={3} value={f.notice_period_days ?? ''} onChange={set('notice_period_days')} error={errs.notice_period_days} />
          <DateField label="Respond by" value={f.valid_until ?? ''} onChange={set('valid_until')} error={errs.valid_until} min={apiDate(new Date())} info="Last day the candidate can accept or decline from the email link." />
        </div>
        <div className="form-3">
          <SelectField label="Designation" value={f.designation_id ?? ''} onChange={set('designation_id')} options={refs.designations} />
          <SelectField label="Department" value={f.department_id ?? ''} onChange={set('department_id')} options={refs.departments} />
          <SelectField label="Branch" value={f.branch_id ?? ''} onChange={set('branch_id')} options={refs.branches} />
        </div>
        <TextField label="Notes (printed on the letter)" multiline rows={2} value={f.notes ?? ''} onChange={set('notes')} />
      </div>
    </Modal>
  );
}

function SendDialog({ offer, resend, applicantId, onClose, onDone }: { offer: Offer | null; resend: boolean; applicantId: number; onClose: () => void; onDone: Apply }) {
  const [msg, setMsg] = useState(''); const [mail, setMail] = useState(true); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [was, setWas] = useState(false);
  if (!!offer !== was) { setWas(!!offer); if (offer) { setMsg(''); setMail(true); setErr(''); } }
  async function go() {
    setBusy(true); setErr('');
    const r = await svc.applicantVerification(applicantId, { offer_action: 'SEND', send_email: mail, ...(msg.trim() ? { email_message: msg.trim() } : {}) });
    setBusy(false);
    if (!r.ok) { setErr(explain(r)); return; }
    onDone(r); onClose();
  }
  return (
    <Modal guard open={!!offer} title={resend ? 'Resend offer email' : 'Send offer'} onClose={onClose} width={520}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={go}>{busy ? 'Sending…' : mail ? 'Send email' : 'Mark as sent'}</button></>}>
      <div className="stack-sm">
        <Toggle label="Email the candidate" checked={mail} onChange={setMail} info="The email has the offer letter (PDF) attached and a link where the candidate accepts or declines. Switch off to only mark it as sent (for example if you handed it over in person)." />
        {mail && <TextField label="Message in the email" multiline rows={4} value={msg} onChange={setMsg} placeholder="Optional. Shown above the offer details." />}
        {resend && <Banner kind="info">The same link is sent again. Each mail is recorded.</Banner>}
        {err && <Banner kind="error">{err}</Banner>}
      </div>
    </Modal>
  );
}

function AnswerDialog({ target, applicantId, onClose, onDone }: { target: 'ACCEPT' | 'DECLINE' | null; applicantId: number; onClose: () => void; onDone: Apply }) {
  const [note, setNote] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [was, setWas] = useState(false);
  if (!!target !== was) { setWas(!!target); if (target) { setNote(''); setErr(''); } }
  async function go() {
    setBusy(true); setErr('');
    const r = await svc.applicantVerification(applicantId, { offer_action: target, ...(note.trim() ? { offer_note: note.trim() } : {}) });
    setBusy(false);
    if (!r.ok) { setErr(explain(r)); return; }
    onDone(r); onClose();
  }
  return (
    <Modal open={!!target} title={target === 'ACCEPT' ? 'Record: candidate accepted' : 'Record: candidate declined'} onClose={onClose} width={500}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className={`btn ${target === 'DECLINE' ? 'btn-danger' : 'btn-primary'}`} disabled={busy} onClick={go}>{busy ? 'Saving…' : target === 'ACCEPT' ? 'Record acceptance' : 'Record decline'}</button></>}>
      <div className="stack-sm">
        <Banner kind="warn">You are recording the candidate's answer for them. It is <b>final</b>: it cannot be changed afterwards (to change terms after a decline, create a new offer).</Banner>
        <TextField label="Note (optional)" multiline rows={3} value={note} onChange={setNote} placeholder="e.g. Accepted by phone on 24 Nov" />
        {err && <Banner kind="error">{err}</Banner>}
      </div>
    </Modal>
  );
}

export function VerificationTab({ d, apply, canVerify }: { d: ApplicantDetail; apply: Apply; canVerify: boolean }) {
  const toast = useToast(); const confirm = useConfirm();
  const [dlg, setDlg] = useState<{ base: Offer | null } | null>(null);
  const [send, setSend] = useState<{ offer: Offer; resend: boolean } | null>(null);
  const [answer, setAnswer] = useState<'ACCEPT' | 'DECLINE' | null>(null);
  const [newCheck, setNewCheck] = useState(false); const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const a = d.applicant, offer = d.current_offer;
  const inVerification = a.stage === 'VERIFICATION';
  const editable = canVerify && inVerification;
  const missing: string[] = [];
  if (offer?.status !== 'ACCEPTED') missing.push(offer ? `The offer is ${pretty(offer.status).toLowerCase()}, it must be accepted.` : 'No offer has been created.');
  d.verification_checks.filter((c) => c.status !== 'DONE' && c.status !== 'WAIVED' && !c.is_system).forEach((c) => missing.push(`${c.label} is ${pretty(c.status).toLowerCase()}.`));

  async function run(body: Record<string, unknown>, ok?: string) {
    setBusy(true);
    const r = await svc.applicantVerification(a.id, body);
    setBusy(false);
    apply(r, !!ok); if (r.ok && ok) toast.ok(ok);
    return r.ok;
  }
  async function revoke() {
    if (!(await confirm({ title: 'Revoke this offer', message: 'The candidate link stops working. You can create a new offer afterwards.', confirmText: 'Revoke offer', danger: true }))) return;
    await run({ offer_action: 'REVOKE' });
  }
  async function complete() {
    if (!(await confirm({ title: 'Complete verification', message: 'Moves the applicant to onboarding. The offer’s joining date, designation, department and branch are copied across.', confirmText: 'Complete verification' }))) return;
    await run({ complete: true });
  }
  async function letter() {
    const r = await svc.offerLetter(a.id, offer?.id);
    if (!r.ok || !r.data) { toast.err(r.ok ? 'The letter could not be downloaded.' : explain(r)); return; }
    downloadBlob(r.data.blob, r.data.filename);
  }
  async function addCheck() {
    const l = label.trim(); if (!l) return;
    const key = l.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
    if (await run({ checks: [{ key, label: l, status: 'PENDING' }] })) { setNewCheck(false); setLabel(''); }
  }

  if (a.stage === 'APPLICANT' || (a.stage === 'CLOSED' && !offer && d.verification_checks.length === 0)) {
    return <Card><Banner kind="info">Verification starts once the applicant is <b>Selected</b>. Use <b>Update status → Select for verification</b>.</Banner></Card>;
  }
  const history = d.offers.filter((o) => o.id !== offer?.id);
  const canCreate = editable && (!offer || ['DECLINED', 'REVOKED'].includes(offer.status));

  return (
    <div className="stack">
      {!inVerification && <Banner kind="info">Verification is {a.stage === 'CLOSED' ? 'closed' : 'finished'}. This page is read-only.</Banner>}
      <Card>
        <div className="row-between"><h3>Offer</h3>
          {offer && <button className="btn btn-sm" onClick={letter}><Download size={14} /> Download letter</button>}</div>
        {!offer ? (
          <div className="stack-sm"><p className="muted">No offer yet. The offer fixes the salary structure, package and joining date. It cannot be edited later; a change creates a new version.</p>
            {canCreate && <div><button className="btn btn-primary" onClick={() => setDlg({ base: null })}><FilePlus2 size={16} /> Create offer</button></div>}</div>
        ) : (
          <div className="offer-card">
            <div className="row-between"><div className="row-actions"><b>Version {offer.version}</b><StatusBadge status={offer.status} /></div>
              {offer.annual_ctc && <b className="big">{fmtLpa(offer.annual_ctc)}</b>}</div>
            <div className="offer-grid">
              <div><span>Monthly gross</span>{offer.monthly_gross ? fmtInr(offer.monthly_gross) : '—'}</div>
              <div><span>Structure</span>{offer.salary_structure?.name ?? '—'}</div>
              <div><span>Joining date</span>{fmtDate(offer.joining_date)}</div>
              <div><span>Probation</span>{offer.probation_months != null ? `${offer.probation_months} months` : '—'}</div>
              <div><span>Notice period</span>{offer.notice_period_days != null ? `${offer.notice_period_days} days` : '—'}</div>
              <div><span>Respond by</span>{fmtDate(offer.valid_until)}</div>
            </div>
            {offer.notes && <div className="small muted">Notes: {offer.notes}</div>}
            <BreakupTable offer={offer} />
            <div className="small muted">Breakup as calculated when this offer was created.</div>
            {offer.status === 'SENT' && <div className="small">Sent {offer.sent_at ? fmtDateTime(offer.sent_at) : ''}{offer.email_count > 0 ? ` · emailed ${offer.email_count} time(s), last ${fmtDateTime(offer.last_emailed_at)}` : ' · no email sent'}.</div>}
            {(offer.status === 'ACCEPTED' || offer.status === 'DECLINED') && (
              <Banner kind={offer.status === 'ACCEPTED' ? 'success' : 'warn'}>
                {offer.status === 'ACCEPTED' ? 'Accepted' : 'Declined'} {offer.responded_via === 'CANDIDATE' ? 'by the candidate' : 'and recorded by HR'} on {fmtDateTime(offer.responded_at)}.{offer.response_note ? ` Note: ${offer.response_note}` : ''} This answer is final.
              </Banner>
            )}
            {editable && (
              <div className="row-actions">
                {offer.status === 'DRAFT' && <button className="btn btn-primary" disabled={busy} onClick={() => setSend({ offer, resend: false })}><Mail size={16} /> Send offer</button>}
                {offer.status === 'SENT' && <button className="btn" disabled={busy} onClick={() => setSend({ offer, resend: true })}><Mail size={16} /> Resend email</button>}
                {offer.status === 'SENT' && <button className="btn btn-primary" disabled={busy} onClick={() => setAnswer('ACCEPT')}>Mark accepted</button>}
                {offer.status === 'SENT' && <button className="btn" disabled={busy} onClick={() => setAnswer('DECLINE')}>Mark declined</button>}
                {['DRAFT', 'SENT'].includes(offer.status) && <button className="btn" disabled={busy} onClick={() => setDlg({ base: offer })}><Repeat size={16} /> Revise offer</button>}
                {['DRAFT', 'SENT'].includes(offer.status) && <button className="btn" disabled={busy} onClick={revoke}><XCircle size={16} /> Revoke</button>}
                {canCreate && <button className="btn btn-primary" onClick={() => setDlg({ base: offer })}><FilePlus2 size={16} /> Create new offer</button>}
              </div>
            )}
            {history.length > 0 && <details><summary className="small muted">Older versions ({history.length})</summary>
              <ul className="plain-list">{history.map((o) => <li key={o.id} className="small">Version {o.version} · {pretty(o.status)} · {o.annual_ctc ? fmtLpa(o.annual_ctc) : fmtInr(o.monthly_gross)} · {fmtDate(o.created_at)}</li>)}</ul></details>}
          </div>
        )}
      </Card>

      <Card>
        <h3>Document checks</h3>
        <Checklist checks={d.verification_checks} canEdit={editable && !busy} onSet={(key, status) => void run({ checks: [{ key, status }] })}
          extra={editable ? <div style={{ marginTop: 10 }}><button className="btn btn-sm" onClick={() => setNewCheck(true)}><Plus size={14} /> Add a check</button></div> : null} />
      </Card>

      {inVerification && canVerify && (
        <Card>
          <h3>Finish verification</h3>
          {missing.length > 0 ? <Banner kind="warn"><b>Before you can complete verification:</b><ul className="issue-ul">{missing.map((m) => <li key={m}>{m}</li>)}</ul></Banner>
            : <Banner kind="success">Everything is in place. Completing moves the applicant to onboarding.</Banner>}
          <div style={{ marginTop: 12 }}><button className="btn btn-primary" disabled={missing.length > 0 || busy} onClick={complete}><ShieldCheck size={16} /> Complete verification</button></div>
        </Card>
      )}
      <Guide title="How the offer works"><ul><li>Create the offer, then <b>send</b> it. The candidate can accept or decline from the email link, or you can record their answer.</li><li>The answer is final. To change terms, create a new version.</li><li>Accepting also ticks the “Offer acceptance” check for you.</li></ul></Guide>

      <OfferDialog open={!!dlg} d={d} base={dlg?.base ?? null} onClose={() => setDlg(null)} onDone={apply} />
      <SendDialog offer={send?.offer ?? null} resend={!!send?.resend} applicantId={a.id} onClose={() => setSend(null)} onDone={apply} />
      <AnswerDialog target={answer} applicantId={a.id} onClose={() => setAnswer(null)} onDone={apply} />
      <Modal guard open={newCheck} title="Add a check" onClose={() => setNewCheck(false)} width={420}
        footer={<><button className="btn" onClick={() => setNewCheck(false)}>Cancel</button><button className="btn btn-primary" disabled={!label.trim() || busy} onClick={addCheck}>Add</button></>}>
        <TextField label="What should be checked?" value={label} onChange={setLabel} placeholder="e.g. Police verification" onEnter={addCheck} autoFocus />
      </Modal>
    </div>
  );
}
