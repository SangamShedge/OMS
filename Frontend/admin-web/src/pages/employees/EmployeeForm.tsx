import { useEffect, useMemo, useState } from 'react';
import { useConfirmLeave, useLeaveGuard } from '../../components/SaveBar';
import { useNavigate, useParams } from 'react-router-dom';
import { X } from 'lucide-react';
import { PageHeader, Card, Banner, BackLink } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { Tabs } from '../../components/Tabs';
import { TextField, SelectField, DateField, Toggle } from '../../components/Field';
import { PhotoPicker, FileUpload } from '../../components/FileUpload';
import { EmployeeCombobox } from '../../components/EmployeePicker';
import { LocationPicker } from '../../components/LocationPicker';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { fieldErrors, explain } from '../../core/helpers';
import { decodeId, encodeId } from '../../core/idcode';
import * as svc from '../../services/employees';
import * as accounts from '../../services/accounts';
import * as loc from '../../services/location';
import type { FieldErrors } from '../../models/common';
import { EMPLOYMENT_TYPES, FIXED_TERM } from '../../models/employees';
import type { Employee } from '../../models/employees';
import type { LocationValue } from '../../models/location';
import { checkAccount, checkEmail, checkIfsc, checkMobile, checkName, checkPan, checkPincode, checkUan, checkUpi, compact } from '../../core/validate';
import type { InputKind } from '../../core/validate';
import { SIMPLE_MODE_HINT, usePayslipMode } from '../payroll/usePayslipMode';
import './employees.css';

type F = Record<string, string>;
const TEXT = ['first_name', 'middle_name', 'last_name', 'date_of_birth', 'gender', 'mobile', 'alternate_mobile', 'personal_email', 'work_email', 'address', 'pincode',
  'joining_date', 'emergency_contact_name', 'emergency_contact_number', 'emergency_contact_relation',
  'pf_uan', 'vpf_percentage', 'esi_ip_number', 'pan_number', 'tax_regime', 'bank_account_number', 'bank_ifsc', 'bank_name', 'bank_branch', 'upi_id', 'probation_end_date', 'employment_end_date', 'old_staff_number', 'biometric_id'] as const;
const TAB_OF: Record<string, string> = {
  joining_date: 'job', old_staff_number: 'job', biometric_id: 'job', probation_end_date: 'job', employment_type: 'job', employment_end_date: 'job', branch_id: 'job', department_id: 'job', designation_id: 'job', access_role_id: 'job', reports_to_id: 'job', work_state: 'job', create_user: 'job',
  pf_uan: 'bank', vpf_percentage: 'bank', esi_ip_number: 'bank', pan_number: 'bank', tax_regime: 'bank', bank_account_number: 'bank', bank_ifsc: 'bank', bank_name: 'bank', bank_branch: 'bank', upi_id: 'bank',
  documents: 'docs',
};

function blank(e?: Employee): F {
  const f: F = Object.fromEntries(TEXT.map((k) => [k, e ? ((e[k] as string | null) ?? '') : '']));
  f.branch_id = e?.branch?.id ? String(e.branch.id) : '';
  f.login_email_source = e?.login_email_source ?? 'PERSONAL';
  f.department_id = e?.department_ref?.id ? String(e.department_ref.id) : '';
  f.designation_id = e?.designation_ref?.id ? String(e.designation_ref.id) : '';
  f.access_role_id = e?.access_role?.id ? String(e.access_role.id) : '';
  f.reports_to_id = e?.reports_to?.id ? String(e.reports_to.id) : '';
  f.work_state = e?.work_state ? String(e.work_state) : '';
  f.employment_type = e?.employment_type ?? 'FULL_TIME';
  return f;
}

export default function EmployeeForm() {
  const { id: code } = useParams();
  const editing = code !== undefined;
  const id = decodeId(code); // null when the link is not a valid code
  const nav = useNavigate();
  const toast = useToast();
  const { can } = useAuth();
  const { isSimple } = usePayslipMode();
  const detail = useApi(() => (editing ? (id ? svc.employeeDetail(id) : Promise.resolve({ ok: false, status: 404, message: 'This employee link is not valid.', data: null, errors: {}, raw: {} })) : Promise.resolve({ ok: true, status: 200, message: '', data: null, errors: {}, raw: {} })), [id]);
  const branches = useApi(() => accounts.branchList({ is_active: true }), []);
  const depts = useApi(() => svc.departmentList({ is_active: true }), []);
  const desigs = useApi(() => svc.designationList({ is_active: true }), []);
  const roles = useApi(() => (can('access.manage') ? accounts.accessRoleList({ is_active: true }) : Promise.resolve({ ok: true, status: 200, message: '', data: [], errors: {}, raw: {} })), []);
  const people = useApi(() => svc.employeeList({ scope: 'all' }), []);
  const states = useApi(() => loc.states(), []);

  const [tab, setTab] = useState('personal');
  const [f, setF] = useState<F>(blank());
  const [place, setPlace] = useState<LocationValue | null>(null);
  const [remote, setRemote] = useState(false);
  const [createUser, setCreateUser] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [docs, setDocs] = useState<File[]>([]);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [top, setTop] = useState('');
  const emp = detail.data;
  useEffect(() => { if (top) { toast.err(top); setTop(''); } }, [top, toast]);

  useEffect(() => { if (emp) { setF(blank(emp)); setRemote(emp.attendance_location_exempt); } }, [emp]);
  const set = (k: string) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  // queued: warn before leaving with unsaved changes (sidebar links, closing the tab, Cancel)
  const baseForm = useMemo(() => JSON.stringify(blank(emp ?? undefined)), [emp]);
  const dirty = (!editing || !!emp) && (JSON.stringify(f) !== baseForm || !!photo || docs.length > 0 || (!!emp && remote !== emp.attendance_location_exempt));
  useLeaveGuard(dirty, 'You changed this employee but have not saved. If you leave now, those changes are lost.');
  const leave = useConfirmLeave(dirty, 'You changed this employee but have not saved. If you leave now, those changes are lost.');
  const T = (k: string, label: string, x: { required?: boolean; type?: string; kind?: InputKind; maxLength?: number; multiline?: boolean; disabled?: boolean; hint?: string } = {}) =>
    <TextField label={label} value={f[k] ?? ''} onChange={set(k)} error={errs[k]} {...x} />;
  const S = (k: string, label: string, options: { value: string; label: string }[], required = false, disabled = false) =>
    <SelectField label={label} value={f[k] ?? ''} onChange={set(k)} options={options} error={errs[k]} required={required} disabled={disabled} />;

  const tabsWithErrors = new Set(Object.keys(errs).map((k) => TAB_OF[k] ?? 'personal'));

  async function save() {
    const e: FieldErrors = compact({
      first_name: checkName(f.first_name, 'First name', { required: true }),
      middle_name: checkName(f.middle_name, 'Middle name'),
      last_name: checkName(f.last_name, 'Last name', { required: true }),
      mobile: checkMobile(f.mobile),
      alternate_mobile: checkMobile(f.alternate_mobile, 'Alternate mobile'),
      personal_email: checkEmail(f.personal_email, 'Personal email'),
      work_email: f.login_email_source === 'WORK' && !(f.work_email ?? '').trim() ? 'Enter the work email the login should use.' : checkEmail(f.work_email, 'Work email'),
      pincode: checkPincode(f.pincode),
      emergency_contact_number: checkMobile(f.emergency_contact_number, 'Emergency number'),
      pf_uan: checkUan(f.pf_uan),
      vpf_percentage: f.vpf_percentage !== '' && (Number.isNaN(Number(f.vpf_percentage)) || Number(f.vpf_percentage) < 0 || Number(f.vpf_percentage) > 88) ? 'Enter a number from 0 to 88.' : '',
      pan_number: checkPan(f.pan_number),
      bank_account_number: checkAccount(f.bank_account_number),
      bank_ifsc: checkIfsc(f.bank_ifsc),
      upi_id: checkUpi(f.upi_id),
    });
    if (Object.keys(e).length) {
      setErrs(e); setTop('Please fix the highlighted fields.');
      const first = Object.keys(e)[0];
      setTab(TAB_OF[first] ?? 'personal');
      return;
    }

    const body: Record<string, unknown> = { ...f };
    if (place) { body.state = place.stateName ?? ''; body.district = place.districtName ?? ''; body.taluka = place.talukaName ?? ''; }
    body.attendance_location_exempt = remote;
    if (!editing && createUser) body.create_user = true;
    if (!can('access.manage')) delete body.access_role_id;
    // batch 51: empty on create is left out; on edit an emptied number is sent as '' to clear it
    if (!String(body.biometric_id ?? '').trim()) { if (editing && detail.data?.biometric_id) body.biometric_id = ''; else delete body.biometric_id; } else body.biometric_id = String(body.biometric_id).trim();
    if (!String(body.old_staff_number ?? '').trim()) { if (editing && detail.data?.old_staff_number) body.old_staff_number = ''; else delete body.old_staff_number; } else body.old_staff_number = String(body.old_staff_number).trim();
    // batch 46: no end date for full / part time; clear a saved one when it is no longer wanted
    if (!FIXED_TERM.includes(String(body.employment_type)) || !body.employment_end_date) { if (editing && detail.data?.employment_end_date) body.employment_end_date = ''; else delete body.employment_end_date; }
    // batch 29: an end date puts the employee on probation; confirm / extend happen on the Probation page
    if (!body.probation_end_date || (editing && detail.data?.confirmation_status === 'CONFIRMED')) delete body.probation_end_date;
    setBusy(true); setErrs({}); setTop('');
    const files = { photo, documents: docs };
    const r = editing ? await svc.employeeUpdate(id as number, body, files) : await svc.employeeCreate(body, files);
    setBusy(false);
    toast.result(r);
    if (!r.ok) {
      const fe = fieldErrors(r);
      setErrs(fe); setTop(explain(r));
      const first = Object.keys(fe)[0];
      if (first) setTab(TAB_OF[first] ?? 'personal');
      return;
    }
    nav(r.data?.id ? `/employees/${encodeId(r.data.id)}` : '/employees');
  }

  const opt = <T extends { id: number; name: string }>(l: T[] | null) => (l ?? []).map((x) => ({ value: String(x.id), label: x.name }));
  const tabs = [
    { id: 'personal', label: 'Personal', dot: tabsWithErrors.has('personal') },
    { id: 'job', label: 'Job', dot: tabsWithErrors.has('job') },
    { id: 'bank', label: 'Statutory & bank', dot: tabsWithErrors.has('bank') },
    { id: 'docs', label: 'Documents', dot: tabsWithErrors.has('docs') },
  ];

  return (
    <div className="emp-form">
      <BackLink to={editing ? `/employees/${code}` : '/employees'}>{editing ? 'Back to employee' : 'Back to employees'}</BackLink>
      <PageHeader title={editing ? 'Edit employee' : 'Add employee'} subtitle={emp ? `${emp.full_name} · ${emp.employee_code}` : undefined} />
      <Async loading={detail.loading} error={detail.error} hasData={!editing || !!emp} onRetry={detail.retry}>
        <Card>
          <Tabs tabs={tabs} active={tab} onChange={setTab} />
          <div className="tab-panel stack" key={tab} style={{ marginTop: 16 }}>
            {tab === 'personal' && <>
              <PhotoPicker name={`${f.first_name} ${f.last_name}`} currentUrl={emp?.profile_photo} file={photo} onChange={setPhoto} />
              <div className="three-col">{T('first_name', 'First name', { required: true, kind: 'name', maxLength: 50 })}{T('middle_name', 'Middle name', { kind: 'name', maxLength: 50 })}{T('last_name', 'Last name', { required: true, kind: 'name', maxLength: 50 })}</div>
              <div className="three-col">
                <DateField label="Date of birth" value={f.date_of_birth} onChange={set('date_of_birth')} error={errs.date_of_birth} />
                {S('gender', 'Gender', [{ value: 'MALE', label: 'Male' }, { value: 'FEMALE', label: 'Female' }, { value: 'OTHER', label: 'Other' }])}
                {T('personal_email', 'Personal email', { type: 'email', kind: 'no-space' })}
              </div>
              <div className="two-col">
                {T('work_email', 'Work email', { type: 'email', kind: 'no-space', hint: 'Optional. The company email, if they have one.' })}
                <SelectField label="Login uses" allowEmpty={false} value={f.login_email_source || 'PERSONAL'} onChange={set('login_email_source')}
                  options={[{ value: 'PERSONAL', label: 'Personal email' }, { value: 'WORK', label: 'Work email' }]}
                  info="The email they sign in with (and that Google sign-in must match)."
                  hint={(editing && ((f.login_email_source === 'WORK' ? f.work_email : f.personal_email) ?? '').trim() !== ((emp?.login_email_source === 'WORK' ? emp?.work_email : emp?.personal_email) ?? '') && !!(emp?.login_email_source === 'WORK' ? emp?.work_email : emp?.personal_email)) ? 'Google sign-in will need to be connected again with the new email.' : undefined} />
              </div>
              <div className="two-col">{T('mobile', 'Mobile', { kind: 'digits', maxLength: 10 })}{T('alternate_mobile', 'Alternate mobile', { kind: 'digits', maxLength: 10 })}</div>
              <div className="section-title">Address</div>
              {T('address', 'Address', { multiline: true })}
              <div className="two-col">
                <LocationPicker initialState={emp?.state} initialDistrict={emp?.district} initialTaluka={emp?.taluka} onChange={setPlace}
                  pincode={{ value: f.pincode ?? '', onChange: set('pincode'), error: errs.pincode }} allowTyping
                  errors={{ state: errs.state, district: errs.district, taluka: errs.taluka }} />
              </div>
              <div className="section-title">Emergency contact</div>
              <div className="three-col">{T('emergency_contact_name', 'Name', { kind: 'name' })}{T('emergency_contact_number', 'Number', { kind: 'digits', maxLength: 10 })}{T('emergency_contact_relation', 'Relation', { kind: 'name' })}</div>
            </>}
            {tab === 'job' && <>
              <div className="three-col">{(branches.data?.length ?? 0) > 0
                ? S('branch_id', 'Branch (optional)', opt(branches.data))
                : <div className="field"><label>Branch</label><span className="hint">No branches set up. This is fine: attendance uses the organization location.</span></div>}{S('department_id', 'Department', opt(depts.data))}{S('designation_id', 'Designation', opt(desigs.data))}</div>
              <div className="three-col">
                <DateField label="Joining date" value={f.joining_date} onChange={set('joining_date')} error={errs.joining_date} />
                <DateField label="Probation ends on" value={f.probation_end_date} onChange={set('probation_end_date')} error={errs.probation_end_date} min={f.joining_date || undefined}
                  hint={detail.data?.confirmation_status === 'CONFIRMED' ? `Confirmed${detail.data.confirmed_on ? ` on ${detail.data.confirmed_on}` : ''}.` : detail.data?.confirmation_status === 'ON_PROBATION' ? 'To change it, use Extend on the Probation page.' : 'Leave empty when there is no probation.'} />
                <EmployeeCombobox labelText="Reports to" value={f.reports_to_id ?? ''} onChange={set('reports_to_id')}
                  items={(people.data?.items ?? []).filter((person) => person.id !== id)} loading={people.loading}
                  failed={!!people.error} error={errs.reports_to_id} placeholder="Nobody" />
                {S('access_role_id', 'Access role', opt(roles.data), false, !can('access.manage'))}
              </div>
              <div className="two-col">
                <SelectField label="Employment type" allowEmpty={false} value={f.employment_type} onChange={set('employment_type')} error={errs.employment_type} options={EMPLOYMENT_TYPES}
                  info="Full time and part time have no end date. Choose Intern, Contract or Consultant when the person works for a fixed period." />
                {FIXED_TERM.includes(f.employment_type) && <DateField label="Employment ends on" value={f.employment_end_date} onChange={set('employment_end_date')} error={errs.employment_end_date} min={f.joining_date || undefined}
                  hint="HR gets a reminder before this date. Leave empty if not known yet." />}
                <TextField label="Old staff number (optional)" value={f.old_staff_number ?? ''} onChange={set('old_staff_number')} error={errs.old_staff_number} maxLength={30}
                  placeholder="From your previous system" info="The number this person had in your old system or payroll. Search finds it, and imports can use it instead of the employee code. The employee code itself is given automatically." />
                <TextField label="Device ID (optional)" value={f.biometric_id ?? ''} onChange={set('biometric_id')} error={errs.biometric_id} maxLength={30}
                  placeholder="e.g. 1024" info="This person's number in your fingerprint / face attendance machine. Attendance files from the machine use it to find the right employee. Must be different for every employee." />
              </div>
              <div className="two-col">
                {S('work_state', 'Work state', (states.data ?? []).map((s) => ({ value: String(s.id), label: s.state_name })))}
              </div>
              <Toggle label="Remote / work from home" hint="Skips the branch location check when marking attendance." checked={remote} onChange={setRemote} />
              {!editing && can('employee.create_user') && <div className="login-toggle"><Toggle label="Create a login for this employee" hint="They can sign in to the mobile app right away." checked={createUser} onChange={setCreateUser} /></div>}
            </>}
            {tab === 'bank' && <>
              <div className="section-title">Statutory</div>
              {isSimple && <Banner kind="info">PF UAN, ESI IP number and Voluntary PF are disabled in <b>Simple</b> payslip mode. Switch to <b>Full</b> in Payroll settings to edit them. PAN and Tax regime still apply for TDS.</Banner>}
              <div className="three-col">{T('pf_uan', 'PF UAN', { kind: 'digits', maxLength: 12, disabled: isSimple, hint: isSimple ? SIMPLE_MODE_HINT : undefined })}{T('esi_ip_number', 'ESI IP number', { kind: 'digits', maxLength: 17, disabled: isSimple, hint: isSimple ? SIMPLE_MODE_HINT : undefined })}{T('pan_number', 'PAN', { kind: 'upper-alnum', maxLength: 10 })}</div>
              <div className="two-col">{T('vpf_percentage', 'Voluntary PF %', { kind: 'percent', maxLength: 5, disabled: isSimple, hint: isSimple ? SIMPLE_MODE_HINT : undefined })}</div>
              <div className="hint small muted" style={{ marginTop: -6 }}>Extra PF the employee chooses to pay, 0 to 88 percent of the PF wage. It is deducted only when the payroll PF type (Payroll → Settings) is “Voluntary PF”. Leave 0 otherwise.</div>
              {S('tax_regime', 'Tax regime', [{ value: 'OLD', label: 'Old regime' }, { value: 'NEW', label: 'New regime' }])}
              <div className="section-title">Bank</div>
              <div className="two-col">{T('bank_account_number', 'Account number', { kind: 'digits', maxLength: 18 })}{T('bank_ifsc', 'IFSC', { kind: 'upper-alnum', maxLength: 11 })}</div>
              <div className="three-col">{T('bank_name', 'Bank name')}{T('bank_branch', 'Bank branch')}{T('upi_id', 'UPI ID', { kind: 'no-space' })}</div>
            </>}
            {tab === 'docs' && <>
              {editing && <Banner kind="info">Files you add here are uploaded when you save. Existing documents are managed on the employee page.</Banner>}
              <FileUpload multiple onFiles={(fl) => setDocs((d) => [...d, ...fl])} />
              {errs.documents && <span className="err">{errs.documents}</span>}
              {docs.map((d, i) => (
                <div className="file-chip" key={`${d.name}${i}`}><span>{d.name}</span>
                  <button className="icon-btn" aria-label="Remove" onClick={() => setDocs(docs.filter((_, j) => j !== i))}><X size={16} /></button></div>
              ))}
            </>}
          </div>
        </Card>
        <div className="sticky-actions">
          <button className="btn" onClick={() => void leave(() => nav(-1))}>Cancel</button>
          <button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Create employee'}</button>
        </div>
      </Async>
    </div>
  );
}
