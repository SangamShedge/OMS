import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRightLeft } from 'lucide-react';
import { Card } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect, SearchBox } from '../../components/FilterBar';
import { StatusBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { TextField } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { decodeId } from '../../core/idcode';
import { fmtDate } from '../../core/format';
import { PRIORITIES, TASK_STATUSES } from '../../models/business';
import type { TaskStatus } from '../../models/business';
import * as svc from '../../services/business';
import { opts, pretty, overdue, money } from './labels';

const TEXT: Record<TaskStatus, string> = { TODO: 'To do', IN_PROGRESS: 'In progress', IN_REVIEW: 'In review', DONE: 'Done' };
/** What an assignee may do (same rule as the server): start, pause, or send for review. Anything further is the project head's call. */
const NEXT: Record<TaskStatus, TaskStatus[]> = { TODO: ['IN_PROGRESS'], IN_PROGRESS: ['TODO', 'IN_REVIEW'], IN_REVIEW: [], DONE: [] };

/**
 * My tasks: the tasks given to the logged-in employee (task/my-tasks). Works for every employee.
 * With `projectId` it shows only that project's tasks.
 */
export function MyTasks({ projectId, onMiss }: { projectId?: number; onMiss?: () => void }) {
  const toast = useToast(); const [sp, setSp] = useSearchParams();
  const [search, setSearch] = useState(''); const [status, setStatus] = useState(''); const [prio, setPrio] = useState('');
  const list = useApi(() => svc.myTasks({ search, status, priority: prio, project_id: projectId }), [search, status, prio, projectId]);
  const rows = useMemo(() => list.data?.tasks ?? [], [list.data]);
  const [move, setMove] = useState<svc.MyTask | null>(null); const [to, setTo] = useState<TaskStatus>('TODO'); const [hrs, setHrs] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);

  // Notification link (?focus=<task>): open it here; if it is not one of my tasks, let the page try the project-tasks tab.
  const focus = decodeId(sp.get('focus') ?? undefined);
  useEffect(() => {
    if (!focus || !list.data) return;
    const t = list.data.tasks.find((x) => x.id === focus);
    if (t) { open(t); const n = new URLSearchParams(sp); n.delete('focus'); setSp(n, { replace: true }); } else if (onMiss) onMiss();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, list.data]);

  function open(t: svc.MyTask) { setMove(t); setTo(t.status); setHrs(t.actual_hours ? String(Number(t.actual_hours)) : ''); setErr(''); }
  async function save() {
    if (!move) return;
    setBusy(true); const r = await svc.taskStatus(move.id, to, hrs ? money(hrs) : undefined); setBusy(false);
    if (!r.ok) { setErr(r.message); toast.result(r); return; }
    toast.result(r); setMove(null); list.reload();
  }
  const moves = move ? NEXT[move.status] : [];

  return (
    <Card flush>
      <FilterBar>
        <SearchBox onSearch={setSearch} placeholder="Search my tasks" />
        <FilterSelect value={status} onChange={setStatus} placeholder="Any status" options={TASK_STATUSES.map((s) => ({ value: s, label: TEXT[s] }))} />
        <FilterSelect value={prio} onChange={setPrio} placeholder="Any priority" options={opts(PRIORITIES)} />
      </FilterBar>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        <DataTable rows={rows} rowKey={(t) => t.id} onRowClick={open}
          emptyTitle="No tasks for you" emptyHint="Tasks the project head gives you will show up here."
          columns={[
            { header: 'Task', render: (t) => <div><b>{t.title}</b>{!projectId && <div className="small muted">{t.project_name}</div>}</div> },
            { header: 'Due', render: (t) => <span className={overdue(t.due_date, t.status === 'DONE') ? 'text-bad' : ''}>{fmtDate(t.due_date)}</span>, hideOnMobile: true },
            { header: 'Priority', render: (t) => pretty(t.priority), hideOnMobile: true },
            { header: 'Hours', render: (t) => `${t.actual_hours ? Number(t.actual_hours) : 0} / ${t.estimated_hours ? Number(t.estimated_hours) : '—'}`, hideOnMobile: true },
            { header: 'Status', render: (t) => <StatusBadge status={t.status === 'TODO' ? 'PENDING' : t.status === 'IN_REVIEW' ? 'INFO' : t.status} label={TEXT[t.status]} /> },
          ]}
          actions={[{ label: 'Change status', icon: <ArrowRightLeft size={16} />, inline: true, hidden: (t) => NEXT[t.status].length === 0, onClick: open }]} />
      </Async>

      <Modal guard open={!!move} title={move?.title ?? ''} onClose={() => setMove(null)} width={460}
        footer={<><button className="btn" onClick={() => setMove(null)}>Close</button>{moves.length > 0 && <button className="btn btn-primary" disabled={busy || (to === move?.status && hrs === (move?.actual_hours ? String(Number(move.actual_hours)) : ''))} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>}</>}>
        {move && <div className="stack-sm">
          {move.description && <p style={{ whiteSpace: 'pre-wrap' }}>{move.description}</p>}
          <div className="small muted">{move.project_name} · {pretty(move.priority)} priority · due {fmtDate(move.due_date)}</div>
          {moves.length > 0 ? <>
            <div className="row-actions">{[move.status, ...moves].map((s) => <button key={s} className={`btn btn-sm ${to === s ? 'btn-primary' : ''}`} onClick={() => setTo(s)}>{TEXT[s]}</button>)}</div>
            <TextField label="Hours spent (optional)" kind="decimal" maxLength={6} value={hrs} onChange={setHrs} hint="Add the actual time when you send it for review." />
          </> : <div className="hint">This task is {TEXT[move.status].toLowerCase()}. Only the project head can move it further.</div>}
          {err && <div className="err">{err}</div>}
        </div>}
      </Modal>
    </Card>
  );
}
