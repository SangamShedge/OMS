import { AttendanceAdjustments } from './AttendanceAdjustments';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { parseISO, setDate } from 'date-fns';
import { Calculator as CalcIcon, Wand2 } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Guide } from '../../components/Guide';
import { EmployeeSelect } from '../../components/EmployeePicker';
import { SelectField, TextField } from '../../components/Field';
import { InfoTip } from '../../components/InfoTip';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { explain } from '../../core/helpers';
import { apiDate, fmtDate, fmtInr, fmtLpa, num } from '../../core/format';
import type { CalcResult, SalaryStructure } from '../../models/payroll';
import * as svc from '../../services/payroll';
import * as att from '../../services/attendance';
import { cycleEnd, useCycleDay } from './salaryShared';
import { hintFor } from './payrollLabels';
import './payroll.css';

const DAYS: [string, string, string][] = [
  ['present_days', 'Present', 'Full days worked.'],
  ['half_days', 'Half days', 'Days worked for half the shift. Deducted at the half-day rate in your settings.'],
  ['absent_days', 'Absent', 'Working days missed without leave. Deducted at the absent rate.'],
  ['paid_leave_days', 'Paid leave', 'Approved leave that is paid. No deduction.'],
  ['unpaid_leave_days', 'Unpaid leave', 'Approved leave without pay. Deducted.'],
  ['holiday_days', 'Holidays', 'Company holidays. Paid, not deducted.'],
  ['weekly_off_days', 'Weekly offs', 'Days off every week. Paid, not deducted.'],
  ['not_employed_days', 'Not employed', 'Days before joining or after leaving in this period. Unpaid.'],
];

/** Payroll → Calculator: try a payslip with day counts you type. Nothing is saved. */
export default function Calculator() {
  const toast = useToast();
  const cyc = useCycleDay();
  const structures = useApi(() => svc.structureList(true), []);
  const [emp, setEmp] = useState(''); const [structure, setStructure] = useState('');
  const [month, setMonth] = useState(apiDate(new Date()).slice(0, 7));
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [ot, setOt] = useState(''); const [late, setLate] = useState('');
  const [empErr, setEmpErr] = useState('');
  const [mode, setMode] = useState<'' | 'ctc' | 'gross'>(''); const [amount, setAmount] = useState('');
  const [payslip, setPayslip] = useState(''); const [basis, setBasis] = useState(''); const [working, setWorking] = useState('');
  const [busy, setBusy] = useState(false); const [fill, setFill] = useState(false);
  const [res, setRes] = useState<CalcResult | null>(null); const [err, setErr] = useState<string | null>(null);

  const start = useMemo(() => apiDate(cyc.day != null ? setDate(parseISO(`${month}-01`), cyc.day) : parseISO(`${month}-01`)), [month, cyc.day]);
  const end = useMemo(() => cycleEnd(start, cyc.day), [start, cyc.day]);
  const periodDays = Math.round((parseISO(end).getTime() - parseISO(start).getTime()) / 86400000) + 1;
  const entered = DAYS.reduce((n, [k]) => n + num(counts[k]), 0);

  async function fromAttendance() {
    if (!emp) { toast.err('Choose an employee first.'); return; }
    setFill(true);
    const r = await att.attendanceList({ scope: 'all', employee_id: Number(emp), from_date: start, to_date: end });
    setFill(false);
    if (!r.ok) { toast.err(explain(r)); return; }
    const c: Record<string, number> = {};
    const map: Record<string, string> = { PRESENT: 'present_days', HALF_DAY: 'half_days', ABSENT: 'absent_days', ON_LEAVE: 'paid_leave_days', HOLIDAY: 'holiday_days', WEEKLY_OFF: 'weekly_off_days' };
    let skipped = 0, otMin = 0, lateMin = 0;
    // Late minutes only count on full PRESENT days; a late half day is already a half day (same rule as the backend).
    (r.data?.items ?? []).forEach((x) => { const k = map[x.status]; if (k) c[k] = (c[k] ?? 0) + 1; else skipped++; otMin += x.overtime_minutes; if (x.status === 'PRESENT') lateMin += x.late_minutes ?? 0; });
    setLate(lateMin ? String(lateMin) : '');
    setCounts(Object.fromEntries(Object.entries(c).map(([k, v]) => [k, String(v)])));
    setOt(otMin ? String(Math.round((otMin / 60) * 100) / 100) : '');
    toast.ok(`Filled from attendance${skipped ? `. ${skipped} day(s) that are incomplete or pending review were not counted` : ''}. On leave days are counted as paid leave; change them if some were unpaid.`);
  }

  async function run() {
    setEmpErr(''); setErr(null);
    // Same rules as the server: FULL style always needs an employee (PF, ESI, PT and LWF depend on the person); otherwise an employee or a structure.
    if (mode_ === 'FULL' && !emp) { const m = 'The Full payslip style needs an employee. Choose one, or switch the style to Simple under “What if…”.'; setEmpErr(m); toast.err(m); return; }
    if (!emp && !structure) { const m = 'Choose an employee, or a salary structure, to calculate for.'; setEmpErr(m); toast.err(m); return; }
    setBusy(true);
    const r = await svc.calculate({
      period_start: start, period_end: end, employee_id: emp ? Number(emp) : undefined, salary_structure_id: structure ? Number(structure) : undefined,
      ...Object.fromEntries(DAYS.map(([k]) => [k, counts[k] || '0'])), overtime_hours: ot || '0', late_minutes: late || '0', working_days: working || undefined,
      payslip_mode: payslip || undefined, salary_basis: basis || undefined,
      ...(amount.trim() && mode ? (mode === 'ctc' ? { annual_ctc: amount } : { monthly_gross: amount }) : {}),
    });
    setBusy(false);
    if (!r.ok || !r.data) { setRes(null); setErr(explain(r)); return; }
    setRes(r.data);
  }

  const mode_ = payslip || cyc.settings?.payslip_mode || 'FULL'; // the style that will really be used
  const lateOn = cyc.settings?.late_deduction_enabled === true;
  const lines = (t: string) => (res?.line_items ?? []).filter((l) => l.component_type === t);
  const b = res?.breakdown;
  const statutory = res ? ([['PF (employee)', res.pf_employee], ['ESI (employee)', res.esi_employee], ['Professional tax', res.pt], ['LWF (employee)', res.lwf_employee], ['TDS', res.tds], ['Other deductions', res.other_deductions]] as [string, string][]).filter(([, v]) => num(v) > 0) : [];

  return (
    <div className="page payroll-page">
      <PageHeader title="Payroll calculator" subtitle="See what a payslip would look like. Nothing is saved." />
      <div className="stack">
        <Guide title="How to use the calculator">
          <ol>
            <li>Choose an employee (their own salary is used). With the <b>Simple</b> payslip style you can use just a salary structure instead.</li>
            <li>Pick the month and type how many days of each kind. Use <b>Fill from attendance</b> to copy real numbers.</li>
            <li>Optionally try a different package or setting under <b>What if…</b>, then press <b>Calculate</b>.</li>
          </ol>
          Use it to explain a payslip, check a new hire's package, or test a setting before changing it for real.
        </Guide>
        <div className="calc-grid">
          <Card>
            <h3>Inputs</h3>
            <div className="stack-sm">
              <EmployeeSelect value={emp} onChange={(v) => { setEmp(v); setEmpErr(''); }} labelText={mode_ === 'FULL' ? 'Employee *' : 'Employee'} placeholder={mode_ === 'FULL' ? 'Select employee' : 'Select employee (optional)'} error={empErr} />
              {mode_ === 'FULL' && !emp && !empErr && <div className="hint">Your payslip style is <b>Full</b>, so an employee is needed (PF, ESI, PT and LWF depend on the person).</div>}
              <SelectField label="Salary structure" value={structure} onChange={setStructure} placeholder="Use the employee's own salary"
                options={(structures.data ?? ([] as SalaryStructure[])).map((s) => ({ value: String(s.id), label: s.name }))}
                info="Leave empty to use the structure assigned to the employee for that month. Choose one to test a different structure." />
              <TextField label="Month" type="month" value={month} onChange={setMonth} hint={`Pay period ${fmtDate(start)} – ${fmtDate(end)} (${periodDays} days)`} />
              <div className="row-between"><b>Days <InfoTip>Type how many days fall into each kind. They should add up to the days in the pay period.</InfoTip></b>
                <button className="btn btn-sm" disabled={fill || !emp} onClick={fromAttendance}><Wand2 size={14} /> {fill ? 'Reading…' : 'Fill from attendance'}</button></div>
              <div className="day-grid">
                {DAYS.map(([k, label, tip]) => <TextField key={k} label={label} kind="decimal" value={counts[k] ?? ''} onChange={(v) => setCounts((c) => ({ ...c, [k]: v }))} placeholder="0" info={tip} />)}
                <TextField label="Overtime hours" kind="decimal" value={ot} onChange={setOt} placeholder="0" info="Paid only if overtime is turned on in payroll settings." />
                <TextField label="Late minutes" kind="digits" maxLength={5} value={late} onChange={setLate} placeholder="0"
                  info={lateOn ? 'Total minutes late (after the grace time) on full present days. Cut from the salary at the rate in your payroll settings.' : 'Late deduction is switched off in payroll settings, so this changes nothing. Turn it on under Payroll settings → Late marks.'} />
              </div>
              <div className={`days-check ${Math.abs(entered - periodDays) < 0.001 ? 'ok' : 'off'}`}>Days entered: <b>{entered}</b> of {periodDays} {Math.abs(entered - periodDays) < 0.001 ? '✓' : '– they should add up to the period'}</div>
              <details className="what-if">
                <summary>What if… (try another package or setting)</summary>
                <div className="stack-sm" style={{ marginTop: 10 }}>
                  <div className="two-col">
                    <SelectField label="Package type" value={mode} onChange={(v) => setMode(v as '' | 'ctc' | 'gross')} placeholder="Use saved package" options={[{ value: 'ctc', label: 'Yearly CTC' }, { value: 'gross', label: 'Monthly gross' }]} />
                    <TextField label={mode === 'ctc' ? 'Yearly CTC (₹)' : 'Monthly gross (₹)'} kind="decimal" value={amount} onChange={setAmount} disabled={!mode} hint={mode === 'ctc' && num(amount) > 0 ? `= ${fmtLpa(amount)}` : undefined} />
                  </div>
                  <div className="two-col">
                    <SelectField label="Payslip style" value={payslip} onChange={setPayslip} placeholder="Use saved setting" options={[{ value: 'FULL', label: 'Full' }, { value: 'SIMPLE', label: 'Simple' }]} info="Full needs an employee because PF, ESI, PT and LWF depend on them." />
                    <SelectField label="Per-day pay based on" value={basis} onChange={setBasis} placeholder="Use saved setting" options={[{ value: 'CALENDAR_DAYS', label: 'Calendar days' }, { value: 'FIXED_30', label: 'Fixed 30 days' }, { value: 'WORKING_DAYS', label: 'Working days' }]} />
                  </div>
                  {(basis === 'WORKING_DAYS' || (!basis && cyc.settings?.salary_basis === 'WORKING_DAYS')) && <TextField label="Working days in the period" kind="decimal" value={working} onChange={setWorking} hint="Leave empty to use present + half + absent + leave days." />}
                </div>
              </details>
              <div><button className="btn btn-primary" disabled={busy} onClick={run}><CalcIcon size={16} /> {busy ? 'Calculating…' : 'Calculate'}</button></div>
            </div>
          </Card>

          <div className="stack">
            {err && <Banner kind="error">{err}{(() => { const h = hintFor(err); return h ? <div className="small" style={{ marginTop: 6 }}>→ {h.text} {h.to && <Link to={h.to}>{h.toLabel}</Link>}</div> : null; })()}</Banner>}
            {!res && !err && <Card><div className="muted" style={{ padding: '28px 8px', textAlign: 'center' }}>The result appears here.</div></Card>}
            {res && <>
              <Card>
                <div className="calc-net"><span className="muted small">Net pay</span><b>{fmtInr(res.net)}</b>
                  <span className="small muted">{res.structure ? `${res.structure.name} · ` : ''}{fmtDate(res.period.period_start)} – {fmtDate(res.period.period_end)}</span></div>
                <div className="calc-cards">
                  <div><span className="muted small">Gross earnings</span><b>{fmtInr(res.gross_earnings)}</b></div>
                  <div><span className="muted small">Total deductions</span><b>{fmtInr(res.total_deductions)}</b></div>
                  <div><span className="muted small">One day's pay <InfoTip>Monthly gross divided by the base days of your chosen basis.</InfoTip></span><b>{fmtInr(res.per_day_rate)}</b></div>
                </div>
              </Card>
              {res.warnings.length > 0 && <Banner kind="warn">{res.warnings.map((w) => <div key={w}>{w}</div>)}</Banner>}
              <Card flush>
                <table className="mini-table full">
                  <thead><tr><th>Line</th><th>Amount</th></tr></thead>
                  <tbody>
                    {lines('EARNING').map((l, i) => <tr key={`e${i}`}><td>{l.component_name}</td><td>{fmtInr(l.amount)}</td></tr>)}
                    {lines('LOP').map((l, i) => <tr key={`l${i}`} className="neg"><td>{l.component_name} <InfoTip>Money cut for absent, half and unpaid days.</InfoTip></td><td>− {fmtInr(l.amount)}</td></tr>)}
                    {lines('DEDUCTION').map((l, i) => <tr key={`d${i}`} className="neg"><td>{l.component_name}{l.component_code === 'LATE' && <div className="small muted">{lateText(res)}</div>}</td><td>− {fmtInr(l.amount)}</td></tr>)}
                  </tbody>
                  <tfoot><tr><td>Net pay</td><td>{fmtInr(res.net)}</td></tr></tfoot>
                </table>
              </Card>
              {statutory.length > 0 && <Card><h3>Statutory and other deductions</h3><div className="calc-cards">{statutory.map(([k, v]) => <div key={k}><span className="muted small">{k}</span><b>{fmtInr(v)}</b></div>)}</div></Card>}
              {res.ctc_breakup && <Card>
                <h3>Package</h3>
                <div className="calc-cards">
                  <div><span className="muted small">Yearly CTC</span><b>{fmtLpa(res.ctc_breakup.annual_ctc)}</b><small className="muted">{fmtInr(res.ctc_breakup.annual_ctc)}</small></div>
                  <div><span className="muted small">Monthly gross</span><b>{fmtInr(res.ctc_breakup.monthly_gross)}</b></div>
                  <div><span className="muted small">Employer contributions</span><b>{fmtInr(res.ctc_breakup.employer_contributions.total)}</b></div>
                </div>
              </Card>}
              <Card>
                <details>
                  <summary><b>How this was worked out</b></summary>
                  <div className="kv-grid">
                    <span>Per-day basis</span><b>{String(res.settings_used.salary_basis)}</b>
                    <span>Base days</span><b>{b?.base_days ?? '—'}</b>
                    <span>Days paid</span><b>{b?.payable_days ?? '—'}</b>
                    <span>Absence counted as</span><b>{b?.effective_absent_equivalent ?? '—'} day(s)</b>
                    <span>Payslip style</span><b>{String(res.settings_used.payslip_mode)}</b>
                    {typeof res.settings_used.adjust_late_with_overtime === 'boolean' && <>
                      <span>Late / overtime offset</span><b>{res.settings_used.adjust_late_with_overtime ? 'On' : 'Off'}</b>
                    </>}
                  </div>
                  <AttendanceAdjustments breakdown={b} />
                  {(b?.attendance_notes ?? []).map((n) => <div key={n} className="small muted">{n}</div>)}
                  {(res.late_minutes ?? 0) > 0 && <div className="small muted" style={{ marginTop: 6 }}>{lateText(res)}</div>}
                </details>
              </Card>
            </>}
          </div>
        </div>
      </div>
    </div>
  );
}

/** One plain sentence explaining the late deduction line (or why there is none). */
function lateText(res: CalcResult): string {
  const l = res.line_items.find((x) => x.component_code === 'LATE');
  const late = res.breakdown?.late_minutes_after_adjustment ?? res.late_minutes;
  if (late === 0) return 'The overtime offset covered all recorded late minutes.';
  if (res.settings_used.late_deduction_enabled !== true) return `${late} late minutes are eligible for deduction. Late deduction is off.`;
  if (!l) return `No deduction was applied for the ${late} eligible late minutes.`;
  const d = (l.calculation_details ?? {}) as Record<string, unknown>;
  return `Late: ${late} min × ₹${String(d.rate_per_minute ?? '')} per minute × ${String(d.multiplier ?? '1')} = ${fmtInr(l.amount)}${d.capped_to_zero_net ? ' (limited so net pay does not go below zero)' : ''}.`;
}
