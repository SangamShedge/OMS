import { useState } from 'react';
import { Pencil, Plus, Power, RotateCcw } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar } from '../../components/FilterBar';
import { ActiveBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { SelectField, TextField, Toggle } from '../../components/Field';
import { EmployeeSelect } from '../../components/EmployeePicker';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import type { TicketCategory } from '../../models/helpdesk';
import * as svc from '../../services/helpdesk';
import * as emp from '../../services/employees';

const blank = { name: '', description: '', department: '', assignee: '' };

/** /helpdesk/categories (ticket.manage): the kinds of ticket, the team that handles each, and an optional default person. */
export default function Categories() {
  const toast = useToast(); const confirm = useConfirm();
  const [all, setAll] = useState(false);
  const list = useApi(() => svc.categoryList(all), [all]);
  const depts = useApi(() => emp.departmentList({ is_active: true }), []);
  const [edit, setEdit] = useState<TicketCategory | 'new' | null>(null);
  const [f, setF] = useState(blank); const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof blank) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  function open(c: TicketCategory | 'new') {
    setErrs({}); setEdit(c);
    setF(c === 'new' ? blank : { name: c.name, description: c.description ?? '', department: String(c.department?.id ?? ''), assignee: String(c.default_assignee?.id ?? '') });
  }
  async function save() {
    const e: FieldErrors = {};
    if (!f.name.trim()) e.name = 'Give the category a name.';
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    const body = { name: f.name.trim(), description: f.description.trim() || null, department_id: f.department ? Number(f.department) : null, default_assignee_id: f.assignee ? Number(f.assignee) : null };
    const r = edit === 'new' ? await svc.categoryCreate(body) : await svc.categoryUpdate((edit as TicketCategory).id, body);
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); setEdit(null); list.reload();
  }
  async function off(c: TicketCategory) {
    if (!(await confirm({ title: 'Deactivate category', message: `New tickets can no longer use “${c.name}”. Existing tickets keep it.`, confirmText: 'Deactivate', danger: true }))) return;
    const r = await svc.categoryDeactivate(c.id); toast.result(r); if (r.ok) list.reload();
  }
  async function on(c: TicketCategory) { const r = await svc.categoryUpdate(c.id, { is_active: true }); toast.result(r); if (r.ok) list.reload(); }

  return (
    <div className="page">
      <PageHeader title="Ticket categories" subtitle="What people can raise tickets about, and which team handles each kind."
        actions={<button className="btn btn-primary" onClick={() => open('new')}><Plus size={16} /> Add category</button>} />
      <Card flush>
        <FilterBar><Toggle label="Show deactivated too" checked={all} onChange={setAll} /></FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          <DataTable rows={list.data ?? []} rowKey={(c) => c.id} onRowClick={(c) => c.is_active && open(c)}
            emptyTitle="No categories yet" emptyHint="Add the kinds of help people may ask for, for example IT support, HR, Payroll or Facilities." emptyAction={{ label: 'Add category', onClick: () => open('new') }}
            columns={[
              { header: 'Category', render: (c) => <div><b>{c.name}</b>{c.description && <div className="small muted">{c.description}</div>}</div> },
              { header: 'Handled by team', render: (c) => c.department?.name ?? <span className="muted">Managers only</span>, hideOnMobile: true },
              { header: 'Default person', render: (c) => c.default_assignee?.full_name ?? <span className="muted">—</span>, hideOnMobile: true },
              { header: 'Open tickets', render: (c) => c.open_tickets, hideOnMobile: true },
              { header: 'Status', render: (c) => <ActiveBadge active={c.is_active} /> },
            ]}
            actions={[
              { label: 'Edit', icon: <Pencil size={16} />, inline: true, hidden: (c) => !c.is_active, onClick: open },
              { label: 'Reactivate', icon: <RotateCcw size={16} />, inline: true, hidden: (c) => c.is_active, onClick: on },
              { label: 'Deactivate', icon: <Power size={16} />, danger: true, hidden: (c) => !c.is_active, onClick: off },
            ]} />
        </Async>
      </Card>

      <Modal guard open={edit !== null} title={edit === 'new' ? 'Add category' : 'Edit category'} onClose={() => setEdit(null)} width={560}
        footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
        <div className="stack-sm">
          <TextField label="Name" required value={f.name} onChange={set('name')} error={errs.name} maxLength={100} placeholder="e.g. IT support" />
          <TextField label="Short description" value={f.description} onChange={set('description')} error={errs.description} placeholder="e.g. Laptop, email, VPN" hint="Shown to people when they choose a category." />
          <SelectField label="Team that handles it" value={f.department} onChange={set('department')} error={errs.department_id} placeholder="No team" options={(depts.data ?? []).map((d) => ({ value: String(d.id), label: d.name }))}
            info="People with the “handle tickets” permission in this department see and answer these tickets." />
          {!f.department && <Banner kind="warn">Without a team, only helpdesk managers (and whoever a ticket is assigned to) can see these tickets.</Banner>}
          <EmployeeSelect labelText="Default person (optional)" value={f.assignee} onChange={set('assignee')} error={errs.default_assignee_id} placeholder="Nobody" />
        </div>
      </Modal>
    </div>
  );
}
