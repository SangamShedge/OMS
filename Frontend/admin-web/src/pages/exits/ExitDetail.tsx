import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Ban, Banknote, Calculator, CalendarClock, Check, CheckCircle2, ClipboardPen, Download, LogOut, Plus, RotateCcw, Save, Trash2, TrendingDown, TrendingUp, Wallet, X } from 'lucide-react';
import { ApprovalSteps } from '../../components/ApprovalSteps';
import { DirectPayDialog } from '../../components/DirectPayDialog';
import { StatusBadge, ToneBadge } from '../../components/Badge';
import { useConfirm } from '../../components/ConfirmDialog';
import { Async } from '../../components/EmptyState';
import { CheckField, DateField, SelectField, TextField } from '../../components/Field';
import { InfoTip } from '../../components/InfoTip';
import { Modal } from '../../components/Modal';
import { BackLink, Banner, Card, KeyValues } from '../../components/Page';
import { DetailHero, Glance, GlanceRow, InfoSection } from '../../components/Detail';
import { Avatar } from '../../components/Avatar';
import { Tabs } from '../../components/Tabs';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { apiDate, fmtDate, fmtDateTime, fmtInr } from '../../core/format';
import { explain, fieldErrors } from '../../core/helpers';
import { decodeId } from '../../core/idcode';
import { useApi } from '../../core/useApi';
import { downloadBlob } from '../../core/xlsx';
import { EXIT_STATUS, SETTLEMENT_STATUS, exitTypeLabel, reasonLabel } from '../../models/exits';
import type { ChecklistItem, ExitDetail as Exit, FnfLine, Settlement } from '../../models/exits';
import * as svc from '../../services/exits';

const FNF_HELP = <>The <b>full & final settlement</b> is the last payment to a leaving employee: unpaid salary up to the last day, leave encashment, gratuity, notice pay or recovery, approved reimbursements and pending arrears, minus PF, ESI, PT and TDS. A negative net amount means the employee owes the organization. It must be paid within the due date (by default 2 working days after the last day).</>;

/** One exit (batch 31): details and approval, handover checklist, full & final settlement. */
export default function ExitDetail() {
  const { id } = useParams();
  const exitId = decodeId(id) ?? 0;
  const { can, profile } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const d = useApi(() => svc.exitDetail(exitId), [exitId]);
  const [tab, setTab] = useState('details');
  const [review, setReview] = useState<boolean | null>(null);
  const ex = d.data;
  const manage = can('exit.manage');
  const approver = can('exit.approve') || can('exit.approve_final');
  const own = !!ex && profile?.employee?.id === ex.employee.id;
  const reload = () => void d.reload();

  async function withdraw() {
    if (!ex || !await confirm({ title: 'Withdraw exit', message: 'The employee stays employed. Their resignation date is restored and a draft settlement is removed.', confirmText: 'Withdraw exit', danger: true })) return;
    const r = await svc.exitWithdraw(ex.id, '');
    toast.result(r); if (r.ok) reload();
  }
  async function complete() {
    if (!ex || !await confirm({ title: 'Complete exit', message: 'The employee will be marked as left. Their login is not switched off automatically.', confirmText: 'Complete exit' })) return;
    const r = await svc.exitComplete(ex.id);
    if (!r.ok) {
      const blocking = r.errors.blocking ?? [];
      toast.err(blocking.length ? `${r.message} ${blocking.join(' ')}` : explain(r));
      return;
    }
    toast.result(r); reload();
  }

  const canWithdraw = !!ex && manage && (ex.status === 'PENDING' || (ex.status === 'APPROVED' && !!ex.last_working_day && ex.last_working_day >= apiDate(new Date())));

  return <div className="page stack">
    <BackLink to="/exits">Exits</BackLink>
    <Async loading={d.loading} error={d.error} hasData={!!ex} onRetry={d.retry}>
      {ex && <>
        <DetailHero media={<Avatar name={ex.employee.name} size={64} />} title={ex.employee.name} subtitle={`${exitTypeLabel(ex.exit_type)} · ${reasonLabel(ex.reason_category)}`}
          tags={<><span className="tag-code">{ex.employee.employee_code}</span><StatusBadge status={EXIT_STATUS[ex.status].tone} label={EXIT_STATUS[ex.status].label} />
            {ex.settlement_status && <StatusBadge status={SETTLEMENT_STATUS[ex.settlement_status].tone} label={SETTLEMENT_STATUS[ex.settlement_status].label} />}</>}
          actions={<>
            {ex.status === 'PENDING' && approver && !own && <>
              <button className="btn btn-primary" onClick={() => setReview(true)}><Check size={16} /> Approve</button>
              <button className="btn" onClick={() => setReview(false)}><X size={16} /> Reject</button></>}
            {canWithdraw && <button className="btn" onClick={() => void withdraw()}><Ban size={16} /> Withdraw</button>}
            {ex.status === 'APPROVED' && manage && <button className="btn btn-primary" onClick={() => void complete()}><CheckCircle2 size={16} /> Complete exit</button>}
          </>}
          facts={[['Submitted on', fmtDate(ex.submitted_on)], ['Last working day', fmtDate(ex.last_working_day)], ['Notice period', `${ex.notice_days} days`],
            ['Checklist', ex.checklist.length ? `${ex.checklist.length - ex.checklist_pending} of ${ex.checklist.length} done` : '—'],
            ['Settlement', ex.settlement ? fmtInr(Math.abs(Number(ex.settlement.net_payable))) : 'Not calculated'],
            ['Joined', fmtDate(ex.employee.joining_date)]]} />
        {ex.status === 'APPROVED' && <Banner kind="info">To complete the exit, the last working day must have passed, every checklist item must be done or not applicable, and the settlement must be paid.</Banner>}
        <Tabs active={tab} onChange={setTab} tabs={[
          { id: 'details', label: 'Details' },
          { id: 'checklist', label: `Checklist${ex.checklist.length ? ` (${ex.checklist.length - ex.checklist_pending}/${ex.checklist.length})` : ''}` },
          { id: 'fnf', label: 'Full & final settlement', dot: !!ex.settlement?.overdue },
        ]} />
        {tab === 'details' && <DetailsTab ex={ex} manage={manage} onSaved={reload} />}
        {tab === 'checklist' && <ChecklistTab ex={ex} manage={manage} onSaved={reload} />}
        {tab === 'fnf' && <SettlementTab ex={ex} onSaved={reload} />}
        {review !== null && <ReviewDialog ex={ex} approve={review} onClose={() => setReview(null)} onDone={() => { setReview(null); reload(); }} />}
      </>}
    </Async>
  </div>;
}

function DetailsTab({ ex, manage, onSaved }: { ex: Exit; manage: boolean; onSaved: () => void }) {
  const toast = useToast();
  const editable = manage && (ex.status === 'PENDING' || ex.status === 'APPROVED') && (!ex.settlement || ex.settlement.status === 'DRAFT');
  const [f, setF] = useState({
    last_working_day: ex.last_working_day ?? '', notice_days: String(ex.notice_days ?? ''), notice_recovery_waived: ex.notice_recovery_waived,
    is_fixed_term: ex.is_fixed_term, is_rehire_eligible: ex.is_rehire_eligible === null ? '' : ex.is_rehire_eligible ? 'yes' : 'no',
    exit_interview_notes: ex.exit_interview_notes ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<Record<string, string>>({});
  async function save() {
    setBusy(true);
    const r = await svc.exitUpdate(ex.id, {
      last_working_day: f.last_working_day || undefined, notice_days: f.notice_days === '' ? undefined : Number(f.notice_days),
      notice_recovery_waived: f.notice_recovery_waived, is_fixed_term: f.is_fixed_term,
      is_rehire_eligible: f.is_rehire_eligible === '' ? null : f.is_rehire_eligible === 'yes', exit_interview_notes: f.exit_interview_notes,
    });
    setBusy(false); setErrs(fieldErrors(r));
    if (!r.ok) { toast.err(explain(r)); return; }
    toast.result(r); onSaved();
  }
  return <div className="detail-split">
    <InfoSection icon={<LogOut size={16} />} title="Exit details" rows={[
        ['Type', `${exitTypeLabel(ex.exit_type)} (${ex.initiated_by === 'EMPLOYEE' ? 'by the employee' : 'by the organization'})`, true],
        ['Reason', `${reasonLabel(ex.reason_category)}${ex.reason ? `: ${ex.reason}` : ''}`, true],
        ['Joined', fmtDate(ex.employee.joining_date)],
        ['Submitted on', fmtDate(ex.submitted_on)],
        ['Notice period', `${ex.notice_days} days`],
        ['Asked to leave on', fmtDate(ex.requested_last_day)],
        ['Last working day', fmtDate(ex.last_working_day)],
        ['Notice short by', ex.notice_shortfall_days ? `${ex.notice_shortfall_days} days${ex.notice_recovery_waived ? ' (recovery waived)' : ''}` : 'None'],
        ['Reviewed', ex.reviewed_by_name ? `${ex.reviewed_by_name}, ${fmtDateTime(ex.reviewed_at)}${ex.review_note ? ` · “${ex.review_note}”` : ''}` : '—', true],
        ['Completed on', fmtDate(ex.completed_on)],
      ]}>
      {ex.approval && <div style={{ marginTop: 16 }}><b className="small">Approval</b><ApprovalSteps approval={ex.approval} /></div>}
    </InfoSection>
    <InfoSection icon={<ClipboardPen size={16} />} title="Notice and exit interview"><div className="stack">
      {!editable && <div className="small muted">{manage ? 'These can be changed only while the settlement is a draft.' : 'Only HR can change these.'}</div>}
      <DateField label="Last working day" value={f.last_working_day} onChange={(v) => setF({ ...f, last_working_day: v })} disabled={!editable} error={errs.last_working_day} />
      <TextField label="Notice period (days)" value={f.notice_days} onChange={(v) => setF({ ...f, notice_days: v })} digitsOnly disabled={!editable} error={errs.notice_days} />
      <CheckField label="Waive notice recovery" hint="Do not deduct pay for the notice days the employee did not serve." checked={f.notice_recovery_waived} onChange={(v) => setF({ ...f, notice_recovery_waived: v })} disabled={!editable} />
      <CheckField label="Fixed-term contract" hint="Gratuity needs 1 year of service instead of 5." checked={f.is_fixed_term} onChange={(v) => setF({ ...f, is_fixed_term: v })} disabled={!editable} />
      <SelectField label="Can be rehired" value={f.is_rehire_eligible} onChange={(v) => setF({ ...f, is_rehire_eligible: v })} disabled={!editable}
        options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} />
      <TextField label="Exit interview notes" value={f.exit_interview_notes} onChange={(v) => setF({ ...f, exit_interview_notes: v })} multiline rows={3} disabled={!editable} />
      {editable && <div><button className="btn btn-primary" disabled={busy} onClick={() => void save()}><Save size={16} /> Save</button></div>}
    </div></InfoSection>
  </div>;
}

function ChecklistTab({ ex, manage, onSaved }: { ex: Exit; manage: boolean; onSaved: () => void }) {
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [owner, setOwner] = useState('');
  const [busy, setBusy] = useState<number | 'add' | null>(null);
  const can = manage && ex.status === 'APPROVED';
  async function setStatus(i: ChecklistItem, status: ChecklistItem['status']) {
    setBusy(i.id);
    const r = await svc.checklistUpdate(i.id, status, '', i.asset_assignment_id && status === 'DONE' ? 'GOOD' : undefined);
    setBusy(null);
    if (!r.ok) { toast.err(explain(r)); return; }
    toast.result(r); onSaved();
  }
  async function add() {
    if (!title.trim()) return;
    setBusy('add');
    const r = await svc.checklistAdd(ex.id, title.trim(), owner.trim());
    setBusy(null);
    if (!r.ok) { toast.err(explain(r)); return; }
    setTitle(''); setOwner(''); toast.result(r); onSaved();
  }
  if (ex.status === 'PENDING') return <Card><div className="muted">The checklist is created when the exit is approved.</div></Card>;
  return <div className="stack">
    <Card flush><div className="table-wrap"><table className="table">
      <thead><tr><th>Item</th><th>Owner</th><th>Status</th><th>Done by</th>{can && <th />}</tr></thead>
      <tbody>
        {ex.checklist.length === 0 && <tr><td colSpan={5} className="muted">No checklist items.</td></tr>}
        {ex.checklist.map((i) => <tr key={i.id}>
          <td><b>{i.title}</b>{i.asset_assignment_id && <div className="small muted">Company asset: marking it done records the asset as returned.</div>}{i.note && <div className="small muted">{i.note}</div>}</td>
          <td>{i.owner || '—'}</td>
          <td><StatusBadge status={i.status === 'DONE' ? 'DONE' : i.status === 'PENDING' ? 'PENDING' : 'SKIPPED'} label={i.status === 'NOT_APPLICABLE' ? 'Not applicable' : undefined} /></td>
          <td className="small">{i.done_by_name ? `${i.done_by_name}, ${fmtDateTime(i.done_at)}` : '—'}</td>
          {can && <td><div className="row-actions">
            {i.status !== 'DONE' && <button className="btn btn-sm" disabled={busy === i.id} onClick={() => void setStatus(i, 'DONE')}>Done</button>}
            {i.status !== 'NOT_APPLICABLE' && <button className="btn btn-sm" disabled={busy === i.id} onClick={() => void setStatus(i, 'NOT_APPLICABLE')}>N/A</button>}
            {i.status !== 'PENDING' && <button className="btn btn-sm" disabled={busy === i.id} onClick={() => void setStatus(i, 'PENDING')}>Undo</button>}
          </div></td>}
        </tr>)}
      </tbody>
    </table></div></Card>
    {can && <Card><div className="row-actions" style={{ alignItems: 'flex-end', flexWrap: 'wrap' }}>
      <TextField label="New item" value={title} onChange={setTitle} placeholder="Return locker key" />
      <TextField label="Owner" value={owner} onChange={setOwner} placeholder="Admin" />
      <button className="btn" disabled={busy === 'add' || !title.trim()} onClick={() => void add()}><Plus size={16} /> Add item</button>
    </div></Card>}
  </div>;
}

function SettlementTab({ ex, onSaved }: { ex: Exit; onSaved: () => void }) {
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const s: Settlement | null = ex.settlement;
  const [busy, setBusy] = useState(false);
  const [addLine, setAddLine] = useState(false);
  const [pay, setPay] = useState(false);
  const [direct, setDirect] = useState(false);
  const fnfManage = can('fnf.manage');
  const fnfApprove = can('fnf.approve');

  async function act(fn: () => Promise<{ ok: boolean }>, after?: () => void) {
    setBusy(true);
    const r = await fn() as Parameters<typeof toast.result>[0];
    setBusy(false);
    if (!r.ok) { toast.err(explain(r)); return; }
    toast.result(r); after?.(); onSaved();
  }
  async function pdf() {
    const r = await svc.fnfStatement(ex.id);
    if (!r.ok || !r.data) { toast.err(explain(r)); return; }
    downloadBlob(r.data.blob, r.data.filename);
  }
  async function remove(l: FnfLine) {
    if (!await confirm({ title: 'Remove line', message: `Remove “${l.name}” from the settlement?`, confirmText: 'Remove', danger: true })) return;
    void act(() => svc.fnfLineRemove(ex.id, l.id));
  }

  if (ex.status === 'PENDING' || ex.status === 'REJECTED' || ex.status === 'WITHDRAWN')
    return <Card><div className="muted">The settlement can be calculated once the exit is approved.</div></Card>;

  const lines = s?.lines ?? [];
  const earnings = lines.filter((l) => l.line_type === 'EARNING');
  const deductions = lines.filter((l) => l.line_type === 'DEDUCTION');
  const net = Number(s?.net_payable ?? 0);

  return <div className="stack">
    <div className="row-between">
      <div className="row-actions"><b>Full & final settlement</b><InfoTip label="What is a full and final settlement?">{FNF_HELP}</InfoTip>
        {s && <StatusBadge status={SETTLEMENT_STATUS[s.status].tone} label={SETTLEMENT_STATUS[s.status].label} />}</div>
      <div className="row-actions">
        {fnfManage && (!s || s.status === 'DRAFT') && <button className="btn btn-primary" disabled={busy} onClick={() => void act(() => svc.fnfCalculate(ex.id))}><Calculator size={16} /> {s ? 'Recalculate' : 'Calculate'}</button>}
        {fnfManage && s?.status === 'DRAFT' && <button className="btn" onClick={() => setAddLine(true)}><Plus size={16} /> Add line</button>}
        {fnfApprove && s?.status === 'DRAFT' && <button className="btn" disabled={busy} onClick={() => void act(() => svc.fnfApprove(ex.id))}><Check size={16} /> Approve</button>}
        {fnfApprove && s?.status === 'APPROVED' && s.can_direct_pay && can('disbursement.initiate') && <button className="btn btn-primary" onClick={() => setDirect(true)}><Banknote size={16} /> Pay directly</button>}
        {fnfApprove && s?.status === 'APPROVED' && <button className={`btn ${s.can_direct_pay && can('disbursement.initiate') ? '' : 'btn-primary'}`} onClick={() => setPay(true)}><Wallet size={16} /> Record manual payment</button>}
        {fnfApprove && s?.status === 'APPROVED' && <button className="btn" disabled={busy} onClick={() => void act(() => svc.fnfReopen(ex.id))}><RotateCcw size={16} /> Reopen</button>}
        {s && <button className="btn" onClick={() => void pdf()}><Download size={16} /> PDF</button>}
      </div>
    </div>
    {direct && s && <DirectPayDialog source="SETTLEMENT" targets={[{ id: s.id, name: ex.employee.name, amount: s.net_payable }]}
      onClose={() => setDirect(false)} onPaid={() => { setDirect(false); onSaved(); }} />}
    {!s && <Card><div className="muted">Not calculated yet. {fnfManage ? 'Press Calculate to work it out from payroll, leave balances, reimbursements and arrears.' : 'Payroll or HR will calculate it.'}</div></Card>}
    {s && <>
      {s.warnings.length > 0 && <Banner kind="warn"><b>Check before approving:</b><ul className="warn-list">{s.warnings.slice(0, 5).map((w) => <li key={w}>{w}</li>)}</ul>
        {s.warnings.length > 5 && <details><summary className="small">{s.warnings.length - 5} more</summary><ul className="warn-list">{s.warnings.slice(5).map((w) => <li key={w}>{w}</li>)}</ul></details>}</Banner>}
      {s.status === 'DRAFT' && fnfApprove && s.calculated_by_name && <div className="small muted">The person who calculated the settlement cannot approve it (the owner can). <InfoTip label="Why?">A second person checks the figures before money is paid, like maker-checker on payroll.</InfoTip></div>}
      <GlanceRow>
        <Glance icon={<TrendingUp size={18} />} tone="green" label="Total earnings" value={fmtInr(s.total_earnings)} />
        <Glance icon={<TrendingDown size={18} />} tone="rose" label="Total deductions" value={fmtInr(s.total_deductions)} />
        <Glance icon={<Wallet size={18} />} tone={net < 0 ? 'amber' : 'blue'} label={net < 0 ? 'To recover from the employee' : 'Net payable'} value={fmtInr(Math.abs(net))} />
        <Glance icon={<CalendarClock size={18} />} tone={s.overdue ? 'rose' : 'slate'} label="Due by" value={fmtDate(s.due_date)} hint={s.overdue ? 'Overdue' : undefined} />
      </GlanceRow>
      <Card><KeyValues rows={[
        ['Calculated', s.calculated_by_name ? `${s.calculated_by_name}, ${fmtDateTime(s.calculated_at)}` : '—'],
        ['Approved', s.approved_by_name ? `${s.approved_by_name}, ${fmtDateTime(s.approved_at)}` : '—'],
        ['Paid', s.paid_on ? `${fmtDate(s.paid_on)} · ${s.payment_mode}${s.payment_reference ? ` · ${s.payment_reference}` : ''}` : '—'],
      ]} /></Card>
      <div className="grid-2">
        {[['Earnings', earnings], ['Deductions', deductions]].map(([title, rows]) => <Card key={title as string} flush>
          <div className="card-pad"><b>{title as string}</b></div>
          <div className="table-wrap"><table className="table">
            <tbody>
              {(rows as FnfLine[]).length === 0 && <tr><td className="muted">None</td></tr>}
              {(rows as FnfLine[]).map((l) => <tr key={l.id}>
                <td><b>{l.name}</b>{l.is_manual && <> <ToneBadge tone="info">Added by hand</ToneBadge></>}
                  {(l.details?.explanation || l.details?.note) && <div className="small muted">{String(l.details?.explanation ?? l.details?.note)}</div>}</td>
                <td className="num">{fmtInr(l.amount)}</td>
                {fnfManage && s.status === 'DRAFT' && <td><button className="btn btn-sm btn-ghost" aria-label={`Remove ${l.name}`} onClick={() => void remove(l)}><Trash2 size={14} /></button></td>}
              </tr>)}
            </tbody>
          </table></div>
        </Card>)}
      </div>
    </>}
    {addLine && <AddLineDialog exitId={ex.id} onClose={() => setAddLine(false)} onDone={() => { setAddLine(false); onSaved(); }} />}
    {pay && <MarkPaidDialog exitId={ex.id} onClose={() => setPay(false)} onDone={() => { setPay(false); onSaved(); }} />}
  </div>;
}

function AddLineDialog({ exitId, onClose, onDone }: { exitId: number; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [type, setType] = useState<'EARNING' | 'DEDUCTION'>('DEDUCTION');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [errs, setErrs] = useState<Record<string, string>>({});
  async function save() {
    const r = await svc.fnfLineAdd(exitId, { line_type: type, name, amount, note });
    setErrs(fieldErrors(r));
    if (!r.ok) { toast.err(explain(r)); return; }
    toast.result(r); onDone();
  }
  return <Modal guard open title="Add a line" onClose={onClose}
    footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={() => void save()}>Add</button></>}>
    <div className="stack">
      <SelectField label="Type" value={type} onChange={(v) => setType(v as typeof type)} allowEmpty={false}
        options={[{ value: 'EARNING', label: 'Earning (paid to the employee)' }, { value: 'DEDUCTION', label: 'Deduction (recovered from the employee)' }]} />
      <TextField label="Name" value={name} onChange={setName} placeholder="Asset recovery" error={errs.name} required />
      <TextField label="Amount (₹)" value={amount} onChange={setAmount} error={errs.amount} required />
      <TextField label="Note (optional)" value={note} onChange={setNote} />
      <div className="small muted">Lines added by hand are kept when the settlement is recalculated.</div>
    </div>
  </Modal>;
}

function MarkPaidDialog({ exitId, onClose, onDone }: { exitId: number; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [paidOn, setPaidOn] = useState(apiDate(new Date()));
  const [mode, setMode] = useState('BANK');
  const [ref, setRef] = useState('');
  const [errs, setErrs] = useState<Record<string, string>>({});
  async function save() {
    const r = await svc.fnfMarkPaid(exitId, { paid_on: paidOn, payment_mode: mode, payment_reference: ref });
    setErrs(fieldErrors(r));
    if (!r.ok) { toast.err(explain(r)); return; }
    toast.result(r); onDone();
  }
  return <Modal open title="Mark settlement paid" onClose={onClose}
    footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={() => void save()}>Mark paid</button></>}>
    <div className="stack">
      <DateField label="Paid on" value={paidOn} onChange={setPaidOn} error={errs.paid_on} />
      <SelectField label="Payment mode" value={mode} onChange={setMode} allowEmpty={false} error={errs.payment_mode}
        options={[{ value: 'BANK', label: 'Bank transfer' }, { value: 'CHEQUE', label: 'Cheque' }, { value: 'CASH', label: 'Cash' }, { value: 'UPI', label: 'UPI' }]} />
      <TextField label="Reference (UTR / cheque no.)" value={ref} onChange={setRef} error={errs.payment_reference} />
      <Banner kind="info">This also marks the included reimbursements and arrears as paid, and takes the encashed days off the leave balance.</Banner>
    </div>
  </Modal>;
}

function ReviewDialog({ ex, approve, onClose, onDone }: { ex: Exit; approve: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [lastDay, setLastDay] = useState(ex.last_working_day ?? ex.requested_last_day ?? '');
  const [note, setNote] = useState('');
  const [errs, setErrs] = useState<Record<string, string>>({});
  async function save() {
    if (!approve && !note.trim()) { setErrs({ review_note: 'Add a reason for the employee.' }); return; }
    const r = await svc.exitReview(ex.id, approve, lastDay, note);
    setErrs(fieldErrors(r));
    if (!r.ok) { toast.err(explain(r)); return; }
    toast.result(r); onDone();
  }
  return <Modal open title={approve ? 'Approve exit' : 'Reject exit'} onClose={onClose}
    footer={<><button className="btn" onClick={onClose}>Cancel</button><button className={`btn ${approve ? 'btn-primary' : 'btn-danger'}`} onClick={() => void save()}>{approve ? 'Approve' : 'Reject'}</button></>}>
    <div className="stack">
      {ex.approval && <ApprovalSteps approval={ex.approval} />}
      {approve && <DateField label="Last working day" value={lastDay} onChange={setLastDay} error={errs.last_working_day}
        hint={`Notice period ${ex.notice_days} days.${ex.requested_last_day ? ` The employee asked for ${fmtDate(ex.requested_last_day)}.` : ''}`} />}
      <TextField label={approve ? 'Note (optional)' : 'Reason'} value={note} onChange={setNote} multiline rows={2} error={errs.review_note} required={!approve} />
    </div>
  </Modal>;
}
