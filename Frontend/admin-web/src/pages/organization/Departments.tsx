import { useState } from 'react';
import { Pencil, Plus, Power } from 'lucide-react';
import { PageHeader, Card } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, SearchBox, FilterSelect } from '../../components/FilterBar';
import { ActiveBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { TextField } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import type { Department } from '../../models/employees';
import * as svc from '../../services/employees';
import './organization.css';

export default function Departments() {
  const toast = useToast();
  const confirm = useConfirm();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const list = useApi(() => svc.departmentList({ search: search || undefined, is_active: status === '' ? undefined : status === '1' }), [search, status]);
  const [edit, setEdit] = useState<Department | 'new' | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  function open(d: Department | 'new') {
    setEdit(d); setErrs({});
    setName(d === 'new' ? '' : d.name); setCode(d === 'new' ? '' : d.code ?? '');
  }
  async function save() {
    if (!name.trim()) { setErrs({ name: 'Name is required.' }); return; }
    setBusy(true);
    const r = edit === 'new' ? await svc.departmentCreate(name.trim(), code.trim()) : await svc.departmentUpdate((edit as Department).id, name.trim(), code.trim());
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); setEdit(null); list.reload();
  }
  async function deactivate(d: Department) {
    if (!(await confirm({ title: 'Deactivate department', message: `Deactivate "${d.name}"?`, confirmText: 'Deactivate', danger: true }))) return;
    const r = await svc.departmentDeactivate(d.id);
    toast.result(r); if (r.ok) list.reload();
  }

  return (
    <div className="org-page">
      <PageHeader title="Departments" subtitle="Teams your employees belong to."
        actions={<button className="btn btn-primary" onClick={() => open('new')}><Plus size={16} /> Add department</button>} />
      <Card flush>
        <FilterBar>
          <SearchBox onSearch={setSearch} placeholder="Search departments" />
          <FilterSelect value={status} onChange={setStatus} placeholder="All" options={[{ value: '1', label: 'Active' }, { value: '0', label: 'Inactive' }]} />
        </FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          <DataTable rows={list.data ?? []} rowKey={(d) => d.id}
            emptyTitle="No departments yet" emptyHint="Add the first one so employees can be assigned." emptyAction={{ label: 'Add department', onClick: () => open('new') }}
            columns={[
              { header: 'Name', render: (d) => <b>{d.name}</b> },
              { header: 'Code', render: (d) => d.code || '—', hideOnMobile: true },
              { header: 'Employees', render: (d) => d.employee_count },
              { header: 'Status', render: (d) => <ActiveBadge active={d.is_active} /> },
            ]}
            actions={[
              { label: 'Edit', icon: <Pencil size={16} />, inline: true, onClick: open },
              { label: 'Deactivate', icon: <Power size={16} />, danger: true, hidden: (d) => !d.is_active, onClick: deactivate },
            ]} />
        </Async>
      </Card>
      <Modal guard open={edit !== null} title={edit === 'new' ? 'Add department' : 'Edit department'} onClose={() => setEdit(null)} width={440}
        footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
        <div className="stack">
          <TextField label="Name" value={name} onChange={setName} required error={errs.name} onEnter={save} />
          <TextField label="Code" value={code} onChange={setCode} error={errs.code} hint="Optional short code." uppercase onEnter={save} />
        </div>
      </Modal>
    </div>
  );
}
