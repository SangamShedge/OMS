import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarPlus, CheckCircle2, History } from 'lucide-react';
import { ToneBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { DateField, TextField } from '../../components/Field';
import { FilterBar, FilterSelect, ScopeSwitch } from '../../components/FilterBar';
import { Modal } from '../../components/Modal';
import { Banner, Card, PageHeader } from '../../components/Page';
import { ServerPager } from '../../components/ServerPager';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { apiDate, fmtDate, fmtDateTime } from '../../core/format';
import { allowedScopes, explain } from '../../core/helpers';
import { encodeId } from '../../core/idcode';
import { useApi } from '../../core/useApi';
import type { ProbationRow } from '../../models/employees';
import type { Pagination } from '../../models/gatepass';
import * as svc from '../../services/employees';

const DUE = [
  { value: '0', label: 'Ended (overdue)' }, { value: '7', label: 'Ends within 7 days' },
  { value: '15', label: 'Ends within 15 days' }, { value: '30', label: 'Ends within 30 days' },
];
const STATUS = [{ value: 'ON_PROBATION', label: 'On probation' }, { value: 'CONFIRMED', label: 'Confirmed' }];

export function ProbationBadge({ status, end }: { status?: string; end?: string | null }) {
  if (status === 'ON_PROBATION') return <ToneBadge tone="pending">On probation{end ? ` until ${fmtDate(end)}` : ''}</ToneBadge>;
  if (status === 'CONFIRMED') return <ToneBadge tone="good">Confirmed</ToneBadge>;
  return null;
}

/** Probation (batch 29): who is due for confirmation, Confirm, Extend. */
export default function Probation() {
  const { can, profile } = useAuth();
  const nav = useNavigate();
  const scopes = allowedScopes(can, { all: 'employee.view_all', team: 'employee.view_team' }, !!profile?.employee, true, false);
  const [scope, setScope] = useState<string>(scopes[0].value);
  const [status, setStatus] = useState('ON_PROBATION');
  const [due, setDue] = useState('');
  const [page, setPage] = useState(1);
  const [act, setAct] = useState<{ row: ProbationRow; kind: 'confirm' | 'extend' | 'history' } | null>(null);
  const list = useApi(() => svc.probationList({ scope, confirmation_status: status || 'ON_PROBATION', due_within_days: due === '' ? undefined : Number(due) }, page),
    [scope, status, due, page]);
  const editable = can('employee.update');
  const mine = (r: ProbationRow) => profile?.employee?.id === r.employee_id;
  return <div className="page stack">
    <PageHeader title="Probation" subtitle="Employees on probation, soonest end date first. The manager and HR are reminded 7 days before the end date." />
    <Card><FilterBar>
      <ScopeSwitch options={scopes} value={scope} onChange={(v) => { setScope(v); setPage(1); }} />
      <select className="select" value={status} aria-label="Probation status" onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
        {STATUS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {status === 'ON_PROBATION' && <FilterSelect value={due} onChange={(v) => { setDue(v); setPage(1); }} options={DUE} placeholder="Any end date" />}
    </FilterBar></Card>
    <Card flush>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        <DataTable rows={list.data ?? []} rowKey={(r) => r.employee_id} pageSize={100} onRowClick={(r) => nav(`/employees/${encodeId(r.employee_id)}`)}
          emptyTitle={status === 'CONFIRMED' ? 'No confirmed employees found' : 'Nobody is on probation'}
          emptyHint="Set “Probation ends on” on the employee form to put someone on probation."
          columns={[
            { header: 'Employee', render: (r) => <div><b>{r.name}</b><div className="small muted">{r.employee_code}{r.department ? ` · ${r.department}` : ''}</div></div> },
            { header: 'Joined', hideOnMobile: true, render: (r) => fmtDate(r.joining_date) },
            { header: status === 'CONFIRMED' ? 'Confirmed on' : 'Probation ends', render: (r) => status === 'CONFIRMED' ? fmtDate(r.confirmed_on) : <div>{fmtDate(r.probation_end_date)}
              {r.days_left != null && <div className={`small ${r.overdue ? '' : 'muted'}`}>{r.overdue ? <ToneBadge tone="bad">{-r.days_left} day{r.days_left === -1 ? '' : 's'} overdue</ToneBadge> : r.days_left === 0 ? 'Ends today' : `${r.days_left} day${r.days_left === 1 ? '' : 's'} left`}</div>}</div> },
            { header: 'Status', render: (r) => <ProbationBadge status={r.confirmation_status} /> },
          ]}
          actions={[
            { label: 'Confirm', icon: <CheckCircle2 size={16} />, inline: true, hidden: (r) => !editable || mine(r) || r.confirmation_status !== 'ON_PROBATION', onClick: (row) => setAct({ row, kind: 'confirm' }) },
            { label: 'Extend', icon: <CalendarPlus size={16} />, hidden: (r) => !editable || mine(r) || r.confirmation_status !== 'ON_PROBATION', onClick: (row) => setAct({ row, kind: 'extend' }) },
            { label: 'History', icon: <History size={16} />, hidden: (r) => !r.history?.length, onClick: (row) => setAct({ row, kind: 'history' }) },
          ]} />
        <ServerPager pagination={list.raw.pagination as Pagination | undefined} page={page} onPage={setPage} noun="employees" />
      </Async>
    </Card>
    {act?.kind === 'history' && <Modal open title={`Probation history: ${act.row.name}`} onClose={() => setAct(null)} footer={<button className="btn" onClick={() => setAct(null)}>Close</button>}>
      <ul className="stack-sm" style={{ paddingLeft: 18, margin: 0 }}>{act.row.history.map((h, i) => <li key={i} className="small">
        <b>{h.action.replace(/_/g, ' ').toLowerCase()}</b>{h.old_end_date || h.new_end_date ? ` · ${fmtDate(h.old_end_date)} → ${fmtDate(h.new_end_date)}` : ''} · {h.by_name ?? 'System'} · {fmtDateTime(h.at)}{h.note ? ` · “${h.note}”` : ''}
      </li>)}</ul>
    </Modal>}
    {act && act.kind !== 'history' && <ProbationDialog row={act.row} kind={act.kind} onClose={() => setAct(null)} onDone={() => { setAct(null); void list.reload(); }} />}
  </div>;
}

function ProbationDialog({ row, kind, onClose, onDone }: { row: ProbationRow; kind: 'confirm' | 'extend'; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [date, setDate] = useState(kind === 'confirm' ? apiDate(new Date()) : '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit() {
    if (!date) { setError(kind === 'confirm' ? 'Choose the confirmation date.' : 'Choose the new end date.'); return; }
    setBusy(true); setError('');
    const r = kind === 'confirm' ? await svc.probationConfirm(row.employee_id, date, note.trim()) : await svc.probationExtend(row.employee_id, date, note.trim());
    setBusy(false);
    if (!r.ok) { setError(explain(r)); return; }
    toast.result(r);
    onDone();
  }
  return <Modal open title={`${kind === 'confirm' ? 'Confirm' : 'Extend probation for'} ${row.name}`} onClose={() => { if (!busy) onClose(); }}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button>
      <button className="btn btn-primary" disabled={busy} onClick={() => void submit()}>{busy ? 'Saving…' : kind === 'confirm' ? 'Confirm employee' : 'Extend probation'}</button></>}>
    <div className="stack">
      <div className="small muted">Probation ends {fmtDate(row.probation_end_date)}{row.joining_date ? ` · joined ${fmtDate(row.joining_date)}` : ''}</div>
      <DateField label={kind === 'confirm' ? 'Confirmed on' : 'New end date'} required value={date} onChange={setDate}
        min={kind === 'extend' && row.probation_end_date ? row.probation_end_date : undefined} />
      <TextField label="Note" multiline value={note} onChange={setNote} disabled={busy} />
      {error && <Banner kind="error">{error}</Banner>}
    </div>
  </Modal>;
}
