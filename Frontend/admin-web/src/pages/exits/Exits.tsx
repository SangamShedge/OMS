import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { endOfMonth, startOfMonth } from 'date-fns';
import { Eye, Plus, Settings } from 'lucide-react';
import { approvalHint } from '../../components/ApprovalSteps';
import { StatusBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { EmployeeFilter } from '../../components/EmployeePicker';
import { Toggle } from '../../components/Field';
import { FilterBar, FilterSelect, ScopeSwitch } from '../../components/FilterBar';
import { Card, PageHeader } from '../../components/Page';
import { ServerPager } from '../../components/ServerPager';
import { Tabs } from '../../components/Tabs';
import { useAuth } from '../../core/auth';
import { apiDate, fmtDate } from '../../core/format';
import { allowedScopes } from '../../core/helpers';
import { encodeId } from '../../core/idcode';
import { useApi } from '../../core/useApi';
import type { Pagination } from '../../models/gatepass';
import { EXIT_STATUS, EXIT_TYPES, SETTLEMENT_STATUS, exitTypeLabel } from '../../models/exits';
import * as svc from '../../services/exits';
import { StartExitDialog } from './StartExitDialog';

const TABS = [{ id: 'PENDING', label: 'Pending' }, { id: 'APPROVED', label: 'Serving notice' }, { id: 'COMPLETED', label: 'Completed' }, { id: '', label: 'All' }];

/** Exits (batch 31): resignations and other exits, from approval to full & final settlement. */
export default function Exits() {
  const nav = useNavigate();
  const { can, profile } = useAuth();
  const manage = can('exit.manage');
  const everyone = manage || can('fnf.manage') || can('fnf.approve');
  const scopes = everyone ? [] : allowedScopes(can, { all: 'employee.view_all', team: 'employee.view_team' }, !!profile?.employee, true, false);
  const [scope, setScope] = useState<string>(scopes[0]?.value ?? '');
  const [tab, setTab] = useState('PENDING');
  const [type, setType] = useState('');
  const [employee, setEmployee] = useState('');
  const [thisMonth, setThisMonth] = useState(false);
  const [page, setPage] = useState(1);
  const [start, setStart] = useState(false);
  const month = thisMonth ? { from_date: apiDate(startOfMonth(new Date())), to_date: apiDate(endOfMonth(new Date())) } : {};
  const list = useApi(() => svc.exitList({ scope: scope || undefined, status: tab, exit_type: type, employee_id: employee ? Number(employee) : undefined, ...month }, page),
    [scope, tab, type, employee, thisMonth, page]);
  const pagination = list.raw.pagination as Pagination | undefined;
  const reset = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };
  const open = (id: number) => nav(`/exits/${encodeId(id)}`);

  return <div className="page stack">
    <PageHeader title="Exits" subtitle="Resignations and other exits: approval, notice period, handover checklist and full & final settlement."
      actions={<div className="row-actions">
        {manage && <button className="btn" onClick={() => nav('/exits/settings')}><Settings size={16} /> Exit settings</button>}
        {manage && <button className="btn btn-primary" onClick={() => setStart(true)}><Plus size={16} /> Start exit</button>}
      </div>} />
    <Tabs tabs={TABS} active={tab} onChange={reset(setTab)} />
    <Card><FilterBar>
      {scopes.length > 1 && <ScopeSwitch options={scopes} value={scope as never} onChange={reset(setScope)} />}
      <FilterSelect value={type} onChange={reset(setType)} options={EXIT_TYPES} placeholder="All exit types" />
      <EmployeeFilter value={employee} onChange={reset(setEmployee)} />
      <Toggle label="Last day this month" checked={thisMonth} onChange={reset(setThisMonth)} />
    </FilterBar></Card>
    <Card flush>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        <DataTable rows={list.data ?? []} rowKey={(r) => r.id} onRowClick={(r) => open(r.id)} pageSize={1000}
          emptyTitle={tab === 'PENDING' ? 'No exits waiting for approval' : 'No exits here'}
          columns={[
            { header: 'Employee', render: (r) => <div><b>{r.employee.name}</b><div className="small muted">{r.employee.employee_code}</div></div> },
            { header: 'Type', render: (r) => <div>{exitTypeLabel(r.exit_type)}<div className="small muted">{r.initiated_by === 'EMPLOYEE' ? 'By employee' : 'By organization'}</div></div> },
            { header: 'Submitted', hideOnMobile: true, render: (r) => fmtDate(r.submitted_on) },
            { header: 'Last working day', render: (r) => <div>{fmtDate(r.last_working_day ?? r.requested_last_day)}{r.notice_shortfall_days > 0 && <div className="small text-danger">{r.notice_shortfall_days} days short of notice</div>}</div> },
            { header: 'Status', render: (r) => <div><StatusBadge status={EXIT_STATUS[r.status].tone} label={EXIT_STATUS[r.status].label} />{r.status === 'PENDING' && <div className="small muted">{approvalHint(r.approval)}</div>}</div> },
            { header: 'Settlement', hideOnMobile: true, render: (r) => (r.settlement_status ? <StatusBadge status={SETTLEMENT_STATUS[r.settlement_status].tone} label={SETTLEMENT_STATUS[r.settlement_status].label} /> : <span className="muted">—</span>) },
          ]}
          actions={[{ label: 'Open', icon: <Eye size={16} />, inline: true, onClick: (r) => open(r.id) }]} />
        <ServerPager pagination={pagination} page={page} onPage={setPage} noun="exits" />
      </Async>
    </Card>
    {start && <StartExitDialog onClose={() => setStart(false)} />}
  </div>;
}
