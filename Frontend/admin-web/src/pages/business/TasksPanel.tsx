import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Pencil, Plus, Power, ArrowRightLeft, Star } from 'lucide-react';
import { Card } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect, SearchBox } from '../../components/FilterBar';
import { StatusBadge } from '../../components/Badge';
import { Tabs } from '../../components/Tabs';
import { MyTasks } from './MyTasks';
import { Modal } from '../../components/Modal';
import { EmployeeCombobox } from '../../components/EmployeePicker';
import { TextField, DateField, SelectField } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { decodeId } from '../../core/idcode';
import { fieldErrors, explain } from '../../core/helpers';
import { fmtDate } from '../../core/format';
import type { FieldErrors } from '../../models/common';
import { PRIORITIES, TASK_STATUSES } from '../../models/business';
import type { Task, TaskStatus } from '../../models/business';
import * as svc from '../../services/business';
import { opts, pretty, overdue, money } from './labels';
import { useProjectOptions } from './useLookups';
import { Stars } from '../performance/Stars';
import { CapNote } from '../../components/CapNote';

const blank = { project: '', title: '', description: '', priority: 'medium', assigned_to: '', due_date: '', estimated_hours: '', actual_hours: '' };
const TEXT: Record<TaskStatus, string> = { TODO: 'To do', IN_PROGRESS: 'In progress', IN_REVIEW: 'In review', DONE: 'Done' };

/**
 * Tasks. With `projectId` it is one project's tasks; without it, all tasks (filter by project).
 * Quick action: “Move to…” changes the status in one step. `?focus=<id>` (from a notification) opens that task's status dialog.
 */
export function TasksPanel({ projectId }: { projectId?: number }) {
  const toast = useToast(); const confirm = useConfirm(); const { can } = useAuth();
  const [sp, setSp] = useSearchParams();
  const manage = can('project.manage');
  const projects = useProjectOptions(true);
  const [search, setSearch] = useState(''); const [proj, setProj] = useState(''); const [status, setStatus] = useState(''); const [prio, setPrio] = useState('');
  const pid = projectId ?? (proj ? Number(proj) : undefined);
  const list = useApi(() => svc.taskList({ search, project_id: pid, status, priority: prio }), [search, pid, status, prio]);
  const rows = useMemo(() => list.data ?? [], [list.data]);

  const [edit, setEdit] = useState<Task | 'new' | null>(null);
  const [f, setF] = useState(blank); const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const [rate, setRate] = useState<Task | null>(null); const [stars, setStars] = useState(0); const [rNote, setRNote] = useState(''); const [rErr, setRErr] = useState('');
  const [move, setMove] = useState<Task | null>(null); const [to, setTo] = useState<TaskStatus>('TODO'); const [hrs, setHrs] = useState(''); const [mErr, setMErr] = useState('');
  const set = (k: keyof typeof blank) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  // Team of the chosen project, for the "assign to" list.
  const formProject = edit === 'new' ? (projectId ? projectId : f.project ? Number(f.project) : undefined) : (edit as Task | null)?.project_id;
  // Admins read the full team list; a project head (no project.manage) reads the team from their own project view.
  const empty = { ok: true, status: 200, message: '', data: [], errors: {}, raw: {} };
  const team = useApi(async () => {
    if (!formProject) return empty;
    if (manage) return svc.teamList({ project_id: formProject, is_active: true }).then((r) => ({ ...r, data: (r.data ?? []).map((a) => ({ employee_id: a.employee_id ?? 0, employee_name: a.employee_name, employee_code: a.employee_code })) }));
    const r = await svc.myProjectDetail(formProject);
    return { ...r, data: (r.data?.team ?? []).map((m) => ({ employee_id: m.employee_id, employee_name: m.name, employee_code: m.employee_code })) };
  }, [formProject, manage]);
  const members = (team.data ?? []).filter((member) => member.employee_id > 0).map((member) => ({
    id: member.employee_id, full_name: member.employee_name, employee_code: member.employee_code,
  }));

  // Notification link: open the task named in ?focus=
  const focus = decodeId(sp.get('focus') ?? undefined);
  useEffect(() => {
    if (!focus || !list.data) return;
    const t = list.data.find((x) => x.id === focus);
    if (t) { openMove(t); }
    const n = new URLSearchParams(sp); n.delete('focus'); setSp(n, { replace: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, list.data]);

  async function open(t: Task | 'new') {
    setErrs({}); setEdit(t);
    // The task list has no description, so read the full task first; saving the form without it would blank the description.
    if (t !== 'new') { const r = await svc.taskDetail(t.id); if (r.ok && r.data) t = { ...t, description: r.data.description ?? '' }; else { setEdit(null); toast.err(explain(r)); return; } }
    setF(t === 'new' ? { ...blank, project: projectId ? String(projectId) : proj } : { project: String(t.project_id), title: t.title, description: t.description ?? '', priority: t.priority, assigned_to: String(t.assigned_to_details?.id ?? ''), due_date: t.due_date ?? '', estimated_hours: t.estimated_hours ? String(Number(t.estimated_hours)) : '', actual_hours: t.actual_hours ? String(Number(t.actual_hours)) : '' });
  }
  async function save() {
    const e: FieldErrors = {};
    if (!f.project) e.project = 'Choose a project.';
    if (!f.title.trim()) e.title = 'Give the task a title.';
    setErrs(e); if (Object.keys(e).length) return;
    const body: Record<string, unknown> = { title: f.title.trim(), description: f.description.trim(), priority: f.priority, assigned_to: f.assigned_to ? Number(f.assigned_to) : null, due_date: f.due_date || null, estimated_hours: money(f.estimated_hours) || null };
    setBusy(true);
    const r = edit === 'new' ? await svc.taskCreate({ project: Number(f.project), ...body }) : await svc.taskUpdate((edit as Task).id, { ...body, actual_hours: money(f.actual_hours) || null });
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); setEdit(null); list.reload();
  }
  function openMove(t: Task, target?: TaskStatus) { setMove(t); setTo(target ?? t.status); setHrs(t.actual_hours ? String(Number(t.actual_hours)) : ''); setMErr(''); }
  async function doMove() {
    if (!move) return;
    setBusy(true);
    const r = await svc.taskStatus(move.id, to, hrs ? money(hrs) : undefined);
    setBusy(false);
    if (!r.ok) { setMErr(r.message); toast.result(r); return; }
    toast.result(r); setMove(null); list.reload();
  }
  function openRate(t: Task) { setRate(t); setStars(t.rating ?? 0); setRNote(t.rating_comment ?? ''); setRErr(''); }
  async function doRate() {
    if (!rate) return;
    if (!stars) { setRErr('Choose 1 to 5 stars.'); return; }
    setBusy(true); const r = await svc.taskRate(rate.id, stars, rNote.trim() || undefined); setBusy(false);
    if (!r.ok) { setRErr(explain(r)); return; }
    toast.result(r); setRate(null); list.reload();
  }
  async function remove(t: Task) {
    if (!(await confirm({ title: 'Remove task', message: `Remove “${t.title}”?`, confirmText: 'Remove', danger: true }))) return;
    const r = await svc.taskDeactivate(t.id); toast.result(r); if (r.ok) list.reload();
  }

  return (
    <Card flush>
      <FilterBar>
        <SearchBox onSearch={setSearch} placeholder="Search task title" />
        {!projectId && <FilterSelect value={proj} onChange={setProj} placeholder="All projects" options={projects} />}
        <FilterSelect value={status} onChange={setStatus} placeholder="Any status" options={TASK_STATUSES.map((s) => ({ value: s, label: TEXT[s] }))} />
        <FilterSelect value={prio} onChange={setPrio} placeholder="Any priority" options={opts(PRIORITIES)} />
        <button className="btn btn-primary" style={{ marginLeft: 'auto' }} onClick={() => open('new')}><Plus size={16} /> Add task</button>
      </FilterBar>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}><CapNote raw={list.raw} what="tasks" />
        <DataTable rows={rows} rowKey={(t) => t.id} onRowClick={(t) => openMove(t)}
          emptyTitle="No tasks found" emptyHint="Add a task and give it to someone on the project team." emptyAction={{ label: 'Add task', onClick: () => open('new') }}
          columns={[
            { header: 'Task', render: (t) => <div><b>{t.title}</b>{!projectId && <div className="small muted">{t.project_name}</div>}</div> },
            { header: 'Assigned to', render: (t) => t.assigned_to_details?.name ?? <span className="muted">Nobody</span> },
            { header: 'Due', render: (t) => <span className={overdue(t.due_date, t.status === 'DONE') ? 'text-bad' : ''}>{fmtDate(t.due_date)}</span>, hideOnMobile: true },
            { header: 'Priority', render: (t) => pretty(t.priority), hideOnMobile: true },
            { header: 'Hours', render: (t) => `${t.actual_hours ? Number(t.actual_hours) : 0} / ${t.estimated_hours ? Number(t.estimated_hours) : '—'}`, hideOnMobile: true },
            { header: 'Rating', hideOnMobile: true, render: (t) => t.rating ? <span title={t.rating_comment ?? undefined}><Stars value={t.rating} />{t.on_time === false && <div className="small muted">Late</div>}</span> : <span className="muted">—</span> },
            { header: 'Status', render: (t) => <StatusBadge status={t.status === 'TODO' ? 'PENDING' : t.status === 'IN_REVIEW' ? 'INFO' : t.status} label={TEXT[t.status]} /> },
          ]}
          actions={[
            { label: 'Change status', icon: <ArrowRightLeft size={16} />, inline: true, onClick: (t) => openMove(t) },
            { label: 'Rate task', icon: <Star size={16} />, hidden: (t) => t.status !== 'DONE', onClick: openRate },
            { label: 'Edit', icon: <Pencil size={16} />, onClick: open },
            { label: 'Remove', icon: <Power size={16} />, danger: true, onClick: remove },
          ]} />
      </Async>

      <Modal guard open={edit !== null} title={edit === 'new' ? 'Add task' : 'Edit task'} onClose={() => setEdit(null)} width={640}
        footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
        <div className="stack-sm">
          <div className="form-2">
            <SelectField label="Project" required value={f.project} onChange={(v) => setF((p) => ({ ...p, project: v, assigned_to: '' }))} error={errs.project} options={projects} disabled={edit !== 'new' || !!projectId} placeholder="Choose project…" />
            <TextField label="Title" required value={f.title} onChange={set('title')} error={errs.title} maxLength={200} />
            <EmployeeCombobox key={formProject} labelText="Assign to" value={f.assigned_to} onChange={set('assigned_to')} error={errs.assigned_to}
              items={team.loading || team.error ? [] : members} loading={team.loading} failed={!!team.error} disabled={!formProject} placeholder="Nobody yet"
              hint={f.project || projectId ? (members.length ? 'Only people on the project team are listed.' : 'This project has no team yet. Add people on the Team tab first.') : 'Choose the project first.'} />
            <SelectField label="Priority" allowEmpty={false} value={f.priority} onChange={set('priority')} options={opts(PRIORITIES)} error={errs.priority} />
            <DateField label="Due date" value={f.due_date} onChange={set('due_date')} error={errs.due_date} />
            <TextField label="Estimated hours" kind="decimal" maxLength={6} value={f.estimated_hours} onChange={set('estimated_hours')} error={errs.estimated_hours} />
            {edit !== 'new' && <TextField label="Hours spent" kind="decimal" maxLength={6} value={f.actual_hours} onChange={set('actual_hours')} error={errs.actual_hours} />}
          </div>
          <TextField label="Description" multiline rows={3} value={f.description} onChange={set('description')} error={errs.description} />
        </div>
      </Modal>

      <Modal guard open={!!rate} title={rate ? `Rate: ${rate.title}` : ''} onClose={() => setRate(null)} width={440}
        footer={<><button className="btn" onClick={() => setRate(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void doRate()}>Save rating</button></>}>
        <div className="stack-sm">
          <div className="small muted">Rate the quality of the finished work. It counts towards the assignee’s performance review when task ratings are turned on. Rating again replaces the earlier one.</div>
          <Stars value={stars} onChange={setStars} label="Task rating" />
          <TextField label="Comment (optional)" multiline rows={2} value={rNote} onChange={setRNote} maxLength={2000} />
          {rErr && <div className="err" role="alert">{rErr}</div>}
        </div>
      </Modal>

      <Modal guard open={!!move} title={move ? `Change status: ${move.title}` : ''} onClose={() => setMove(null)} width={460}
        footer={<><button className="btn" onClick={() => setMove(null)}>Cancel</button><button className="btn btn-primary" disabled={busy || to === move?.status && hrs === (move?.actual_hours ? String(Number(move.actual_hours)) : '')} onClick={doMove}>{busy ? 'Saving…' : 'Save'}</button></>}>
        <div className="stack-sm">
          <div className="row-actions">{TASK_STATUSES.map((s) => <button key={s} className={`btn btn-sm ${to === s ? 'btn-primary' : ''}`} onClick={() => setTo(s)}>{TEXT[s]}</button>)}</div>
          <TextField label="Hours spent (optional)" kind="decimal" maxLength={6} value={hrs} onChange={setHrs} hint="Add the actual time when you finish or send for review." />
          {mErr && <div className="err">{mErr}</div>}
          {move && manage === false && <div className="hint">You can move your own tasks forward; the project head can move them in any direction.</div>}
        </div>
      </Modal>
    </Card>
  );
}

/** /projects/tasks: everybody gets "My tasks"; admins and project heads also get "Project tasks" (manage the team's work). */
export default function TasksPage() {
  const { can } = useAuth();
  const admin = can('project.manage');
  const head = useApi(() => (admin ? Promise.resolve({ ok: true, status: 200, message: '', data: null, errors: {}, raw: {} }) : svc.myProjects(true)), [admin]);
  const manager = admin || (head.data?.project_count ?? 0) > 0;
  const [tab, setTab] = useState('mine');
  return (
    <div className="page">
      <div className="page-header"><div><h1>Tasks</h1><div className="sub">{manager ? 'Your own tasks, and the tasks of the projects you manage.' : 'Tasks given to you. Click one to change its status.'}</div></div></div>
      {manager && <Tabs tabs={[{ id: 'mine', label: 'My tasks' }, { id: 'all', label: 'Project tasks' }]} active={tab} onChange={setTab} />}
      <div className="tab-panel" key={tab}>{manager && tab === 'all' ? <TasksPanel /> : <MyTasks onMiss={manager ? () => setTab('all') : undefined} />}</div>
    </div>
  );
}
