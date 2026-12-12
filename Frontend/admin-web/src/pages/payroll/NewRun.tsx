import { AttendanceAdjustments } from './AttendanceAdjustments';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { addMonths, parseISO, setDate } from 'date-fns';
import { ArrowLeft, ArrowRight, RefreshCw } from 'lucide-react';
import { PageHeader, Card, Banner, BackLink } from '../../components/Page';
import { Stepper } from '../../components/Guide';
import { Guide } from '../../components/Guide';
import { Skeleton } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { DateField, TextField } from '../../components/Field';
import { InfoTip } from '../../components/InfoTip';
import { ToneBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { explain } from '../../core/helpers';
import { encodeId } from '../../core/idcode';
import { apiDate, fmtDate, fmtInr, num } from '../../core/format';
import type { Preview } from '../../models/payroll';
import * as svc from '../../services/payroll';
import { cycleEnd, useCycleDay } from './salaryShared';
import { Link } from 'react-router-dom';
import { hintFor } from './payrollLabels';
import './payroll.css';

/**
 * Start a pay run, step by step:
 *  1. choose the period  2. check the preview (problems are listed with advice)  3. create the run and generate it.
 * After step 3 the run page takes over (review, finalize, pay).
 */
export default function NewRun() {
  const nav = useNavigate();
  const toast = useToast();
  const cyc = useCycleDay();
  const runs = useApi(() => svc.runList(), []);
  const [step, setStep] = useState(0);
  const [kind, setKind] = useState<'month' | 'custom'>('month');
  const [month, setMonth] = useState(apiDate(addMonths(new Date(), -1)).slice(0, 7));
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const [prev, setPrev] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);

  const period = useMemo(() => {
    if (kind === 'custom') return { start: from, end: to };
    const start = apiDate(cyc.day != null ? setDate(parseISO(`${month}-01`), cyc.day) : parseISO(`${month}-01`));
    return { start, end: cycleEnd(start, cyc.day) };
  }, [kind, from, to, month, cyc.day]);
  const existing = (runs.data ?? []).find((r) => r.period_start === period.start && r.period_end === period.end);
  const overlapping = (runs.data ?? []).filter((r) => r.status === 'FINALIZED' && r.period_start <= period.end && r.period_end >= period.start && !(r.period_start === period.start && r.period_end === period.end));

  async function check() {
    setErr(null);
    if (kind === 'custom' && (!from || !to)) { setErr('Choose both dates.'); return; }
    if (kind === 'custom' && to < from) { setErr('The end date cannot be before the start date.'); return; }
    setBusy(true);
    const r = await svc.runPreview(kind === 'custom' ? { period_start: from, period_end: to } : { period_start: period.start, period_end: period.end });
    setBusy(false);
    if (!r.ok || !r.data) { setErr(explain(r)); return; }
    setPrev(r.data); setStep(1);
  }

  async function createAndGenerate() {
    if (!prev) return;
    setBusy(true);
    const made = await svc.runCreate(prev.period_start, prev.period_end);
    if (!made.ok || !made.data) { setBusy(false); setErr(explain(made)); return; }
    const gen = await svc.runGenerate(made.data.id);
    setBusy(false);
    if (!gen.ok) toast.err(`The run was created but could not be generated. ${explain(gen)} You can try again from the run page.`);
    nav(`/payroll/runs/${encodeId(made.data.id)}`, { state: gen.ok && gen.data ? { generated: gen.data } : null });
  }

  const blocked = !!existing;
  return (
    <div className="page payroll-page">
      <BackLink to="/payroll/runs">Back to pay runs</BackLink>
      <PageHeader title="Start a pay run" subtitle="Check first, then generate. Nothing is paid or sent at this stage." />
      <div className="stack">
        <Stepper steps={[
          { label: 'Choose period', hint: 'Which month to pay', state: step === 0 ? 'current' : 'done' },
          { label: 'Check preview', hint: 'See problems first', state: step === 1 ? 'current' : step > 1 ? 'done' : 'todo' },
          { label: 'Generate', hint: 'Create the payslips', state: 'todo' },
        ]} />
        {err && <Banner kind="error">{err}</Banner>}

        {step === 0 && (
          <Card>
            <h3>Which period?</h3>
            <div className="seg" role="group" aria-label="Period type" style={{ marginBottom: 14 }}>
              <button type="button" className={kind === 'month' ? 'active' : ''} aria-pressed={kind === 'month'} onClick={() => setKind('month')}>Pay month</button>
              <button type="button" className={kind === 'custom' ? 'active' : ''} aria-pressed={kind === 'custom'} onClick={() => setKind('custom')}>Custom dates</button>
            </div>
            {kind === 'month' ? (
              <div className="stack-sm" style={{ maxWidth: 420 }}>
                <TextField label="Month" type="month" value={month} onChange={setMonth} required info="The month you are paying for. The exact dates follow your pay cycle (set in Payroll settings)." />
                <div className="period-box">Pay period: <b>{fmtDate(period.start)} – {fmtDate(period.end)}</b></div>
              </div>
            ) : (
              <div className="stack-sm" style={{ maxWidth: 520 }}>
                <Banner kind="info">Custom dates are meant for correction or off-cycle runs. For a normal month use <b>Pay month</b>.</Banner>
                <div className="two-col"><DateField label="From" value={from} onChange={setFrom} required /><DateField label="To" value={to} onChange={setTo} min={from} required /></div>
              </div>
            )}
            {existing && <Banner kind="warn">A pay run for exactly this period already exists ({existing.status.toLowerCase()}). <Link to={`/payroll/runs/${encodeId(existing.id)}`}>Open that run</Link> instead of starting another.</Banner>}
            {overlapping.length > 0 && <Banner kind="warn">A finalized run already covers part of this period ({overlapping.map((r) => `${fmtDate(r.period_start)} – ${fmtDate(r.period_end)}`).join(', ')}). Employees paid there cannot be generated again.</Banner>}
            <div style={{ marginTop: 16 }}><button className="btn btn-primary" disabled={busy || blocked || (kind === 'month' && cyc.loading)} onClick={check}>{busy ? 'Checking…' : <>Check payroll <ArrowRight size={16} /></>}</button></div>
          </Card>
        )}

        {step === 1 && prev && <PreviewStep prev={prev} busy={busy} onBack={() => setStep(0)} onRecheck={check} onGo={createAndGenerate} />}
        {busy && step === 0 && <Skeleton lines={3} />}
      </div>
    </div>
  );
}

function PreviewStep({ prev, busy, onBack, onRecheck, onGo }: { prev: Preview; busy: boolean; onBack: () => void; onRecheck: () => void; onGo: () => void }) {
  const flagged = prev.employees.filter((e) => e.requires_review);
  const problems = prev.errors.length;
  const clean = problems === 0 && flagged.length === 0;
  return (
    <>
      <Guide title="How to read this preview" open={!clean}>
        This is a trial run: nothing is saved. <b>Could not be calculated</b> means that employee will be skipped (usually no salary assigned). <b>Needs review</b> means payroll found something unusual, such as missing attendance. You can still generate; flagged payslips must be reviewed before the run can be finalized.
      </Guide>
      <div className="calc-cards stat-row">
        <div><span className="muted small">Period</span><b className="sm">{fmtDate(prev.period_start)} – {fmtDate(prev.period_end)}</b></div>
        <div><span className="muted small">Employees</span><b>{prev.total_employees}</b></div>
        <div><span className="muted small">Gross</span><b>{fmtInr(prev.total_gross)}</b></div>
        <div><span className="muted small">Deductions</span><b>{fmtInr(prev.total_deductions)}</b></div>
        <div><span className="muted small">Net pay</span><b className="ok">{fmtInr(prev.total_net)}</b></div>
      </div>
      {clean && <Banner kind="success">Everything looks fine. {prev.total_employees} employee(s) will be paid {fmtInr(prev.total_net)}.</Banner>}
      {problems > 0 && (
        <Card>
          <h3>{problems} employee(s) could not be calculated <InfoTip>These employees will be skipped when you generate. Fix the cause and press Recheck to see them included.</InfoTip></h3>
          <ul className="issue-list">
            {prev.errors.map((e) => { const h = hintFor(e.message); return (
              <li key={e.employee_id}><b>{e.employee_name ?? `Employee ${e.employee_id}`}</b> {e.employee_code && <span className="muted small">{e.employee_code}</span>}
                <div className="err-text">{e.message}</div>
                {h && <div className="small">What to do: {h.text} {h.to && <Link to={h.to}>{h.toLabel}</Link>}</div>}</li>); })}
          </ul>
        </Card>
      )}
      {flagged.length > 0 && (
        <Banner kind="warn"><b>{flagged.length} payslip(s) need review.</b> Usually this means attendance is missing for some days. Generating is still possible, but each flagged payslip must be reviewed before the run can be finalized. To avoid that, fix attendance first (<Link to="/attendance">Attendance</Link>) and press Recheck.</Banner>
      )}
      <Card flush>
        <DataTable rows={prev.employees} rowKey={(e) => e.employee_id} emptyTitle="No employees to pay" emptyHint="No active employee has a salary for this period."
          columns={[
            { header: 'Employee', render: (e) => <div><b>{e.employee_name}</b><div className="small muted">{e.employee_code}</div><AttendanceAdjustments breakdown={e.breakdown} /></div> },
            { header: 'Present', render: (e) => num(e.present_days), hideOnMobile: true },
            { header: 'Half', render: (e) => num(e.half_days), hideOnMobile: true },
            { header: 'Absent', render: (e) => num(e.absent_days), hideOnMobile: true },
            { header: 'Leave', render: (e) => num(e.paid_leave_days) + num(e.unpaid_leave_days), hideOnMobile: true },
            { header: 'Late (min)', render: (e) => e.late_minutes ?? 0, hideOnMobile: true },
            { header: 'Gross', render: (e) => fmtInr(e.gross_earnings), hideOnMobile: true },
            { header: 'Deductions', render: (e) => fmtInr(e.total_deductions), hideOnMobile: true },
            { header: 'Net', render: (e) => <b>{fmtInr(e.net)}</b> },
            { header: '', render: (e) => (e.requires_review ? <ToneBadge tone="pending">Needs review</ToneBadge> : <ToneBadge tone="good">OK</ToneBadge>) },
          ]} />
      </Card>
      <div className="row-actions">
        <button className="btn" onClick={onBack}><ArrowLeft size={16} /> Change period</button>
        <button className="btn" disabled={busy} onClick={onRecheck}><RefreshCw size={16} /> Recheck</button>
        <button className="btn btn-primary" disabled={busy || prev.employees.length === 0} onClick={onGo}>{busy ? 'Generating…' : <>Create run and generate payslips <ArrowRight size={16} /></>}</button>
      </div>
      <div className="small muted">Generating creates the run and calculates every payslip. You can still change things afterwards; employees are not told anything until you finalize.</div>
    </>
  );
}

