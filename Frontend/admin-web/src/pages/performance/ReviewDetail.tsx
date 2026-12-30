import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { BackLink, Banner, Card } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { InfoTip } from '../../components/InfoTip';
import { Modal } from '../../components/Modal';
import { SelectField, TextField } from '../../components/Field';
import { StatusBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useApi } from '../../core/useApi';
import { decodeId } from '../../core/idcode';
import { fmtDate } from '../../core/format';
import { fieldErrors } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import { REVIEW_STATUS, WEIGHT_PARTS } from '../../models/performance';
import type { Goal, ReviewStatus } from '../../models/performance';
import * as svc from '../../services/performance';
import { Stars } from './Stars';
import './perf.css';

const ORDER: ReviewStatus[] = ['PENDING_SELF', 'PENDING_MANAGER', 'PENDING_HR', 'FINAL'];

export default function ReviewDetail() {
  const { id: code } = useParams();
  const id = decodeId(code);
  const toast = useToast();
  const confirm = useConfirm();
  const q = useApi(() => (id ? svc.reviewDetail(id) : Promise.resolve({ ok: false, status: 404, message: 'This review link is not valid.', data: null, errors: {}, raw: {} })), [id]);
  const r = q.data;
  const [goal, setGoal] = useState<Goal | 'new' | null>(null);
  const [mRating, setMRating] = useState(0); const [mComments, setMComments] = useState(''); const [ach, setAch] = useState<Record<number, string>>({});
  const [fRating, setFRating] = useState(0); const [fComments, setFComments] = useState('');
  const [back, setBack] = useState<'SELF' | 'MANAGER' | null>(null); const [note, setNote] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  useEffect(() => { if (r) { setMRating(r.manager_rating ?? 0); setMComments(r.manager_comments ?? ''); setFRating(r.manager_rating ?? 0); setFComments(r.hr_comments ?? ''); setAch(Object.fromEntries(r.goals.map((g) => [g.id, g.achievement == null ? '' : String(g.achievement)]))); } }, [r?.id, r?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  async function sendManager() {
    if (!r) return;
    const e: FieldErrors = {};
    if (!mRating) e.rating = 'Choose 1 to 5 stars.';
    r.goals.filter((g) => g.status !== 'DROPPED').forEach((g) => { const v = ach[g.id]; if (v !== '' && v != null && !(Number(v) >= 0 && Number(v) <= 100)) e[`g${g.id}`] = '0 to 100.'; });
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    const res = await svc.managerReview({ review_id: r.id, rating: mRating, comments: mComments.trim(), goals: r.goals.filter((g) => ach[g.id] !== '' && ach[g.id] != null).map((g) => ({ goal_id: g.id, achievement: Number(ach[g.id]) })) });
    setBusy(false); toast.result(res); if (res.ok) q.reload(); else setErrs(fieldErrors(res));
  }
  async function doFinalize() {
    if (!r) return;
    if (!fRating) { setErrs({ final_rating: 'Choose the final rating.' }); return; }
    if (!(await confirm({ title: 'Finalise review', message: `Final rating ${fRating}/5 for ${r.employee.name}. The employee will see it and the review is closed.`, confirmText: 'Finalise' }))) return;
    setBusy(true); const res = await svc.finalize(r.id, fComments.trim(), fRating); setBusy(false);
    toast.result(res); if (res.ok) q.reload(); else setErrs(fieldErrors(res));
  }
  async function doBack() {
    if (!r || !back) return;
    setBusy(true); const res = await svc.sendBack(r.id, back, note.trim()); setBusy(false);
    toast.result(res); if (res.ok) { setBack(null); setNote(''); q.reload(); }
  }
  async function delGoal(g: Goal) {
    if (!(await confirm({ title: 'Delete goal', message: `Delete "${g.title}"?`, confirmText: 'Delete', danger: true }))) return;
    const res = await svc.goalDelete(g.id); toast.result(res); if (res.ok) q.reload();
  }
  const step = r ? ORDER.indexOf(r.status) : 0;
  const total = r ? r.goals.filter((g) => g.status !== 'DROPPED').reduce((s, g) => s + g.weight, 0) : 0;
  return (
    <div className="perf-page">
      <BackLink to="/performance">Performance reviews</BackLink>
      <Async loading={q.loading} error={q.error} hasData={!!r} onRetry={q.retry}>
        {r && <div className="stack">
          <Card>
            <h2 style={{ margin: 0 }}>{r.employee.name}</h2>
            <div className="muted small">{r.employee.employee_code}{r.employee.department ? ` · ${r.employee.department}` : ''} · {r.cycle.name} · manager {r.manager?.name ?? 'not set'}</div>
            <div className="perf-steps" style={{ marginTop: 12 }}>{ORDER.map((s, i) => <span key={s} className={i < step ? 'done' : i === step ? 'now' : ''}>{i < step ? '✓ ' : ''}{REVIEW_STATUS[s]}</span>)}</div>
            {r.cycle.status === 'CLOSED' && <Banner kind="info">This cycle is closed.</Banner>}
          </Card>

          <Card>
            <div className="row-between"><h3>Goals <InfoTip>Weights should add up to 100. The manager sets how much of each goal was achieved. Dropped goals are ignored.</InfoTip></h3>
              {r.can.edit_goals && <button className="btn btn-sm" onClick={() => setGoal('new')}><Plus size={14} /> Add goal</button>}</div>
            {r.goals.length === 0 ? <div className="muted">No goals set.</div> : <div className="table-wrap"><table className="table small">
              <thead><tr><th>Goal</th><th>Weight</th><th>Progress</th><th>Achievement</th><th>Status</th><th /></tr></thead>
              <tbody>{r.goals.map((g) => <tr key={g.id}>
                <td><b>{g.title}</b>{g.target && <div className="muted small">Target: {g.target}</div>}</td><td>{g.weight}%</td><td>{g.progress}%</td>
                <td>{r.can.manager_review && g.status !== 'DROPPED'
                  ? <TextField label="" kind="digits" maxLength={3} value={ach[g.id] ?? ''} onChange={(v) => setAch((p) => ({ ...p, [g.id]: v }))} error={errs[`g${g.id}`]} placeholder="%" />
                  : g.achievement == null ? <span className="muted">—</span> : `${g.achievement}%`}</td>
                <td>{g.status.charAt(0) + g.status.slice(1).toLowerCase()}</td>
                <td>{r.can.edit_goals && <span className="row-actions"><button className="icon-btn" aria-label="Edit goal" onClick={() => setGoal(g)}><Pencil size={15} /></button><button className="icon-btn danger" aria-label="Delete goal" onClick={() => void delGoal(g)}><Trash2 size={15} /></button></span>}</td>
              </tr>)}</tbody>
            </table></div>}
            {r.goals.length > 0 && total !== 100 && <div className="small" style={{ color: 'var(--warn, #b45309)' }}>Weights add up to {total}%. Aim for 100%.</div>}
          </Card>

          <div className="perf-grid">
            <Card><h3>Employee’s own review</h3>
              {r.self_submitted_at || r.self_rating ? <div className="stack-sm"><Stars value={r.self_rating} label="Self rating" /><div>{r.self_comments || <span className="muted">No comments.</span>}</div><div className="small muted">Sent {fmtDate(r.self_submitted_at)}</div></div>
                : <div className="muted">Not sent yet.</div>}
            </Card>
            <Card><h3>Manager’s review</h3>
              {r.can.manager_review ? <div className="stack-sm">
                <div><div className="small muted">Your rating</div><Stars value={mRating} onChange={setMRating} label="Manager rating" />{errs.rating && <div className="err">{errs.rating}</div>}</div>
                <TextField label="Comments" multiline rows={3} value={mComments} onChange={setMComments} error={errs.comments} />
                <div className="small muted">Fill in the achievement % of each goal in the table, then send.</div>
                <div><button className="btn btn-primary" disabled={busy} onClick={() => void sendManager()}>Send to HR</button></div>
              </div> : r.manager_submitted_at || r.manager_rating ? <div className="stack-sm"><Stars value={r.manager_rating} label="Manager rating" /><div>{r.manager_comments || <span className="muted">No comments.</span>}</div><div className="small muted">Sent {fmtDate(r.manager_submitted_at)}</div></div>
                : <div className="muted">Not done yet.</div>}
            </Card>
          </div>

          {r.score_breakdown && <Card>
            <h3>Suggested score <InfoTip>Worked out from goals, task ratings, punctuality and the work diary, using this cycle’s weights. It is only a guide; the final rating is your decision. The employee does not see it.</InfoTip></h3>
            <div className="score-box">
              <div className="score-big">{r.suggested_score ?? '—'}<span className="muted small"> / 5</span></div>
              <div className="table-wrap"><table className="table small"><thead><tr><th>Part</th><th>Weight</th><th>Score</th><th>Based on</th></tr></thead>
                <tbody>{WEIGHT_PARTS.map((p) => { const b = r.score_breakdown?.[p.key]; return b ? <tr key={p.key} className={b.used ? '' : 'muted'}><td>{p.label}</td><td>{b.weight}%</td><td>{b.value ?? '—'}</td><td>{b.detail}{!b.used && b.weight > 0 ? ' (not counted)' : ''}</td></tr> : null; })}</tbody></table></div>
            </div>
          </Card>}

          {r.status === 'FINAL' && <Card><h3>Final result</h3><Stars value={r.final_rating} label="Final rating" />{r.hr_comments && <div style={{ marginTop: 8 }}>{r.hr_comments}</div>}<div className="small muted">Finalised {fmtDate(r.finalized_at)}</div></Card>}

          {r.can.finalize && <Card>
            <h3>HR decision</h3>
            <div className="stack-sm">
              <div><div className="small muted">Final rating <InfoTip>Starts as the manager’s rating. Change it if you decide differently.</InfoTip></div><Stars value={fRating} onChange={setFRating} label="Final rating" />{errs.final_rating && <div className="err">{errs.final_rating}</div>}</div>
              <TextField label="Comments for the employee" multiline rows={3} value={fComments} onChange={setFComments} error={errs.comments} />
              <div className="row-actions">
                <button className="btn btn-primary" disabled={busy} onClick={() => void doFinalize()}>Finalise</button>
                <button className="btn" disabled={busy} onClick={() => setBack('MANAGER')}>Send back to manager</button>
                <button className="btn" disabled={busy} onClick={() => setBack('SELF')}>Send back to employee</button>
              </div>
            </div>
          </Card>}
          {!r.can.finalize && r.status !== 'FINAL' && r.status !== 'PENDING_SELF' && <div className="row-actions"><StatusBadge status="INFO" label={REVIEW_STATUS[r.status]} /></div>}
        </div>}
      </Async>
      {r && <GoalDialog goal={goal} reviewId={r.id} canAchieve={r.can.manager_review || r.can.finalize} onClose={() => setGoal(null)} onDone={q.reload} />}
      <Modal guard open={!!back} title={back === 'SELF' ? 'Send back to employee' : 'Send back to manager'} onClose={() => setBack(null)} width={480}
        footer={<><button className="btn" onClick={() => setBack(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void doBack()}>Send back</button></>}>
        <TextField label="Note (shown to them)" multiline rows={3} value={note} onChange={setNote} />
      </Modal>
    </div>
  );
}

function GoalDialog({ goal, reviewId, canAchieve, onClose, onDone }: { goal: Goal | 'new' | null; reviewId: number; canAchieve: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ title: '', description: '', target: '', weight: '0', progress: '0', achievement: '', status: 'ACTIVE' });
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  useEffect(() => { if (goal && goal !== 'new') setF({ title: goal.title, description: goal.description, target: goal.target, weight: String(goal.weight), progress: String(goal.progress), achievement: goal.achievement == null ? '' : String(goal.achievement), status: goal.status }); else if (goal) setF({ title: '', description: '', target: '', weight: '0', progress: '0', achievement: '', status: 'ACTIVE' }); setErrs({}); }, [goal]);
  if (!goal) return null;
  const set = (k: string) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  async function save() {
    const e: FieldErrors = {}; if (!f.title.trim()) e.title = 'Enter a title.';
    (['weight', 'progress'] as const).forEach((k) => { if (!(Number(f[k]) >= 0 && Number(f[k]) <= 100)) e[k] = '0 to 100.'; });
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    const res = await svc.goalSave({ ...(goal === 'new' ? { review_id: reviewId } : { goal_id: (goal as Goal).id }), title: f.title.trim(), description: f.description, target: f.target, weight: Number(f.weight), progress: Number(f.progress), status: f.status, ...(canAchieve && f.achievement !== '' ? { achievement: Number(f.achievement) } : {}) });
    setBusy(false); toast.result(res); if (res.ok) { onDone(); onClose(); } else setErrs(fieldErrors(res));
  }
  return (
    <Modal guard open title={goal === 'new' ? 'Add goal' : 'Edit goal'} onClose={onClose} width={560} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>Save</button></>}>
      <div className="stack-sm">
        <TextField label="Title" value={f.title} onChange={set('title')} error={errs.title} required />
        <TextField label="Target" value={f.target} onChange={set('target')} error={errs.target} placeholder="e.g. Close 20 tickets a week" />
        <TextField label="Description" multiline rows={2} value={f.description} onChange={set('description')} error={errs.description} />
        <div className="three-col">
          <TextField label="Weight (%)" kind="digits" maxLength={3} value={f.weight} onChange={set('weight')} error={errs.weight} />
          <TextField label="Progress (%)" kind="digits" maxLength={3} value={f.progress} onChange={set('progress')} error={errs.progress} />
          {canAchieve && <TextField label="Achievement (%)" kind="digits" maxLength={3} value={f.achievement} onChange={set('achievement')} error={errs.achievement} />}
        </div>
        <SelectField label="Status" allowEmpty={false} value={f.status} onChange={set('status')} options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'ACHIEVED', label: 'Achieved' }, { value: 'DROPPED', label: 'Dropped' }]} />
      </div>
    </Modal>
  );
}
