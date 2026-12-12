import { useEffect, useMemo, useState } from 'react';
import { ApprovalSteps, approvalHint } from '../../components/ApprovalSteps';
import { useSearchParams } from 'react-router-dom';
import { decodeId } from '../../core/idcode';
import { Check, Eye, X } from 'lucide-react';
import { PageHeader, Card, KeyValues } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect, ScopeSwitch } from '../../components/FilterBar';
import { StatusBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { TextField } from '../../components/Field';
import { DateRangeBar, rangeOf } from '../../components/DateRangeBar';
import type { DateRange } from '../../components/DateRangeBar';
import { EmployeeFilter } from '../../components/EmployeePicker';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { allowedScopes } from '../../core/helpers';
import { fmtDate, fmtDateTime, fmtDays } from '../../core/format';
import type { LeaveApplication } from '../../models/leave';
import * as svc from '../../services/leave';
import { ApplyForEmployeeDialog } from './ApplyForEmployee';
import { Plus } from 'lucide-react';
import { Banner } from '../../components/Page';
import { explain } from '../../core/helpers';
import './leave.css';

const span = (a: LeaveApplication) => (a.start_date === a.end_date ? fmtDate(a.start_date) : `${fmtDate(a.start_date)} – ${fmtDate(a.end_date)}`);

/** The application table, reused on the employee's Leave tab. */
export function ApplicationTable({ rows, onOpen, canReview, hideEmployee }: { rows: LeaveApplication[]; onOpen: (a: LeaveApplication) => void; canReview: boolean; hideEmployee?: boolean }) {
  return (
    <DataTable rows={rows} rowKey={(a) => a.id} onRowClick={onOpen}
      emptyTitle="No leave applications" emptyHint="Employees apply from the mobile app."
      columns={[
        ...(hideEmployee ? [] : [{ header: 'Employee', render: (a: LeaveApplication) => <><b>{a.employee_name}</b><div className="small muted">{a.employee_code}</div></> }]),
        { header: 'Leave type', render: (a) => a.leave_type_name },
        { header: 'Dates', render: (a) => span(a) },
        { header: 'Days', render: (a) => fmtDays(Number(a.total_days)) },
        { header: 'Reason', render: (a) => <span className="clip">{a.reason || '—'}</span>, hideOnMobile: true },
        { header: 'Status', render: (a) => <><StatusBadge status={a.status} />{approvalHint(a.approval) && <div className="small muted">{approvalHint(a.approval)}</div>}</> },
      ]}
      actions={[{ label: canReview ? 'Review' : 'View', icon: canReview ? <Check size={16} /> : <Eye size={16} />, inline: true, onClick: onOpen }]} />
  );
}

/** Review / cancel dialog shared by the page and the employee tab. */
export function ReviewDialog({ app, onClose, onDone, canReview }: { app: LeaveApplication | null; onClose: () => void; onDone: () => void; canReview: boolean }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => setErr(''), [app?.id]);

  async function decide(decision: 'APPROVED' | 'REJECTED') {
    if (!app) return;
    setBusy(true);
    const r = await svc.applicationReview(app.id, decision, remarks.trim());
    setBusy(false);
    if (!r.ok) { setErr(explain(r)); return; }
    toast.result(r); setRemarks(''); onDone();
  }
  async function cancelIt() {
    if (!app) return;
    const approved = app.status === 'APPROVED';
    if (!(await confirm({ title: 'Cancel leave', message: approved ? `Cancel the approved leave of ${app.employee_name}? Days go back to their balance and the attendance of those days is re-evaluated.` : `Cancel the pending request of ${app.employee_name}?`, confirmText: 'Cancel leave', danger: true }))) return;
    setBusy(true);
    const r = await svc.applicationCancel(app.id);
    setBusy(false);
    toast.result(r);
    if (r.ok) onDone();
  }
  const open = app?.status === 'PENDING';
  return (
    <Modal open={!!app} title="Leave application" onClose={onClose} width={560}
      footer={app && canReview && open ? <>
        <button className="btn btn-danger" disabled={busy} onClick={() => decide('REJECTED')}><X size={16} /> Reject</button>
        <button className="btn btn-primary" disabled={busy} onClick={() => decide('APPROVED')}><Check size={16} /> Approve</button></>
        : app && canReview && app.status === 'APPROVED' ? <><button className="btn" onClick={onClose}>Close</button><button className="btn btn-danger" disabled={busy} onClick={cancelIt}>Cancel leave</button></>
        : <button className="btn" onClick={onClose}>Close</button>}>
      {app && (
        <div className="stack">
          <KeyValues rows={[
            ['Employee', `${app.employee_name} (${app.employee_code})`], ['Leave type', app.leave_type_name], ['Dates', span(app)], ['Days', fmtDays(Number(app.total_days))],
            ['Reason', app.reason || '—'], ['Applied on', fmtDateTime(app.created_at)], ['Status', <StatusBadge key="s" status={app.status} />],
            ...(app.reviewed_at ? [['Reviewed by', app.reviewed_by_name ?? '—'] as [string, string], ['Reviewed on', fmtDateTime(app.reviewed_at)] as [string, string], ['Remarks', app.review_remarks || '—'] as [string, string]] : []),
          ]} />
          <ApprovalSteps approval={app.approval} />
          {err && <Banner kind="error">{err}{/finali[sz]ed/i.test(err) && <div className="small" style={{ marginTop: 6 }}>Payroll for these days is already finalised, so the leave cannot change it. Reject this request, or reopen that payroll run first and then approve.</div>}</Banner>}
          {canReview && open && <TextField label="Remarks (optional)" value={remarks} onChange={setRemarks} multiline rows={2} maxLength={250} hint="Shown to the employee with the decision." />}
          {canReview && open && <div className="muted small">Approving also marks those days “On leave” in attendance. If the employee already punched in on one of the days, the approval is refused.</div>}
          {canReview && app.status === 'PENDING' && (
            <div><button className="btn btn-sm" disabled={busy} onClick={cancelIt}>Cancel this request instead</button></div>
          )}
        </div>
      )}
    </Modal>
  );
}

export default function LeaveApplications() {
  const { can, profile } = useAuth();
  const scopes = useMemo(() => allowedScopes(can, { all: 'leave.view_all', team: 'leave.view_team', self: 'leave.apply' }, !!profile?.employee), [can, profile]);
  const [scope, setScope] = useState<string>(scopes[0].value);
  const [status, setStatus] = useState('PENDING');
  const [range, setRange] = useState<DateRange>(rangeOf('lastMonth'));
  const [emp, setEmp] = useState('');
  const [type, setType] = useState('');
  const [open, setOpen] = useState<LeaveApplication | null>(null);
  const types = useApi(() => svc.leaveTypeList(), []);
  const canReview = can('leave.approve');
  const [applyFor, setApplyFor] = useState(false);
  // like corrections: the pending queue shows everything waiting; other statuses use the date range (overlap)
  const useDates = status !== 'PENDING';
  const list = useApi(() => svc.applicationList({
    scope, status: status || undefined, employee_id: emp ? Number(emp) : undefined, leave_type_id: type ? Number(type) : undefined,
    ...(useDates ? { from_date: range.from_date, to_date: range.to_date } : {}),
  }), [scope, status, emp, type, range.from_date, range.to_date, useDates]);

  // A notification link (?focus=<id>) opens that request; if it is no longer pending, say so.
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const focus = decodeId(sp.get('focus') ?? undefined);
  useEffect(() => {
    if (!focus || !list.data) return;
    const n = new URLSearchParams(sp); n.delete('focus'); setSp(n, { replace: true });
    const a = list.data.items.find((x) => x.id === focus);
    if (a) { setOpen(a); return; }
    // Not in the current list (already reviewed, or another scope): look through every status and scope before giving up.
    void (async () => {
      for (const s of scopes) {
        const r = await svc.applicationList({ scope: s.value, from_date: '2000-01-01', to_date: '2100-12-31' });
        const f = r.data?.items.find((x) => x.id === focus);
        if (f) { setOpen(f); if (f.status !== 'PENDING') toast.ok(`This request was already ${f.status.toLowerCase()}.`); return; }
      }
      toast.err('This request could not be found. It may have been removed.');
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, list.data]);

  return (
    <div className="leave-page">
      <PageHeader title="Leave applications" subtitle="Review requests and see leave history."
        actions={canReview ? <button className="btn btn-primary" onClick={() => setApplyFor(true)}><Plus size={16} /> Apply for employee</button> : undefined} />
      <Card flush>
        <FilterBar>
          <ScopeSwitch options={scopes} value={scope} onChange={setScope} />
          <FilterSelect value={status} onChange={setStatus} placeholder="All statuses"
            options={['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'].map((s) => ({ value: s, label: s.charAt(0) + s.slice(1).toLowerCase() }))} />
          {useDates && <DateRangeBar value={range} onChange={setRange} />}
          <EmployeeFilter value={emp} onChange={setEmp} />
          <FilterSelect value={type} onChange={setType} placeholder="All leave types" options={(types.data ?? []).map((t) => ({ value: String(t.id), label: t.name }))} />
        </FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          <ApplicationTable rows={list.data?.items ?? []} onOpen={setOpen} canReview={canReview} />
        </Async>
      </Card>
      {applyFor && <ApplyForEmployeeDialog onClose={() => setApplyFor(false)} onDone={() => { setApplyFor(false); setStatus('PENDING'); list.reload(); }} />}
      <ReviewDialog app={open} canReview={canReview} onClose={() => setOpen(null)} onDone={() => { setOpen(null); list.reload(); }} />
    </div>
  );
}
