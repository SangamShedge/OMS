import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDown, ArrowUp, Briefcase, CalendarClock, Copy, ExternalLink, Eye, Globe, MapPin, Pencil, Plus, RefreshCw, Search, Trash2, Users, X,
} from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { ToneBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { CheckField, DateField, SelectField, TextField, Toggle } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useRefs } from '../../components/useRefs';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { post } from '../../core/http';
import { explain, fieldErrors } from '../../core/helpers';
import { fmtDate } from '../../core/format';
import { EP } from '../../config/api';
import type { FieldErrors } from '../../models/common';
import './recruitment.css';

type AnyObj = Record<string, any>;
const JOB_TYPES = [{ value: 'FULL_TIME', label: 'Full time' }, { value: 'PART_TIME', label: 'Part time' }, { value: 'INTERNSHIP', label: 'Internship' }, { value: 'CONTRACT', label: 'Contract' }];
const WORK_MODES = [{ value: 'OFFICE', label: 'At the office' }, { value: 'HYBRID', label: 'Hybrid' }, { value: 'REMOTE', label: 'Remote' }];
const Q_TYPES = [{ value: 'TEXT', label: 'Text answer' }, { value: 'YESNO', label: 'Yes / No' }, { value: 'NUMBER', label: 'Number' }];
const label = (list: { value: string; label: string }[], v?: string) => list.find((x) => x.value === v)?.label ?? v ?? '';
const STATUS_TONE: Record<string, 'good' | 'info' | 'neutral'> = { OPEN: 'good', DRAFT: 'info', CLOSED: 'neutral' };

/** Recruitment › Job openings: the openings list first; the public careers page settings open in a pop-up. */
export default function JobOpenings() {
  const toast = useToast(); const nav = useNavigate(); const { can } = useAuth();
  const canEdit = can('applicant.update');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const list = useApi(() => post<AnyObj[]>(EP.recOpeningsList, { ...(status ? { status } : {}), ...(search.trim() ? { search: search.trim() } : {}) }), [status, search]);
  const [edit, setEdit] = useState<AnyObj | 'new' | null>(null);
  const [detail, setDetail] = useState<AnyObj | null>(null);
  const [careersOpen, setCareersOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const rows: AnyObj[] = Array.isArray(list.data) ? list.data : [];
  const summary = (list.raw?.summary ?? {}) as Record<string, number>;
  const careers = (list.raw?.careers_page ?? null) as { enabled?: boolean; link?: string } | null;

  const copy = (text?: string) => { if (text) void navigator.clipboard.writeText(text).then(() => toast.ok('Link copied.')); };
  async function changeStatus(id: number, next: string) {
    setBusy(true); const r = await post(EP.recOpeningsStatus, { opening_id: id, status: next }); setBusy(false);
    toast.result(r); if (r.ok) list.reload();
  }
  async function regenLink(id: number) {
    setBusy(true); const r = await post(EP.recOpeningsLink, { opening_id: id, regenerate: true }); setBusy(false);
    toast.result(r); if (r.ok) list.reload();
  }
  async function openDetail(id: number) {
    const r = await post<AnyObj>(EP.recOpeningsDetail, { opening_id: id });
    if (r.ok && r.data) setDetail(r.data); else toast.err(explain(r));
  }
  const total = (summary.DRAFT ?? 0) + (summary.OPEN ?? 0) + (summary.CLOSED ?? 0);

  return (
    <div className="page stack jo-page">
      <PageHeader title="Job openings" subtitle="Post jobs, share the application link, and see who applied."
        actions={<>
          <button className="btn" onClick={() => setCareersOpen(true)}><Globe size={16} /> Careers page</button>
          {canEdit && <button className="btn btn-primary" onClick={() => setEdit('new')}><Plus size={16} /> New opening</button>}
        </>} />

      <div className="jo-tiles">
        {[['', 'All', total], ['OPEN', 'Open', summary.OPEN ?? 0], ['DRAFT', 'Draft', summary.DRAFT ?? 0], ['CLOSED', 'Closed', summary.CLOSED ?? 0]].map(([k, l, n]) => (
          <button key={String(k)} type="button" className={`jo-tile ${status === k ? 'on' : ''}`} data-k={k} onClick={() => setStatus(String(k))} aria-pressed={status === k}>
            <span className="jo-tile-n">{n}</span><span className="jo-tile-l">{l}</span>
          </button>
        ))}
      </div>

      <div className={`jo-careers ${careers?.enabled ? 'on' : ''}`}>
        <Globe size={16} aria-hidden="true" />
        {careers?.enabled
          ? <><span>Careers page is <b>on</b>. It lists every open job.</span>{careers.link && <><a href={careers.link} target="_blank" rel="noreferrer" className="jo-link">{careers.link.replace(/^https?:\/\//, '')}</a><button className="btn btn-sm" onClick={() => copy(careers.link)}><Copy size={14} /> Copy</button></>}</>
          : <span>Careers page is <b>off</b>. Turn it on to show all open jobs on one public page.</span>}
        <button className="btn btn-sm btn-ghost" style={{ marginLeft: 'auto' }} onClick={() => setCareersOpen(true)}>Settings</button>
      </div>

      <Card flush>
        <div className="jo-toolbar">
          <div className="jo-search"><Search size={15} aria-hidden="true" /><input aria-label="Search openings" placeholder="Search by job title" value={search} onChange={(e) => setSearch(e.target.value)} />{search && <button type="button" aria-label="Clear" onClick={() => setSearch('')}><X size={14} /></button>}</div>
        </div>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          {rows.length === 0 ? (
            <div className="jo-empty">
              <Briefcase size={28} aria-hidden="true" />
              <b>{search || status ? 'No openings match' : 'No job openings yet'}</b>
              <span className="muted small">{search || status ? 'Try another search or status.' : 'Create an opening, open it, then share its link. People apply online and appear in Applicants.'}</span>
              {canEdit && !search && !status && <button className="btn btn-primary btn-sm" onClick={() => setEdit('new')}><Plus size={14} /> New opening</button>}
            </div>
          ) : (
            <div className="jo-list">
              {rows.map((o) => (
                <div key={o.id} className="jo-row">
                  <div className="jo-main">
                    <div className="jo-title"><b>{o.title}</b><ToneBadge tone={STATUS_TONE[o.status] ?? 'neutral'}>{o.status_label ?? o.status}</ToneBadge></div>
                    <div className="jo-meta">
                      {(o.department?.name || o.designation?.name) && <span>{[o.department?.name, o.designation?.name].filter(Boolean).join(' · ')}</span>}
                      <span>{label(JOB_TYPES, o.job_type)} · {label(WORK_MODES, o.work_mode)}</span>
                      {(o.location || o.branch?.name) && <span><MapPin size={12} /> {o.location || o.branch?.name}</span>}
                      {o.closes_on && <span><CalendarClock size={12} /> Closes {fmtDate(o.closes_on)}</span>}
                      {o.openings > 1 && <span>{o.openings} positions</span>}
                    </div>
                    {o.status === 'OPEN' && o.accepting === false && o.not_accepting_reason && <div className="jo-warn">Not taking applications: {o.not_accepting_reason}</div>}
                    {o.status === 'OPEN' && o.link && (
                      <div className="jo-linkrow">
                        <a href={o.link} target="_blank" rel="noreferrer" className="jo-link">{String(o.link).replace(/^https?:\/\//, '')}</a>
                        <button className="btn btn-sm" onClick={() => copy(o.link)}><Copy size={14} /> Copy link</button>
                        {canEdit && <button className="icon-btn" title="Make a new link (the old one stops working)" aria-label="Make a new link" disabled={busy} onClick={() => void regenLink(o.id)}><RefreshCw size={14} /></button>}
                      </div>
                    )}
                    {o.status === 'DRAFT' && <div className="small muted">Draft. Open it to get a link people can apply on.</div>}
                  </div>
                  <button type="button" className="jo-apps" onClick={() => nav(`/recruitment/applicants?job_opening_id=${o.id}`)} title="View applications">
                    <span className="jo-apps-n">{o.applications ?? o.applications_count ?? 0}</span><span className="jo-apps-l"><Users size={12} /> applied</span>
                  </button>
                  <div className="jo-actions">
                    <button className="icon-btn" title="Details" aria-label="Details" onClick={() => void openDetail(o.id)}><Eye size={16} /></button>
                    {canEdit && <button className="icon-btn" title="Edit" aria-label="Edit" onClick={() => setEdit(o)}><Pencil size={16} /></button>}
                    {canEdit && (o.status !== 'OPEN'
                      ? <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => void changeStatus(o.id, 'OPEN')}>{o.status === 'CLOSED' ? 'Reopen' : 'Open'}</button>
                      : <button className="btn btn-sm" disabled={busy} onClick={() => void changeStatus(o.id, 'CLOSED')}>Close</button>)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Async>
      </Card>

      <OpeningModal value={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); list.reload(); }} />
      {careersOpen && <CareersPanel onClose={() => setCareersOpen(false)} onSaved={() => list.reload()} />}
      {detail && (
        <Modal open title={detail.title || 'Opening details'} onClose={() => setDetail(null)} width={560}
          footer={<><button className="btn" onClick={() => setDetail(null)}>Close</button><button className="btn btn-primary" onClick={() => nav(`/recruitment/applicants?job_opening_id=${detail.id}`)}><Users size={15} /> View applications</button></>}>
          <div className="stack-sm">
            {detail.link && <div className="jo-linkrow"><a href={detail.link} target="_blank" rel="noreferrer" className="jo-link">{detail.link}</a><button className="btn btn-sm" onClick={() => copy(detail.link)}><Copy size={14} /> Copy</button></div>}
            {detail.by_stage && Object.keys(detail.by_stage).length > 0 && <div><div className="small muted">Applications by stage</div><div className="jo-chips">{Object.entries(detail.by_stage).map(([k, v]) => <span key={k} className="jo-chip">{k.charAt(0) + k.slice(1).toLowerCase().replace(/_/g, ' ')} <b>{String(v)}</b></span>)}</div></div>}
            {detail.by_source && Object.keys(detail.by_source).length > 0 && <div><div className="small muted">Where they came from</div><div className="jo-chips">{Object.entries(detail.by_source).map(([k, v]) => <span key={k} className="jo-chip">{k.charAt(0) + k.slice(1).toLowerCase().replace(/_/g, ' ')} <b>{String(v)}</b></span>)}</div></div>}
            {Array.isArray(detail.rounds) && detail.rounds.length > 0 && <div><div className="small muted">Interview rounds</div><div className="jo-chips">{detail.rounds.map((r: string, i: number) => <span key={r + i} className="jo-chip">{i + 1}. {r}</span>)}</div></div>}
          </div>
        </Modal>
      )}
    </div>
  );
}

/** Public careers page settings, in a pop-up like the rest of the panel. */
function CareersPanel({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const toast = useToast(); const { can } = useAuth();
  const s = useApi(() => post<AnyObj>(EP.recCareersSettings, {}), []);
  const [enabled, setEnabled] = useState(false);
  const [slug, setSlug] = useState(''); const [intro, setIntro] = useState('');
  const [brand, setBrand] = useState('#173b67'); const [tagline, setTagline] = useState('');
  const [busy, setBusy] = useState(false); const [errs, setErrs] = useState<FieldErrors>({});
  useEffect(() => {
    if (!s.data) return;
    setEnabled(Boolean(s.data.enabled)); setSlug(String(s.data.slug ?? '')); setIntro(String(s.data.intro ?? ''));
    setBrand(/^#[0-9a-f]{6}$/i.test(String(s.data.brand_color ?? '')) ? String(s.data.brand_color) : '#173b67');
    setTagline(String(s.data.tagline ?? ''));
  }, [s.data]);
  async function save() {
    setBusy(true); setErrs({});
    const r = await post(EP.recCareersSettings, { enabled, slug: slug.trim(), intro: intro.trim(), brand_color: brand, tagline: tagline.trim() });
    setBusy(false); toast.result(r);
    if (!r.ok) { setErrs(fieldErrors(r)); return; }
    s.reload(); onSaved();
  }
  const ro = !can('applicant.update');
  return (
    <Modal open title="Careers page" onClose={onClose} width={600}
      footer={<><button className="btn" onClick={onClose}>Close</button>{!ro && <button className="btn btn-primary" disabled={busy || !s.data} onClick={() => void save()}>{busy ? 'Saving…' : 'Save'}</button>}</>}>
        <p className="small muted" style={{ marginTop: 0 }}>One public page that lists all your open jobs. Each job also has its own link.</p>
        <Async loading={s.loading} error={s.error} hasData={!!s.data} onRetry={s.retry}>
          <div className="stack-sm">
            <Toggle label="Show the careers page" checked={enabled} onChange={setEnabled} disabled={ro} hint="Off by default. Job links keep working either way." />
            {s.data?.link && <div className="jo-linkrow"><a href={String(s.data.link)} target="_blank" rel="noreferrer" className="jo-link">{String(s.data.link)}</a><a className="icon-btn" href={String(s.data.link)} target="_blank" rel="noreferrer" aria-label="Open the careers page"><ExternalLink size={14} /></a></div>}
            <TextField label="Page address" value={slug} onChange={setSlug} placeholder="e.g. acme-technologies" kind="no-space" maxLength={60} error={errs.slug} disabled={ro}
              hint="The last part of the link. Letters, numbers and dashes." />
            <TextField label="Tagline" value={tagline} onChange={setTagline} maxLength={150} placeholder="e.g. Build what matters, with people who care." error={errs.tagline} disabled={ro}
              hint="One line under your company name." />
            <TextField label="Intro" multiline rows={4} value={intro} onChange={setIntro} placeholder="e.g. We are a 40-person team in Pune building payroll software. We value ownership, learning and kindness." error={errs.intro} disabled={ro}
              hint="A short paragraph about working with you." />
            <div className="field">
              <label htmlFor="brand-color">Brand colour</label>
              <div className="brand-pick">
                <input id="brand-color" type="color" value={brand} onChange={(e) => setBrand(e.target.value)} disabled={ro} />
                <code>{brand}</code>
                <span className="brand-preview" style={{ background: brand }}>Apply now</span>
              </div>
              <span className="hint">Used on the careers page, job pages, offers and joining forms.</span>
            </div>
          </div>
        </Async>
    </Modal>
  );
}

type Q = { label: string; type: string; required: boolean };

/** Create / edit an opening, in sections, with an example in every field. */
function OpeningModal({ value, onClose, onSaved }: { value: AnyObj | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast(); const refs = useRefs();
  const open = value !== null;
  const edit = value && value !== 'new' ? value : null;
  const [f, setF] = useState<Record<string, string>>({});
  const [resume, setResume] = useState(true);
  const [questions, setQuestions] = useState<Q[]>([]);
  const [rounds, setRounds] = useState<string[]>([]);
  const [newRound, setNewRound] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({}); const [top, setTop] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (!open) return;
    const s = (v: unknown) => (v == null ? '' : String(v));
    setF({
      title: s(edit?.title), department_id: s(edit?.department?.id), designation_id: s(edit?.designation?.id), branch_id: s(edit?.branch?.id),
      location: s(edit?.location), job_type: s(edit?.job_type) || 'FULL_TIME', work_mode: s(edit?.work_mode) || 'OFFICE',
      experience_min: edit?.experience_min != null ? String(Number(edit.experience_min)) : '', experience_max: edit?.experience_max != null ? String(Number(edit.experience_max)) : '',
      salary_text: s(edit?.salary_text), openings: s(edit?.openings ?? 1), closes_on: s(edit?.closes_on), description: s(edit?.description),
    });
    setResume(edit ? edit.resume_required !== false : true);
    setQuestions(Array.isArray(edit?.questions) ? edit!.questions.map((q: AnyObj) => ({ label: String(q.label ?? ''), type: String(q.type ?? 'TEXT'), required: !!q.required })) : []);
    setRounds(Array.isArray(edit?.rounds) ? edit!.rounds.map(String) : []);
    setNewRound(''); setErrs({}); setTop('');
  }, [open, edit]);

  function addRound() { const v = newRound.trim(); if (v && rounds.length < 10) { setRounds((x) => [...x, v]); setNewRound(''); } }

  async function save() {
    const e: FieldErrors = {};
    if (!f.title?.trim()) e.title = 'Give the job a title.';
    const mn = f.experience_min ? Number(f.experience_min) : null, mx = f.experience_max ? Number(f.experience_max) : null;
    if (mn != null && (Number.isNaN(mn) || mn < 0 || mn > 60)) e.experience_min = '0 to 60 years.';
    if (mx != null && (Number.isNaN(mx) || mx < 0 || mx > 60)) e.experience_max = '0 to 60 years.';
    if (mn != null && mx != null && mx < mn) e.experience_max = 'Must be at least the minimum.';
    if (f.openings && !(Number(f.openings) >= 1)) e.openings = 'At least 1.';
    if (questions.some((q) => !q.label.trim())) e.questions = 'Every question needs its text, or remove the empty one.';
    setErrs(e); if (Object.keys(e).length) { setTop('Please fix the highlighted fields.'); return; }
    setBusy(true); setTop('');
    const r = await post(EP.recOpeningsSave, {
      ...(edit?.id ? { opening_id: edit.id } : {}),
      title: f.title.trim(), location: (f.location ?? '').trim(), job_type: f.job_type, work_mode: f.work_mode,
      department_id: f.department_id ? Number(f.department_id) : null, designation_id: f.designation_id ? Number(f.designation_id) : null, branch_id: f.branch_id ? Number(f.branch_id) : null,
      experience_min: mn, experience_max: mx, salary_text: (f.salary_text ?? '').trim(), openings: f.openings ? Number(f.openings) : 1,
      closes_on: f.closes_on || null, description: (f.description ?? '').trim(), resume_required: resume,
      questions: questions.map((q) => ({ label: q.label.trim(), type: q.type, required: q.required })), rounds,
    });
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); setTop(explain(r)); return; }
    toast.result(r); onSaved();
  }

  return (
    <Modal open={open} title={edit ? 'Edit job opening' : 'New job opening'} onClose={onClose} width={760}
      footer={<><span className="small muted" style={{ marginRight: 'auto' }}>{edit ? '' : 'New openings start as a draft. Open it when you are ready to share.'}</span><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : edit ? 'Save changes' : 'Save as draft'}</button></>}>
      <div className="jo-form">
        {top && <Banner kind="error">{top}</Banner>}
        <section>
          <h4>Basics</h4>
          <TextField label="Job title" required value={f.title ?? ''} onChange={set('title')} placeholder="e.g. Senior Flutter Developer" maxLength={150} error={errs.title} />
          <div className="form-3">
            <SelectField label="Department" value={f.department_id ?? ''} onChange={set('department_id')} options={refs.departments} placeholder="Any department" error={errs.department_id} />
            <SelectField label="Designation" value={f.designation_id ?? ''} onChange={set('designation_id')} options={refs.designations} placeholder="Not set" error={errs.designation_id}
              info="Used as the job title on the offer letter when they are hired." />
            <SelectField label="Branch" value={f.branch_id ?? ''} onChange={set('branch_id')} options={refs.branches} placeholder="Not set" error={errs.branch_id} />
          </div>
        </section>
        <section>
          <h4>Role details</h4>
          <div className="form-3">
            <SelectField label="Job type" allowEmpty={false} value={f.job_type ?? 'FULL_TIME'} onChange={set('job_type')} options={JOB_TYPES} />
            <SelectField label="Work mode" allowEmpty={false} value={f.work_mode ?? 'OFFICE'} onChange={set('work_mode')} options={WORK_MODES} />
            <TextField label="Location" value={f.location ?? ''} onChange={set('location')} placeholder="e.g. Pune, Baner" maxLength={150} error={errs.location} hint="Leave empty to use the branch." />
          </div>
          <div className="form-3">
            <TextField label="Experience from (years)" kind="decimal" maxLength={4} value={f.experience_min ?? ''} onChange={set('experience_min')} placeholder="e.g. 2" error={errs.experience_min} />
            <TextField label="Experience to (years)" kind="decimal" maxLength={4} value={f.experience_max ?? ''} onChange={set('experience_max')} placeholder="e.g. 5" error={errs.experience_max} hint="Leave both empty for freshers welcome." />
            <TextField label="Positions" kind="digits" maxLength={3} value={f.openings ?? ''} onChange={set('openings')} placeholder="e.g. 1" error={errs.openings} hint="How many people you will hire." />
          </div>
          <TextField label="Job description" multiline rows={6} value={f.description ?? ''} onChange={set('description')} error={errs.description}
            placeholder={'e.g. What you will do:\n• Build and ship features in our Flutter app\n• Work with the design and backend teams\n\nWhat we look for:\n• 2+ years of Flutter\n• Clean, tested code'} />
        </section>
        <section>
          <h4>Pay and dates</h4>
          <div className="form-2">
            <TextField label="Salary range" value={f.salary_text ?? ''} onChange={set('salary_text')} placeholder="e.g. 6–10 LPA, or Not disclosed" maxLength={100} error={errs.salary_text} hint="Shown exactly as you write it." />
            <DateField label="Applications close on" value={f.closes_on ?? ''} onChange={set('closes_on')} error={errs.closes_on} hint="The link stops taking applications after this date. Empty = no end date." />
          </div>
        </section>
        <section>
          <h4>Application form</h4>
          <CheckField label="Ask for a résumé (required)" checked={resume} onChange={setResume} />
          <div className="small muted">Name, email and mobile are always asked. Add up to 15 questions of your own.</div>
          {questions.map((q, i) => (
            <div key={i} className="jo-q">
              <span className="round-no">{i + 1}</span>
              <TextField label="Question" value={q.label} onChange={(v) => setQuestions((x) => x.map((y, j) => (j === i ? { ...y, label: v } : y)))} placeholder="e.g. What is your notice period?" maxLength={200} />
              <SelectField label="Answer type" allowEmpty={false} value={q.type} onChange={(v) => setQuestions((x) => x.map((y, j) => (j === i ? { ...y, type: v } : y)))} options={Q_TYPES} />
              <CheckField label="Required" checked={q.required} onChange={(v) => setQuestions((x) => x.map((y, j) => (j === i ? { ...y, required: v } : y)))} />
              <button type="button" className="icon-btn" aria-label="Remove question" onClick={() => setQuestions((x) => x.filter((_, j) => j !== i))}><Trash2 size={15} /></button>
            </div>
          ))}
          {errs.questions && <div className="err">{errs.questions}</div>}
          {questions.length < 15 && <div><button type="button" className="btn btn-sm" onClick={() => setQuestions((x) => [...x, { label: '', type: 'TEXT', required: false }])}><Plus size={14} /> Add a question</button></div>}
        </section>
        <section>
          <h4>Interview rounds</h4>
          <div className="small muted">In order, up to 10. They are suggested when you schedule interviews for this job.</div>
          {rounds.map((r, i) => (
            <div key={`${r}-${i}`} className="round-row">
              <span className="round-no">{i + 1}</span><span className="round-label">{r}</span>
              <button type="button" className="icon-btn" aria-label="Move up" disabled={i === 0} onClick={() => setRounds((x) => { const y = [...x]; [y[i - 1], y[i]] = [y[i], y[i - 1]]; return y; })}><ArrowUp size={14} /></button>
              <button type="button" className="icon-btn" aria-label="Move down" disabled={i === rounds.length - 1} onClick={() => setRounds((x) => { const y = [...x]; [y[i + 1], y[i]] = [y[i], y[i + 1]]; return y; })}><ArrowDown size={14} /></button>
              <button type="button" className="icon-btn" aria-label={`Remove ${r}`} onClick={() => setRounds((x) => x.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
            </div>
          ))}
          {rounds.length < 10 && (
            <div className="jo-addround">
              <TextField label="Add a round" value={newRound} onChange={setNewRound} placeholder={rounds.length ? 'e.g. HR discussion' : 'e.g. Screening call'} maxLength={60} onEnter={addRound} />
              <button type="button" className="btn btn-sm" disabled={!newRound.trim()} onClick={addRound}><Plus size={14} /> Add</button>
            </div>
          )}
          {rounds.length === 0 && <div className="jo-chips">{['Screening', 'Technical', 'HR'].map((s) => <button key={s} type="button" className="round-pick" onClick={() => setRounds((x) => [...x, s])}>+ {s}</button>)}</div>}
        </section>
      </div>
    </Modal>
  );
}
