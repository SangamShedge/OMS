import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, CalendarX, Pencil, Plus, Power, RotateCcw, UserPlus } from 'lucide-react';
import { PageHeader, Card } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { ServerPager } from '../../components/ServerPager';
import { FilterBar, FilterSelect, ScopeSwitch, SearchBox } from '../../components/FilterBar';
import { Avatar } from '../../components/Avatar';
import { ActiveBadge, ToneBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { allowedScopes } from '../../core/helpers';
import { encodeId } from '../../core/idcode';
import * as svc from '../../services/employees';
import * as accounts from '../../services/accounts';
import type { Employee } from '../../models/employees';
import { ExitDialog } from './ExitDialog';
import { ReactivateDialog } from './ReactivateDialog';
import { AssignShiftDialog } from '../attendance/AssignShiftDialog';
import { EndShiftDialog } from '../attendance/EndShiftDialog';
import './employees.css';

const PAGE_SIZE = 25;

export default function EmployeeList() {
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const { can, profile } = useAuth();
  const scopes = useMemo(() => allowedScopes(can, { all: 'employee.view_all', team: 'employee.view_team' }, !!profile?.employee, true, false), [can, profile]);
  const [scope, setScope] = useState<string>(scopes[0].value);
  const [search, setSearch] = useState('');
  const [branch, setBranch] = useState('');
  const [dept, setDept] = useState('');
  const [desig, setDesig] = useState('');
  const [status, setStatus] = useState('');
  const [exit, setExit] = useState<Employee | null>(null);
  const [shiftFor, setShiftFor] = useState<Employee | null>(null);
  const [endFor, setEndFor] = useState<Employee | null>(null);
  const [backFor, setBackFor] = useState<Employee | null>(null);
  const former = status === '0'; // the backend lists only active people unless inactive_only is sent

  const [page, setPage] = useState(1);
  const filterKey = JSON.stringify([scope, search, branch, dept, desig, former]);
  const [lastKey, setLastKey] = useState(filterKey);
  if (lastKey !== filterKey) { setLastKey(filterKey); setPage(1); }
  const list = useApi(() => svc.employeeList({
    page, page_size: PAGE_SIZE,
    scope, search: search || undefined,
    branch_id: branch ? Number(branch) : undefined, department_id: dept ? Number(dept) : undefined, designation_id: desig ? Number(desig) : undefined,
    inactive_only: former || undefined,
  }), [scope, search, branch, dept, desig, former, page]);
  const branches = useApi(() => accounts.branchList({ is_active: true }), []);
  const depts = useApi(() => svc.departmentList({ is_active: true }), []);
  const desigs = useApi(() => svc.designationList({ is_active: true }), []);

  const rows = list.data?.items ?? [];
  const canEdit = can('employee.update');

  async function createLogin(e: Employee) {
    if (!(await confirm({ title: 'Create login', message: `Create a login for ${e.full_name}?`, confirmText: 'Create login' }))) return;
    const r = await svc.employeeCreateUser(e.id);
    toast.result(r); if (r.ok) list.reload();
  }

  return (
    <div className="emp-page">
      <PageHeader title="Employees" subtitle={list.data ? `${list.data.pagination?.total ?? rows.length} ${former ? 'former' : 'in total'}` : undefined}
        actions={can('employee.create') || canEdit ? <button className="btn btn-primary" onClick={() => nav('/employees/new')}><Plus size={16} /> Add employee</button> : undefined} />
      <Card flush>
        <FilterBar>
          <SearchBox onSearch={setSearch} placeholder="Search name, code or mobile" />
          <ScopeSwitch options={scopes} value={scope} onChange={setScope} />
          {(branches.data?.length ?? 0) > 0 && <FilterSelect value={branch} onChange={setBranch} placeholder="All branches" options={(branches.data ?? []).map((b) => ({ value: String(b.id), label: b.name }))} />}
          <FilterSelect value={dept} onChange={setDept} placeholder="All departments" options={(depts.data ?? []).map((d) => ({ value: String(d.id), label: d.name }))} />
          <FilterSelect value={desig} onChange={setDesig} placeholder="All designations" options={(desigs.data ?? []).map((d) => ({ value: String(d.id), label: d.name }))} />
          <FilterSelect value={status} onChange={setStatus} placeholder="Current employees" options={[{ value: '0', label: 'Former employees' }]} />
        </FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          <DataTable rows={rows} rowKey={(e) => e.id} onRowClick={(e) => nav(`/employees/${encodeId(e.id)}`)}
            emptyTitle={former ? 'No former employees' : 'No employees found'} emptyHint={former ? 'People you deactivate will be listed here so you can bring them back.' : 'Try different filters, or add an employee.'}
            columns={[
              { header: 'Employee', render: (e) => (
                <div className="emp-cell"><Avatar name={e.full_name} src={e.profile_photo} size={36} />
                  <div><b>{e.full_name}</b><div className="small muted">{e.employee_code}</div></div></div>) },
              { header: 'Branch', render: (e) => e.branch?.name ?? '—', hideOnMobile: true },
              { header: 'Department', render: (e) => e.department_ref?.name ?? e.department ?? '—', hideOnMobile: true },
              { header: 'Designation', render: (e) => e.designation_ref?.name ?? e.designation ?? '—', hideOnMobile: true },
              { header: 'Login', render: (e) => (e.has_user_account ? <ToneBadge tone="info">Has login</ToneBadge> : <span className="muted small">No login</span>), hideOnMobile: true },
              { header: 'Status', render: (e) => <ActiveBadge active={e.is_active} /> },
            ]}
            actions={canEdit ? [
              { label: 'Edit', icon: <Pencil size={16} />, inline: true, hidden: (e) => !e.is_active, onClick: (e) => nav(`/employees/${encodeId(e.id)}/edit`) },
              { label: 'Create login', icon: <UserPlus size={16} />, hidden: (e) => e.has_user_account || !e.is_active || !can('employee.create_user'), onClick: createLogin },
              { label: 'Assign shift', icon: <CalendarClock size={16} />, hidden: (e) => !e.is_active || !can('settings.manage'), onClick: (e) => setShiftFor(e) },
              { label: 'End shift', icon: <CalendarX size={16} />, hidden: (e) => !e.is_active || !can('settings.manage'), onClick: (e) => setEndFor(e) },
              { label: 'Reactivate', icon: <RotateCcw size={16} />, inline: true, hidden: (e) => e.is_active, onClick: (e) => setBackFor(e) },
              { label: 'Deactivate', icon: <Power size={16} />, danger: true, hidden: (e) => !e.is_active, onClick: (e) => setExit(e) },
            ] : []} />
          <ServerPager pagination={list.data?.pagination} page={page} onPage={setPage} noun="employees" />
        </Async>
      </Card>
      <AssignShiftDialog employee={shiftFor} onClose={() => setShiftFor(null)} />
      <EndShiftDialog employee={endFor} onClose={() => setEndFor(null)} />
      <ReactivateDialog employee={backFor} onClose={() => setBackFor(null)} onDone={() => list.reload()} />
      <ExitDialog employee={exit} onClose={() => setExit(null)} onDone={() => list.reload()} />
    </div>
  );
}
