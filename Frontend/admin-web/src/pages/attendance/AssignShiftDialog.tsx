import { useEffect, useMemo, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { DateField, SelectField } from '../../components/Field';
import { ToneBadge } from '../../components/Badge';
import { Banner } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import { apiDate, fmtDate } from '../../core/format';
import type { FieldErrors } from '../../models/common';
import * as svc from '../../services/attendance';
import './attendance.css';

/**
 * Quick "Assign shift" dialog for one employee, opened from the employee list menu and the detail header.
 * Shows what the employee is on today, previews the chosen shift's hours, then creates one assignment.
 * The backend rejects overlapping periods, so that message is shown as-is.
 */
export function AssignShiftDialog({ employee, onClose, onDone }: {
  employee: { id: number; full_name: string; employee_code: string } | null;
  onClose: () => void; onDone?: () => void;
}) {
  const toast = useToast();
  const today = apiDate(new Date());
  const [shiftId, setShiftId] = useState('');
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [endedFor, setEndedFor] = useState('');
  const open = !!employee;

  const shifts = useApi(() => (open ? svc.shiftList(true) : Promise.resolve({ ok: true, message: '', data: [] } as never)), [open]);
  const current = useApi(() => (employee ? svc.assignList({ employee_id: employee.id }) : Promise.resolve({ ok: true, message: '', data: [] } as never)), [employee?.id]);

  useEffect(() => { if (employee) { setShiftId(''); setFrom(today); setTo(''); setErrs({}); setEndedFor(''); } }, [employee?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const options = useMemo(() => (shifts.data ?? []).map((s) => ({ value: String(s.id), label: s.name })), [shifts.data]);
  const chosen = (shifts.data ?? []).find((s) => String(s.id) === shiftId);
  const now = (current.data ?? []).find((a) => a.effective_from <= today && (!a.effective_to || a.effective_to >= today));
  const upcoming = (current.data ?? []).filter((a) => a.effective_from > today).sort((a, b) => a.effective_from.localeCompare(b.effective_from))[0];
  const overlap = (current.data ?? []).find((a) => from && a.effective_from <= (to || '9999-12-31') && (!a.effective_to || a.effective_to >= from));
  const previousDay = from ? apiDate(new Date(new Date(`${from}T12:00:00`).getTime() - 86400000)) : '';
  const nextStart = overlap ? apiDate(new Date(new Date(`${overlap.effective_from}T12:00:00`).getTime() + 86400000)) : '';

  async function endOverlapping() {
    if (!overlap || !previousDay || previousDay < overlap.effective_from) return;
    setBusy(true);
    const r = await svc.assignUpdate(overlap.id, { effective_to: previousDay });
    setBusy(false);
    toast.result(r);
    if (r.ok) { setErrs({}); setEndedFor(from); await current.reload(); onDone?.(); }
  }

  async function save() {
    if (!employee) return;
    const e: FieldErrors = {};
    if (!shiftId) e.shift = 'Choose a shift.';
    if (!from) e.effective_from = 'Choose a start date.';
    if (from && nextStart && from < nextStart) e.effective_from = `Choose ${fmtDate(nextStart)} or a later start date.`;
    if (from && to && to < from) e.effective_to = 'End date cannot be before the start date.';
    if (overlap) e.effective_from = `Overlaps ${overlap.shift_name}. End or edit that assignment first.`;
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    const r = await svc.assignCreate({ employee: employee.id, shift: Number(shiftId), effective_from: from, effective_to: to || null });
    setBusy(false);
    toast.result(r);
    if (r.ok) { onDone?.(); onClose(); } else setErrs(fieldErrors(r));
  }

  return (
    <Modal open={open} title="Assign shift" onClose={onClose} width={480}
      footer={<button className="btn" onClick={onClose}>Cancel</button>}>
      {employee && <div className="as-dialog">
        <div className="as-who"><CalendarClock size={18} /><div><b>{employee.full_name}</b><div className="small muted">{employee.employee_code}</div></div></div>
        <div className="as-now">
          <span className="small muted">Today</span>
          {now ? <span><b>{now.shift_name}</b> <span className="small muted">since {fmtDate(now.effective_from)}</span></span> : <ToneBadge tone="neutral">No shift assigned</ToneBadge>}
          {upcoming && <span className="small muted">Next: {upcoming.shift_name} from {fmtDate(upcoming.effective_from)}</span>}
        </div>
        <SelectField label="Shift" value={shiftId} onChange={setShiftId} options={options} required error={errs.shift ?? errs.shift_id} />
        {chosen && <div className="as-preview"><b>{chosen.start_time.slice(0, 5)} – {chosen.end_time.slice(0, 5)}</b>{chosen.crosses_midnight && <ToneBadge tone="info">Overnight</ToneBadge>}</div>}
        <div className="two-col">
          <DateField label="From" value={from} onChange={setFrom} min={nextStart || undefined} required error={errs.effective_from} />
          <DateField label="To" value={to} onChange={setTo} min={from} error={errs.effective_to} hint="Empty = open-ended." />
        </div>
        {overlap && previousDay < overlap.effective_from && <Banner kind="error">
          <b>Cannot end this shift for {fmtDate(from)}.</b> The existing assignment starts {fmtDate(overlap.effective_from)}, so it has no earlier day to end on. Select {fmtDate(nextStart)} or a later start date for the new shift, or edit the existing assignment. Different shift hours on the same day still overlap.
        </Banner>}
        <div className="as-steps" aria-label="Shift change steps">
          <div className={overlap ? 'active' : 'done'}>
            <span>1. {overlap ? `End ${overlap.shift_name} on ${fmtDate(previousDay)}` : endedFor === from ? 'Previous shift ended' : 'No existing shift to end'}</span>
            {overlap && <button className="btn btn-sm" type="button" disabled={busy || !from || previousDay < overlap.effective_from} onClick={() => void endOverlapping()}>{busy ? 'Ending…' : 'End existing shift'}</button>}
          </div>
          <div className={!overlap ? 'active' : ''}>
            <span>2. Assign new shift from {from ? fmtDate(from) : 'selected date'}</span>
            <button className="btn btn-primary btn-sm" type="button" disabled={busy || current.loading || !!overlap || !shiftId || !from || (!!to && to < from)} onClick={() => void save()}>{busy && !overlap ? 'Assigning…' : 'Assign new shift'}</button>
          </div>
        </div>
        {overlap && <div className="as-now">
          <b>{overlap.shift_name} overlaps the dates you chose.</b>
          <span className="small muted">Existing assignment: {fmtDate(overlap.effective_from)} to {overlap.effective_to ? fmtDate(overlap.effective_to) : 'open-ended'}.</span>
          {previousDay >= overlap.effective_from ? <>
            <span className="small muted">Step 1 ends it on {fmtDate(previousDay)}. Existing attendance after that date may prevent the change. After it succeeds, use Step 2 to assign the new shift.</span>
          </> : <span className="small muted">The new start date is on or before this assignment's start. Choose a later date or edit the existing assignment on the Shift assignments page.</span>}
        </div>}
      </div>}
    </Modal>
  );
}
