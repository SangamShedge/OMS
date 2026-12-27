import { useState } from 'react';
import { QuickRange } from '../../components/DateRangeBar';
import { Check, Download, Eye, Plus, Undo2, X } from 'lucide-react';
import { approvalHint } from '../../components/ApprovalSteps';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { EmployeeFilter, EmployeeSelect } from '../../components/EmployeePicker';
import { DateField, SelectField, TextField, TimeField, Toggle } from '../../components/Field';
import { FilterBar, FilterSelect, ScopeSwitch, SearchBox } from '../../components/FilterBar';
import { Modal } from '../../components/Modal';
import { Banner, Card, PageHeader } from '../../components/Page';
import { ServerPager } from '../../components/ServerPager';
import { Tabs } from '../../components/Tabs';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { apiDate, fmtDate } from '../../core/format';
import { allowedScopes, explain, fieldErrors } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import { downloadBlob } from '../../core/xlsx';
import type { GatePass, Pagination } from '../../models/gatepass';
import * as svc from '../../services/gatepass';
import { PassActionDialog, PassDetailDialog, PassStatus, passTimes } from './shared';

const STATUSES = [
  { value: 'PENDING', label: 'Pending approval' }, { value: 'APPROVED', label: 'Approved' }, { value: 'OUT', label: 'Out' },
  { value: 'CLOSED', label: 'Closed' }, { value: 'REJECTED', label: 'Rejected' }, { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'EXPIRED', label: 'Expired' },
];
const TYPES = [{ value: 'PERSONAL', label: 'Personal' }, { value: 'OFFICIAL', label: 'Official' }];

/** Gate passes (batch 27): "Awaiting me" / "All", approve / reject / revoke, issue a pass, Excel export. */
export default function GatePasses() {
  const { can, profile } = useAuth();
  const toast = useToast();
  const reviewer = can('gatepass.approve') || can('gatepass.approve_final');
  const scopes = allowedScopes(can, { all: 'gatepass.view_all', team: 'gatepass.view_team' }, !!profile?.employee, true, false);
  const [tab, setTab] = useState(reviewer ? 'mine' : 'all');
  const [scope, setScope] = useState<string>(scopes[0].value);
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [employee, setEmployee] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [overdue, setOverdue] = useState(false);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<number | null>(null);
  const [act, setAct] = useState<{ pass: GatePass; action: 'Approve' | 'Reject' | 'Revoke' } | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [dl, setDl] = useState(false);

  const filters: svc.GatePassFilters = tab === 'mine'
    ? { scope, awaiting_me: true }
    : { scope, status, pass_type: type, employee_id: employee ? Number(employee) : undefined, from_date: from, to_date: to, search, overdue_only: overdue };
  const list = useApi(() => svc.gatePassList(filters, page), [tab, scope, status, type, employee, from, to, search, overdue, page]);
  const pagination = list.raw.pagination as Pagination | undefined;
  const reset = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };

  async function exportXlsx() {
    setDl(true);
    const r = await svc.gatePassExcel({ ...filters, from_date: from || undefined, to_date: to || undefined });
    setDl(false);
    if (!r.ok || !r.data) { toast.err(r.message || 'Could not download the file.'); return; }
    downloadBlob(r.data.blob, r.data.filename);
    toast.ok('Excel file downloaded.');
  }

  return <div className="page stack">
    <PageHeader title="Gate passes" subtitle="Permission to step out during work hours. Approve requests, issue passes and see who is out."
      actions={<>
        <button className="btn" disabled={dl} onClick={() => void exportXlsx()}><Download size={16} /> {dl ? 'Preparing…' : 'Export'}</button>
        {can('gatepass.issue') && <button className="btn btn-primary" onClick={() => setIssuing(true)}><Plus size={16} /> Issue gate pass</button>}
      </>} />
    <Tabs tabs={[...(reviewer ? [{ id: 'mine', label: 'Awaiting me' }] : []), { id: 'all', label: 'All passes' }]} active={tab} onChange={(t) => { setTab(t); setPage(1); }} />
    {tab === 'all' && <Card><FilterBar>
      <ScopeSwitch options={scopes} value={scope} onChange={reset(setScope)} />
      <SearchBox onSearch={reset(setSearch)} placeholder="Name, code or pass number" />
      <FilterSelect value={status} onChange={reset(setStatus)} options={STATUSES} placeholder="All statuses" />
      <FilterSelect value={type} onChange={reset(setType)} options={TYPES} placeholder="All types" />
      <EmployeeFilter value={employee} onChange={reset(setEmployee)} />
      <input className="input" type="date" aria-label="From date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
      <input className="input" type="date" aria-label="To date" min={from || undefined} value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
      <QuickRange from={from} to={to} onChange={(a, b) => { setFrom(a); setTo(b); setPage(1); }} />
      <label className="row small"><input type="checkbox" checked={overdue} onChange={(e) => { setOverdue(e.target.checked); setPage(1); }} /> Overdue only</label>
    </FilterBar></Card>}
    <Card flush>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        <DataTable rows={list.data ?? []} rowKey={(r) => r.id} pageSize={100} onRowClick={(r) => setOpen(r.id)}
          emptyTitle={tab === 'mine' ? 'No gate passes are waiting for you' : 'No gate passes match these filters'}
          columns={[
            { header: 'Pass', render: (r) => <div><b>{r.pass_number}</b><div className="small muted">{fmtDate(r.pass_date)} · {r.pass_type_display}</div></div> },
            { header: 'Employee', render: (r) => <div><b>{r.employee.name}</b><div className="small muted">{r.employee.employee_code}{r.employee.department ? ` · ${r.employee.department}` : ''}</div></div> },
            { header: 'Time', render: (r) => passTimes(r) },
            { header: 'Reason', hideOnMobile: true, render: (r) => <div>{r.reason}{r.destination && <div className="small muted">{r.destination}</div>}</div> },
            { header: 'Status', render: (r) => <div><PassStatus pass={r} />{approvalHint(r.approval) && <div className="small muted">{approvalHint(r.approval)}</div>}{r.approval?.issued && <div className="small muted">Issued{r.issued_by_name ? ` by ${r.issued_by_name}` : ''}</div>}</div> },
          ]}
          actions={[
            { label: 'Open', icon: <Eye size={16} />, onClick: (r) => setOpen(r.id) },
            { label: 'Approve', icon: <Check size={16} />, inline: true, hidden: (r) => !r.actions.can_review, onClick: (pass) => setAct({ pass, action: 'Approve' }) },
            { label: 'Reject', icon: <X size={16} />, hidden: (r) => !r.actions.can_review, onClick: (pass) => setAct({ pass, action: 'Reject' }) },
            { label: 'Revoke', icon: <Undo2 size={16} />, danger: true, hidden: (r) => !r.actions.can_revoke, onClick: (pass) => setAct({ pass, action: 'Revoke' }) },
          ]} />
        <ServerPager pagination={pagination} page={page} onPage={setPage} noun="passes" />
      </Async>
    </Card>
    {open != null && <PassDetailDialog id={open} onClose={() => setOpen(null)} />}
    {act && <PassActionDialog {...act} onClose={() => setAct(null)} onDone={() => { setAct(null); void list.reload(); }} />}
    {issuing && <IssueDialog onClose={() => setIssuing(false)} onDone={() => { setIssuing(false); void list.reload(); }} />}
  </div>;
}

function IssueDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ employee_id: '', pass_date: apiDate(new Date()), out_time: '', returning: true, expected_return_time: '', pass_type: 'OFFICIAL', reason: '', destination: '' });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string | boolean) => setF((o) => ({ ...o, [k]: v }));
  async function submit() {
    const e: Record<string, string> = {};
    if (!f.employee_id) e.employee_id = 'Choose an employee.';
    if (!f.out_time) e.out_time = 'Out time is required.';
    if (f.returning && !f.expected_return_time) e.expected_return_time = 'Return time is required.';
    if (!f.reason.trim()) e.reason = 'Reason is required.';
    setErrs(e);
    if (Object.keys(e).length) return;
    setBusy(true); setError('');
    const r = await svc.gatePassIssue({
      employee_id: Number(f.employee_id), pass_date: f.pass_date, out_time: f.out_time, returning: f.returning,
      expected_return_time: f.returning ? f.expected_return_time : null, pass_type: f.pass_type as 'PERSONAL' | 'OFFICIAL',
      reason: f.reason.trim(), destination: f.destination.trim(),
    });
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); setError(explain(r)); return; }
    toast.result(r);
    onDone();
  }
  return <Modal open title="Issue gate pass" onClose={() => { if (!busy) onClose(); }} width={600}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button>
      <button className="btn btn-primary" disabled={busy} onClick={() => void submit()}>{busy ? 'Issuing…' : 'Issue pass'}</button></>}>
    <div className="stack">
      <Banner kind="info">An issued pass is approved at once. The same rules apply as for a request (times, overlaps, leave, limits).</Banner>
      <EmployeeSelect value={f.employee_id} onChange={set('employee_id')} required error={errs.employee_id} allowEmpty={false} />
      <div className="grid-2">
        <SelectField label="Type" value={f.pass_type} onChange={set('pass_type')} options={TYPES} allowEmpty={false} error={errs.pass_type} />
        <DateField label="Date" value={f.pass_date} onChange={set('pass_date')} required error={errs.pass_date} />
        <TimeField label="Out time" value={f.out_time} onChange={set('out_time')} required error={errs.out_time} />
        {f.returning && <TimeField label="Back by" value={f.expected_return_time} onChange={set('expected_return_time')} required error={errs.expected_return_time} />}
      </div>
      <Toggle label="Coming back the same day" checked={f.returning} onChange={set('returning')} />
      <TextField label="Reason" value={f.reason} onChange={set('reason')} required error={errs.reason} maxLength={500} />
      <TextField label="Destination" value={f.destination} onChange={set('destination')} error={errs.destination} maxLength={200} />
      {error && <Banner kind="error">{error}</Banner>}
    </div>
  </Modal>;
}
