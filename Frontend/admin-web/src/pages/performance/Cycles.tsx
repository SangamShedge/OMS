import { useEffect, useState } from 'react';
import { Pencil, Play, Plus, Square } from 'lucide-react';
import { StatusBadge, ToneBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { DateField, TextField } from '../../components/Field';
import { EmployeeCombobox } from '../../components/EmployeePicker';
import { InfoTip } from '../../components/InfoTip';
import { Modal } from '../../components/Modal';
import { Banner, Card, PageHeader } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { fmtDate } from '../../core/format';
import { fieldErrors } from '../../core/helpers';
import * as employees from '../../services/employees';
import type { FieldErrors } from '../../models/common';
import { REVIEW_STATUS, WEIGHT_PARTS } from '../../models/performance';
import type { Cycle, ReviewStatus, Weights } from '../../models/performance';
import * as svc from '../../services/performance';
import './perf.css';

const TONE = { DRAFT: 'neutral', ACTIVE: 'good', CLOSED: 'neutral' } as const;

/** Review cycles: create, start (one review per employee), close. */
export default function Cycles() {
  const { can } = useAuth();
  const toast = useToast(); const confirm = useConfirm();
  const manage = can('performance.manage');
  const q = useApi(() => svc.cycleList(), []);
  const settings = useApi(() => svc.settingsGet(), []);
  const [edit, setEdit] = useState<Cycle | 'new' | null>(null);
  const [start, setStart] = useState<Cycle | null>(null);
  async function close(c: Cycle) {
    if (!(await confirm({ title: 'Close cycle', message: `Close "${c.name}"? Reviews that are not final stay as they are and nothing more can change.`, confirmText: 'Close cycle', danger: true }))) return;
    const r = await svc.cycleClose(c.id); toast.result(r); if (r.ok) q.reload();
  }
  return (
    <div className="perf-page">
      <PageHeader title="Review cycles" subtitle="A cycle is one round of reviews, for example Jan to Jun. Starting it creates a review for every active employee."
        actions={manage ? <button className="btn btn-primary" onClick={() => setEdit('new')}><Plus size={16} /> New cycle</button> : undefined} />
      <Card flush>
        <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
          <DataTable rows={q.data ?? []} rowKey={(c) => c.id} emptyTitle="No cycles yet" emptyHint="Create a cycle, then start it when you are ready."
            columns={[
              { header: 'Cycle', render: (c) => <><b>{c.name}</b><div className="small muted">{fmtDate(c.period_start)} – {fmtDate(c.period_end)}</div></> },
              { header: 'Status', render: (c) => <ToneBadge tone={TONE[c.status]}>{c.status.charAt(0) + c.status.slice(1).toLowerCase()}</ToneBadge> },
              { header: 'Due', render: (c) => <span className="small">{c.self_review_due ? `Self ${fmtDate(c.self_review_due)}` : '—'}{c.manager_review_due ? <><br />Manager {fmtDate(c.manager_review_due)}</> : null}</span>, hideOnMobile: true },
              { header: 'Reviews', render: (c) => (c.counts ? <div className="row-actions" style={{ gap: 4 }}>{(Object.keys(REVIEW_STATUS) as ReviewStatus[]).filter((s) => c.counts![s] > 0).map((s) => <StatusBadge key={s} status={s === 'FINAL' ? 'APPROVED' : 'PENDING'} label={`${REVIEW_STATUS[s]} ${c.counts![s]}`} />)}{Object.values(c.counts).every((n) => n === 0) && <span className="muted">None</span>}</div> : '—'), hideOnMobile: true },
            ]}
            actions={manage ? [
              { label: 'Edit', icon: <Pencil size={16} />, inline: true, hidden: (c) => c.status === 'CLOSED', onClick: (c) => setEdit(c) },
              { label: 'Start cycle', icon: <Play size={16} />, inline: true, hidden: (c) => c.status !== 'DRAFT', onClick: (c) => setStart(c) },
              { label: 'Close cycle', icon: <Square size={16} />, danger: true, hidden: (c) => c.status !== 'ACTIVE', onClick: close },
            ] : []} />
        </Async>
      </Card>
      <CycleDialog cycle={edit} defaults={settings.data?.default_weights} onClose={() => setEdit(null)} onDone={q.reload} />
      <StartDialog cycle={start} onClose={() => setStart(null)} onDone={q.reload} />
    </div>
  );
}

function CycleDialog({ cycle, defaults, onClose, onDone }: { cycle: Cycle | 'new' | null; defaults?: Weights; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ name: '', period_start: '', period_end: '', self_review_due: '', manager_review_due: '' });
  const [w, setW] = useState<Record<string, string>>({});
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const started = cycle && cycle !== 'new' && cycle.status === 'ACTIVE';
  useEffect(() => {
    if (!cycle) return;
    const c = cycle === 'new' ? null : cycle;
    setF({ name: c?.name ?? '', period_start: c?.period_start ?? '', period_end: c?.period_end ?? '', self_review_due: c?.self_review_due ?? '', manager_review_due: c?.manager_review_due ?? '' });
    const base = c?.weights ?? defaults ?? { goals: 40, tasks: 20, punctuality: 20, worklog: 20 };
    setW(Object.fromEntries(Object.entries(base).map(([k, v]) => [k, String(v)]))); setErrs({});
  }, [cycle, defaults]);
  if (!cycle) return null;
  const set = (k: string) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const sum = WEIGHT_PARTS.reduce((s, p) => s + (Number(w[p.key]) || 0), 0);
  async function save() {
    const e: FieldErrors = {};
    if (!f.name.trim()) e.name = 'Enter a name.';
    if (!started) { if (!f.period_start) e.period_start = 'Required.'; if (!f.period_end) e.period_end = 'Required.'; if (sum !== 100) e.weights = `The four numbers add up to ${sum}. They must add up to 100.`; }
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    const body = { ...(cycle !== 'new' ? { cycle_id: (cycle as Cycle).id } : {}), name: f.name.trim(), self_review_due: f.self_review_due || null, manager_review_due: f.manager_review_due || null,
      ...(started ? {} : { period_start: f.period_start, period_end: f.period_end, weights: Object.fromEntries(WEIGHT_PARTS.map((p) => [p.key, Number(w[p.key]) || 0])) as unknown as Weights }) };
    const r = await svc.cycleSave(body); setBusy(false); toast.result(r);
    if (r.ok) { onDone(); onClose(); } else setErrs(fieldErrors(r));
  }
  return (
    <Modal guard open title={cycle === 'new' ? 'New review cycle' : 'Edit cycle'} onClose={onClose} width={640} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>Save</button></>}>
      <div className="stack">
        {started && <Banner>This cycle has started. Only the name and due dates can change.</Banner>}
        <TextField label="Name" value={f.name} onChange={set('name')} error={errs.name} required placeholder="e.g. Jan – Jun 2027" />
        <div className="two-col">
          <DateField label="Review period starts" value={f.period_start} onChange={set('period_start')} error={errs.period_start} disabled={!!started} />
          <DateField label="Review period ends" value={f.period_end} onChange={set('period_end')} error={errs.period_end} disabled={!!started} min={f.period_start || undefined} />
          <DateField label="Self review due (optional)" value={f.self_review_due} onChange={set('self_review_due')} error={errs.self_review_due} />
          <DateField label="Manager review due (optional)" value={f.manager_review_due} onChange={set('manager_review_due')} error={errs.manager_review_due} />
        </div>
        <div>
          <b>How the suggested score is weighed <InfoTip>The score is only a guide for HR. Parts with no data for a person are left out. The four numbers must add up to 100.</InfoTip></b>
          <div className="weights" style={{ marginTop: 8 }}>{WEIGHT_PARTS.map((p) => <TextField key={p.key} label={p.label} kind="digits" maxLength={3} value={w[p.key] ?? ''} onChange={(v) => setW((x) => ({ ...x, [p.key]: v }))} disabled={!!started} hint={p.hint} />)}</div>
          <div className={`small ${sum === 100 ? 'muted' : ''}`} style={sum === 100 ? undefined : { color: 'var(--danger, #b91c1c)' }}>Total {sum}%</div>
          {errs.weights && <div className="err">{errs.weights}</div>}
        </div>
      </div>
    </Modal>
  );
}

function StartDialog({ cycle, onClose, onDone }: { cycle: Cycle | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const people = useApi(() => employees.employeeList({ scope: 'all' }), []);
  const [pick, setPick] = useState<number[]>([]); const [only, setOnly] = useState(false); const [one, setOne] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  useEffect(() => { if (cycle) { setPick([]); setOnly(false); setOne(''); setErr(''); } }, [cycle]);
  if (!cycle) return null;
  async function go() {
    if (only && pick.length === 0) { setErr('Pick at least one employee, or choose everyone.'); return; }
    setBusy(true); const r = await svc.cycleActivate(cycle!.id, only ? pick : undefined); setBusy(false); toast.result(r);
    if (r.ok) { onDone(); onClose(); } else setErr(r.message);
  }
  const items = people.data?.items ?? [];
  return (
    <Modal open title={`Start ${cycle.name}`} onClose={onClose} width={520} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void go()}>Start cycle</button></>}>
      <div className="stack-sm">
        <Banner>Starting creates one review per employee and tells them to set goals and write their self review. Their reporting manager does the manager part. You cannot change the period or weights afterwards.</Banner>
        <label className="check-row"><input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} /> Only some employees (default is every active employee)</label>
        {only && <>
          <EmployeeCombobox labelText="Add employee" value={one} onChange={(v) => { if (v && !pick.includes(Number(v))) setPick((p) => [...p, Number(v)]); setOne(''); }} items={items.filter((e) => !pick.includes(e.id))} loading={people.loading} failed={!!people.error} placeholder="Search…" />
          <div className="row-actions">{pick.map((id) => <button key={id} type="button" className="btn btn-sm" onClick={() => setPick((p) => p.filter((x) => x !== id))}>{items.find((e) => e.id === id)?.full_name ?? id} ✕</button>)}</div>
        </>}
        {err && <div className="err" role="alert">{err}</div>}
      </div>
    </Modal>
  );
}
