import { useState } from 'react';
import { Crown, Pencil, Plus, Power } from 'lucide-react';
import { Card } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect, SearchBox } from '../../components/FilterBar';
import { ToneBadge, ActiveBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { TextField, DateField, SelectField } from '../../components/Field';
import { EmployeeSelect } from '../../components/EmployeePicker';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import { fmtDate } from '../../core/format';
import type { FieldErrors } from '../../models/common';
import type { Allocation } from '../../models/business';
import * as svc from '../../services/business';
import { useProjectOptions } from './useLookups';
import { CapNote } from '../../components/CapNote';

const blank = { project: '', employee: '', project_role: '', allocation_percentage: '100', start_date: '', end_date: '', notes: '' };

/**
 * Who works on which project. With `projectId` it is one project's team; without it, every allocation (filter by project).
 * The project head is the person who runs the project's tasks and chat; only one head per project.
 */
export function TeamPanel({ projectId, onChanged }: { projectId?: number; onChanged?: () => void }) {
  const toast = useToast(); const confirm = useConfirm(); const { can } = useAuth();
  const manage = can('project.manage');
  const projects = useProjectOptions();
  const [search, setSearch] = useState(''); const [proj, setProj] = useState(''); const [active, setActive] = useState('true');
  const pid = projectId ?? (proj ? Number(proj) : undefined);
  const list = useApi(() => svc.teamList({ search, project_id: pid, is_active: active === '' ? undefined : active === 'true' }), [search, pid, active]);
  const [edit, setEdit] = useState<Allocation | 'new' | null>(null);
  const [f, setF] = useState(blank); const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof blank) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const after = () => { list.reload(); onChanged?.(); };

  function open(a: Allocation | 'new') {
    setErrs({}); setEdit(a);
    setF(a === 'new' ? { ...blank, project: projectId ? String(projectId) : proj } : { project: String(a.project_id), employee: String(a.employee_id ?? ''), project_role: a.project_role, allocation_percentage: String(Number(a.allocation_percentage)), start_date: a.start_date ?? '', end_date: a.end_date ?? '', notes: a.notes ?? '' });
  }
  async function save() {
    const e: FieldErrors = {};
    if (!f.project) e.project = 'Choose a project.';
    if (edit === 'new' && !f.employee) e.employee = 'Choose an employee.';
    if (!f.project_role.trim()) e.project_role = 'Give the role, e.g. Developer.';
    const pct = Number(f.allocation_percentage);
    if (!f.allocation_percentage || pct <= 0 || pct > 100) e.allocation_percentage = 'Enter a percentage from 1 to 100.';
    if (f.start_date && f.end_date && f.end_date < f.start_date) e.end_date = 'End date cannot be before the start date.';
    setErrs(e); if (Object.keys(e).length) return;
    const common = { project_role: f.project_role.trim(), allocation_percentage: pct.toFixed(2), start_date: f.start_date || null, end_date: f.end_date || null, notes: f.notes.trim() };
    setBusy(true);
    const r = edit === 'new' ? await svc.teamCreate({ project: Number(f.project), employee: Number(f.employee), ...common }) : await svc.teamUpdate((edit as Allocation).id, common);
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); setEdit(null); after();
  }
  async function head(a: Allocation) {
    if (!(await confirm({ title: 'Make project head', message: `Make ${a.employee_name} the head of “${a.project_name}”? The current head becomes a normal member.`, confirmText: 'Make head' }))) return;
    const r = await svc.assignHead(a.id); toast.result(r); if (r.ok) after();
  }
  async function remove(a: Allocation) {
    if (!(await confirm({ title: 'Remove from project', message: `Remove ${a.employee_name} from “${a.project_name}”? Their tasks stay but cannot be given to them again.`, confirmText: 'Remove', danger: true }))) return;
    const r = await svc.teamDeactivate(a.id); toast.result(r); if (r.ok) after();
  }

  return (
    <Card flush>
      <FilterBar>
        <SearchBox onSearch={setSearch} placeholder="Search name or role" />
        {!projectId && <FilterSelect value={proj} onChange={setProj} placeholder="All projects" options={projects} />}
        <FilterSelect value={active} onChange={setActive} placeholder="Active and removed" options={[{ value: 'true', label: 'Active only' }, { value: 'false', label: 'Removed only' }]} />
        {manage && <button className="btn btn-primary" style={{ marginLeft: 'auto' }} onClick={() => open('new')}><Plus size={16} /> Add team member</button>}
      </FilterBar>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}><CapNote raw={list.raw} what="team allocations" />
        <DataTable rows={list.data ?? []} rowKey={(a) => a.id}
          emptyTitle="No team members yet" emptyHint={manage ? 'Add people to the project so tasks can be given to them.' : undefined}
          columns={[
            { header: 'Employee', render: (a) => <div><b>{a.employee_name}</b> {a.is_project_head && <ToneBadge tone="info"><Crown size={12} /> Head</ToneBadge>}<div className="small muted">{a.employee_code}</div></div> },
            ...(projectId ? [] : [{ header: 'Project', render: (a: Allocation) => a.project_name }]),
            { header: 'Role', render: (a) => a.project_role },
            { header: 'Time', render: (a) => `${Number(a.allocation_percentage)}%` },
            { header: 'Period', render: (a) => `${fmtDate(a.start_date)} – ${a.end_date ? fmtDate(a.end_date) : 'open'}`, hideOnMobile: true },
            { header: 'Status', render: (a) => <ActiveBadge active={a.is_active} /> },
          ]}
          actions={manage ? [
            { label: 'Edit', icon: <Pencil size={16} />, inline: true, hidden: (a) => !a.is_active, onClick: open },
            { label: 'Make project head', icon: <Crown size={16} />, hidden: (a) => !a.is_active || a.is_project_head, onClick: head },
            { label: 'Remove from project', icon: <Power size={16} />, danger: true, hidden: (a) => !a.is_active, onClick: remove },
          ] : []} />
      </Async>
      <Modal guard open={edit !== null} title={edit === 'new' ? 'Add team member' : 'Edit allocation'} onClose={() => setEdit(null)} width={600}
        footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
        <div className="stack-sm">
          <div className="form-2">
            <SelectField label="Project" required value={f.project} onChange={set('project')} error={errs.project} options={projects} disabled={edit !== 'new' || !!projectId} placeholder="Choose project…" />
            <EmployeeSelect value={f.employee} onChange={set('employee')} required error={errs.employee} disabled={edit !== 'new'} />
            <TextField label="Role in project" required value={f.project_role} onChange={set('project_role')} error={errs.project_role} placeholder="e.g. Developer, Designer" maxLength={100} />
            <TextField label="Time on this project (%)" kind="digits" maxLength={3} value={f.allocation_percentage} onChange={set('allocation_percentage')} error={errs.allocation_percentage} hint="100 = full time." />
            <DateField label="From" value={f.start_date} onChange={set('start_date')} error={errs.start_date} />
            <DateField label="Until" value={f.end_date} min={f.start_date || undefined} onChange={set('end_date')} error={errs.end_date} hint="Leave empty if open-ended." />
          </div>
          <TextField label="Notes" multiline rows={2} value={f.notes} onChange={set('notes')} error={errs.notes} />
          {edit === 'new' && <div className="hint">To make someone the project head, add them and then use “Make project head” in their row menu.</div>}
        </div>
      </Modal>
    </Card>
  );
}

/** /projects/team: all allocations. */
export default function TeamPage() {
  return (
    <div className="page">
      <div className="page-header"><div><h1>Team allocation</h1><div className="sub">Who works on which project, and how much of their time.</div></div></div>
      <TeamPanel />
    </div>
  );
}
