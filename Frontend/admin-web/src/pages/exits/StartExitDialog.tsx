import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EmployeeSelect } from '../../components/EmployeePicker';
import { CheckField, DateField, SelectField, TextField } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { Banner } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { apiDate } from '../../core/format';
import { explain, fieldErrors } from '../../core/helpers';
import { encodeId } from '../../core/idcode';
import { EXIT_REASONS, EXIT_TYPES } from '../../models/exits';
import type { ExitType } from '../../models/exits';
import * as svc from '../../services/exits';

/** "Start exit" (batch 31, exits/initiate): HR starts an exit for an employee. Used on the Exits list and on the employee profile. */
export function StartExitDialog({ employeeId, employeeName, onClose }: { employeeId?: number; employeeName?: string; onClose: () => void }) {
  const toast = useToast();
  const nav = useNavigate();
  const [employee, setEmployee] = useState(employeeId ? String(employeeId) : '');
  const [type, setType] = useState<ExitType>('RESIGNATION');
  const [reasonCat, setReasonCat] = useState('OTHER');
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(apiDate(new Date()));
  const [notice, setNotice] = useState('');
  const [lastDay, setLastDay] = useState('');
  const [fixedTerm, setFixedTerm] = useState(false);
  const [approveNow, setApproveNow] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<Record<string, string>>({});

  async function save() {
    if (!employee) { setErrs({ employee_id: 'Choose the employee.' }); return; }
    setBusy(true);
    const r = await svc.exitInitiate({
      employee_id: Number(employee), exit_type: type, reason_category: reasonCat, reason, submitted_on: submitted,
      notice_days: notice === '' ? undefined : Number(notice), last_working_day: lastDay || undefined, is_fixed_term: fixedTerm, approve_now: approveNow,
    });
    setBusy(false); setErrs(fieldErrors(r));
    if (!r.ok || !r.data) { toast.err(explain(r)); return; }
    toast.result(r);
    nav(`/exits/${encodeId(r.data.id)}`);
  }

  return <Modal open title={employeeName ? `Start exit for ${employeeName}` : 'Start an exit'} onClose={onClose} width={620}
    footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>Start exit</button></>}>
    <div className="stack">
      {!employeeId && <EmployeeSelect value={employee} onChange={setEmployee} error={errs.employee_id} />}
      <div className="grid-2">
        <SelectField label="Type of exit" value={type} onChange={(v) => setType(v as ExitType)} options={EXIT_TYPES} allowEmpty={false} error={errs.exit_type} />
        <SelectField label="Main reason" value={reasonCat} onChange={setReasonCat} options={EXIT_REASONS} allowEmpty={false} error={errs.reason_category} />
      </div>
      <TextField label="Details (optional)" value={reason} onChange={setReason} multiline rows={2} error={errs.reason} />
      <div className="grid-2">
        <DateField label="Resignation / notice given on" value={submitted} onChange={setSubmitted} error={errs.submitted_on} />
        <TextField label="Notice period (days)" value={notice} onChange={setNotice} digitsOnly error={errs.notice_days}
          hint="Leave empty to use the default from exit settings." />
      </div>
      <DateField label="Last working day" value={lastDay} onChange={setLastDay} error={errs.last_working_day}
        hint="Leave empty to use the end of the notice period." />
      <CheckField label="Fixed-term contract" hint="Gratuity needs 1 year of service instead of 5." checked={fixedTerm} onChange={setFixedTerm} />
      <CheckField label="Approve now" hint="Skip the approval step. The checklist is created and payroll stops after the last day." checked={approveNow} onChange={setApproveNow} />
      {!approveNow && <Banner kind="info">The exit goes to the usual approvers first, as set in Approval workflows.</Banner>}
    </div>
  </Modal>;
}
