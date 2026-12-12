import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { approvalHint } from '../../components/ApprovalSteps';
import { StatusBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { EmployeeFilter } from '../../components/EmployeePicker';
import { FilterBar, FilterSelect, ScopeSwitch } from '../../components/FilterBar';
import { Card, PageHeader } from '../../components/Page';
import { ServerPager } from '../../components/ServerPager';
import { useAuth } from '../../core/auth';
import { fmtDate } from '../../core/format';
import { allowedScopes } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import type { Pagination } from '../../models/gatepass';
import type { CompOffRequest } from '../../models/leave';
import * as svc from '../../services/leave';
import { REQUEST_STATUSES, RequestReviewDialog } from './RequestReview';

const dayType = (v: string) => v.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

/** Comp-off requests (batch 29): work on a weekly off / holiday earns leave days after approval. */
export default function CompOffRequests() {
  const { can, profile } = useAuth();
  const scopes = allowedScopes(can, { all: 'leave.view_all', team: 'leave.view_team' }, !!profile?.employee, true, false);
  const [scope, setScope] = useState<string>(scopes[0].value);
  const [status, setStatus] = useState('PENDING');
  const [employee, setEmployee] = useState('');
  const [page, setPage] = useState(1);
  const [act, setAct] = useState<{ row: CompOffRequest; approve: boolean } | null>(null);
  const list = useApi(() => svc.compOffList({ scope, status, employee_id: employee ? Number(employee) : undefined }, page), [scope, status, employee, page]);
  const reviewer = can('leave.approve') || can('leave.approve_final');
  const mine = (r: CompOffRequest) => profile?.employee?.id === r.employee.id;
  return <div className="page stack">
    <PageHeader title="Comp-off requests" subtitle="Employees who worked on a weekly off or holiday ask for a day off in return. Approved days go to their Comp Off leave balance." />
    <Card><FilterBar>
      <ScopeSwitch options={scopes} value={scope} onChange={(v) => { setScope(v); setPage(1); }} />
      <FilterSelect value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={REQUEST_STATUSES} placeholder="All statuses" />
      <EmployeeFilter value={employee} onChange={(v) => { setEmployee(v); setPage(1); }} />
    </FilterBar></Card>
    <Card flush>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        <DataTable rows={list.data ?? []} rowKey={(r) => r.id} pageSize={100} emptyTitle="No comp-off requests match these filters"
          emptyHint="Comp-off is turned on in Attendance settings."
          columns={[
            { header: 'Employee', render: (r) => <div><b>{r.employee.name}</b><div className="small muted">{r.employee.employee_code}</div></div> },
            { header: 'Worked on', render: (r) => <div>{fmtDate(r.work_date)}<div className="small muted">{dayType(r.day_type)} · {Number(r.days)} day</div></div> },
            { header: 'Reason', hideOnMobile: true, render: (r) => r.reason || '—' },
            { header: 'Status', render: (r) => <div><StatusBadge status={r.status} />{approvalHint(r.approval) && <div className="small muted">{approvalHint(r.approval)}</div>}</div> },
            { header: 'Credit', hideOnMobile: true, render: (r) => r.credited_on ? <div>Credited {fmtDate(r.credited_on)}<div className="small muted">Use by {fmtDate(r.expires_on)}{Number(r.expired_days) > 0 ? ` · ${Number(r.expired_days)} expired` : ''}</div></div> : '—' },
            { header: 'Reviewed by', hideOnMobile: true, render: (r) => r.reviewed_by_name ? <div>{r.reviewed_by_name}{r.review_note && <div className="small muted">{r.review_note}</div>}</div> : '—' },
          ]}
          actions={reviewer ? [
            { label: 'Approve', icon: <Check size={16} />, inline: true, hidden: (r) => r.status !== 'PENDING' || mine(r), onClick: (row) => setAct({ row, approve: true }) },
            { label: 'Reject', icon: <X size={16} />, hidden: (r) => r.status !== 'PENDING' || mine(r), onClick: (row) => setAct({ row, approve: false }) },
          ] : []} />
        <ServerPager pagination={list.raw.pagination as Pagination | undefined} page={page} onPage={setPage} noun="requests" />
      </Async>
    </Card>
    {act && <RequestReviewDialog title="comp-off" approve={act.approve} approval={act.row.approval}
      summary={<div><b>{act.row.employee.name}</b><div className="small muted">Worked on {fmtDate(act.row.work_date)} ({dayType(act.row.day_type)}) · {Number(act.row.days)} day{act.row.reason ? ` · ${act.row.reason}` : ''}</div></div>}
      send={(approve, note) => svc.compOffReview(act.row.id, approve, note)}
      onClose={() => setAct(null)} onDone={() => { setAct(null); void list.reload(); }} />}
  </div>;
}
