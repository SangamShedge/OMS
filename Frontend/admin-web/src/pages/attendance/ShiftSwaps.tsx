import { useEffect, useState } from 'react';
import { ApprovalSteps, approvalHint } from '../../components/ApprovalSteps';
import { Check, ListFilter, Repeat, X } from 'lucide-react';
import { ToneBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { EmployeeFilter } from '../../components/EmployeePicker';
import { TextField } from '../../components/Field';
import { FilterSelect, ScopeSwitch } from '../../components/FilterBar';
import { Modal } from '../../components/Modal';
import { Banner, Card, PageHeader } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { fmtDate } from '../../core/format';
import { allowedScopes, explain } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import type { RegisterPagination, ShiftSwap, ShiftSwapStatus } from '../../models/attendance';
import { shiftSwapList, shiftSwapReview, shiftSwapRevoke } from '../../services/attendance';

const statuses: { value: ShiftSwapStatus; label: string }[] = [
  { value: 'PENDING_APPROVAL', label: 'Waiting for approval' },
  { value: 'PENDING_PEER', label: 'Waiting for colleague' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'EXPIRED', label: 'Expired' },
];
const pageSize = 20;
type Action = 'Approve' | 'Reject' | 'Revoke';

function Person({ person, shift }: { person: ShiftSwap['requester']; shift: ShiftSwap['requester_shift'] }) {
  return <div><b>{person.name}</b><div className="small muted">
    {person.employee_code}{shift && ` · ${shift.name} (${shift.start_time.slice(0, 5)}–${shift.end_time.slice(0, 5)}${shift.crosses_midnight ? ' +1 day' : ''})`}
  </div></div>;
}

export default function ShiftSwaps() {
  const { can, profile } = useAuth();
  const scopes = allowedScopes(can, { all: 'attendance.view_all', team: 'attendance.view_team', self: 'attendance.view_self' }, !!profile?.employee);
  const [scope, setScope] = useState<string>(scopes[0].value);
  const [status, setStatus] = useState<ShiftSwapStatus | ''>('PENDING_APPROVAL');
  const [employee, setEmployee] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<{ action: Action; swap: ShiftSwap } | null>(null);
  const datesValid = !from || !to || from <= to;
  const list = useApi(() => datesValid ? shiftSwapList({
    scope, status: status || undefined, employee_id: employee ? Number(employee) : undefined,
    from_date: from, to_date: to, page, page_size: pageSize,
  }) : Promise.resolve({ ok: false, status: 0, message: 'Choose an end date on or after the start date.', data: null, raw: {}, errors: {} }),
  [scope, status, employee, from, to, page]);
  const pagination = list.raw.pagination as RegisterPagination | undefined;
  useEffect(() => {
    if (!list.loading && !list.error && pagination?.page === page) {
      const lastPage = Math.max(1, pagination.total_pages);
      if (page > lastPage) setPage(lastPage);
    }
  }, [list.loading, list.error, page, pagination?.page, pagination?.total_pages]);
  const eligible = (row: ShiftSwap) => profile?.employee?.id !== row.requester.id && profile?.employee?.id !== row.peer.id;
  const pending = (row: ShiftSwap) => eligible(row) && row.status === 'PENDING_APPROVAL';
  const open = (action: Action) => (swap: ShiftSwap) => setDialog({ action, swap });

  return <div className="page stack">
    <PageHeader title="Shift swaps" subtitle="Review requests to exchange shifts for a single day." />
    <Card className="swap-filters">
      <div className="swap-filter-heading">
        <div><ListFilter size={18} aria-hidden="true" /><h2>Filter requests</h2></div>
        <button type="button" className="btn btn-sm" disabled={!status && !employee && !from && !to}
          onClick={() => { setStatus(''); setEmployee(''); setFrom(''); setTo(''); setPage(1); }}>Clear filters</button>
      </div>
      <div className="swap-filter-content">
        <ScopeSwitch options={scopes} value={scope} onChange={(value) => { setScope(value); setPage(1); }} />
        <div className="swap-filter-grid">
        <div className="swap-filter-field"><span>Status</span><FilterSelect value={status} onChange={(value) => { setStatus(value as ShiftSwapStatus | ''); setPage(1); }}
          options={statuses} placeholder="All statuses" /></div>
        <div className="swap-filter-field"><span>Employee</span><EmployeeFilter value={employee} onChange={(value) => { setEmployee(value); setPage(1); }} /></div>
        <label className="swap-filter-field">From date<input className="input" type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1); }} /></label>
        <label className="swap-filter-field">To date<input className="input" type="date" min={from || undefined} value={to} onChange={(event) => { setTo(event.target.value); setPage(1); }} /></label>
        </div>
      </div>
    </Card>
    <Card flush>
      <Async loading={list.loading} error={list.error} hasData={!!list.data && !list.loading && !list.error}
        onRetry={datesValid ? list.retry : undefined}>
        <DataTable rows={list.data ?? []} rowKey={(row) => row.id} pageSize={pageSize} emptyTitle="No shift swaps match these filters"
          columns={[
            { header: 'Date', render: (row) => fmtDate(row.swap_date) },
            { header: 'Requester', render: (row) => <Person person={row.requester} shift={row.requester_shift} /> },
            { header: 'Colleague', render: (row) => <Person person={row.peer} shift={row.peer_shift} /> },
            { header: 'Status', render: (row) => <><ToneBadge tone={row.status === 'APPROVED' ? 'good' : row.status.startsWith('PENDING') ? 'pending' : 'neutral'}>{row.status_display}</ToneBadge>{approvalHint(row.approval) && <div className="small muted">{approvalHint(row.approval)}</div>}</> },
            { header: 'Reason', render: (row) => row.reason || '—' },
            { header: 'Reviewed by', render: (row) => row.reviewed_by_name || '—' },
          ]}
          actions={can('attendance.approve_correction') ? [
            { label: 'Approve', icon: <Check size={16} />, hidden: (row) => !pending(row), onClick: open('Approve') },
            { label: 'Reject', icon: <X size={16} />, hidden: (row) => !pending(row), onClick: open('Reject') },
            { label: 'Revoke', icon: <Repeat size={16} />, danger: true, hidden: (row) => !eligible(row) || !['PENDING_PEER', 'PENDING_APPROVAL', 'APPROVED'].includes(row.status), onClick: open('Revoke') },
          ] : []} />
        {pagination && pagination.total_pages > 1 && <div className="record-pagination row-between">
          <span className="small muted">Page {page} of {pagination.total_pages} · {pagination.total} requests</span>
          <div className="row-actions">
            <button className="btn btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <button className="btn btn-sm" disabled={page >= pagination.total_pages} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>}
      </Async>
    </Card>
    {dialog && <SwapAction {...dialog} onClose={() => setDialog(null)} onDone={() => {
      setDialog(null);
      void list.retry();
    }} />}
  </div>;
}

function SwapAction({ action, swap, onClose, onDone }: { action: Action; swap: ShiftSwap; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const revoke = action === 'Revoke';
  async function submit() {
    if (busy || (revoke && !note.trim())) return;
    setBusy(true);
    setError('');
    const result = await (revoke ? shiftSwapRevoke(swap.id, note.trim()) : shiftSwapReview(swap.id, action === 'Approve', note.trim()));
    setBusy(false);
    if (!result.ok) {
      setError(result.status === 403 ? (result.message || 'This is your own request or one of the employees is outside your scope.') : explain(result));
      return;
    }
    toast.result(result);
    onDone();
  }
  return <Modal open title={`${action} shift swap`} onClose={() => { if (!busy) onClose(); }}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button>
      <button className="btn btn-primary" disabled={busy || (revoke && !note.trim())} onClick={() => void submit()}>{busy ? 'Saving…' : action}</button></>}>
    <div className="stack">
      <div><b>{swap.requester.name} and {swap.peer.name}</b><div className="small muted">{fmtDate(swap.swap_date)}</div></div>
      {!revoke && <ApprovalSteps approval={swap.approval} />}
      <TextField label={revoke ? 'Reason' : 'Review note'} required={revoke} multiline value={note} onChange={setNote} disabled={busy} />
      {error && <Banner kind="error">{error}</Banner>}
    </div>
  </Modal>;
}
