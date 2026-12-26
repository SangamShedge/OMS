import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserCheck } from 'lucide-react';
import { Card, Banner } from '../../components/Page';
import { Modal } from '../../components/Modal';
import { Guide } from '../../components/Guide';
import { TextField, SelectField, DateField, Toggle } from '../../components/Field';
import { EmployeeSelect } from '../../components/EmployeePicker';
import { useRefs } from '../../components/useRefs';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { explain, fieldErrors } from '../../core/helpers';
import { encodeId } from '../../core/idcode';
import { checkAccount, checkIfsc, checkMobile, checkPan, checkUan, checkUpi, compact } from '../../core/validate';
import { fmtDate, fmtInr, fmtLpa } from '../../core/format';
import * as svc from '../../services/recruitment';
import * as accounts from '../../services/accounts';
import * as loc from '../../services/location';
import type { FieldErrors } from '../../models/common';
import type { ApplicantDetail, CheckStatus } from '../../models/recruitment';
import { EMPLOYMENT_TYPES, FIXED_TERM } from '../../models/employees';
import { Checklist } from './VerificationTab';
import type { Apply } from './VerificationTab';
import { SIMPLE_MODE_HINT, usePayslipMode } from '../payroll/usePayslipMode';

const DATA_KEYS = ['pan_number', 'pf_uan', 'vpf_percentage', 'esi_ip_number', 'tax_regime', 'bank_account_number', 'bank_ifsc', 'bank_name', 'bank_branch', 'upi_id',
  'emergency_contact_name', 'emergency_contact_number', 'emergency_contact_relation', 'employment_type', 'employment_end_date', 'work_email', 'login_email_source'] as const;

export function OnboardingTab({ d, apply, canOnboard }: { d: ApplicantDetail; apply: Apply; canOnboard: boolean }) {
  const nav = useNavigate(); const toast = useToast(); const { can } = useAuth();
  const { isSimple } = usePayslipMode();
  const refs = useRefs();
  const roles = useApi(() => (can('access.manage') ? accounts.accessRoleList({ is_active: true }) : Promise.resolve({ ok: true as const, status: 200, message: '', data: [], errors: {}, raw: {} })), []);
  const a = d.applicant, offer = d.current_offer;
  const [f, setF] = useState<Record<string, string>>({});
  const [errs, setErrs] = useState<FieldErrors>({}); const [top, setTop] = useState(''); const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false); const [createUser, setCreateUser] = useState(can('employee.create_user'));
  const [result, setResult] = useState<ApplicantDetail | null>(null); const [cErr, setCErr] = useState('');
  const saved = a.onboarding_data ?? {};
  const savedForm = JSON.stringify({
    joining_date: a.joining_date ?? '', department_id: String(a.department?.id ?? ''), designation_id: String(a.designation?.id ?? ''), branch_id: String(a.branch?.id ?? ''),
    reports_to_id: String(a.reports_to?.id ?? ''), access_role_id: String(a.access_role?.id ?? ''), work_state_id: String(saved.work_state_id ?? ''),
    ...Object.fromEntries(DATA_KEYS.map((key) => [key, String(saved[key] ?? '')])),
  });
  useEffect(() => {
    setF(JSON.parse(savedForm) as Record<string, string>);
  }, [a.id, savedForm]);
  const set = (k: string) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const statesList = useApi(() => loc.states(), []);
  const stateOpts = (statesList.data ?? []).map((st) => ({ value: String(st.id), label: st.state_name }));
  const live = a.stage === 'ONBOARDING' && canOnboard;

  async function save(): Promise<boolean> {
    const e = compact({
      pan_number: checkPan(f.pan_number), pf_uan: checkUan(f.pf_uan), vpf_percentage: f.vpf_percentage && (Number.isNaN(Number(f.vpf_percentage)) || Number(f.vpf_percentage) > 88) ? 'Enter a number from 0 to 88.' : '', bank_account_number: checkAccount(f.bank_account_number), bank_ifsc: checkIfsc(f.bank_ifsc),
      upi_id: checkUpi(f.upi_id), emergency_contact_number: checkMobile(f.emergency_contact_number, 'Emergency contact number'),
    });
    if (f.login_email_source === 'WORK' && !(f.work_email ?? '').trim()) e.work_email = 'Enter the work email the login should use.';
    else if ((f.work_email ?? '').trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.work_email.trim())) e.work_email = 'Enter a valid email.';
    setErrs(e); setTop('');
    if (Object.keys(e).length) { setTop('Please fix the highlighted fields.'); return false; }
    const body: Record<string, unknown> = {};
    if (f.joining_date) body.joining_date = f.joining_date;
    (['designation_id', 'department_id', 'branch_id', 'reports_to_id'] as const).forEach((k) => { if (f[k]) body[k] = Number(f[k]); });
    if (f.access_role_id && can('access.manage')) body.access_role_id = Number(f.access_role_id);
    const data: Record<string, unknown> = {};
    DATA_KEYS.forEach((k) => { if (f[k]) data[k] = f[k]; });
    const savedLocation = a.onboarding_data ?? {};
    if (f.work_state_id !== undefined && f.work_state_id !== String(savedLocation.work_state_id ?? '')) {
      data.work_state_id = f.work_state_id ? Number(f.work_state_id) : null;
    }
    if (Object.keys(data).length) body.onboarding_data = data;
    setBusy(true);
    const r = await svc.applicantOnboarding(a.id, body);
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); setTop(explain(r)); toast.err(explain(r)); return false; }
    apply(r); return true;
  }
  async function setCheck(key: string, status: CheckStatus) {
    setBusy(true);
    const response = await svc.applicantOnboarding(a.id, { checks: [{ key, status }] });
    setBusy(false);
    apply(response, true);
  }
  async function convert() {
    setBusy(true); setCErr('');
    const r = await svc.applicantConvert(a.id, createUser);
    setBusy(false);
    if (!r.ok || !r.data) { setCErr(explain(r)); return; }
    apply(r); setConfirmOpen(false); setResult(r.data);
  }

  if (a.stage === 'APPLICANT' || a.stage === 'VERIFICATION' || (a.stage === 'CLOSED' && d.onboarding_checks.length === 0)) {
    return <Card><Banner kind="info">Onboarding starts after verification is completed. {a.stage === 'VERIFICATION' ? 'Finish the Verification tab first.' : ''}</Banner></Card>;
  }
  const T = (k: string, label: string, p: Partial<React.ComponentProps<typeof TextField>> = {}) => <TextField label={label} value={f[k] ?? ''} onChange={set(k)} error={errs[k]} disabled={!live} {...p} />;
  const sel = (k: string, label: string, options: { value: string; label: string }[], p: { info?: React.ReactNode } = {}) => <SelectField label={label} value={f[k] ?? ''} onChange={set(k)} options={options} error={errs[k]} disabled={!live} {...p} />;

  return (
    <div className="stack">
      {a.stage === 'COMPLETED' && <Banner kind="success">Joined. The employee record exists. {d.employee && <button className="btn btn-sm" onClick={() => nav(`/employees/${encodeId(d.employee!.id)}`)}>View employee {d.employee.employee_code}</button>}</Banner>}
      {top && <Banner kind="error">{top}</Banner>}
      {d.login_conflict && a.stage !== 'COMPLETED' && (
        <div className="login-conflict" role="alert">
          <b>This candidate's login details are already in use</b>
          <p>{d.login_conflict.message}</p>
          {live && <div className="row">
            <button className="btn btn-sm" onClick={() => { set('login_email_source')('WORK'); window.setTimeout(() => document.getElementById('work-email-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0); }}>Use a work email for the login</button>
            <button className="btn btn-sm" onClick={async () => { if (await save()) { setCreateUser(false); setCErr(''); setConfirmOpen(true); } }}>Convert without a login</button>
          </div>}
        </div>
      )}
      <Card>
        <h3>Joining</h3>
        <div className="form-3">
          <DateField label="Joining date" value={f.joining_date ?? ''} onChange={set('joining_date')} error={errs.joining_date} disabled={!live}
            info="Salary starts on the payroll cycle start that contains this date. Days before the joining date are unpaid automatically." />
          {sel('employment_type', 'Employment type', EMPLOYMENT_TYPES, { info: 'Full time by default. For an intern or contract, set the end date too.' })}
          {FIXED_TERM.includes(f.employment_type ?? '') && <DateField label="Employment ends on" value={f.employment_end_date ?? ''} onChange={set('employment_end_date')} error={errs.employment_end_date} disabled={!live} min={f.joining_date || undefined} />}
          {sel('department_id', 'Department', refs.departments)}{sel('designation_id', 'Designation', refs.designations)}{sel('branch_id', 'Branch', refs.branches)}
          <EmployeeSelect labelText="Reports to" value={f.reports_to_id ?? ''} onChange={set('reports_to_id')} error={errs.reports_to_id} disabled={!live} placeholder="Nobody" />
          {can('access.manage') && sel('access_role_id', 'Access role', (roles.data ?? []).map((r) => ({ value: String(r.id), label: r.name })), { info: 'The permissions the new employee’s login gets. Needs the Access roles permission.' })}
        </div>
        {offer && <div className="small muted" style={{ marginTop: 8 }}>Salary comes from the accepted offer: {offer.annual_ctc ? `${fmtLpa(offer.annual_ctc)} (${fmtInr(offer.monthly_gross)} / month)` : fmtInr(offer.monthly_gross)}, structure {offer.salary_structure?.name}, joining {fmtDate(offer.joining_date)}.</div>}
      </Card>
      {live && <JoiningLink applicantId={a.id} />}
      <Card>
        <h3>Employee details</h3>
        <div className="form-3">
          {sel('work_state_id', 'Work state', stateOpts, { info: 'Where they work. Used for professional tax and labour welfare fund. It can differ from their home state.' })}
          {T('pan_number', 'PAN', { kind: 'upper-alnum', maxLength: 10 })}{T('pf_uan', 'PF UAN', { kind: 'digits', maxLength: 12, disabled: !live || isSimple, hint: isSimple ? SIMPLE_MODE_HINT : undefined })}{T('esi_ip_number', 'ESI IP number', { kind: 'digits', maxLength: 17, disabled: !live || isSimple, hint: isSimple ? SIMPLE_MODE_HINT : undefined })}{T('vpf_percentage', 'Voluntary PF %', { kind: 'percent', maxLength: 5, disabled: !live || isSimple, hint: isSimple ? SIMPLE_MODE_HINT : undefined })}
          {sel('tax_regime', 'Tax regime', [{ value: 'OLD', label: 'Old regime' }, { value: 'NEW', label: 'New regime' }])}
          {T('bank_account_number', 'Bank account number', { kind: 'digits', maxLength: 18 })}{T('bank_ifsc', 'IFSC', { kind: 'upper-alnum', maxLength: 11 })}
          {T('bank_name', 'Bank name')}{T('bank_branch', 'Bank branch')}{T('upi_id', 'UPI id', { kind: 'no-space' })}
          <div id="work-email-box">{T('work_email', 'Work email', { kind: 'no-space', type: 'email', hint: 'Optional. The company email, if they have one.' })}</div>
          {sel('login_email_source', 'Login uses', [{ value: 'PERSONAL', label: 'Personal email' }, { value: 'WORK', label: 'Work email' }], { info: 'Which email the login (and Google sign-in) uses. Work needs a work email.' })}
          {T('emergency_contact_name', 'Emergency contact name', { kind: 'name' })}{T('emergency_contact_number', 'Emergency contact number', { kind: 'digits', maxLength: 10 })}{T('emergency_contact_relation', 'Relation')}
        </div>
        {live && <div style={{ marginTop: 12 }}><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save details'}</button></div>}
      </Card>
      <Card>
        <h3>Onboarding checks</h3>
        <Checklist checks={d.onboarding_checks} canEdit={live && !busy} onSet={setCheck} />
      </Card>
      {live && (
        <Card>
          <h3>Confirm joining</h3>
          <p className="muted">One step creates the employee, assigns the salary from the accepted offer, creates the login and adds leave balances for the year. It cannot be undone from here.</p>
          <button className="btn btn-primary" onClick={async () => { if (await save()) { setCErr(''); setConfirmOpen(true); } }}><UserCheck size={16} /> Save and confirm joining</button>
        </Card>
      )}
      <Guide title="What “Confirm joining” does"><ol><li>Creates the employee (code EMP-…) from the applicant and these details; documents are copied across.</li><li>Assigns the salary from the accepted offer, starting at the payroll cycle that contains the joining date.</li><li>Creates the login (if you leave it on) and emails the credentials.</li><li>Adds the year’s leave balances for every active leave type.</li></ol></Guide>

      <Modal open={confirmOpen} title="Confirm joining" onClose={() => setConfirmOpen(false)} width={520}
        footer={<><button className="btn" onClick={() => setConfirmOpen(false)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={convert}>{busy ? 'Creating…' : 'Create employee'}</button></>}>
        <div className="stack-sm">
          <p>{a.full_name} joins on <b>{fmtDate(f.joining_date || a.joining_date)}</b>. This creates the employee, the salary assignment and leave balances.</p>
          <Toggle label="Also create a login" checked={createUser} onChange={setCreateUser} disabled={!can('employee.create_user')}
            info={can('employee.create_user') ? 'The employee gets a username (their employee code) and the credentials are emailed.' : 'You need the “create user” permission to create a login. You can create it later from the employee page.'} />
          {cErr && <Banner kind="error">{cErr}</Banner>}
        </div>
      </Modal>
      <Modal open={!!result} title="Employee created" onClose={() => setResult(null)} width={480}
        footer={<><button className="btn" onClick={() => setResult(null)}>Close</button>{result?.employee && <button className="btn btn-primary" onClick={() => nav(`/employees/${encodeId(result.employee!.id)}`)}>View employee</button>}</>}>
        {result && <div className="stack-sm">
          <Banner kind="success"><b>{result.employee?.employee_code}</b> was created for {result.applicant.full_name}.</Banner>
          {result.salary_assignment && <div>Salary assigned from <b>{fmtDate(result.salary_assignment.effective_from)}</b>{result.salary_assignment.annual_ctc ? `: ${fmtLpa(result.salary_assignment.annual_ctc)}` : ''}.</div>}
          {result.user_account ? <div>Login: <b>{result.user_account.username}</b> (credentials emailed to {result.user_account.email}).</div> : <div className="muted">No login was created. Add it from the employee page.</div>}
        </div>}
      </Modal>
    </div>
  );
}

/** Batch 46: email the candidate a personal link to fill in their own details and upload documents. */
function JoiningLink({ applicantId }: { applicantId: number }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<{ sent_at: string | null; submitted_at: string | null } | null>(null);
  async function send() {
    setBusy(true); const r = await svc.preboardingSend(applicantId); setBusy(false);
    if (!r.ok || !r.data) { toast.err(explain(r)); return; }
    setSent(r.data); toast.ok('Joining link emailed to the candidate.');
  }
  return (
    <Card>
      <div className="row-between">
        <div><h3>Joining link</h3><div className="small muted">Email the candidate a personal link to fill in their details (address, PAN, bank, emergency contact) and upload documents. Sending again re-sends the same link.</div>
          {sent && <div className="small" style={{ marginTop: 6 }}>Sent {fmtDate(sent.sent_at)}{sent.submitted_at ? ` · submitted ${fmtDate(sent.submitted_at)}` : ' · not submitted yet'}. Documents they upload appear in the applicant’s documents.</div>}</div>
        <button className="btn" disabled={busy} onClick={() => void send()}>{busy ? 'Sending…' : sent ? 'Send again' : 'Send joining link'}</button>
      </div>
    </Card>
  );
}
