import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Briefcase, Check, ClipboardCheck, Pencil, Plus, Sparkles, Trash2, User, UserCheck } from 'lucide-react';
import { Card, Banner, BackLink } from '../../components/Page';
import { DetailHero, InfoSection } from '../../components/Detail';
import { Avatar } from '../../components/Avatar';
import { Async } from '../../components/EmptyState';
import { Tabs } from '../../components/Tabs';
import { Stepper } from '../../components/Guide';
import { StatusBadge } from '../../components/Badge';
import { FileLink } from '../../components/FileLink';
import { Modal } from '../../components/Modal';
import { TextField } from '../../components/Field';
import { EmployeeSelect } from '../../components/EmployeePicker';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { decodeId, encodeId } from '../../core/idcode';
import { explain } from '../../core/helpers';
import { fmtDate, fmtDateTime, fmtInr } from '../../core/format';
import * as svc from '../../services/recruitment';
import type { ApiResult } from '../../models/common';
import { RECOMMENDATIONS } from '../../models/recruitment';
import type { ApplicantDetail as Detail, Interview, InterviewResult } from '../../models/recruitment';
import { ScorecardDialog } from './ScorecardDialog';
import { ChoiceButtons } from './ChoiceButtons';
import { StatusDialog } from './StatusDialog';
import { VerificationTab } from './VerificationTab';
import { OnboardingTab } from './OnboardingTab';
import { STAGE_TEXT, pretty, position, statusMoves } from './recruitLabels';
import './recruitment.css';

const FAIL = { ok: false as const, status: 0, message: 'This applicant link is not valid.', data: null, errors: {}, raw: {} };
const RESULTS: InterviewResult[] = ['SCHEDULED', 'PASSED', 'FAILED', 'ON_HOLD', 'NO_SHOW', 'CANCELLED'];

/** One applicant: profile, interviews, verification and offer, onboarding and conversion. Every change returns the fresh detail, which replaces what is shown. */
export default function ApplicantDetail() {
  const { id } = useParams();
  const aid = decodeId(id);
  const nav = useNavigate(); const toast = useToast(); const { can, profile } = useAuth();
  const q = useApi(() => (aid ? svc.applicantDetail(aid) : Promise.resolve(FAIL)), [aid]);
  const [local, setLocal] = useState<Detail | null>(null);
  const [tab, setTab] = useState('');
  const [move, setMove] = useState<{ id: number; name: string; to: import('../../models/recruitment').AStatus; label: string; danger?: boolean } | null>(null);
  const d = local ?? q.data;
  useEffect(() => { setLocal(null); }, [aid]);
  useEffect(() => { if (d && !tab) setTab(d.applicant.stage === 'VERIFICATION' ? 'verification' : d.applicant.stage === 'ONBOARDING' || d.applicant.stage === 'COMPLETED' ? 'onboarding' : 'applicant'); }, [d, tab]);

  /** Show the server's message and keep the fresh detail it returns. */
  function apply(r: ApiResult<Detail>, quiet = false): Detail | null {
    if (!r.ok || !r.data) { toast.err(explain(r)); return null; }
    if (!quiet) toast.result(r);
    setLocal(r.data); return r.data;
  }

  const canView = can('applicant.view'), canUpdate = can('applicant.update'), canStatus = can('applicant.status_update');
  const canVerify = can('verification.update'), canOnboard = can('onboarding.complete');
  const a = d?.applicant;
  const stageIdx = a ? ['APPLICANT', 'VERIFICATION', 'ONBOARDING', 'COMPLETED'].indexOf(a.stage) : 0;
  const closed = a?.stage === 'CLOSED';
  const steps = [
    { label: 'Applicant', hint: 'Interviews, selection' }, { label: 'Verification', hint: 'Checks and offer' }, { label: 'Onboarding', hint: 'Joining details' },
  ].map((s, i) => ({ ...s, state: closed ? 'todo' as const : a?.stage === 'COMPLETED' || i < stageIdx ? 'done' as const : i === stageIdx ? 'current' as const : 'todo' as const }));

  const primary = () => {
    if (!d || !a) return null;
    switch (d.primary_action) {
      case 'verification': return <button className="btn btn-primary" onClick={() => setTab('verification')}>Open verification</button>;
      case 'convert': return <button className="btn btn-primary" onClick={() => setTab('onboarding')}><UserCheck size={16} /> Confirm joining</button>;
      case 'view_employee': return d.employee ? <button className="btn btn-primary" onClick={() => nav(`/employees/${encodeId(d.employee!.id)}`)}><UserCheck size={16} /> View employee</button> : null;
      default: return null;
    }
  };
  const moves = a && canStatus ? statusMoves(a.stage, a.status) : [];

  return (
    <div className="page recruit-page">
      <BackLink to="/recruitment/applicants">Back to applicants</BackLink>
      <Async loading={q.loading && !d} error={q.error} hasData={!!d} onRetry={q.retry}>
        {d && a && <div className="stack">
          <DetailHero media={<Avatar name={a.full_name} size={64} />} title={a.full_name} subtitle={position(a) !== '—' ? position(a) : 'Applicant'}
            tags={<><span className="tag-code">{a.applicant_code}</span><StatusBadge status={a.stage} label={STAGE_TEXT[a.stage]} /><StatusBadge status={a.status} /></>}
            actions={<>
              {primary()}
              {canUpdate && a.stage !== 'COMPLETED' && <button className="btn" onClick={() => nav(`/recruitment/applicants/${encodeId(a.id)}/edit`)}><Pencil size={16} /> Edit</button>}
            </>}
            facts={[['Applied on', fmtDate(a.applied_on)], ['Source', pretty(a.source)], ['Experience', a.total_experience_years ? `${a.total_experience_years} years` : '—'],
              ['Expected CTC', a.expected_ctc ? fmtInr(a.expected_ctc) : '—'], ['Mobile', a.mobile || '—'], ['Email', a.email || '—']]} />
          <Stepper steps={steps} progressLabel={closed ? undefined : "Hiring progress"} />
          {moves.length > 0 && <Card>
            <div className="recruit-status-actions">
              <b>Update status</b>
              <div className="recruit-choices" role="group" aria-label="Update applicant status">
                <span className="recruit-choice recruit-current-status" aria-label={`Current status: ${pretty(a.status)}`}>
                  <Check size={14} aria-hidden="true" /> {pretty(a.status)}
                </span>
                {moves.map((action) => (
                  <button key={action.to} type="button"
                    className={`btn btn-sm recruit-choice${action.danger ? ' recruit-status-danger' : ''}`}
                    aria-haspopup="dialog"
                    onClick={() => setMove({ id: a.id, name: a.full_name, ...action })}>
                    {action.label}
                  </button>
                ))}
              </div>
            </div>
          </Card>}
          {closed && <Banner kind="warn">This applicant is closed ({pretty(a.status)}). {canStatus ? 'Choose “Reopen” to bring them back.' : ''}</Banner>}
          <Tabs tabs={[{ id: 'applicant', label: 'Applicant' }, { id: 'verification', label: 'Verification' }, { id: 'onboarding', label: 'Onboarding' }]} active={tab} onChange={setTab} />
          <div className="tab-panel" key={tab}>
            {tab === 'applicant' && <ApplicantTab d={d} apply={apply} canUpdate={canUpdate} canView={canView} myEmpId={profile?.employee?.id ?? null} />}
            {tab === 'verification' && <VerificationTab d={d} apply={apply} canVerify={canVerify} />}
            {tab === 'onboarding' && <OnboardingTab d={d} apply={apply} canOnboard={canOnboard} />}
          </div>
        </div>}
      </Async>
      <StatusDialog target={move} onClose={() => setMove(null)} onDone={(x) => { setMove(null); setLocal(x); setTab(''); }} />
    </div>
  );
}

function ApplicantTab({ d, apply, canUpdate, myEmpId }: { d: Detail; apply: (r: ApiResult<Detail>, quiet?: boolean) => Detail | null; canUpdate: boolean; canView: boolean; myEmpId: number | null }) {
  const a = d.applicant; const confirm = useConfirm();
  const [iv, setIv] = useState<Interview | 'new' | null>(null);
  const [sc, setSc] = useState<Interview | null>(null);
  const locked = a.stage === 'COMPLETED';
  async function removeIv(i: Interview) {
    if (!(await confirm({ title: 'Remove interview', message: `Remove “${i.round_name}”?`, confirmText: 'Remove', danger: true }))) return;
    apply(await svc.applicantUpdate(a.id, { remove_interview_ids: [i.id] }));
  }
  return (
    <div className="stack">
      <div className="info-cols">
        <InfoSection icon={<User size={16} />} title="Profile" rows={[
          ['Email', a.email, true], ['Mobile', a.mobile + (a.alternate_mobile ? ` / ${a.alternate_mobile}` : '')], ['Date of birth', fmtDate(a.date_of_birth)], ['Gender', a.gender ? pretty(a.gender) : '—'],
          ['Location', [a.city, a.state?.name, a.pincode].filter(Boolean).join(', ') || '—'], ['Address', a.address || '—', true],
        ]} />
        <InfoSection icon={<Briefcase size={16} />} title="Position and hiring" rows={[
          ['Designation', position(a)], ['Department', a.department?.name ?? '—'], ['Branch', a.branch?.name ?? '—'], ['Source', pretty(a.source)],
          ['Applied on', fmtDate(a.applied_on)], ['Referred by', a.referred_by?.full_name ?? '—'], ['Assigned to', a.assigned_to?.full_name ?? '—'],
          ['Experience', a.total_experience_years ? `${a.total_experience_years} years` : '—'], ['Current CTC', a.current_ctc ? fmtInr(a.current_ctc) : '—'], ['Expected CTC', a.expected_ctc ? fmtInr(a.expected_ctc) : '—'],
          ['Notice period', a.notice_period_days != null ? `${a.notice_period_days} days` : '—'],
        ]} />
      </div>
      {(a.skills || a.remarks) && <InfoSection icon={<Sparkles size={16} />} title="Skills and remarks" rows={[['Skills', a.skills || '—', true], ['Remarks', a.remarks || '—', true]]} />}
      {a.answers && Object.keys(a.answers).length > 0 && (
        <InfoSection icon={<ClipboardCheck size={16} />} title="Application answers" rows={Object.entries(a.answers).map(([, v]) => [v.question, v.answer || '—', true])} />
      )}
      {(a.experience?.length > 0 || a.education?.length > 0) && (
        <div className="two">
          <Card><h3>Work experience</h3>{a.experience.length ? <ul className="plain-list">{a.experience.map((e, i) => <li key={i}><b>{e.company}</b> {e.designation ? `· ${e.designation}` : ''}<div className="small muted">{fmtDate(e.from_date)} – {fmtDate(e.to_date)}</div></li>)}</ul> : <p className="muted">None added.</p>}</Card>
          <Card><h3>Education</h3>{a.education.length ? <ul className="plain-list">{a.education.map((e, i) => <li key={i}><b>{e.degree}</b>{e.institution ? ` · ${e.institution}` : ''}<div className="small muted">{e.year ?? ''} {e.score ? `· ${e.score}` : ''}</div></li>)}</ul> : <p className="muted">None added.</p>}</Card>
        </div>)}
      <Card><h3>Documents</h3>{d.documents.length ? <ul className="plain-list">{d.documents.map((x) => <li key={x.id}><FileLink file={x.file}>{x.title}</FileLink> <span className="muted small">{pretty(x.document_type)}</span></li>)}</ul> : <p className="muted">No documents uploaded.</p>}</Card>
      <Card>
        <div className="row-between"><h3>Interviews</h3>{canUpdate && !locked && <button className="btn btn-sm" onClick={() => setIv('new')}><Plus size={14} /> Add interview</button>}</div>
        {d.interviews.length === 0 ? <p className="muted">No interviews recorded yet.</p> : (
          <table className="mini-table"><thead><tr><th>Round</th><th>When</th><th>Interviewer</th><th>Result</th><th>Rating</th><th></th></tr></thead>
            <tbody>{d.interviews.map((i) => {
              const mine = myEmpId != null && i.interviewer?.id === myEmpId;
              return (<tr key={i.id}><td><b>{i.round_name}</b><div className="small muted">{i.mode ? pretty(i.mode) : ''}</div>{i.feedback && <div className="small">{i.feedback}</div>}</td><td>{i.scheduled_at ? fmtDateTime(i.scheduled_at) : '—'}</td><td>{i.interviewer?.full_name ?? '—'}</td>
                <td><StatusBadge status={i.result} /></td><td>{i.rating ? `${i.rating}/5` : '—'}{i.recommendation && <div className="small muted">{RECOMMENDATIONS.find((r) => r.value === i.recommendation)?.label}</div>}</td>
                <td style={{ whiteSpace: 'nowrap' }}>{(canUpdate || mine) && i.result !== 'CANCELLED' && <button className="icon-btn" aria-label={i.scorecard_submitted_at ? 'View or change scorecard' : 'Fill scorecard'} title={i.scorecard_submitted_at ? 'Scorecard' : 'Fill scorecard'} onClick={() => setSc(i)}><ClipboardCheck size={15} /></button>}{!locked && (canUpdate || mine) && <button className="icon-btn" aria-label={canUpdate ? 'Edit interview' : 'Record feedback'} title={canUpdate ? 'Edit' : 'Record feedback'} onClick={() => setIv(i)}><Pencil size={15} /></button>}
                  {canUpdate && !locked && <button className="icon-btn" aria-label="Remove interview" onClick={() => removeIv(i)}><Trash2 size={15} /></button>}</td></tr>);
            })}</tbody></table>)}
      </Card>
      <Card><h3>History</h3>{d.history.length === 0 ? <p className="muted">Nothing yet.</p> : (
        <ul className="timeline">{d.history.map((h) => <li key={h.id}><b>{pretty(h.action)}</b>{h.to_status || h.to_stage ? <span className="muted"> → {pretty(h.to_status ?? h.to_stage ?? '')}</span> : null}
          <div className="small muted">{fmtDateTime(h.created_at)}{h.changed_by ? ` · ${h.changed_by.name}` : ''}</div>{h.note && <div className="small">{h.note}</div>}</li>)}</ul>)}</Card>
      <ScorecardDialog interview={sc} onClose={() => setSc(null)} onDone={() => { setSc(null); void svc.applicantDetail(a.id).then((r) => apply(r, true)); }} />
      <InterviewDialog target={iv} applicantId={a.id} fullEdit={canUpdate} onClose={() => setIv(null)} onDone={apply} />
    </div>
  );
}

function InterviewDialog({ target, applicantId, fullEdit, onClose, onDone }: {
  target: Interview | 'new' | null; applicantId: number; fullEdit: boolean; onClose: () => void; onDone: (r: ApiResult<Detail>, quiet?: boolean) => Detail | null;
}) {
  const [f, setF] = useState<Record<string, string>>({}); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [was, setWas] = useState<unknown>(null);
  if (target !== was) {
    setWas(target);
    if (target) { const i = target === 'new' ? null : target; setErr('');
      setF({ round_name: i?.round_name ?? '', scheduled_at: i?.scheduled_at ? i.scheduled_at.slice(0, 16) : '', mode: i?.mode ?? 'IN_PERSON', interviewer_id: String(i?.interviewer?.id ?? ''), result: i?.result ?? 'SCHEDULED', rating: String(i?.rating ?? ''), feedback: i?.feedback ?? '' }); }
  }
  const set = (k: string) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  async function save() {
    if (fullEdit && !f.round_name.trim()) { setErr('Give the round a name, e.g. “Technical round”.'); return; }
    const row: Record<string, unknown> = { result: f.result, rating: f.rating ? Number(f.rating) : null, feedback: f.feedback };
    if (target !== 'new' && target) row.id = target.id;
    if (fullEdit) Object.assign(row, { round_name: f.round_name.trim(), mode: f.mode, ...(f.scheduled_at ? { scheduled_at: f.scheduled_at } : {}), ...(f.interviewer_id ? { interviewer_id: Number(f.interviewer_id) } : {}) });
    setBusy(true);
    const r = await svc.applicantUpdate(applicantId, { interviews: [row] });
    setBusy(false);
    if (!r.ok) { setErr(explain(r)); return; }
    onDone(r); onClose();
  }
  return (
    <Modal open={!!target} title={target === 'new' ? 'Add interview' : fullEdit ? 'Edit interview' : 'Record feedback'} onClose={onClose} width={560}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <div className="stack-sm">
        {fullEdit && <div className="form-2">
          <TextField label="Round" required value={f.round_name ?? ''} onChange={set('round_name')} placeholder="e.g. Technical round" />
          <TextField label="Date and time" type="datetime-local" value={f.scheduled_at ?? ''} onChange={set('scheduled_at')} />
          <ChoiceButtons label="Interview mode" value={f.mode ?? ''} onChange={set('mode')} options={[{ value: 'IN_PERSON', label: 'In person' }, { value: 'PHONE', label: 'Phone' }, { value: 'VIDEO', label: 'Video' }]} />
          <EmployeeSelect labelText="Interviewer" value={f.interviewer_id ?? ''} onChange={set('interviewer_id')} placeholder="Nobody" />
        </div>}
        <ChoiceButtons label="Interview result" value={f.result ?? ''} onChange={set('result')}
          options={RESULTS.map((result) => ({ value: result, label: pretty(result) }))} />
        <ChoiceButtons label="Rating" value={f.rating ?? ''} onChange={set('rating')}
          options={[{ value: '', label: 'No rating' }, ...[1, 2, 3, 4, 5].map((rating) => ({
            value: String(rating), label: `${rating} / 5`,
          }))]} />
        <TextField label="Feedback" multiline rows={3} value={f.feedback ?? ''} onChange={set('feedback')} />
        {err && <Banner kind="error">{err}</Banner>}
      </div>
    </Modal>
  );
}
