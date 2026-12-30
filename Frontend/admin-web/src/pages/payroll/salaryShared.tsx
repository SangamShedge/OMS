import { useEffect, useMemo, useRef, useState } from 'react';
import { addDays, addMonths, endOfMonth, format, parseISO, setDate } from 'date-fns';
import { Banner } from '../../components/Page';
import { Modal } from '../../components/Modal';
import { DateField, SelectField, TextField } from '../../components/Field';
import { EmployeeChecklist, EmployeeSelect } from '../../components/EmployeePicker';
import { InfoTip } from '../../components/InfoTip';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { explain, fieldErrors } from '../../core/helpers';
import { apiDate, fmtDate, fmtInr, fmtLpa, num } from '../../core/format';
import type { FieldErrors } from '../../models/common';
import type { CalcResult, SalaryAssignment, SalaryStructure } from '../../models/payroll';
import * as svc from '../../services/payroll';
import './payroll.css';

/** Pieces shared by the Salary assignments page and the employee Salary tab. */

// ---------------------------------------------------------------- pay cycle
/** The org's pay-cycle start day. null when this user cannot read payroll settings (then dates are typed freely). */
export function useCycleDay() {
  const q = useApi(() => svc.settingsGet(), []);
  return { day: q.data ? q.data.cycle_start_day : null, loading: q.loading, settings: q.data };
}

/** Cycle start dates (e.g. every 1st) from a year back to a year ahead, plus any extra dates already in use. */
export function cycleStartOptions(day: number, extra: string[] = []): { value: string; label: string }[] {
  const base = new Date(); base.setDate(1);
  const set = new Set<string>(extra.filter(Boolean));
  for (let i = -12; i <= 12; i++) set.add(apiDate(setDate(addMonths(base, i), day)));
  return [...set].sort().map((v) => ({ value: v, label: fmtDate(v) }));
}

/** The last day of the pay cycle that starts on `from` (the day before the next cycle starts). */
export const cycleEnd = (from: string, day: number | null) => apiDate(addDays(day == null ? addMonths(parseISO(from), 1) : setDate(addMonths(parseISO(from), 1), day), -1));

/** Effective-from field: a drop-down of cycle start dates when the cycle day is known, otherwise a date box. */
export function CycleDateField({ value, onChange, day, error, extra = [], label = 'Effective from' }: {
  value: string; onChange: (v: string) => void; day: number | null; error?: string; extra?: string[]; label?: string;
}) {
  const info = <>Salary must start on the first day of a pay cycle (your cycle starts on day {day ?? 'N'} of each month). Mid-cycle starts are not supported, so the list only offers valid dates.</>;
  if (day == null) return <DateField label={label} value={value} onChange={onChange} error={error} required info={info} hint="Must be the first day of a pay cycle." />;
  return <SelectField label={label} allowEmpty={false} value={value} onChange={onChange} error={error} required info={info}
    options={cycleStartOptions(day, [...extra, value])} />;
}

// ---------------------------------------------------------------- package (CTC or gross) with live breakup
export interface Package { mode: 'ctc' | 'gross'; amount: string }
export const emptyPackage = (): Package => ({ mode: 'ctc', amount: '' });
export const packageBody = (p: Package): Record<string, unknown> => (p.amount.trim() === '' ? {} : p.mode === 'ctc' ? { annual_ctc: p.amount } : { monthly_gross: p.amount });
export const packageFrom = (a: Pick<SalaryAssignment, 'annual_ctc' | 'monthly_gross'> | null): Package =>
  a?.annual_ctc ? { mode: 'ctc', amount: String(Math.round(num(a.annual_ctc))) } : a?.monthly_gross ? { mode: 'gross', amount: String(Math.round(num(a.monthly_gross))) } : emptyPackage();

/** Show a package as lakhs, with the monthly figure: "₹6.23 LPA · ₹50,000 / month". */
export function PackageText({ a }: { a: Pick<SalaryAssignment, 'annual_ctc' | 'monthly_gross'> }) {
  if (!a.annual_ctc && !a.monthly_gross) return <span className="muted small">Fixed by structure</span>;
  return <div>{a.annual_ctc && <b>{fmtLpa(a.annual_ctc)}</b>}<div className="small muted">{a.monthly_gross ? `${fmtInr(a.monthly_gross)} / month` : ''}</div></div>;
}

/** Trim "396000.00" to "396000" but keep real paise ("33333.33"), so the box matches what the server would store. */
const plain = (v: string | number) => String(Number(Number(v).toFixed(2)));

export function PackageBox({ pkg, onChange, structure, employeeId, from, cycleDay, error }: {
  pkg: Package; onChange: (p: Package) => void; structure: SalaryStructure | undefined; employeeId: number | null; from: string; cycleDay: number | null; error?: string;
}) {
  const needs = !!structure && structure.components.some((c) => c.is_balancing);
  const set = (p: Partial<Package>) => onChange({ ...pkg, ...p });
  const [res, setRes] = useState<{ loading: boolean; data: CalcResult | null; error: string | null }>({ loading: false, data: null, error: null });
  const [rec, setRec] = useState<{ ctc: string; gross: string } | null>(null);
  const auto = useRef('');   // the last value this box filled in itself; while the box still holds it, it follows the structure

  const periodOf = () => { const end = cycleEnd(from, cycleDay); return { period_start: from, period_end: end, present_days: Math.round((parseISO(end).getTime() - parseISO(from).getTime()) / 86400000) + 1 }; };

  // 1. what the structure gives on its own (no package sent). This is also what the server stores when the box is left as is.
  useEffect(() => {
    if (!structure || !employeeId || !from || needs) { setRec(null); return; }
    let live = true;
    const t = setTimeout(async () => {
      const r = await svc.calculate({ ...periodOf(), employee_id: employeeId, salary_structure_id: structure.id });
      const b = r.ok ? r.data?.ctc_breakup : null;
      if (!live) return;
      setRec(b ? { ctc: plain(b.annual_ctc), gross: plain(b.monthly_gross) } : null);
    }, 400);
    return () => { live = false; clearTimeout(t); };
  }, [structure?.id, employeeId, from, cycleDay, needs]); // eslint-disable-line react-hooks/exhaustive-deps

  // fill the box from the structure while the person has not typed their own number
  useEffect(() => {
    if (!rec) return;
    const v = pkg.mode === 'ctc' ? rec.ctc : rec.gross;
    if (pkg.amount.trim() === '' || pkg.amount === auto.current) { if (pkg.amount !== v) onChange({ ...pkg, amount: v }); auto.current = v; }
  }, [rec, pkg.mode]); // eslint-disable-line react-hooks/exhaustive-deps

  // 2. breakup for the number that is in the box
  useEffect(() => {
    if (!structure || !employeeId || !from) { setRes({ loading: false, data: null, error: null }); return; }
    if (needs && pkg.amount.trim() === '') { setRes({ loading: false, data: null, error: null }); return; }
    let live = true;
    setRes((x) => ({ ...x, loading: true }));
    const t = setTimeout(async () => {
      const r = await svc.calculate({ ...periodOf(), employee_id: employeeId, salary_structure_id: structure.id, ...packageBody(pkg) });
      if (live) setRes({ loading: false, data: r.ok ? r.data : null, error: r.ok ? null : explain(r) });
    }, 600);
    return () => { live = false; clearTimeout(t); };
  }, [structure?.id, employeeId, from, pkg.mode, pkg.amount, cycleDay]); // eslint-disable-line react-hooks/exhaustive-deps

  const b = res.data?.ctc_breakup;
  const amount = num(pkg.amount);
  const recValue = rec ? (pkg.mode === 'ctc' ? rec.ctc : rec.gross) : null;
  const differs = recValue != null && pkg.amount.trim() !== '' && pkg.amount !== recValue;
  function switchMode(mode: Package['mode']) {
    if (mode === pkg.mode) return;
    let amt = pkg.amount;
    if (amt.trim() !== '') {
      // keep the same salary: still the structure's own figure, or converted from the breakup
      if (rec && amt === auto.current) { amt = mode === 'ctc' ? rec.ctc : rec.gross; auto.current = amt; }
      else if (b) amt = plain(mode === 'ctc' ? b.annual_ctc : b.monthly_gross);
    }
    onChange({ mode, amount: amt });
  }
  return (
    <div className="pkg-box">
      <div className="pkg-head">
        <b>Salary package {needs && <span className="req">*</span>}</b>
        <InfoTip>{needs ? 'This structure is a package template: it needs the employee\'s CTC or monthly gross so the balancing earning can take the rest.' : 'Worked out from the structure and filled in for you. Change it to give this employee a different package.'} Use either yearly CTC or monthly gross; the other is worked out.</InfoTip>
      </div>
      <div className="seg" role="group" aria-label="Package type">
        <button type="button" className={pkg.mode === 'ctc' ? 'active' : ''} aria-pressed={pkg.mode === 'ctc'} onClick={() => switchMode('ctc')}>Yearly CTC</button>
        <button type="button" className={pkg.mode === 'gross' ? 'active' : ''} aria-pressed={pkg.mode === 'gross'} onClick={() => switchMode('gross')}>Monthly gross</button>
      </div>
      <div className="pkg-row">
        <TextField label={pkg.mode === 'ctc' ? 'Yearly CTC (₹)' : 'Monthly gross (₹)'} kind="decimal" value={pkg.amount} onChange={(v) => set({ amount: v })} error={error}
          left={<span>₹</span>} placeholder={needs ? (pkg.mode === 'ctc' ? 'e.g. 600000' : 'e.g. 50000') : 'Worked out from the structure'}
          hint={amount > 0 ? (pkg.mode === 'ctc' ? `= ${fmtLpa(amount)}` : `= ${fmtInr(amount * 12)} a year gross`) : undefined} />
        {rec && (
          <div className="pkg-rec" aria-label="Recommended from the structure">
            <div className="pkg-rec-title">From the structure</div>
            <div className="pkg-rec-line"><span>Yearly CTC</span><b>{fmtInr(rec.ctc)}</b></div>
            <div className="pkg-rec-line"><span>Monthly gross</span><b>{fmtInr(rec.gross)}</b></div>
            {differs ? <button type="button" className="pkg-rec-use" onClick={() => { auto.current = recValue!; set({ amount: recValue! }); }}>Use these</button>
              : <div className="pkg-rec-ok">In use</div>}
          </div>
        )}
      </div>
      {res.loading && <div className="muted small">Working out the breakup…</div>}
      {res.error && <Banner kind="warn">{res.error}</Banner>}
      {b && (
        <div className="pkg-break">
          <table className="mini-table">
            <thead><tr><th>Earning</th><th>Monthly</th><th>Yearly</th></tr></thead>
            <tbody>{b.earnings.map((e) => <tr key={e.code}><td>{e.name}</td><td>{fmtInr(e.monthly)}</td><td>{fmtInr(e.annual)}</td></tr>)}</tbody>
            <tfoot>
              {num(b.employer_contributions.total) > 0 && <tr><td>Employer contributions <InfoTip>PF, ESI and similar costs paid by the company on top of the gross. {b.ctc_includes_employer_contributions ? 'They are part of the CTC.' : 'They are not counted in the CTC.'}</InfoTip></td><td>{fmtInr(b.employer_contributions.total)}</td><td>{fmtInr(num(b.employer_contributions.total) * 12)}</td></tr>}
              <tr><td>Gross</td><td>{fmtInr(b.monthly_gross)}</td><td>{fmtInr(b.annual_gross)}</td></tr>
              <tr><td>CTC</td><td>{fmtInr(num(b.annual_ctc) / 12)}</td><td>{fmtInr(b.annual_ctc)} <span className="muted small">({fmtLpa(b.annual_ctc)})</span></td></tr>
            </tfoot>
          </table>
        </div>
      )}
      {res.data && res.data.warnings.length > 0 && <Banner kind="warn">{res.data.warnings.map((w) => <div key={w}>{w}</div>)}</Banner>}
    </div>
  );
}

// ---------------------------------------------------------------- dialogs
type Emp = { id: number; full_name: string; employee_code: string };

/** Assign (or edit) one employee's salary. `edit` = an existing assignment. `fixedEmployee` locks the employee (Salary tab). */
export function AssignDialog({ open, edit, fixedEmployee, structures, assignments, onClose, onDone }: {
  open: boolean; edit: SalaryAssignment | null; fixedEmployee?: Emp; structures: SalaryStructure[]; assignments?: SalaryAssignment[]; onClose: () => void; onDone: () => void;
}) {
  const toast = useToast();
  const cyc = useCycleDay();
  const [emp, setEmp] = useState(''); const [structure, setStructure] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [reason, setReason] = useState('');
  const [pkg, setPkg] = useState<Package>(emptyPackage());
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const [was, setWas] = useState(false);
  if (open !== was) {
    setWas(open);
    if (open) {
      setErrs({});
      setEmp(edit ? String(edit.employee) : fixedEmployee ? String(fixedEmployee.id) : '');
      setStructure(edit ? String(edit.salary_structure) : ''); setFrom(edit?.effective_from ?? ''); setTo(edit?.effective_to ?? ''); setReason(edit?.reason ?? '');
      setPkg(packageFrom(edit));
    }
  }
  useEffect(() => { if (open && !edit && !from && cyc.day != null) setFrom(cycleStartOptions(cyc.day).find((o) => o.value >= apiDate(new Date()).slice(0, 8) + '01')?.value ?? ''); }, [open, cyc.day]); // eslint-disable-line react-hooks/exhaustive-deps
  const usable = structures.filter((s) => s.is_active || (edit && s.id === edit.salary_structure));
  const st = structures.find((s) => String(s.id) === structure);
  const needs = !!st && st.components.some((c) => c.is_balancing);

  async function save() {
    const e: FieldErrors = {};
    if (!emp) e.employee = 'Choose an employee.';
    if (!structure) e.salary_structure = 'Choose a salary structure.';
    if (!from) e.effective_from = 'Choose the start date.';
    if (from && to && to < from) e.effective_to = 'End date cannot be before the start date.';
    if (needs && pkg.amount.trim() === '') e.package = 'This structure needs a CTC or monthly gross.';
    setErrs(e); if (Object.keys(e).length) { toast.err('Please correct the highlighted fields.'); return; }
    setBusy(true);
    let r;
    if (edit) {
      const body: Record<string, unknown> = { effective_to: to || null, reason: reason.trim() || null, ...packageBody(pkg) };
      if (Number(structure) !== edit.salary_structure) body.salary_structure = Number(structure);
      if (from !== edit.effective_from) body.effective_from = from;
      r = await svc.assignmentUpdate(edit.id, body);
    } else {
      r = await svc.assignmentCreate({ employee: Number(emp), salary_structure: Number(structure), effective_from: from, effective_to: to || null, reason: reason.trim() || null, ...packageBody(pkg) });
    }
    setBusy(false); toast.result(r);
    if (r.ok) onDone(); else setErrs(fieldErrors(r));
  }

  const taken = (assignments ?? []).filter((a) => String(a.employee) === emp && a.id !== edit?.id);
  return (
    <Modal guard open={open} title={edit ? 'Edit salary assignment' : 'Assign salary'} onClose={onClose} width={640}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : edit ? 'Save changes' : 'Assign salary'}</button></>}>
      <div className="stack-sm">
        {edit && <Banner kind="info">The structure and start date cannot be changed once the assignment was used in a finalized pay run. To revise a salary, use <b>Revise salary</b> instead.</Banner>}
        {fixedEmployee ? <div className="who-line"><b>{fixedEmployee.full_name}</b> <span className="muted small">{fixedEmployee.employee_code}</span></div>
          : <EmployeeSelect value={emp} onChange={setEmp} required error={errs.employee} disabled={!!edit} />}
        {taken.length > 0 && <div className="small muted">Already has: {taken.map((a) => `${a.salary_structure_name} (${fmtDate(a.effective_from)} – ${a.effective_to ? fmtDate(a.effective_to) : 'open'})`).join('; ')}. Dates cannot overlap.</div>}
        <SelectField label="Salary structure" value={structure} onChange={setStructure} required error={errs.salary_structure}
          options={usable.map((s) => ({ value: String(s.id), label: `${s.name}${s.components.some((c) => c.is_balancing) ? ' (package template)' : ''}` }))}
          info="The template that decides which components make up this salary." />
        <div className="two-col">
          <CycleDateField value={from} onChange={setFrom} day={cyc.day} error={errs.effective_from} extra={edit ? [edit.effective_from] : []} />
          <DateField label="Effective to" value={to} onChange={setTo} min={from} error={errs.effective_to} hint="Leave empty for open-ended." info="The last day this assignment applies. Leave empty unless you already know it will end." />
        </div>
        {st && <PackageBox pkg={pkg} onChange={setPkg} structure={st} employeeId={emp ? Number(emp) : null} from={from} cycleDay={cyc.day} error={errs.package ?? errs.annual_ctc ?? errs.monthly_gross} />}
        <TextField label="Reason" value={reason} onChange={setReason} placeholder="e.g. Joining, annual revision" error={errs.reason} />
      </div>
    </Modal>
  );
}

/** Revise a salary = close the running assignment the day before the new start, then create the new one. */
export function ReviseDialog({ current, structures, onClose, onDone }: { current: SalaryAssignment | null; structures: SalaryStructure[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const cyc = useCycleDay();
  const [structure, setStructure] = useState(''); const [from, setFrom] = useState(''); const [reason, setReason] = useState('');
  const [pkg, setPkg] = useState<Package>(emptyPackage());
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const [seen, setSeen] = useState<SalaryAssignment | null>(null);
  if (current !== seen) { setSeen(current); setErrs({}); setStructure(current ? String(current.salary_structure) : ''); setFrom(''); setReason(''); setPkg(packageFrom(current)); }
  const usable = structures.filter((s) => s.is_active);
  const st = structures.find((s) => String(s.id) === structure);
  const options = useMemo(() => (cyc.day == null ? [] : cycleStartOptions(cyc.day).filter((o) => !current || o.value > current.effective_from)), [cyc.day, current]);
  useEffect(() => { if (current && !from && options.length) setFrom(options.find((o) => o.value > apiDate(new Date()))?.value ?? options[0].value); }, [current, options]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    if (!current) return;
    const e: FieldErrors = {};
    if (!structure) e.salary_structure = 'Choose a salary structure.';
    if (!from) e.effective_from = 'Choose the start date.';
    else if (from <= current.effective_from) e.effective_from = 'The new salary must start after the current one started.';
    if (st?.components.some((c) => c.is_balancing) && pkg.amount.trim() === '') e.package = 'This structure needs a CTC or monthly gross.';
    setErrs(e); if (Object.keys(e).length) { toast.err('Please correct the highlighted fields.'); return; }
    setBusy(true);
    const closeOn = apiDate(addDays(parseISO(from), -1));
    const close = await svc.assignmentUpdate(current.id, { effective_to: closeOn });
    if (!close.ok) { setBusy(false); toast.err(`The current salary could not be closed, so nothing was changed. ${explain(close)}`); return; }
    const made = await svc.assignmentCreate({ employee: current.employee, salary_structure: Number(structure), effective_from: from, reason: reason.trim() || 'Salary revision', ...packageBody(pkg) });
    if (!made.ok) {
      const back = await svc.assignmentUpdate(current.id, { effective_to: current.effective_to });
      setBusy(false);
      toast.err(`${explain(made)} ${back.ok ? 'The current salary was left as it was.' : `Warning: the current salary was closed on ${fmtDate(closeOn)} and could not be reopened. Open it and clear the end date.`}`);
      setErrs(fieldErrors(made)); return;
    }
    setBusy(false);
    toast.ok(`Salary revised from ${fmtDate(from)}. The previous salary ends on ${fmtDate(closeOn)}.`);
    onDone();
  }

  return (
    <Modal open={!!current} title="Revise salary" onClose={onClose} width={640}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Revise salary'}</button></>}>
      {current && <div className="stack-sm">
        <div className="who-line"><b>{current.employee_name}</b> <span className="muted small">{current.employee_code}</span>
          <div className="small muted">Now: {current.salary_structure_name}{current.annual_ctc ? ` · ${fmtLpa(current.annual_ctc)}` : ''} since {fmtDate(current.effective_from)}</div></div>
        <Banner kind="info">The current salary is closed the day before the new one starts, then the new salary is created. Past pay runs are not changed.</Banner>
        <SelectField label="New salary structure" value={structure} onChange={setStructure} required error={errs.salary_structure} options={usable.map((s) => ({ value: String(s.id), label: s.name }))} />
        {cyc.day == null ? <DateField label="New salary starts on" value={from} onChange={setFrom} required error={errs.effective_from} hint="Must be the first day of a pay cycle." />
          : <SelectField label="New salary starts on" allowEmpty={false} value={from} onChange={setFrom} required error={errs.effective_from} options={options} info="Revisions start on a pay cycle start date, so a month is never split between two salaries." />}
        {st && <PackageBox pkg={pkg} onChange={setPkg} structure={st} employeeId={current.employee} from={from} cycleDay={cyc.day} error={errs.package ?? errs.annual_ctc ?? errs.monthly_gross} />}
        <TextField label="Reason" value={reason} onChange={setReason} placeholder="e.g. Annual increment" />
      </div>}
    </Modal>
  );
}

export function BulkAssignDialog({ open, structures, onClose, onDone }: { open: boolean; structures: SalaryStructure[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const cyc = useCycleDay();
  const [ids, setIds] = useState<number[]>([]); const [structure, setStructure] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [reason, setReason] = useState('');
  const [pkg, setPkg] = useState<Package>(emptyPackage());
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const [was, setWas] = useState(false);
  if (open !== was) { setWas(open); if (open) { setIds([]); setStructure(''); setFrom(''); setTo(''); setReason(''); setPkg(emptyPackage()); setErrs({}); } }
  useEffect(() => { if (open && !from && cyc.day != null) setFrom(cycleStartOptions(cyc.day).find((o) => o.value >= apiDate(new Date()).slice(0, 8) + '01')?.value ?? ''); }, [open, cyc.day]); // eslint-disable-line react-hooks/exhaustive-deps
  const st = structures.find((s) => String(s.id) === structure);

  async function save() {
    const e: FieldErrors = {};
    if (ids.length === 0) e.employee_ids = 'Select at least one employee.';
    if (!structure) e.salary_structure = 'Choose a salary structure.';
    if (!from) e.effective_from = 'Choose the start date.';
    if (from && to && to < from) e.effective_to = 'End date cannot be before the start date.';
    if (st?.components.some((c) => c.is_balancing) && pkg.amount.trim() === '') e.package = 'This structure needs a CTC or monthly gross.';
    setErrs(e); if (Object.keys(e).length) { toast.err('Please correct the highlighted fields.'); return; }
    setBusy(true);
    const r = await svc.assignmentBulk({ employee_ids: ids, salary_structure_id: Number(structure), effective_from: from, effective_to: to || null, reason: reason.trim() || null, ...packageBody(pkg) });
    setBusy(false); toast.result(r);
    if (r.ok) onDone(); else setErrs(fieldErrors(r));
  }
  return (
    <Modal open={open} title="Assign one salary to many employees" onClose={onClose} width={680}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : `Assign to ${ids.length || ''} employee${ids.length === 1 ? '' : 's'}`}</button></>}>
      <div className="stack-sm">
        <Banner kind="info">All or nothing: if any one employee fails (for example an overlapping salary), nobody is assigned and the message names the first employee to fix.</Banner>
        <EmployeeChecklist value={ids} onChange={setIds} error={errs.employee_ids} />
        <SelectField label="Salary structure" value={structure} onChange={setStructure} required error={errs.salary_structure}
          options={structures.filter((s) => s.is_active).map((s) => ({ value: String(s.id), label: s.name }))} />
        <div className="two-col">
          <CycleDateField value={from} onChange={setFrom} day={cyc.day} error={errs.effective_from} />
          <DateField label="Effective to" value={to} onChange={setTo} min={from} error={errs.effective_to} hint="Leave empty for open-ended." />
        </div>
        {st && <PackageBox pkg={pkg} onChange={setPkg} structure={st} employeeId={ids[0] ?? null} from={from} cycleDay={cyc.day} error={errs.package ?? errs.annual_ctc ?? errs.monthly_gross} />}
        {st && ids.length > 1 && pkg.amount && <div className="small muted">The same package is applied to all {ids.length} employees. The breakup above is shown for the first selected employee.</div>}
        <TextField label="Reason" value={reason} onChange={setReason} placeholder="e.g. Q4 onboarding" />
      </div>
    </Modal>
  );
}

// small formatter used by pages
export const monthLabel = (d: string) => format(parseISO(d), 'MMMM yyyy');
export const lastOfMonth = (d: string) => apiDate(endOfMonth(parseISO(d)));
