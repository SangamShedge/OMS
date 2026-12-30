import { useState } from 'react';
import { Pencil, Plus, Power, RotateCcw } from 'lucide-react';
import { PageHeader, Card } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar } from '../../components/FilterBar';
import { ActiveBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { TextField, Toggle } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import type { AssetCategory } from '../../models/assets';
import * as svc from '../../services/assets';

/** /assets/categories (asset.manage): Laptop, Phone, Furniture… */
export default function AssetCategories() {
  const toast = useToast(); const confirm = useConfirm();
  const [all, setAll] = useState(false);
  const list = useApi(() => svc.categoryList(all), [all]);
  const [edit, setEdit] = useState<AssetCategory | 'new' | null>(null);
  const [name, setName] = useState(''); const [desc, setDesc] = useState(''); const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);

  function open(c: AssetCategory | 'new') { setErrs({}); setEdit(c); setName(c === 'new' ? '' : c.name); setDesc(c === 'new' ? '' : c.description ?? ''); }
  async function save() {
    if (!name.trim()) { setErrs({ name: 'Give the category a name.' }); return; }
    setBusy(true);
    const r = edit === 'new' ? await svc.categoryCreate(name.trim(), desc.trim() || undefined) : await svc.categoryUpdate((edit as AssetCategory).id, { name: name.trim(), description: desc.trim() });
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); setEdit(null); list.reload();
  }
  async function off(c: AssetCategory) {
    if (!(await confirm({ title: 'Deactivate category', message: `New assets can no longer use “${c.name}”. Existing assets keep it.`, confirmText: 'Deactivate', danger: true }))) return;
    const r = await svc.categoryDeactivate(c.id); toast.result(r); if (r.ok) list.reload();
  }
  async function on(c: AssetCategory) { const r = await svc.categoryUpdate(c.id, { is_active: true }); toast.result(r); if (r.ok) list.reload(); }

  return (
    <div className="page">
      <PageHeader title="Asset categories" subtitle="The kinds of equipment you keep track of." actions={<button className="btn btn-primary" onClick={() => open('new')}><Plus size={16} /> Add category</button>} />
      <Card flush>
        <FilterBar><Toggle label="Show deactivated too" checked={all} onChange={setAll} /></FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          <DataTable rows={list.data ?? []} rowKey={(c) => c.id} onRowClick={(c) => c.is_active && open(c)}
            emptyTitle="No categories yet" emptyHint="Add categories like Laptop, Phone or Furniture before adding assets." emptyAction={{ label: 'Add category', onClick: () => open('new') }}
            columns={[
              { header: 'Category', render: (c) => <div><b>{c.name}</b>{c.description && <div className="small muted">{c.description}</div>}</div> },
              { header: 'Assets', render: (c) => c.asset_count, hideOnMobile: true },
              { header: 'Status', render: (c) => <ActiveBadge active={c.is_active} /> },
            ]}
            actions={[
              { label: 'Edit', icon: <Pencil size={16} />, inline: true, hidden: (c) => !c.is_active, onClick: open },
              { label: 'Reactivate', icon: <RotateCcw size={16} />, inline: true, hidden: (c) => c.is_active, onClick: on },
              { label: 'Deactivate', icon: <Power size={16} />, danger: true, hidden: (c) => !c.is_active, onClick: off },
            ]} />
        </Async>
      </Card>
      <Modal guard open={edit !== null} title={edit === 'new' ? 'Add category' : 'Edit category'} onClose={() => setEdit(null)} width={460}
        footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
        <div className="stack-sm">
          <TextField label="Name" required value={name} onChange={(v) => { setName(v); setErrs({}); }} error={errs.name} maxLength={100} placeholder="e.g. Laptop" />
          <TextField label="Short description" value={desc} onChange={setDesc} error={errs.description} />
        </div>
      </Modal>
    </div>
  );
}
