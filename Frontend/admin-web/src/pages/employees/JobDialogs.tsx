import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { Banner } from '../../components/Page';
import { DateField, SelectField, TextField } from '../../components/Field';
import { FileUpload } from '../../components/FileUpload';
import { EmployeeCombobox } from '../../components/EmployeePicker';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { explain, fieldErrors } from '../../core/helpers';
import { downloadBlob } from '../../core/xlsx';
import * as svc from '../../services/employees';
import * as accounts from '../../services/accounts';
import { EMPLOYMENT_TYPES, FIXED_TERM } from '../../models/employees';
import type { Employee } from '../../models/employees';
import type { FieldErrors } from '../../models/common';

const EVENTS = [
  { value: 'PROMOTION', label: 'Promotion' }, { value: 'TRANSFER', label: 'Transfer' }, { value: 'ROLE_CHANGE', label: 'Designation / department change' },
  { value: 'MANAGER_CHANGE', label: 'Reporting manager change' }, { value: 'TYPE_CHANGE', label: 'Employment type change' },
  { value: 'CONVERSION', label: 'Intern / contract converted' }, { value: 'OTHER', label: 'Other' },
];
const today = () => new Date().toISOString().slice(0, 10);

/** Batch 46: change designation, department, branch, manager or employment type in one step, with a history entry and optional letter. */
export function JobChangeDialog({ employee, onClose, onDone }: { employee: Employee | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const branches = useApi(() => accounts.branchList({ is_active: true }), []);
  const depts = useApi(() => svc.departmentList({ is_active: true }), []);
  const desigs = useApi(() => svc.designationList({ is_active: true }), []);
  const people = useApi(() => svc.employeeList({ scope: 'all' }), []);
  const [f, setF] = useState<Record<string, string>>({});
  const [letter, setLetter] = useState<File | null>(null);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!employee) return;
    setF({ event_type: 'PROMOTION', effective_date: today(), designation_id: String(employee.designation_ref?.id ?? ''), department_id: String(employee.department_ref?.id ?? ''),
      branch_id: String(employee.branch?.id ?? ''), reports_to_id: String(employee.reports_to?.id ?? ''), employment_type: employee.employment_type ?? 'FULL_TIME', employment_end_date: employee.employment_end_date ?? '', note: '' });
    setLetter(null); setErrs({});
  }, [employee]);
  if (!employee) return null;
  const set = (k: string) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const opt = <T extends { id: number; name: string }>(l: T[] | null) => (l ?? []).map((x) => ({ value: String(x.id), label: x.name }));

  async function save() {
    if (!employee) return;
    // send only what changed
    const body: Record<string, unknown> = { employee_id: employee.id, event_type: f.event_type, effective_date: f.effective_date, note: f.note };
    const was: Record<string, string> = { designation_id: String(employee.designation_ref?.id ?? ''), department_id: String(employee.department_ref?.id ?? ''), branch_id: String(employee.branch?.id ?? ''),
      reports_to_id: String(employee.reports_to?.id ?? ''), employment_type: employee.employment_type ?? 'FULL_TIME', employment_end_date: employee.employment_end_date ?? '' };
    let changed = 0;
    Object.keys(was).forEach((k) => { if ((f[k] ?? '') !== was[k]) { body[k] = f[k] === '' ? null : f[k]; changed += 1; } });
    if (!changed) { setErrs({ detail: 'Change at least one value.' }); return; }
    setBusy(true);
    const r = await svc.jobChange(body, letter);
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.ok('Job change saved. The employee has been told.'); onDone(); onClose();
  }
  return (
    <Modal guard open title={`Job change · ${employee.full_name}`} onClose={onClose} width={680}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save change'}</button></>}>
      <div className="stack">
        {errs.detail && <Banner kind="error">{errs.detail}</Banner>}
        <Banner>Change only what is new. The change applies from now, is added to the employee's history and the employee is notified.</Banner>
        <div className="two-col">
          <SelectField label="What kind of change" allowEmpty={false} value={f.event_type ?? ''} onChange={set('event_type')} options={EVENTS} error={errs.event_type} />
          <DateField label="Effective from" value={f.effective_date ?? ''} onChange={set('effective_date')} error={errs.effective_date} />
        </div>
        <div className="two-col">
          <SelectField label="Designation" allowEmpty={false} value={f.designation_id ?? ''} onChange={set('designation_id')} options={opt(desigs.data)} error={errs.designation_id} />
          <SelectField label="Department" allowEmpty={false} value={f.department_id ?? ''} onChange={set('department_id')} options={opt(depts.data)} error={errs.department_id} />
          <SelectField label="Branch" value={f.branch_id ?? ''} onChange={set('branch_id')} options={opt(branches.data)} placeholder="No branch" error={errs.branch_id} />
          <EmployeeCombobox labelText="Reports to" value={f.reports_to_id ?? ''} onChange={set('reports_to_id')} items={(people.data?.items ?? []).filter((p) => p.id !== employee.id)}
            loading={people.loading} failed={!!people.error} error={errs.reports_to_id} placeholder="Nobody" />
          <SelectField label="Employment type" allowEmpty={false} value={f.employment_type ?? ''} onChange={set('employment_type')} options={EMPLOYMENT_TYPES} error={errs.employment_type}
            hint={FIXED_TERM.includes(employee.employment_type ?? '') && !FIXED_TERM.includes(f.employment_type ?? '') ? 'Moving to full / part time clears the end date.' : undefined} />
          {FIXED_TERM.includes(f.employment_type ?? '') && <DateField label="Employment ends on" value={f.employment_end_date ?? ''} onChange={set('employment_end_date')} error={errs.employment_end_date} />}
        </div>
        <TextField label="Note" multiline rows={2} value={f.note ?? ''} onChange={set('note')} error={errs.note} placeholder="Shown in the history" />
        <div className="field"><label>Letter (optional)</label>
          {letter ? <div className="row-actions"><span>{letter.name}</span><button className="btn btn-sm" onClick={() => setLetter(null)}>Remove</button></div>
            : <FileUpload onFiles={(fs) => setLetter(fs[0] ?? null)} label="Attach a promotion / transfer letter" />}
        </div>
      </div>
    </Modal>
  );
}

/** Batch 46: internship / experience certificate as a PDF (also kept in the employee's documents). */
export function CertificateDialog({ employee, onClose, onDone }: { employee: Employee | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [kind, setKind] = useState<'INTERNSHIP' | 'EXPERIENCE'>('EXPERIENCE');
  const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [issue, setIssue] = useState(today());
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  useEffect(() => { if (employee) { setKind(employee.employment_type === 'INTERN' ? 'INTERNSHIP' : 'EXPERIENCE'); setFrom(''); setTo(''); setIssue(today()); setErrs({}); } }, [employee]);
  if (!employee) return null;
  async function go() {
    if (!employee) return;
    setBusy(true);
    const r = await svc.certificate({ employee_id: employee.id, kind, from_date: from || undefined, to_date: to || undefined, issue_date: issue || undefined });
    setBusy(false);
    if (!r.ok || !r.data) { setErrs(fieldErrors(r)); toast.err(explain(r)); return; }
    downloadBlob(r.data.blob, r.data.filename); toast.ok('Certificate made. A copy is saved in the employee\'s documents.'); onDone(); onClose();
  }
  return (
    <Modal open title={`Certificate · ${employee.full_name}`} onClose={onClose} width={520}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void go()}><Download size={15} /> {busy ? 'Making…' : 'Make PDF'}</button></>}>
      <div className="stack">
        <SelectField label="Certificate" allowEmpty={false} value={kind} onChange={(v) => setKind(v as typeof kind)} error={errs.kind}
          options={[{ value: 'EXPERIENCE', label: 'Experience certificate' }, { value: 'INTERNSHIP', label: 'Internship certificate' }]}
          hint={kind === 'INTERNSHIP' ? 'Only for someone who is or was an intern.' : undefined} />
        <div className="two-col">
          <DateField label="From (optional)" value={from} onChange={setFrom} error={errs.from_date} hint="Default: joining date." />
          <DateField label="To (optional)" value={to} onChange={setTo} error={errs.to_date} hint="Default: end date or today." />
        </div>
        <DateField label="Issue date" value={issue} onChange={setIssue} error={errs.issue_date} />
        <div className="small muted">The PDF is downloaded now and kept in the employee's documents. The employee is told.</div>
      </div>
    </Modal>
  );
}
