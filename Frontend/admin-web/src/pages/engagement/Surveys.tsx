import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, BarChart3, Pencil, Plus, Send, Square, Trash2 } from 'lucide-react';
import { ToneBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { DateField, SelectField, TextField, Toggle } from '../../components/Field';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { InfoTip } from '../../components/InfoTip';
import { Modal } from '../../components/Modal';
import { Banner, Card, PageHeader } from '../../components/Page';
import { ServerPager } from '../../components/ServerPager';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useApi } from '../../core/useApi';
import { fmtDate } from '../../core/format';
import { fieldErrors, explain } from '../../core/helpers';
import { encodeId } from '../../core/idcode';
import * as employees from '../../services/employees';
import * as accounts from '../../services/accounts';
import type { FieldErrors } from '../../models/common';
import { QTYPES, VISIBILITY } from '../../models/engagement';
import type { Audience, QType, Survey, SurveyKind, Visibility } from '../../models/engagement';
import * as svc from '../../services/engagement';
import './engagement.css';

const TONE = { DRAFT: 'neutral', ACTIVE: 'good', CLOSED: 'pending' } as const;
interface Q { text: string; qtype: QType; options: string[]; required: boolean }
const blankQ = (qtype: QType = 'SINGLE'): Q => ({ text: '', qtype, options: qtype === 'SINGLE' || qtype === 'MULTI' ? ['', ''] : [], required: true });

/** Polls (one question) and surveys: list, build, publish, close, results. */
export default function Surveys() {
  const nav = useNavigate(); const toast = useToast(); const confirm = useConfirm();
  const [kind, setKind] = useState(''); const [status, setStatus] = useState(''); const [page, setPage] = useState(1);
  const [edit, setEdit] = useState<Survey | 'new' | null>(null);
  const q = useApi(() => svc.surveyList({ kind: kind || undefined, status: status || undefined, page }), [kind, status, page]);
  async function act(label: string, call: () => Promise<{ ok: boolean; message: string; errors: Record<string, unknown>; status: number; data: unknown; raw: Record<string, unknown> }>, confirmText: string, message: string, danger = false) {
    if (!(await confirm({ title: label, message, confirmText, danger }))) return;
    const r = await call(); toast.result(r as never); if (r.ok) q.reload();
  }
  return (
    <div className="eng-page">
      <PageHeader title="Surveys and polls" subtitle="Ask employees one question (a poll) or many (a survey). Answers can be anonymous."
        actions={<button className="btn btn-primary" onClick={() => setEdit('new')}><Plus size={16} /> New survey or poll</button>} />
      <Card flush>
        <FilterBar>
          <FilterSelect value={kind} onChange={(v) => { setKind(v); setPage(1); }} placeholder="Polls and surveys" options={[{ value: 'POLL', label: 'Polls' }, { value: 'SURVEY', label: 'Surveys' }]} />
          <FilterSelect value={status} onChange={(v) => { setStatus(v); setPage(1); }} placeholder="Any status" options={[{ value: 'DRAFT', label: 'Draft' }, { value: 'ACTIVE', label: 'Open' }, { value: 'CLOSED', label: 'Closed' }]} />
        </FilterBar>
        <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
          <DataTable rows={q.data?.items ?? []} rowKey={(s) => s.id} onRowClick={(s) => (s.status === 'DRAFT' ? setEdit(s) : nav(`/engagement/surveys/${encodeId(s.id)}`))}
            emptyTitle="Nothing yet" emptyHint="Create a poll for a quick question or a survey for more."
            columns={[
              { header: 'Title', render: (s) => <><b>{s.title}</b><div className="small muted">{s.kind === 'POLL' ? 'Poll' : `Survey · ${s.question_count} questions`}{s.is_anonymous ? ' · anonymous' : ''}</div></> },
              { header: 'Status', render: (s) => <ToneBadge tone={TONE[s.status]}>{s.status === 'ACTIVE' ? 'Open' : s.status.charAt(0) + s.status.slice(1).toLowerCase()}</ToneBadge> },
              { header: 'For', render: (s) => (s.audience_type === 'ALL' ? 'Everyone' : s.audience_type === 'DEPARTMENTS' ? `${s.audience_ids.length} departments` : `${s.audience_ids.length} branches`), hideOnMobile: true },
              { header: 'Answers', render: (s) => s.responses, hideOnMobile: true },
              { header: 'Closes', render: (s) => (s.closes_at ? fmtDate(s.closes_at) : '—'), hideOnMobile: true },
            ]}
            actions={[
              { label: 'Results', icon: <BarChart3 size={16} />, inline: true, hidden: (s) => s.status === 'DRAFT', onClick: (s) => nav(`/engagement/surveys/${encodeId(s.id)}`) },
              { label: 'Edit', icon: <Pencil size={16} />, hidden: (s) => s.status === 'CLOSED', onClick: (s) => setEdit(s) },
              { label: 'Publish', icon: <Send size={16} />, inline: true, hidden: (s) => s.status !== 'DRAFT', onClick: (s) => void act('Publish', () => svc.surveyPublish(s.id) as never, 'Publish', `Publish "${s.title}"? Everyone in the audience is told. Questions and audience cannot change afterwards.`) },
              { label: 'Close', icon: <Square size={16} />, hidden: (s) => s.status !== 'ACTIVE', onClick: (s) => void act('Close', () => svc.surveyClose(s.id) as never, 'Close', `Close "${s.title}"? No more answers are accepted.`, true) },
              { label: 'Delete', icon: <Trash2 size={16} />, danger: true, hidden: (s) => s.status !== 'DRAFT', onClick: (s) => void act('Delete draft', () => svc.surveyDelete(s.id) as never, 'Delete', `Delete the draft "${s.title}"?`, true) },
            ]} />
          <ServerPager pagination={q.data?.pagination} page={page} onPage={setPage} noun="surveys" />
        </Async>
      </Card>
      <Builder survey={edit} onClose={() => setEdit(null)} onDone={q.reload} />
    </div>
  );
}

function Builder({ survey, onClose, onDone }: { survey: Survey | 'new' | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast(); const confirm = useConfirm();
  const depts = useApi(() => employees.departmentList({ is_active: true }), []);
  const branches = useApi(() => accounts.branchList({ is_active: true }), []);
  const [f, setF] = useState({ kind: 'SURVEY' as SurveyKind, title: '', description: '', anon: false, aud: 'ALL' as Audience, ids: [] as number[], vis: 'NEVER' as Visibility, closes: '' });
  const [qs, setQs] = useState<Q[]>([blankQ()]);
  const [rewrite, setRewrite] = useState(true);
  const [origClose, setOrigClose] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const existing = survey && survey !== 'new' ? survey : null;
  const live = existing?.status === 'ACTIVE';
  useEffect(() => {
    if (!survey) return;
    const s = survey === 'new' ? null : survey; const c = s?.closes_at ? s.closes_at.slice(0, 10) : '';
    setF({ kind: s?.kind ?? 'SURVEY', title: s?.title ?? '', description: s?.description ?? '', anon: s?.is_anonymous ?? false, aud: s?.audience_type ?? 'ALL', ids: s?.audience_ids ?? [], vis: s?.results_visibility ?? 'NEVER', closes: c });
    setOrigClose(c); setQs([blankQ()]); setRewrite(!s); setErrs({});
  }, [survey]);
  if (!survey) return null;
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const setQ = (i: number, p: Partial<Q>) => setQs((l) => l.map((q, j) => (j === i ? { ...q, ...p } : q)));
  const move = (i: number, d: number) => setQs((l) => { const n = [...l]; const j = i + d; if (j < 0 || j >= n.length) return l; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const pickList = f.aud === 'DEPARTMENTS' ? (depts.data ?? []) : f.aud === 'BRANCHES' ? (branches.data ?? []) : [];
  const poll = f.kind === 'POLL';

  async function save(publish = false) {
    const e: FieldErrors = {};
    if (publish && !existing && !rewrite) e.questions = 'Add the questions first.';
    if (!f.title.trim()) e.title = 'Enter a title.';
    if (!live && f.aud !== 'ALL' && f.ids.length === 0) e.audience_ids = 'Pick at least one.';
    if (!live && rewrite) {
      if (poll && qs.length !== 1) e.questions = 'A poll has exactly one question.';
      qs.forEach((q, i) => {
        if (!q.text.trim()) e[`q${i}`] = 'Write the question.';
        else if ((q.qtype === 'SINGLE' || q.qtype === 'MULTI') && q.options.filter((o) => o.trim()).length < 2) e[`q${i}`] = 'Give at least 2 options.';
        if (poll && (q.qtype === 'RATING' || q.qtype === 'TEXT')) e[`q${i}`] = 'A poll question is Choose one, Choose many or Yes / No.';
      });
    }
    setErrs(e); if (Object.keys(e).length) return;
    const body: Record<string, unknown> = { ...(existing ? { survey_id: existing.id } : {}), title: f.title.trim(), description: f.description.trim(), results_visibility: f.vis };
    if (f.closes !== origClose) body.closes_at = f.closes || null;
    if (!live) {
      if (!existing) body.kind = f.kind;
      body.is_anonymous = f.anon; body.audience_type = f.aud; body.audience_ids = f.aud === 'ALL' ? [] : f.ids;
      if (rewrite) body.questions = qs.map((q) => ({ text: q.text.trim(), qtype: q.qtype, required: q.required, ...(q.qtype === 'SINGLE' || q.qtype === 'MULTI' ? { options: q.options.map((o) => o.trim()).filter(Boolean) } : {}) }));
    }
    if (publish && !(await confirm({ title: `Publish this ${poll ? 'poll' : 'survey'}?`, message: `Everyone in the audience is told now and can answer. After publishing, the questions and audience cannot be changed.`, confirmText: 'Publish now' }))) return;
    setBusy(true); const r = await svc.surveySave(body);
    if (!r.ok) { setBusy(false); toast.result(r); setErrs(fieldErrors(r)); return; }
    if (publish && r.data) {
      const p = await svc.surveyPublish(r.data.id); setBusy(false);
      if (!p.ok) { toast.err(`Saved as a draft, but it could not be published: ${explain(p)}`); onDone(); onClose(); return; }
      toast.ok(`${poll ? 'Poll' : 'Survey'} published. The audience has been told.`); onDone(); onClose(); return;
    }
    setBusy(false); toast.result(r); onDone(); onClose();
  }
  return (
    <Modal guard open title={existing ? (live ? 'Edit open survey' : 'Edit draft') : 'New survey or poll'} onClose={onClose} width={760} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className={live ? 'btn btn-primary' : 'btn'} disabled={busy} onClick={() => void save()}>{existing ? 'Save' : 'Save as draft'}</button>{!live && <button className="btn btn-primary" disabled={busy} onClick={() => void save(true)}><Send size={15} /> {existing ? 'Save and publish' : 'Publish now'}</button>}</>}>
      <div className="stack">
        {live && <Banner>It is open, so only the title, description, closing date and who sees results can change.</Banner>}
        {!existing && <SelectField label="Type" allowEmpty={false} value={f.kind} onChange={(v) => { set('kind')(v as SurveyKind); if (v === 'POLL') setQs((l) => [l[0] && ['SINGLE', 'MULTI', 'YES_NO'].includes(l[0].qtype) ? l[0] : blankQ()]); }}
          options={[{ value: 'SURVEY', label: 'Survey (many questions)' }, { value: 'POLL', label: 'Poll (one quick question)' }]} />}
        <TextField label="Title" value={f.title} onChange={set('title')} error={errs.title} required />
        <TextField label="Description (optional)" multiline rows={2} value={f.description} onChange={set('description')} error={errs.description} />
        <div className="two-col">
          <DateField label="Closes on (optional)" value={f.closes} onChange={set('closes')} error={errs.closes_at} min={new Date().toISOString().slice(0, 10)} hint="Closes at the end of that day." />
          <SelectField label="Who sees the results" allowEmpty={false} value={f.vis} onChange={(v) => set('vis')(v as Visibility)} options={VISIBILITY} error={errs.results_visibility} />
        </div>
        {!live && <>
          <Toggle label="Anonymous" checked={f.anon} onChange={set('anon')} hint="Nobody, HR included, can see who answered what." info="Each person can still answer only once. Results by department are shown only for groups of 3 or more, so nobody can be picked out." />
          <SelectField label="Audience" allowEmpty={false} value={f.aud} onChange={(v) => { set('aud')(v as Audience); set('ids')([]); }} options={[{ value: 'ALL', label: 'Everyone' }, { value: 'DEPARTMENTS', label: 'Some departments' }, { value: 'BRANCHES', label: 'Some branches' }]} />
          {f.aud !== 'ALL' && <div className="field"><label>{f.aud === 'DEPARTMENTS' ? 'Departments' : 'Branches'}</label>
            <div className="row-actions">{pickList.map((x) => <label key={x.id} className="check-row"><input type="checkbox" checked={f.ids.includes(x.id)} onChange={(e) => set('ids')(e.target.checked ? [...f.ids, x.id] : f.ids.filter((i) => i !== x.id))} /> {x.name}</label>)}</div>
            {errs.audience_ids && <span className="err">{errs.audience_ids}</span>}</div>}
          <div className="eng-q-head"><b>Questions <InfoTip>Choose one / many need 2 to 20 options. Drag is not needed: use the arrows to reorder.</InfoTip></b>
            {existing && !rewrite && <span className="muted small">The saved questions are kept.</span>}</div>
          {existing && !rewrite ? <button className="btn btn-sm" onClick={() => setRewrite(true)}>Rewrite the questions</button> : <div className="stack-sm">
            {errs.questions && <div className="err">{errs.questions}</div>}
            {qs.map((q, i) => (
              <div key={i} className="eng-q">
                <div className="eng-q-top"><span className="eng-q-n">{i + 1}</span>
                  <TextField label="" value={q.text} onChange={(v) => setQ(i, { text: v })} placeholder="Question" error={errs[`q${i}`]} />
                  {!poll && <span className="row-actions"><button className="icon-btn" aria-label="Move up" onClick={() => move(i, -1)}><ArrowUp size={15} /></button><button className="icon-btn" aria-label="Move down" onClick={() => move(i, 1)}><ArrowDown size={15} /></button><button className="icon-btn danger" aria-label="Remove question" disabled={qs.length === 1} onClick={() => setQs((l) => l.filter((_, j) => j !== i))}><Trash2 size={15} /></button></span>}</div>
                <div className="two-col">
                  <SelectField label="Answer type" allowEmpty={false} value={q.qtype} onChange={(v) => setQ(i, { qtype: v as QType, options: v === 'SINGLE' || v === 'MULTI' ? (q.options.length ? q.options : ['', '']) : [] })} options={poll ? QTYPES.filter((t) => ['SINGLE', 'MULTI', 'YES_NO'].includes(t.value)) : QTYPES} />
                  {!poll && <div style={{ alignSelf: 'end', paddingBottom: 6 }}><Toggle label="Required" checked={q.required} onChange={(v) => setQ(i, { required: v })} /></div>}
                </div>
                {(q.qtype === 'SINGLE' || q.qtype === 'MULTI') && <div className="stack-sm">
                  {q.options.map((o, k) => <div key={k} className="eng-opt"><TextField label="" value={o} placeholder={`Option ${k + 1}`} onChange={(v) => setQ(i, { options: q.options.map((x, j) => (j === k ? v : x)) })} /><button className="icon-btn" aria-label="Remove option" disabled={q.options.length <= 2} onClick={() => setQ(i, { options: q.options.filter((_, j) => j !== k) })}><Trash2 size={14} /></button></div>)}
                  {q.options.length < 20 && <div><button className="btn btn-sm" onClick={() => setQ(i, { options: [...q.options, ''] })}><Plus size={14} /> Add option</button></div>}
                </div>}
              </div>
            ))}
            {!poll && <div><button className="btn btn-sm" onClick={() => setQs((l) => [...l, blankQ()])}><Plus size={14} /> Add question</button></div>}
          </div>}
        </>}
      </div>
    </Modal>
  );
}
