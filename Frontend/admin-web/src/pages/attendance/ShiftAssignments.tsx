import { useMemo, useState } from 'react';
import { CalendarClock, Layers, Lock, Pencil, Plus, Repeat, Users } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { ToneBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { DateField, SelectField, TextField, CheckField } from '../../components/Field';
import { EmployeeChecklist, EmployeeFilter, EmployeeSelect } from '../../components/EmployeePicker';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import { apiDate, fmtDate } from '../../core/format';
import type { ApiResult, FieldErrors } from '../../models/common';
import type { ShiftAssignment } from '../../models/attendance';
import * as svc from '../../services/attendance';
import './attendance.css';
import { CapNote } from '../../components/CapNote';

type Mode = null | 'one' | 'bulk' | 'pattern' | 'close';
const today = apiDate(new Date());

export default function ShiftAssignments() {
  const toast = useToast();
  const [emp, setEmp] = useState('');
  const [shiftF, setShiftF] = useState('');
  const [onDate, setOnDate] = useState('');
  const list = useApi(() => svc.assignList({ employee_id: emp ? Number(emp) : undefined, shift_id: shiftF ? Number(shiftF) : undefined, effective_from: onDate || undefined }), [emp, shiftF, onDate]);
  const shifts = useApi(() => svc.shiftList(true), []);
  const shiftOptions = useMemo(() => (shifts.data ?? []).map((s) => ({ value: String(s.id), label: s.name })), [shifts.data]);
  const noShifts = !!shifts.data && shifts.data.length === 0;

  const [mode, setMode] = useState<Mode>(null);
  const [editing, setEditing] = useState<ShiftAssignment | null>(null);
  const [picked, setPicked] = useState<number[]>([]); // rows ticked for "close"
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<FieldErrors>({});
  // single / bulk form
  const [empId, setEmpId] = useState('');
  const [empIds, setEmpIds] = useState<number[]>([]);
  const [shiftId, setShiftId] = useState('');
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState('');
  const employeeAssignments = useApi(() => mode === 'one' && !editing && empId
    ? svc.assignList({ employee_id: Number(empId) })
    : Promise.resolve({ ok: true, message: '', data: [] as ShiftAssignment[] } as ApiResult<ShiftAssignment[]>), [mode, editing?.id, empId]);
  const overlapping = !editing && mode === 'one' ? (employeeAssignments.data ?? []).find((a) => from && a.effective_from <= (to || '9999-12-31') && (!a.effective_to || a.effective_to >= from)) : undefined;
  const priorDay = from ? apiDate(new Date(new Date(`${from}T12:00:00`).getTime() - 86400000)) : '';
  const nextStart = overlapping ? apiDate(new Date(new Date(`${overlapping.effective_from}T12:00:00`).getTime() + 86400000)) : '';
  // pattern form
  const [steps, setSteps] = useState<{ shift: string; days: string }[]>([{ shift: '', days: '7' }, { shift: '', days: '7' }]);
  const [reps, setReps] = useState('1');
  const [closePrior, setClosePrior] = useState(true);
  // close form
  const [closeOn, setCloseOn] = useState(today);

  function reset(m: Mode, a: ShiftAssignment | null = null) {
    setErrs({}); setEditing(a); setMode(m);
    setEmpId(a ? String(a.employee) : ''); setEmpIds([]); setShiftId(a ? String(a.shift) : '');
    setFrom(a ? a.effective_from : today); setTo(a?.effective_to ?? '');
  }
  async function finish(r: ApiResult<unknown>) {
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); setMode(null); setPicked([]); list.reload();
  }
  async function saveOne() {
    const e: FieldErrors = {};
    if (!editing && !empId) e.employee = 'Choose an employee.';
    if (!shiftId) e.shift = 'Choose a shift.';
    if (!from) e.effective_from = 'Choose a start date.';
    if (!editing && from && nextStart && from < nextStart) e.effective_from = `Choose ${fmtDate(nextStart)} or a later start date.`;
    if (from && to && to < from) e.effective_to = 'End date cannot be before the start date.';
    if (overlapping) e.effective_from = `End the existing ${overlapping.shift_name} assignment first.`;
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    const r = editing
      ? await svc.assignUpdate(editing.id, { shift: Number(shiftId), effective_from: from, effective_to: to || null })
      : await svc.assignCreate({ employee: Number(empId), shift: Number(shiftId), effective_from: from, effective_to: to || null });
    await finish(r);
  }
  async function endExisting() {
    if (!overlapping || !priorDay || priorDay < overlapping.effective_from) return;
    setBusy(true);
    const r = await svc.assignUpdate(overlapping.id, { effective_to: priorDay });
    setBusy(false);
    toast.result(r);
    if (r.ok) { setErrs({}); await employeeAssignments.reload(); void list.reload(); }
  }
  async function saveBulk() {
    const e: FieldErrors = {};
    if (empIds.length === 0) e.employee_ids = 'Choose at least one employee.';
    if (!shiftId) e.shift_id = 'Choose a shift.';
    if (!from) e.effective_from = 'Choose a start date.';
    if (from && to && to < from) e.effective_to = 'End date cannot be before the start date.';
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    await finish(await svc.assignBulk({ employee_ids: empIds, shift_id: Number(shiftId), effective_from: from, effective_to: to || null }));
  }
  async function savePattern() {
    const e: FieldErrors = {};
    if (empIds.length === 0) e.employee_ids = 'Choose at least one employee.';
    if (!from) e.start_date = 'Choose a start date.';
    if (steps.some((s) => !s.shift || !(Number(s.days) > 0))) e.pattern = 'Every step needs a shift and a number of days.';
    if (!(Number(reps) >= 1)) e.repetitions = 'At least 1.';
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    await finish(await svc.assignPattern({
      employee_ids: empIds, start_date: from, pattern: steps.map((s) => ({ shift_id: Number(s.shift), duration_days: Number(s.days) })),
      repetitions: Number(reps), auto_close_prior: closePrior,
    }));
  }
  async function saveClose() {
    if (!closeOn) { setErrs({ effective_to: 'Choose the last day.' }); return; }
    setBusy(true);
    await finish(await svc.assignBulkClose(picked, closeOn));
  }
  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const cancel = <button className="btn" onClick={() => setMode(null)}>Cancel</button>;
  const rows = list.data ?? [];

  return (
    <div className="att-page">
      <PageHeader title="Shift assignments" subtitle="Which shift each employee works, with start and end dates."
        actions={<>
          <button className="btn" onClick={() => reset('pattern')} disabled={noShifts}><Repeat size={16} /> Rotating pattern</button>
          <button className="btn" onClick={() => reset('bulk')} disabled={noShifts}><Users size={16} /> Assign to many</button>
          <button className="btn btn-primary" onClick={() => reset('one')} disabled={noShifts}><Plus size={16} /> Assign shift</button>
        </>} />
      {noShifts && <Banner kind="warn">There are no active shifts yet. Add a shift first on the Shifts page, then come back to assign it.</Banner>}
      <Card flush>
        <FilterBar>
          <EmployeeFilter value={emp} onChange={setEmp} />
          <FilterSelect value={shiftF} onChange={setShiftF} placeholder="All shifts" options={shiftOptions} />
          <label className="inline-date"><span className="muted small">Active on</span><input type="date" className="input" value={onDate} onChange={(e) => setOnDate(e.target.value)} /></label>
          {onDate && <button className="btn btn-sm" onClick={() => setOnDate('')}>Clear date</button>}
          {picked.length > 0 && <button className="btn btn-sm" onClick={() => { setErrs({}); setCloseOn(today); setMode('close'); }}><Lock size={14} /> End {picked.length} selected</button>}
        </FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}><CapNote raw={list.raw} what="shift assignments" hint="Pick an employee or shift to see the rest." />
          <DataTable rows={rows} rowKey={(a) => a.id}
            emptyTitle="No assignments" emptyHint="Without an assignment an employee's days show as “no shift” and cannot be marked present."
            columns={[
              { header: '', className: 'check-col', render: (a) => <input type="checkbox" aria-label={`Select ${a.employee_name}`} checked={picked.includes(a.id)} disabled={!!a.effective_to && a.effective_to < today} onChange={() => toggle(a.id)} /> },
              { header: 'Employee', render: (a) => <><b>{a.employee_name}</b><div className="small muted">{a.employee_code}</div></> },
              { header: 'Shift', render: (a) => a.shift_name },
              { header: 'From', render: (a) => fmtDate(a.effective_from) },
              { header: 'To', render: (a) => (a.effective_to ? fmtDate(a.effective_to) : <ToneBadge tone="info">Open-ended</ToneBadge>) },
            ]}
            actions={[{ label: 'Edit', icon: <Pencil size={16} />, inline: true, onClick: (a) => reset('one', a) }]} />
        </Async>
      </Card>

      <Modal guard open={mode === 'one'} title={editing ? 'Edit assignment' : 'Assign shift'} onClose={() => setMode(null)} width={520}
        footer={editing ? <>{cancel}<button className="btn btn-primary" disabled={busy} onClick={saveOne}>{busy ? 'Saving…' : 'Save'}</button></> : cancel}>
        <div className="stack">
          {editing ? <TextField label="Employee" value={`${editing.employee_name} (${editing.employee_code})`} onChange={() => undefined} disabled />
            : <EmployeeSelect value={empId} onChange={setEmpId} required error={errs.employee} />}
          <SelectField label="Shift" value={shiftId} onChange={setShiftId} options={shiftOptions} required error={errs.shift} />
          <div className="two-col">
            <DateField label="From" value={from} onChange={setFrom} min={!editing ? nextStart || undefined : undefined} required error={errs.effective_from} />
            <DateField label="To" value={to} onChange={setTo} min={from} error={errs.effective_to} hint="Empty = open-ended." />
          </div>
          {overlapping && priorDay < overlapping.effective_from && <Banner kind="error">
            <b>Cannot end this shift for {fmtDate(from)}.</b> The existing assignment starts {fmtDate(overlapping.effective_from)}, so it has no earlier day to end on. Select {fmtDate(nextStart)} or a later start date for the new shift, or edit the existing assignment. Different shift hours on the same day still overlap.
          </Banner>}
          {!editing && <div className="as-steps" aria-label="Shift change steps">
            <div className={overlapping ? 'active' : 'done'}>
              <span>1. {overlapping ? `End ${overlapping.shift_name} on ${fmtDate(priorDay)}` : 'No overlapping shift to end'}</span>
              {overlapping && <button className="btn btn-sm" type="button" disabled={busy || !from || priorDay < overlapping.effective_from} onClick={() => void endExisting()}>{busy ? 'Ending…' : 'End existing shift'}</button>}
            </div>
            <div className={!overlapping ? 'active' : ''}>
              <span>2. Assign new shift from {from ? fmtDate(from) : 'selected date'}</span>
              <button className="btn btn-primary btn-sm" type="button" disabled={busy || employeeAssignments.loading || !!overlapping || !empId || !shiftId || !from} onClick={() => void saveOne()}>{busy && !overlapping ? 'Assigning…' : 'Assign new shift'}</button>
            </div>
          </div>}
          {overlapping && priorDay >= overlapping.effective_from && <div className="muted small">Existing attendance after the proposed end date may prevent closing this assignment.</div>}
        </div>
      </Modal>

      <Modal open={mode === 'bulk'} title="Assign one shift to many employees" onClose={() => setMode(null)} width={620}
        footer={<>{cancel}<button className="btn btn-primary" disabled={busy} onClick={saveBulk}>{busy ? 'Assigning…' : 'Assign'}</button></>}>
        <div className="stack">
          <Banner>All or nothing: if one employee cannot be assigned (for example an overlap), nobody is assigned and the reason is shown.</Banner>
          <SelectField label="Shift" value={shiftId} onChange={setShiftId} options={shiftOptions} required error={errs.shift_id} />
          <div className="two-col">
            <DateField label="From" value={from} onChange={setFrom} required error={errs.effective_from} />
            <DateField label="To" value={to} onChange={setTo} min={from} error={errs.effective_to} hint="Empty = open-ended." />
          </div>
          <EmployeeChecklist value={empIds} onChange={setEmpIds} error={errs.employee_ids} />
        </div>
      </Modal>

      <Modal open={mode === 'pattern'} title="Rotating shift pattern" onClose={() => setMode(null)} width={640}
        footer={<>{cancel}<button className="btn btn-primary" disabled={busy} onClick={savePattern}>{busy ? 'Assigning…' : 'Assign pattern'}</button></>}>
        <div className="stack">
          <Banner>Example: 7 days of Day shift, then 7 days of Night shift, repeated twice. Shifts in a rotation must have the same weekly offs, otherwise the backend rejects the whole batch.</Banner>
          <DateField label="Start date" value={from} onChange={setFrom} required error={errs.start_date} />
          <div className="stack" style={{ gap: 8 }}>
            <div className="small" style={{ fontWeight: 600 }}>Pattern</div>
            {steps.map((s, i) => (
              <div className="pattern-row" key={i}>
                <SelectField label={`Step ${i + 1} shift`} value={s.shift} onChange={(v) => setSteps((p) => p.map((x, j) => (j === i ? { ...x, shift: v } : x)))} options={shiftOptions} />
                <TextField label="Days" kind="digits" maxLength={3} value={s.days} onChange={(v) => setSteps((p) => p.map((x, j) => (j === i ? { ...x, days: v } : x)))} />
                <button className="btn btn-sm" disabled={steps.length <= 2} onClick={() => setSteps((p) => p.filter((_, j) => j !== i))}>Remove</button>
              </div>
            ))}
            {errs.pattern && <span className="err">{errs.pattern}</span>}
            <div><button className="btn btn-sm" onClick={() => setSteps((p) => [...p, { shift: '', days: '7' }])}><Layers size={14} /> Add step</button></div>
          </div>
          <div className="two-col">
            <TextField label="Repeat the pattern" kind="digits" maxLength={2} value={reps} onChange={setReps} error={errs.repetitions} hint="Times" />
            <span />
          </div>
          <CheckField label="End each employee's current open-ended assignment" hint="Refused by the backend if attendance already exists on or after the start date." checked={closePrior} onChange={setClosePrior} />
          <EmployeeChecklist value={empIds} onChange={setEmpIds} error={errs.employee_ids} />
        </div>
      </Modal>

      <Modal open={mode === 'close'} title={`End ${picked.length} assignment(s)`} onClose={() => setMode(null)} width={460}
        footer={<>{cancel}<button className="btn btn-primary" disabled={busy} onClick={saveClose}>{busy ? 'Saving…' : 'End assignments'}</button></>}>
        <div className="stack">
          <DateField label="Last working day on this shift" value={closeOn} onChange={setCloseOn} error={errs.effective_to} required />
          <div className="muted small"><CalendarClock size={14} style={{ verticalAlign: -2 }} /> History is kept. The backend refuses if attendance exists after this date for that shift.</div>
        </div>
      </Modal>
    </div>
  );
}
