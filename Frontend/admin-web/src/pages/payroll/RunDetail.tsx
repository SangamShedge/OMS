import { usePayOptions } from '../../components/usePayOptions';
import { DirectPayDialog } from '../../components/DirectPayDialog';
import { ApprovalSteps } from '../../components/ApprovalSteps';
import { approvalCancel } from '../../services/approvals';
import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Banknote, ArrowRight, CalendarRange, Landmark, CheckCircle2, Download, Eye, Lock, RefreshCw, TrendingDown, TrendingUp, Undo2, Users, Wand2 } from 'lucide-react';
import { Card, Banner, BackLink } from '../../components/Page';
import { DetailHero, Glance, GlanceRow } from '../../components/Detail';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { SearchBox } from '../../components/FilterBar';
import { Guide, Stepper } from '../../components/Guide';
import { StatusBadge, ToneBadge } from '../../components/Badge';
import { InfoTip } from '../../components/InfoTip';
import { Modal } from '../../components/Modal';
import { TextField } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { decodeId } from '../../core/idcode';
import { explain } from '../../core/helpers';
import { fmtDate, fmtDateTime, fmtInr, num } from '../../core/format';
import type { PayrollRecord, RunDetail as Run } from '../../models/payroll';
import * as svc from '../../services/payroll';
import type { GenerateResult } from '../../services/payroll';
import { hintFor } from './payrollLabels';
import { RecordDialog } from './RecordDialog';
import { BulkPayDialog, PayDialog } from './PayDialogs';
import { usePayslip } from './usePayslip';
import { GenerateSummary } from './GenerateSummary';
import { ReasonDialog } from './ReasonDialog';
import { APPROVAL_HELP } from '../../config/approvalHelp';
import { StatutoryReturns } from './StatutoryReturns';
import { JournalCard, VarianceCard } from './RunReports';
import { usePayslipMode } from './usePayslipMode';
import './payroll.css';

const FAIL = { ok: false as const, status: 0, message: 'This pay run link is not valid.', data: null, errors: {}, raw: {} };

/** One pay run: guided next step, items needing attention, every payslip, finalize and payments. */
export default function RunDetail() {
  const { id } = useParams();
  const runId = decodeId(id);
  const toast = useToast();
  const confirm = useConfirm();
  const { can } = useAuth();
  const payDirect = usePayOptions().direct('SALARY');
  const canGenerate = can('payroll.generate'), canFinalize = can('payroll.finalize');
  const d = useApi(() => (runId ? svc.runDetail(runId) : Promise.resolve(FAIL)), [runId]);
  const { download, busyId } = usePayslip();
  const { mode: orgPayslipMode } = usePayslipMode();
  const [filter, setFilter] = useState<'all' | 'attention' | 'unpaid'>('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<PayrollRecord | null>(null);
  const [pay, setPay] = useState<PayrollRecord | null>(null);
  const [bulk, setBulk] = useState(false);
  const [direct, setDirect] = useState<PayrollRecord[] | null>(null);
  const [directBulk, setDirectBulk] = useState(false);
  const [reopen, setReopen] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [busy, setBusy] = useState(false);
  // A fresh result (from "Start a pay run" or Regenerate) is shown once in a summary dialog.
  const loc = useLocation(); const nav = useNavigate();
  const [summary, setSummary] = useState<GenerateResult | null>((loc.state as { generated?: GenerateResult } | null)?.generated ?? null);
  const closeSummary = () => { setSummary(null); if (loc.state) nav(loc.pathname, { replace: true, state: null }); };

  const run: Run | null = d.data;
  const recs = run?.records ?? [];
  const gen = recs.filter((r) => r.generation_status === 'GENERATED');
  const runPayslipMode = gen.find((r) => r.breakdown?.payslip_mode)?.breakdown?.payslip_mode ?? orgPayslipMode;
  const runIsSimple = runPayslipMode === 'SIMPLE';
  const errored = recs.filter((r) => r.generation_status === 'ERROR');
  const skipped = recs.filter((r) => r.generation_status === 'SKIPPED');
  const flagged = gen.filter((r) => r.requires_review);
  const unpaid = gen.filter((r) => r.payment_status !== 'PAID');
  const paidTotal = gen.reduce((n, r) => n + num(r.paid_amount), 0);
  const remainingTotal = gen.reduce((n, r) => n + num(r.remaining), 0);
  const blocked = errored.length > 0 || flagged.length > 0;
  const status = run?.status ?? 'DRAFT';

  const shown = useMemo(() => recs.filter((r) => {
    if (q && !`${r.employee_name} ${r.employee_code}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (filter === 'attention') return r.generation_status !== 'GENERATED' || r.requires_review;
    if (filter === 'unpaid') return r.generation_status === 'GENERATED' && r.payment_status !== 'PAID';
    return true;
  }), [recs, q, filter]);

  async function generate() {
    if (!run) return;
    if (status === 'GENERATED' && !(await confirm({ title: 'Regenerate payroll', message: 'Every payslip is rebuilt from the latest attendance, leave and salary. TDS and other deductions you entered are kept, but review notes are cleared, so flagged payslips must be accepted again.', confirmText: 'Regenerate' }))) return;
    setBusy(true);
    const r = await svc.runGenerate(run.id);
    setBusy(false);
    if (!r.ok) { toast.err(explain(r)); return; }
    d.reload(); if (r.data) setSummary(r.data);
  }
  async function finalize() {
    if (!run) return;
    if (!(await confirm({ title: 'Finalize this pay run', message: `This locks the run, and ${gen.length} employee(s) are told their payslip is ready. If a mistake is found later, you can reopen the run, as long as no salary payment has been recorded on it.`, confirmText: 'Finalize payroll', danger: true }))) return;
    setBusy(true);
    const r = await svc.runFinalize(run.id);
    setBusy(false); toast.result(r); d.reload();
  }
  // batch 28: maker-checker finalisation. One person asks; a different person with payroll.finalize confirms.
  const waitingChecker = status === 'GENERATED' && run?.approval?.status === 'PENDING' && run?.approval?.current_stage === 2;
  async function confirmFinal() {
    if (!run) return;
    if (!(await confirm({ title: 'Confirm finalisation', message: `You are the second person. Confirming locks the run and notifies ${gen.length} employee(s).`, confirmText: 'Confirm and finalize', danger: true }))) return;
    setBusy(true);
    const r = await svc.runFinalize(run.id);
    setBusy(false); toast.result(r); d.reload();
  }
  async function withdrawFinal() {
    const rid = run?.approval?.request_id;
    if (!rid) return;
    if (!(await confirm({ title: 'Withdraw finalisation request', message: 'The run stays generated. You can ask again later.', confirmText: 'Withdraw' }))) return;
    setBusy(true);
    const r = await approvalCancel(rid);
    setBusy(false); toast.result(r); d.reload();
  }
  async function recomputeFlagged() {
    if (!(await confirm({ title: 'Recalculate flagged payslips', message: `${flagged.length} payslip(s) are rebuilt from the latest attendance. Use this after you have fixed attendance. TDS, other deductions and notes are kept. Anything still unusual is flagged again.`, confirmText: 'Recalculate' }))) return;
    setBusy(true);
    let failed = 0; let last = '';
    for (const r of flagged) { const x = await svc.recordUpdate({ payroll_record_id: r.id, recompute: true }); if (!x.ok) { failed++; last = explain(x); } }
    setBusy(false);
    if (failed) toast.err(`${failed} payslip(s) could not be recalculated. ${last}`); else toast.ok(`${flagged.length} payslip(s) recalculated.`);
    d.reload();
  }

  const nextStep = () => {
    if (!run) return null;
    if (status === 'DRAFT') return (
      <Banner kind="info"><b>Next: generate the payslips.</b> This calculates every employee's pay from attendance, leave and salary. Nothing is sent to employees yet.
        {canGenerate && <div style={{ marginTop: 8 }}><button className="btn btn-primary" disabled={busy} onClick={generate}>{busy ? 'Generating…' : 'Generate payroll'}</button></div>}</Banner>);
    if (waitingChecker) return (
      <Banner kind="warn"><b>Waiting for checker.</b> <InfoTip label="What is maker-checker?">{APPROVAL_HELP.makerChecker}</InfoTip> Finalisation was requested{run.approval?.stages?.[0]?.by_name ? ` by ${run.approval.stages[0].by_name}` : ''}. A different person with the payroll finalize permission must confirm it. If the run changes before then, the request is cancelled and must be asked again.
        <div style={{ marginTop: 8 }}><ApprovalSteps approval={run.approval} /></div>
        <div className="row-actions" style={{ marginTop: 8 }}>
          {canFinalize && <button className="btn btn-primary" disabled={busy} onClick={confirmFinal}><Lock size={16} /> Confirm finalisation</button>}
          <button className="btn" disabled={busy} onClick={withdrawFinal}><Undo2 size={16} /> Withdraw request</button>
        </div></Banner>);
    if (status === 'GENERATED') return blocked ? (
      <Banner kind="warn"><b>Next: resolve {errored.length + flagged.length} item(s) before you can finalize.</b> Open each flagged payslip to see why. Fix the cause (usually attendance) and recalculate, or accept the payslip with a note.</Banner>
    ) : (
      <Banner kind="success"><b>Next: finalize.</b> Every payslip is reviewed. Finalizing locks the run and notifies {gen.length} employee(s) that their payslip is ready.
        {canFinalize && <div style={{ marginTop: 8 }}><button className="btn btn-primary" disabled={busy} onClick={finalize}><Lock size={16} /> Finalize payroll</button></div>}</Banner>);
    return unpaid.length > 0 ? (
      <Card className="payroll-bulk">
        <div className="payroll-bulk-heading">
          <div>
            <h3>Bulk payroll payments</h3>
            <p className="muted small">{unpaid.length} {unpaid.length === 1 ? 'employee has' : 'employees have'} a remaining balance</p>
          </div>
          <div className="payroll-bulk-total">
            <span className="muted small">Outstanding</span>
            <strong>{fmtInr(remainingTotal)}</strong>
          </div>
        </div>
        {canFinalize && <div className="payroll-bulk-options">
          <button type="button" className="payroll-bulk-option" onClick={() => setBulk(true)}>
            <span className="payroll-bulk-icon"><Banknote size={20} aria-hidden="true" /></span>
            <span><strong>Bulk Manual Pay</strong><span className="muted small">Record payments made outside the app.</span></span>
            <ArrowRight size={17} aria-hidden="true" />
          </button>
          {payDirect && (
            <button type="button" className="payroll-bulk-option payroll-bulk-direct"
              onClick={() => {
                setDirectBulk(true);
                setDirect(unpaid.filter((row) => num(row.remaining) >= 1));
              }}>
              <span className="payroll-bulk-icon"><Landmark size={20} aria-hidden="true" /></span>
              <span><strong>Bulk Direct Pay</strong><span className="muted small">Send payments through your payout provider.</span></span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          )}
        </div>}
      </Card>
    ) : <Banner kind="success"><b>All done.</b> Every payslip is paid.</Banner>;
  };

  return (
    <div className="page payroll-page">
      <BackLink to="/payroll/runs">Back to pay runs</BackLink>
      <Async loading={d.loading} error={d.error} hasData={!!run} onRetry={d.retry}>
        {run && <div className="detail-layout">
          <DetailHero icon={<CalendarRange size={26} />} tone="green" title={`${fmtDate(run.period_start)} – ${fmtDate(run.period_end)}`} subtitle="Pay run"
            tags={<><StatusBadge status={run.status} />{waitingChecker && <ToneBadge tone="pending">Waiting for checker</ToneBadge>}{run.finalized_at && <span className="muted small">Finalized {fmtDateTime(run.finalized_at)}</span>}</>}
            actions={<>
              {status === 'GENERATED' && canGenerate && <button className="btn" disabled={busy} onClick={generate}><RefreshCw size={16} /> Regenerate</button>}
              {status === 'GENERATED' && canFinalize && !waitingChecker && <button className="btn btn-primary" disabled={busy || blocked} onClick={finalize} title={blocked ? 'Resolve the flagged items first' : undefined}><Lock size={16} /> Finalize</button>}
              {status === 'FINALIZED' && canFinalize && <button className="btn" onClick={() => setReopen(true)}><Undo2 size={16} /> Reopen</button>}
            </>} />
          <Stepper progressLabel="Payroll run progress" steps={[
            { label: 'Draft created', hint: 'Period chosen', state: 'done' },
            { label: 'Generate', hint: 'Payslips calculated', state: status === 'DRAFT' ? 'current' : 'done' },
            { label: 'Review & finalize', hint: 'Lock and notify', state: status === 'GENERATED' ? 'current' : status === 'FINALIZED' ? 'done' : 'todo' },
            { label: 'Pay', hint: 'Record payments', state: status !== 'FINALIZED' ? 'todo' : unpaid.length === 0 ? 'done' : 'current' },
          ]} />
          {nextStep()}

          <GlanceRow>
            <Glance icon={<Users size={18} />} tone="blue" label="Employees" value={gen.length} />
            <Glance icon={<TrendingUp size={18} />} tone="teal" label="Gross" value={fmtInr(run.total_gross)} />
            <Glance icon={<TrendingDown size={18} />} tone="rose" label="Deductions" value={fmtInr(run.total_deductions)} />
            <Glance icon={<Banknote size={18} />} tone="green" label="Net pay" value={fmtInr(run.total_net)}
              hint={status === 'FINALIZED' ? `${fmtInr(paidTotal)} paid · ${fmtInr(remainingTotal)} left` : undefined} />
          </GlanceRow>

          {status === 'GENERATED' && (errored.length > 0 || skipped.length > 0 || flagged.length > 0) && (
            <Card>
              <h3>Needs your attention <InfoTip>The run cannot be finalized while any payslip has an error or is still flagged for review. Skipped employees are simply not paid in this run.</InfoTip></h3>
              {errored.length > 0 && <AttnList title={`${errored.length} could not be calculated`} tone="bad" rows={errored} note="Fix the cause, then press Regenerate. Finalizing is blocked until these are gone." onOpen={setOpen} />}
              {flagged.length > 0 && <>
                <AttnList title={`${flagged.length} flagged for review`} tone="pending" rows={flagged} note="Payroll found something unusual (often missing attendance)." onOpen={setOpen} />
                <div className="attn-actions">
                  <Link className="btn btn-sm" to="/attendance"><Wand2 size={14} /> Fix attendance</Link>
                  {canGenerate && <button className="btn btn-sm" disabled={busy} onClick={recomputeFlagged}><RefreshCw size={14} /> Recalculate flagged</button>}
                  {canGenerate && <button className="btn btn-sm" disabled={busy} onClick={() => setAccepting(true)}><CheckCircle2 size={14} /> Accept all flagged…</button>}
                </div>
              </>}
              {skipped.length > 0 && <AttnList title={`${skipped.length} skipped`} tone="neutral" rows={skipped} note="These employees are not in this run, usually because they have no salary assignment." onOpen={setOpen} />}
            </Card>
          )}
          {status === 'GENERATED' && !blocked && skipped.length === 0 && <Guide title="Before you finalize" open><ul><li>Check TDS and other deductions on the payslips that need them (open a payslip to edit).</li><li>Finalizing notifies employees. A finalized run can be reopened only while no payment is recorded on it.</li></ul></Guide>}

          <Card flush>
            <div className="filter-bar">
              <SearchBox onSearch={setQ} placeholder="Search employee" />
              <div className="seg" role="group" aria-label="Show">
                <button type="button" className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>All ({recs.length})</button>
                <button type="button" className={filter === 'attention' ? 'active' : ''} onClick={() => setFilter('attention')}>Needs attention ({errored.length + skipped.length + flagged.length})</button>
                {status === 'FINALIZED' && <button type="button" className={filter === 'unpaid' ? 'active' : ''} onClick={() => setFilter('unpaid')}>Unpaid ({unpaid.length})</button>}
              </div>
            </div>
            <DataTable rows={shown} rowKey={(r) => r.id} onRowClick={setOpen} emptyTitle={recs.length === 0 ? 'No payslips yet' : 'Nothing matches'} emptyHint={recs.length === 0 ? 'Generate the run to calculate payslips.' : undefined}
              columns={[
                { header: 'Employee', render: (r) => <div><b>{r.employee_name}</b><div className="small muted">{r.employee_code}</div></div> },
                { header: 'Days', render: (r) => r.generation_status === 'GENERATED' ? <span className="small">P {num(r.present_days)} · HD {num(r.half_days)} · A {num(r.absent_days)} · L {num(r.paid_leave_days) + num(r.unpaid_leave_days)}{(r.late_minutes ?? 0) > 0 ? ` · Late ${r.late_minutes}m` : ''}</span> : '—', hideOnMobile: true },
                { header: 'Gross', render: (r) => (r.generation_status === 'GENERATED' ? fmtInr(r.gross_earnings) : '—'), hideOnMobile: true },
                { header: 'Deductions', render: (r) => (r.generation_status === 'GENERATED' ? fmtInr(r.total_deductions) : '—'), hideOnMobile: true },
                { header: 'Net', render: (r) => (r.generation_status === 'GENERATED' ? <b>{fmtInr(r.net)}</b> : '—') },
                { header: 'Check', render: (r) => r.generation_status === 'ERROR' ? <ToneBadge tone="bad">Error</ToneBadge> : r.generation_status === 'SKIPPED' ? <ToneBadge tone="neutral">Skipped</ToneBadge> : r.requires_review ? <ToneBadge tone="pending">Needs review</ToneBadge> : <ToneBadge tone="good">OK</ToneBadge> },
                ...(status === 'FINALIZED' ? [{ header: 'Payment', render: (r: PayrollRecord) => (r.generation_status === 'GENERATED' ? <StatusBadge status={r.payment_status} /> : '—') }] : []),
              ]}
              actions={[
                { label: 'View payslip', icon: <Eye size={16} />, inline: true, onClick: setOpen },
                { label: 'Direct Pay', icon: <Banknote size={16} />, hidden: (r) => !(canFinalize && payDirect && status === 'FINALIZED' && r.generation_status === 'GENERATED' && r.payment_status !== 'PAID' && num(r.remaining) >= 1),
                  onClick: (r) => { setDirectBulk(false); setDirect([r]); } },
                { label: 'Manual Pay', icon: <Banknote size={16} />, hidden: (r) => !(canFinalize && status === 'FINALIZED' && r.generation_status === 'GENERATED' && r.payment_status !== 'PAID'), onClick: setPay },
                { label: 'Download payslip', icon: <Download size={16} />, hidden: (r) => !(status === 'FINALIZED' && r.generation_status === 'GENERATED'), onClick: (r) => { if (busyId !== r.id) void download(r.id); } },
              ]} />
          </Card>
          {(status === 'GENERATED' || status === 'FINALIZED') && (can('payroll.view_all') || can('payroll.finalize')) && <StatutoryReturns runId={run.id} isSimple={runIsSimple} />}
          {(status === 'GENERATED' || status === 'FINALIZED') && (can('payroll.view_all') || can('payroll.generate') || can('payroll.finalize')) && <VarianceCard runId={run.id} />}
          {(status === 'GENERATED' || status === 'FINALIZED') && (can('payroll.view_all') || can('payroll.finalize')) && <JournalCard runId={run.id} />}
        </div>}
      </Async>

      {run && <ReasonDialog open={reopen} title="Reopen this pay run" confirmText="Reopen run" onClose={() => setReopen(false)} onDone={() => { setReopen(false); d.reload(); }}
        intro={<>The run goes back to <b>Generated</b>. Employees can no longer see these payslips until you finalize again. You can then fix deductions or regenerate. This only works when no salary payment is recorded on the run.</>}
        onSubmit={(reason) => svc.runReopen(run.id, reason)}
        extra={(e) => (Array.isArray(e.payment_ids) && e.payment_ids.length > 0 ? <div style={{ marginTop: 6 }}><Link to={`/payroll/payments?run=${run.id}`}>Open the payments for this run</Link> and void them first.</div> : null)} />}
      <RecordDialog record={open} runStatus={status} canEdit={canGenerate} onClose={() => setOpen(null)} onChanged={d.reload} />
      {direct && <DirectPayDialog source="SALARY" bulk={directBulk}
        targets={direct.map((r) => ({ id: r.id, name: r.employee_name, amount: (recs.find((row) => row.id === r.id) ?? r).remaining }))}
        onClose={() => setDirect(null)} onPaid={d.reload} />}
      <PayDialog record={pay} onClose={() => setPay(null)} onDone={() => { setPay(null); d.reload(); }} />
      {run && <BulkPayDialog open={bulk} runId={run.id} records={recs} onClose={() => setBulk(false)} onDone={d.reload} />}
      <GenerateSummary result={summary} names={Object.fromEntries(recs.map((r) => [r.employee, r.employee_name]))} onClose={closeSummary} />
      <AcceptAll open={accepting} rows={flagged} onClose={() => setAccepting(false)} onDone={() => { setAccepting(false); d.reload(); }} />
    </div>
  );
}

function AttnList({ title, tone, rows, note, onOpen }: { title: string; tone: 'bad' | 'pending' | 'neutral'; rows: PayrollRecord[]; note: string; onOpen: (r: PayrollRecord) => void }) {
  return (
    <div className="attn">
      <div className="row-actions"><ToneBadge tone={tone}>{title}</ToneBadge><span className="small muted">{note}</span></div>
      <ul className="issue-list" style={{ marginTop: 8 }}>
        {rows.slice(0, 8).map((r) => {
          const why = (r.generation_notes ?? r.breakdown?.warnings?.[0] ?? '');
          const h = why ? hintFor(why) : null;
          return (<li key={r.id}><div className="row-between"><span><b>{r.employee_name}</b> <span className="muted small">{r.employee_code}</span></span><button className="btn btn-sm" onClick={() => onOpen(r)}>Open</button></div>
            {why && <div className="err-text">{why}{(r.breakdown?.warnings?.length ?? 0) > 1 ? ` (+${(r.breakdown?.warnings?.length ?? 1) - 1} more)` : ''}</div>}
            {h && <div className="small">What to do: {h.text} {h.to && <Link to={h.to}>{h.toLabel}</Link>}</div>}</li>);
        })}
      </ul>
      {rows.length > 8 && <div className="small muted">…and {rows.length - 8} more. Use the filter below to see all.</div>}
    </div>
  );
}

function AcceptAll({ open, rows, onClose, onDone }: { open: boolean; rows: PayrollRecord[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [note, setNote] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [was, setWas] = useState(false);
  if (open !== was) { setWas(open); if (open) { setNote(''); setErr(''); } }
  async function go() {
    if (!note.trim()) { setErr('Write a short note saying why these payslips are correct as they are.'); return; }
    setBusy(true);
    let failed = 0; let last = '';
    for (const r of rows) { const x = await svc.recordUpdate({ payroll_record_id: r.id, review_notes: note.trim() }); if (!x.ok) { failed++; last = explain(x); } }
    setBusy(false);
    if (failed) toast.err(`${failed} payslip(s) could not be accepted. ${last}`); else toast.ok(`${rows.length} payslip(s) accepted.`);
    onDone();
  }
  return (
    <Modal open={open} title="Accept all flagged payslips" onClose={onClose} width={520}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={go}>{busy ? 'Accepting…' : `Accept ${rows.length} payslip(s)`}</button></>}>
      <div className="stack-sm">
        <Banner kind="warn">Only do this if you have looked at the reasons and are sure the payslips are right. The same note is saved on each of the {rows.length} payslip(s). Anything flagged for missing attendance is paid as calculated.</Banner>
        <TextField label="Note" value={note} onChange={setNote} multiline rows={3} required error={err} placeholder="e.g. Missing days are Sundays worked as holiday; confirmed with HR" />
      </div>
    </Modal>
  );
}
