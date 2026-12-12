import { useState } from 'react';
import { DateField, SelectField, TextField } from '../../components/Field';
import { EmployeeSelect } from '../../components/EmployeePicker';
import { Modal } from '../../components/Modal';
import { Banner } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { fmtDate, localIso } from '../../core/format';
import { explain, fieldErrors } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import type { FieldErrors } from '../../models/common';
import * as svc from '../../services/leave';

/**
 * Batch 42: HR applies a leave for an employee (for example someone who was sick and could not use the app).
 * Any date this calendar year, including past days, but never inside a payroll that is already finalised.
 * The request then goes through the normal approval.
 */
export function ApplyForEmployeeDialog({ employeeId, employeeName, onClose, onDone }: {
  employeeId?: number; employeeName?: string; onClose: () => void; onDone: () => void;
}) {
  const toast = useToast();
  const types = useApi(() => svc.leaveTypeList(), []);
  const [emp, setEmp] = useState(employeeId ? String(employeeId) : '');
  const [type, setType] = useState('');
  const [from, setFrom] = useState(localIso());
  const [to, setTo] = useState(localIso());
  const [reason, setReason] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({});
  const [top, setTop] = useState('');
  const [busy, setBusy] = useState(false);
  const yearStart = `${new Date().getFullYear()}-01-01`;
  const active = (types.data ?? []).filter((t) => t.is_active);

  async function save() {
    const e: FieldErrors = {};
    if (!emp) e.employee_id = 'Choose the employee.';
    if (!type) e.leave_type_id = 'Choose the leave type.';
    if (!from) e.start_date = 'Pick the first day.';
    if (!to) e.end_date = 'Pick the last day.';
    else if (from && to < from) e.end_date = 'Must be on or after the first day.';
    if (!reason.trim()) e.reason = 'Add a reason.';
    setErrs(e); setTop('');
    if (Object.keys(e).length) return;
    setBusy(true);
    const r = await svc.applicationCreateFor({ employee_id: Number(emp), leave_type_id: Number(type), start_date: from, end_date: to, reason: reason.trim() });
    setBusy(false);
    if (!r.ok) { const fe = fieldErrors(r); setErrs(fe); if (!Object.keys(fe).some((k) => k !== 'non_field_errors')) setTop(explain(r)); return; }
    toast.result(r); onDone();
  }

  return <Modal open title={employeeName ? `Apply leave for ${employeeName}` : 'Apply leave for an employee'} width={560} onClose={() => { if (!busy) onClose(); }}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Apply and send for approval'}</button></>}>
    <div className="stack">
      <Banner kind="info">Use this when someone could not apply themselves, for example a sick day last week. Past dates this year are allowed, except days inside a payroll that is already finalised. The request goes through the usual approval and the employee is told.</Banner>
      {!employeeId && <EmployeeSelect value={emp} onChange={setEmp} required allowEmpty={false} error={errs.employee_id} />}
      <SelectField label="Leave type" required value={type} onChange={setType} error={errs.leave_type_id}
        options={active.map((t) => ({ value: String(t.id), label: `${t.name}${t.is_paid ? '' : ' (unpaid)'}` }))} />
      <div className="two-col">
        <DateField label="From" required value={from} onChange={(v) => { setFrom(v); if (to < v) setTo(v); }} min={yearStart} error={errs.start_date} />
        <DateField label="To" required value={to} onChange={setTo} min={from || yearStart} error={errs.end_date} hint={from && to && from !== to ? `${fmtDate(from)} to ${fmtDate(to)}` : undefined} />
      </div>
      <TextField label="Reason" required multiline rows={2} value={reason} onChange={setReason} error={errs.reason} placeholder="e.g. Fever, informed the manager by phone" />
      {(top || errs.non_field_errors) && <Banner kind="error">{top || errs.non_field_errors}</Banner>}
    </div>
  </Modal>;
}
