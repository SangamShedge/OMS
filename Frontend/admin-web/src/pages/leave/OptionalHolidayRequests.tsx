import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { approvalHint } from '../../components/ApprovalSteps';
import { StatusBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { FilterBar, FilterSelect, ScopeSwitch } from '../../components/FilterBar';
import { Card, PageHeader } from '../../components/Page';
import { ServerPager } from '../../components/ServerPager';
import { useAuth } from '../../core/auth';
import { fmtDate } from '../../core/format';
import { allowedScopes } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import type { Pagination } from '../../models/gatepass';
import type { OptionalHolidayRequest } from '../../models/leave';
import * as svc from '../../services/leave';
import { REQUEST_STATUSES, RequestReviewDialog } from './RequestReview';

/** Optional holiday requests (batch 29): an optional holiday is a working day until the employee's request is approved. */
export default function OptionalHolidayRequests() {
  const { can, profile } = useAuth();
  const scopes = allowedScopes(can, { all: 'leave.view_all', team: 'leave.view_team' }, !!profile?.employee, true, false);
  const thisYear = new Date().getFullYear();
  const [scope, setScope] = useState<string>(scopes[0].value);
  const [status, setStatus] = useState('PENDING');
  const [year, setYear] = useState(String(thisYear));
  const [page, setPage] = useState(1);
  const [act, setAct] = useState<{ row: OptionalHolidayRequest; approve: boolean } | null>(null);
  const list = useApi(() => svc.optionalHolidayList({ scope, status, year: year ? Number(year) : undefined }, page), [scope, status, year, page]);
  const reviewer = can('leave.approve') || can('leave.approve_final');
  const mine = (r: OptionalHolidayRequest) => profile?.employee?.id === r.employee.id;
  return <div className="page stack">
    <PageHeader title="Optional holiday requests" subtitle="Optional holidays are working days until an employee's request is approved. The yearly limit is set in Attendance settings." />
    <Card><FilterBar>
      <ScopeSwitch options={scopes} value={scope} onChange={(v) => { setScope(v); setPage(1); }} />
      <FilterSelect value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={REQUEST_STATUSES} placeholder="All statuses" />
      <FilterSelect value={year} onChange={(v) => { setYear(v); setPage(1); }} placeholder="All years"
        options={[thisYear + 1, thisYear, thisYear - 1].map((y) => ({ value: String(y), label: String(y) }))} />
    </FilterBar></Card>
    <Card flush>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        <DataTable rows={list.data ?? []} rowKey={(r) => r.id} pageSize={100} emptyTitle="No optional holiday requests match these filters"
          columns={[
            { header: 'Employee', render: (r) => <div><b>{r.employee.name}</b><div className="small muted">{r.employee.employee_code}</div></div> },
            { header: 'Holiday', render: (r) => <div><b>{r.holiday.name}</b><div className="small muted">{fmtDate(r.holiday.date)}</div></div> },
            { header: 'Reason', hideOnMobile: true, render: (r) => r.reason || '—' },
            { header: 'Status', render: (r) => <div><StatusBadge status={r.status} />{approvalHint(r.approval) && <div className="small muted">{approvalHint(r.approval)}</div>}</div> },
            { header: 'Reviewed by', hideOnMobile: true, render: (r) => r.reviewed_by_name ? <div>{r.reviewed_by_name}{r.review_note && <div className="small muted">{r.review_note}</div>}</div> : '—' },
          ]}
          actions={reviewer ? [
            { label: 'Approve', icon: <Check size={16} />, inline: true, hidden: (r) => r.status !== 'PENDING' || mine(r), onClick: (row) => setAct({ row, approve: true }) },
            { label: 'Reject', icon: <X size={16} />, hidden: (r) => r.status !== 'PENDING' || mine(r), onClick: (row) => setAct({ row, approve: false }) },
          ] : []} />
        <ServerPager pagination={list.raw.pagination as Pagination | undefined} page={page} onPage={setPage} noun="requests" />
      </Async>
    </Card>
    {act && <RequestReviewDialog title="optional holiday" approve={act.approve} approval={act.row.approval}
      summary={<div><b>{act.row.employee.name}</b><div className="small muted">{act.row.holiday.name} · {fmtDate(act.row.holiday.date)}{act.row.reason ? ` · ${act.row.reason}` : ''}</div></div>}
      send={(approve, note) => svc.optionalHolidayReview(act.row.id, approve, note)}
      onClose={() => setAct(null)} onDone={() => { setAct(null); void list.reload(); }} />}
  </div>;
}
