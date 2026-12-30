import { useEffect, useMemo, useState } from 'react';
import { useConfirmLeave, useLeaveGuard } from '../../components/SaveBar';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, X } from 'lucide-react';
import { PageHeader, Card, Banner, BackLink } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { TextField, SelectField, DateField } from '../../components/Field';
import { FileUpload } from '../../components/FileUpload';
import { FileLink } from '../../components/FileLink';
import { EmployeeSelect } from '../../components/EmployeePicker';
import { useRefs } from '../../components/useRefs';
import { useToast } from '../../components/Toast';
import { LocationPicker } from '../../components/LocationPicker';
import { useApi } from '../../core/useApi';
import { explain, fieldErrors } from '../../core/helpers';
import { decodeId, encodeId } from '../../core/idcode';
import { checkEmail, checkMobile, checkName, checkPincode, compact } from '../../core/validate';
import * as svc from '../../services/recruitment';
import type { FieldErrors } from '../../models/common';
import { DOC_TYPES, SOURCES } from '../../models/recruitment';
import type { ApplicantDetail, Education, Experience } from '../../models/recruitment';
import { pretty } from './recruitLabels';
import './recruitment.css';

type F = Record<string, string>;
const TEXT = ['first_name', 'middle_name', 'last_name', 'email', 'mobile', 'alternate_mobile', 'date_of_birth', 'gender', 'address', 'city', 'district', 'taluka', 'pincode',
  'position_title', 'source', 'applied_on', 'total_experience_years', 'current_company', 'current_designation', 'current_ctc', 'expected_ctc', 'notice_period_days', 'skills', 'remarks', 'linkedin_url'] as const;
const FAIL = { ok: false as const, status: 0, message: 'This applicant link is not valid.', data: null, errors: {}, raw: {} };

function blank(d?: ApplicantDetail | null): F {
  const a = d?.applicant;
  const f: F = Object.fromEntries(TEXT.map((k) => [k, a ? String((a as unknown as Record<string, unknown>)[k] ?? '') : '']));
  f.source = a?.source ?? 'OTHER';
  f.state_id = a?.state?.id ? String(a.state.id) : '';
  f.designation_id = a?.designation?.id ? String(a.designation.id) : '';
  f.department_id = a?.department?.id ? String(a.department.id) : '';
  f.branch_id = a?.branch?.id ? String(a.branch.id) : '';
  f.referred_by_id = a?.referred_by?.id ? String(a.referred_by.id) : '';
  f.assigned_to_id = a?.assigned_to?.id ? String(a.assigned_to.id) : '';
  return f;
}

/** Add / edit one applicant. Edit sends only what changed (the backend asks for that). */
export default function ApplicantForm() {
  const { id } = useParams();
  const editId = id ? decodeId(id) : null;
  const editing = !!id;
  const nav = useNavigate();
  const toast = useToast();
  const refs = useRefs();
  const existing = useApi(() => (editing ? (editId ? svc.applicantDetail(editId) : Promise.resolve(FAIL)) : Promise.resolve({ ok: true as const, status: 200, message: '', data: null, errors: {}, raw: {} })), [editId]);
  const [f, setF] = useState<F>(blank());
  const [edu, setEdu] = useState<Education[]>([]);
  const [exp, setExp] = useState<Experience[]>([]);
  const [resume, setResume] = useState<File | null>(null);
  const [docs, setDocs] = useState<{ file: File; type: string }[]>([]);
  const [removeDocs, setRemoveDocs] = useState<number[]>([]);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [top, setTop] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (existing.data) { setF(blank(existing.data)); setEdu(existing.data.applicant.education ?? []); setExp(existing.data.applicant.experience ?? []); }
  }, [existing.data]);
  const set = (k: string) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const initial = useMemo(() => blank(existing.data), [existing.data]);
  // queued: warn before leaving with unsaved changes. District / taluka are filled in by the location picker, so they don't count alone.
  const dirty = (!editing || !!existing.data) && (
    TEXT.some((k) => k !== 'district' && k !== 'taluka' && (f[k] ?? '') !== (initial[k] ?? ''))
    || ['designation_id', 'department_id', 'branch_id', 'referred_by_id', 'assigned_to_id'].some((k) => (f[k] ?? '') !== (initial[k] ?? ''))
    || !!resume || docs.length > 0 || removeDocs.length > 0
    || JSON.stringify(edu) !== JSON.stringify(existing.data?.applicant.education ?? [])
    || JSON.stringify(exp) !== JSON.stringify(existing.data?.applicant.experience ?? []));
  useLeaveGuard(dirty, 'You changed this applicant but have not saved. If you leave now, those changes are lost.');
  const leave = useConfirmLeave(dirty, 'You changed this applicant but have not saved. If you leave now, those changes are lost.');

  function validate(): FieldErrors {
    return compact({
      first_name: checkName(f.first_name, 'First name', { required: true }), last_name: checkName(f.last_name, 'Last name', { required: true }),
      email: checkEmail(f.email, 'Email', { required: true }), mobile: checkMobile(f.mobile, 'Mobile', { required: true }),
      alternate_mobile: checkMobile(f.alternate_mobile, 'Alternate mobile'), pincode: checkPincode(f.pincode),
    });
  }
  async function save() {
    const v = validate(); setErrs(v); setTop('');
    if (Object.keys(v).length) { setTop('Please fix the highlighted fields.'); return; }
    const body: Record<string, unknown> = {};
    Object.keys(f).forEach((k) => { if (!editing || f[k] !== initial[k]) body[k] = f[k] === '' ? (editing ? null : undefined) : f[k]; });
    ['state_id', 'designation_id', 'department_id', 'branch_id', 'referred_by_id', 'assigned_to_id'].forEach((k) => { if (k in body && body[k] != null) body[k] = Number(body[k]); });
    const cleanEdu = edu.filter((e) => e.degree.trim()); const cleanExp = exp.filter((e) => e.company.trim());
    if (!editing || JSON.stringify(cleanEdu) !== JSON.stringify(existing.data?.applicant.education ?? [])) body.education = cleanEdu;
    if (!editing || JSON.stringify(cleanExp) !== JSON.stringify(existing.data?.applicant.experience ?? [])) body.experience = cleanExp;
    if (removeDocs.length) body.remove_document_ids = removeDocs;
    setBusy(true);
    const files = { resume, documents: docs };
    const r = editing && editId ? await svc.applicantUpdate(editId, body, files) : await svc.applicantCreate(body, files);
    setBusy(false);
    if (!r.ok || !r.data) { setErrs(fieldErrors(r)); setTop(explain(r)); toast.err(explain(r)); return; }
    toast.result(r); nav(`/recruitment/applicants/${encodeId(r.data.applicant.id)}`);
  }

  const T = (k: string, label: string, p: Partial<React.ComponentProps<typeof TextField>> = {}) =>
    <TextField label={label} value={f[k]} onChange={set(k)} error={errs[k]} {...p} />;

  return (
    <div className="page recruit-page">
      <BackLink to={editing && editId ? `/recruitment/applicants/${encodeId(editId)}` : '/recruitment/applicants'}>Back</BackLink>
      <PageHeader title={editing ? 'Edit applicant' : 'Add applicant'} subtitle="Name, email and mobile are required. The rest can be added later." />
      <Async loading={editing && existing.loading} error={editing ? existing.error : null} hasData={!editing || !!existing.data} onRetry={existing.retry}>
        <div className="stack">
          {top && <Banner kind="error">{top}</Banner>}
          <Card>
            <h3>Personal</h3>
            <div className="form-3">
              {T('first_name', 'First name', { required: true, kind: 'name' })}{T('middle_name', 'Middle name', { kind: 'name' })}{T('last_name', 'Last name', { required: true, kind: 'name' })}
              {T('email', 'Email', { required: true, kind: 'no-space', type: 'email', hint: 'The offer letter is emailed here.' })}
              {T('mobile', 'Mobile', { required: true, kind: 'digits', maxLength: 10 })}{T('alternate_mobile', 'Alternate mobile', { kind: 'digits', maxLength: 10 })}
              {T('linkedin_url', 'LinkedIn or portfolio link', { kind: 'no-space', maxLength: 300, placeholder: 'e.g. linkedin.com/in/asha-patil', hint: 'Optional. “https://” is added for you.' })}
              <DateField label="Date of birth" value={f.date_of_birth} onChange={set('date_of_birth')} error={errs.date_of_birth} max={new Date().toISOString().slice(0, 10)} />
              <SelectField label="Gender" value={f.gender} onChange={set('gender')} options={[{ value: 'MALE', label: 'Male' }, { value: 'FEMALE', label: 'Female' }, { value: 'OTHER', label: 'Other' }]} />
              <LocationPicker key={editing ? `e${existing.data?.applicant.id ?? ''}` : 'new'} initialStateId={existing.data?.applicant.state?.id ?? null} allowTyping
                initialDistrict={existing.data?.applicant.district} initialTaluka={existing.data?.applicant.taluka}
                errors={{ state: errs.state_id, district: errs.district, taluka: errs.taluka }}
                onChange={(v) => setF((p) => ({ ...p, state_id: v.stateId ? String(v.stateId) : '', district: v.districtName ?? '', taluka: v.talukaName ?? '' }))}
                pincode={{ value: f.pincode ?? '', onChange: set('pincode'), error: errs.pincode }}
                onPincodeInfo={(info) => { const town = info.cities?.[0] ?? info.talukas?.[0]; if (town) setF((p) => (p.city?.trim() ? p : { ...p, city: town })); }} />
              {T('city', 'City')}{T('address', 'Address', { multiline: true, rows: 2 })}
            </div>
          </Card>
          <Card>
            <h3>Position</h3>
            <div className="form-3">
              <SelectField label="Designation" value={f.designation_id} onChange={set('designation_id')} options={refs.designations} error={errs.designation_id} />
              {T('position_title', 'Position title', { hint: 'Free text if the designation is not listed.' })}
              <SelectField label="Department" value={f.department_id} onChange={set('department_id')} options={refs.departments} error={errs.department_id} />
              <SelectField label="Branch" value={f.branch_id} onChange={set('branch_id')} options={refs.branches} error={errs.branch_id} />
              <SelectField label="Source" allowEmpty={false} value={f.source} onChange={set('source')} options={SOURCES.map((s) => ({ value: s, label: pretty(s) }))} error={errs.source} />
              <DateField label="Applied on" value={f.applied_on} onChange={set('applied_on')} error={errs.applied_on} />
              <EmployeeSelect labelText="Referred by" value={f.referred_by_id} onChange={set('referred_by_id')} error={errs.referred_by_id} placeholder="Nobody" />
              <EmployeeSelect labelText="Assigned to (HR owner)" value={f.assigned_to_id} onChange={set('assigned_to_id')} error={errs.assigned_to_id} placeholder="Nobody" />
            </div>
          </Card>
          <Card>
            <h3>Experience and expectations</h3>
            <div className="form-3">
              {T('total_experience_years', 'Total experience (years)', { kind: 'decimal' })}{T('current_company', 'Current company')}{T('current_designation', 'Current designation')}
              {T('current_ctc', 'Current CTC (yearly ₹)', { kind: 'decimal' })}{T('expected_ctc', 'Expected CTC (yearly ₹)', { kind: 'decimal' })}{T('notice_period_days', 'Notice period (days)', { kind: 'digits', maxLength: 3 })}
              {T('skills', 'Skills', { multiline: true, rows: 2 })}{T('remarks', 'Remarks', { multiline: true, rows: 2 })}
            </div>
            <h4 style={{ marginTop: 18 }}>Education</h4>
            {edu.map((e, i) => (
              <div className="repeat-row" key={i}>
                <TextField label="Degree" value={e.degree} onChange={(v) => setEdu(edu.map((x, j) => (j === i ? { ...x, degree: v } : x)))} />
                <TextField label="Institution" value={e.institution ?? ''} onChange={(v) => setEdu(edu.map((x, j) => (j === i ? { ...x, institution: v } : x)))} />
                <TextField label="Year" kind="digits" maxLength={4} value={String(e.year ?? '')} onChange={(v) => setEdu(edu.map((x, j) => (j === i ? { ...x, year: v } : x)))} />
                <TextField label="Score" value={e.score ?? ''} onChange={(v) => setEdu(edu.map((x, j) => (j === i ? { ...x, score: v } : x)))} />
                <button className="icon-btn" aria-label="Remove" onClick={() => setEdu(edu.filter((_, j) => j !== i))}><X size={16} /></button>
              </div>
            ))}
            <button className="btn btn-sm" onClick={() => setEdu([...edu, { degree: '' }])}><Plus size={14} /> Add education</button>
            <h4 style={{ marginTop: 18 }}>Work experience</h4>
            {exp.map((e, i) => (
              <div className="repeat-row" key={i}>
                <TextField label="Company" value={e.company} onChange={(v) => setExp(exp.map((x, j) => (j === i ? { ...x, company: v } : x)))} />
                <TextField label="Designation" value={e.designation ?? ''} onChange={(v) => setExp(exp.map((x, j) => (j === i ? { ...x, designation: v } : x)))} />
                <DateField label="From" value={e.from_date ?? ''} onChange={(v) => setExp(exp.map((x, j) => (j === i ? { ...x, from_date: v } : x)))} />
                <DateField label="To" value={e.to_date ?? ''} onChange={(v) => setExp(exp.map((x, j) => (j === i ? { ...x, to_date: v } : x)))} min={e.from_date ?? undefined} />
                <button className="icon-btn" aria-label="Remove" onClick={() => setExp(exp.filter((_, j) => j !== i))}><X size={16} /></button>
              </div>
            ))}
            <button className="btn btn-sm" onClick={() => setExp([...exp, { company: '' }])}><Plus size={14} /> Add experience</button>
          </Card>
          <Card>
            <h3>Documents</h3>
            {existing.data?.documents.length ? (
              <ul className="plain-list">{existing.data.documents.map((d) => (
                <li key={d.id} className="row-between"><span><FileLink file={d.file}>{d.title}</FileLink> <span className="muted small">{pretty(d.document_type)}</span></span>
                  <label className="small"><input type="checkbox" checked={removeDocs.includes(d.id)} onChange={(e) => setRemoveDocs(e.target.checked ? [...removeDocs, d.id] : removeDocs.filter((x) => x !== d.id))} /> Remove</label></li>
              ))}</ul>
            ) : null}
            <div className="two">
              <div><b className="small">Resume</b>{resume ? <div className="row-between">{resume.name}<button className="icon-btn" onClick={() => setResume(null)} aria-label="Remove"><X size={16} /></button></div> : <FileUpload onFiles={(x) => setResume(x[0] ?? null)} label="Choose resume" />}</div>
              <div><b className="small">Other documents</b>
                {docs.map((d, i) => (
                  <div className="row-between" key={i} style={{ gap: 8, marginBottom: 6 }}>
                    <span className="small">{d.file.name}</span>
                    <select className="select" style={{ width: 150 }} value={d.type} onChange={(e) => setDocs(docs.map((x, j) => (j === i ? { ...x, type: e.target.value } : x)))}>{DOC_TYPES.map((t) => <option key={t} value={t}>{pretty(t)}</option>)}</select>
                    <button className="icon-btn" aria-label="Remove" onClick={() => setDocs(docs.filter((_, j) => j !== i))}><X size={16} /></button>
                  </div>
                ))}
                <FileUpload multiple onFiles={(x) => setDocs([...docs, ...x.map((file) => ({ file, type: 'OTHER' }))])} label="Add documents" />
              </div>
            </div>
          </Card>
          <div className="row-actions"><button className="btn" onClick={() => void leave(() => nav(-1))}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add applicant'}</button></div>
        </div>
      </Async>
    </div>
  );
}
