import { useEffect, useMemo, useState } from 'react';
import { CalendarX } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { DateField, SelectField } from '../../components/Field';
import { ToneBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import { apiDate, fmtDate } from '../../core/format';
import type { FieldErrors } from '../../models/common';
import * as svc from '../../services/attendance';
import './attendance.css';

/**
 * Quick "End shift" for one employee. The backend has no end-shift API for a single employee, so this
 * edits the running assignment (shift-assignments/update/) and sets only its end date (effective_to).
 * "Running" = not ended before today (covers the current one and any starting later).
 */
export function EndShiftDialog({ employee, onClose, onDone }: {
  employee: { id: number; full_name: string; employee_code: string } | null;
  onClose: () => void; onDone?: () => void;
}) {
  const toast = useToast();
  const today = apiDate(new Date());
  const [pick, setPick] = useState('');
  const [to, setTo] = useState(today);
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<FieldErrors>({});

  const list = useApi(() => (employee ? svc.assignList({ employee_id: employee.id }) : Promise.resolve({ ok: true, message: '', data: [] } as never)), [employee?.id]);
  const running = useMemo(
    () => (list.data ?? []).filter((a) => !a.effective_to || a.effective_to >= today).sort((a, b) => a.effective_from.localeCompare(b.effective_from)),
    [list.data, today]);
  const chosen = running.find((a) => String(a.id) === pick) ?? running[0];

  useEffect(() => { setPick(''); setTo(today); setErrs({}); }, [employee?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (chosen) setTo(chosen.effective_from > today ? chosen.effective_from : today); }, [chosen?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    if (!chosen) return;
    const e: FieldErrors = {};
    if (!to) e.effective_to = 'Choose the last day on this shift.';
    else if (to < chosen.effective_from) e.effective_to = 'End date cannot be before the start date.';
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    const r = await svc.assignUpdate(chosen.id, { effective_to: to });
    setBusy(false);
    toast.result(r);
    if (r.ok) { onDone?.(); onClose(); } else setErrs(fieldErrors(r));
  }

  const label = (a: { shift_name: string; effective_from: string; effective_to: string | null }) =>
    `${a.shift_name} · from ${fmtDate(a.effective_from)}${a.effective_to ? ` to ${fmtDate(a.effective_to)}` : ' (open-ended)'}`;

  return (
    <Modal open={!!employee} title="End shift" onClose={onClose} width={480}
      footer={<><button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={busy || !chosen} onClick={save}>{busy ? 'Saving…' : 'End shift'}</button></>}>
      {employee && <div className="as-dialog">
        <div className="as-who"><CalendarX size={18} /><div><b>{employee.full_name}</b><div className="small muted">{employee.employee_code}</div></div></div>
        {list.loading ? <div className="muted">Loading…</div>
          : !chosen ? <div className="as-now"><ToneBadge tone="neutral">No running shift</ToneBadge><span className="small muted">There is nothing to end for this employee.</span></div>
          : <>
            {running.length > 1
              ? <SelectField label="Assignment" value={String(chosen.id)} onChange={setPick} options={running.map((a) => ({ value: String(a.id), label: label(a) }))} />
              : <div className="as-now"><span className="small muted">Running</span><span><b>{chosen.shift_name}</b> <span className="small muted">since {fmtDate(chosen.effective_from)}{chosen.effective_to ? `, ends ${fmtDate(chosen.effective_to)}` : ', open-ended'}</span></span></div>}
            <DateField label="Last day on this shift" value={to} onChange={setTo} min={chosen.effective_from} required error={errs.effective_to}
              hint="The shift applies up to and including this day. Assign a new shift from the next day." />
          </>}
      </div>}
    </Modal>
  );
}
