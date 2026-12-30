import { BulkChangeDialog, BulkLoginDialog } from './BulkTools';
import { CheckField } from '../../components/Field';
import { ImportDialog } from '../imports/ImportDialog';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, CalendarX, Download, Mail, Pencil, Plus, Power, RotateCcw, Shuffle, Upload, UserPlus } from 'lucide-react';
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
import { EMPLOYMENT_TYPES, employmentLabel } from '../../models/employees';
import type { Employee } from '../../models/employees';
import { fmtDate } from '../../core/format';
import { ExitDialog } from './ExitDialog';
import { ReactivateDialog } from './ReactivateDialog';
import { AssignShiftDialog } from '../attendance/AssignShiftDialog';
import { EndShiftDialog } from '../attendance/EndShiftDialog';
import { empExport } from '../../services/batch53';
import { downloadBlob } from '../../core/xlsx';
import './employees.css';

const PAGE_SIZE = 25;

/** Someone who may add employees but not see the list (only employee.update): give them the job they can do. */
export default function EmployeeList() {
  const { canAny, can } = useAuth();
  const nav = useNavigate();
  const [addImport, setAddImport] = useState(false);
  if (!canAny(['employee.view_all', 'employee.view_team']) && can('employee.update')) {
    return (
      <div>
        <PageHeader title="Employees" subtitle="Add new people to your organization." />
        <Card>
          <div className="addonly">
            <div className="addonly-ico"><UserPlus size={22} /></div>
            <div>
              <h3>Add an employee</h3>
              <p className="muted">Create the employee record: personal details, job, salary bank account and, if allowed, their login. After saving you can open and edit the person you added.</p>
              <div className="row-actions"><button className="btn btn-primary" onClick={() => nav('/employees/new')}><Plus size={16} /> Add employee</button><button className="btn" onClick={() => setAddImport(true)}><Download size={16} /> Import from Excel</button></div>
            </div>
          </div>
        </Card>
        {addImport && <ImportDialog kind="EMPLOYEES" onClose={() => setAddImport(false)} />}
        <p className="small muted" style={{ marginTop: 10 }}>Your role lets you add and update employees, but not browse the employee list. Ask an admin for “View all employees” or “View own team” if you need it.</p>
      </div>
    );
  }
  return <EmployeeListFull />;
}

function EmployeeListFull() {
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
  const [etype, setEtype] = useState('');
  const [exit, setExit] = useState<Employee | null>(null);
  const [shiftFor, setShiftFor] = useState<Employee | null>(null);
  const [endFor, setEndFor] = useState<Employee | null>(null);
  const [backFor, setBackFor] = useState<Employee | null>(null);
  const former = status === '0'; // the backend lists only active people unless inactive_only is sent

  const [page, setPage] = useState(1);
  const filterKey = JSON.stringify([scope, search, branch, dept, desig, former, etype]);
  const [lastKey, setLastKey] = useState(filterKey);
  if (lastKey !== filterKey) { setLastKey(filterKey); setPage(1); }
  const list = useApi(() => svc.employeeList({
    page, page_size: PAGE_SIZE,
    scope, search: search || undefined,
    branch_id: branch ? Number(branch) : undefined, department_id: dept ? Number(dept) : undefined, designation_id: desig ? Number(desig) : undefined,
    inactive_only: former || undefined, employment_type: etype || undefined,
  }), [scope, search, branch, dept, desig, former, etype, page]);
  const branches = useApi(() => accounts.branchList({ is_active: true }), []);
  const depts = useApi(() => svc.departmentList({ is_active: true }), []);
  const desigs = useApi(() => svc.designationList({ is_active: true }), []);

  const rows = list.data?.items ?? [];
  const canEdit = can('employee.update');
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);

  async function doExport() {
    setExporting(true);
    const r = await empExport({
      status: former ? 'INACTIVE' : 'ACTIVE',
      department_id: dept ? Number(dept) : undefined,
      branch_id: branch ? Number(branch) : undefined,
      designation_id: desig ? Number(desig) : undefined,
    });
    setExporting(false);
    if (!r.ok || !r.data) { toast.err(r.message || 'Export failed.'); return; }
    downloadBlob(r.data.blob, r.data.filename);
  }

  // batch 68: bulk tools (tick people, then change details, create logins or resend login emails)
  const [sel, setSel] = useState<number[]>([]);
  const [bulk, setBulk] = useState<'' | 'change' | 'create' | 'resend'>('');
  const canBulk = canEdit && !former;
  const pageIds = rows.filter((e) => e.is_active).map((e) => e.id);
  const allOn = pageIds.length > 0 && pageIds.every((id) => sel.includes(id));
  const toggle = (id: number) => setSel((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  const bulkDone = () => { list.reload(); };

  async function createLogin(e: Employee) {
    if (!(await confirm({ title: 'Create login', message: `Create a login for ${e.full_name}?`, confirmText: 'Create login' }))) return;
    const r = await svc.employeeCreateUser(e.id);
    toast.result(r); if (r.ok) list.reload();
  }

  return (
    <div className="emp-page">
      <PageHeader title="Employees" subtitle={list.data ? `${list.data.pagination?.total ?? rows.length} ${former ? 'former' : 'in total'}` : undefined}
        actions={can('employee.create') || canEdit ? <div className="row-actions"><button className="btn" disabled={exporting} onClick={() => void doExport()}><Upload size={16} /> {exporting ? 'Exporting…' : 'Export Excel'}</button>{canEdit && <button className="btn" onClick={() => setImporting(true)}><Download size={16} /> Import employees</button>}<button className="btn btn-primary" onClick={() => nav('/employees/new')}><Plus size={16} /> Add employee</button></div> : undefined} />
      <Card flush>
        <FilterBar>
          <SearchBox onSearch={setSearch} placeholder="Search name, code, old staff no. or mobile" />
          <ScopeSwitch options={scopes} value={scope} onChange={setScope} />
          {(branches.data?.length ?? 0) > 0 && <FilterSelect value={branch} onChange={setBranch} placeholder="All branches" options={(branches.data ?? []).map((b) => ({ value: String(b.id), label: b.name }))} />}
          <FilterSelect value={dept} onChange={setDept} placeholder="All departments" options={(depts.data ?? []).map((d) => ({ value: String(d.id), label: d.name }))} />
          <FilterSelect value={desig} onChange={setDesig} placeholder="All designations" options={(desigs.data ?? []).map((d) => ({ value: String(d.id), label: d.name }))} />
          <FilterSelect value={etype} onChange={setEtype} placeholder="All employment types" options={EMPLOYMENT_TYPES} />
          <FilterSelect value={status} onChange={setStatus} placeholder="Current employees" options={[{ value: '0', label: 'Former employees' }]} />
        </FilterBar>
        {canBulk && sel.length > 0 && (
          <div className="bulk-bar emp-bulk" role="toolbar" aria-label="Bulk actions">
            <b>{sel.length} selected</b>
            <button className="btn btn-sm" onClick={() => setBulk('change')}><Shuffle size={14} /> Change department, manager…</button>
            {can('employee.create_user') && <button className="btn btn-sm" onClick={() => setBulk('create')}><UserPlus size={14} /> Create logins</button>}
            {can('employee.create_user') && <button className="btn btn-sm" onClick={() => setBulk('resend')}><Mail size={14} /> Resend login email</button>}
            <button className="btn btn-sm btn-ghost" onClick={() => setSel([])}>Clear</button>
          </div>
        )}
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          {canBulk && pageIds.length > 0 && <div className="emp-selall"><CheckField label={allOn ? 'Unselect this page' : `Select all ${pageIds.length} on this page`} checked={allOn} onChange={(v) => setSel((x) => (v ? Array.from(new Set([...x, ...pageIds])) : x.filter((id) => !pageIds.includes(id))))} /></div>}
          <DataTable rows={rows} rowKey={(e) => e.id} onRowClick={(e) => nav(`/employees/${encodeId(e.id)}`)}
            emptyTitle={former ? 'No former employees' : 'No employees found'} emptyHint={former ? 'People you deactivate will be listed here so you can bring them back.' : 'Try different filters, or add an employee.'}
            columns={[
              ...(canBulk ? [{ header: ' ', className: 'sel-cell', render: (e: Employee) => (e.is_active ? <span onClick={(ev) => ev.stopPropagation()}><input type="checkbox" checked={sel.includes(e.id)} onChange={() => toggle(e.id)} aria-label={`Select ${e.full_name}`} /></span> : null) }] : []),
              { header: 'Employee', render: (e) => (
                <div className="emp-cell"><Avatar name={e.full_name} src={e.profile_photo} size={36} />
                  <div><b>{e.full_name}</b><div className="small muted">{e.employee_code}{e.biometric_id ? ` · Device ${e.biometric_id}` : ''}</div></div></div>) },
              ...(rows.some((e) => e.old_staff_number) ? [{ header: 'Old staff no.', render: (e: Employee) => e.old_staff_number || '—', hideOnMobile: true }] : []),
              { header: 'Branch', render: (e) => e.branch?.name ?? '—', hideOnMobile: true },
              { header: 'Department', render: (e) => e.department_ref?.name ?? e.department ?? '—', hideOnMobile: true },
              { header: 'Designation', render: (e) => e.designation_ref?.name ?? e.designation ?? '—', hideOnMobile: true },
              { header: 'Type', render: (e) => <>{employmentLabel(e.employment_type)}{e.employment_end_date && <div className="small muted">ends {fmtDate(e.employment_end_date)}</div>}</>, hideOnMobile: true },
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
      {importing && <ImportDialog kind="EMPLOYEES" onClose={() => setImporting(false)} onFinished={() => list.reload()} />}
      {bulk === 'change' && <BulkChangeDialog ids={sel} onClose={() => setBulk('')} onDone={bulkDone} />}
      {(bulk === 'create' || bulk === 'resend') && <BulkLoginDialog ids={sel} mode={bulk} onClose={() => setBulk('')} onDone={bulkDone} />}
    </div>
  );
}
