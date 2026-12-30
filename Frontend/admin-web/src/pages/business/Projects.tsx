import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, Pencil, Plus, Power } from 'lucide-react';
import { PageHeader, Card } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect, SearchBox } from '../../components/FilterBar';
import { StatusBadge, ActiveBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { TextField, SelectField, DateField } from '../../components/Field';
import { DocsEdit } from '../../components/DocsEdit';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { encodeId } from '../../core/idcode';
import { fieldErrors } from '../../core/helpers';
import { fmtDate, fmtInr } from '../../core/format';
import { checkRequired, checkUrl } from '../../core/validate';
import type { FieldErrors } from '../../models/common';
import { PRIORITIES, PROJECT_STATUSES } from '../../models/business';
import type { Project } from '../../models/business';
import * as svc from '../../services/business';
import { opts, pretty, money, overdue } from './labels';
import { SELF_LABEL, useClientOptions } from './useLookups';
import { CapNote } from '../../components/CapNote';

const blank = { project_name: '', client: '', project_type: '', description: '', start_date: '', end_date: '', deadline: '', priority: 'medium', status: 'new', total_cost: '', live_url: '' };

/** Projects list and the add / edit form. A project's team, tasks, payments and chat are on its own page (click a row). */
export default function Projects() {
  const nav = useNavigate(); const toast = useToast(); const confirm = useConfirm(); const { can } = useAuth();
  const [sp, setSp] = useSearchParams();
  const status = sp.get('status') ?? '', priority = sp.get('priority') ?? '', client = sp.get('client') ?? '';
  const setQ = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }); };
  const [search, setSearch] = useState('');
  const manage = can('project.manage');
  const clients = useClientOptions();
  const selfId = clients.find((c) => c.self)?.value ?? '';
  const list = useApi(() => svc.projectList({ search, status, priority, client_id: client ? Number(client) : undefined }), [search, status, priority, client]);

  const [edit, setEdit] = useState<Project | 'new' | null>(null);
  const [f, setF] = useState(blank); const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<File[]>([]); const [removed, setRemoved] = useState<number[]>([]); const [full, setFull] = useState<Project | null>(null);
  const set = (k: keyof typeof blank) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const open = (p: Project | 'new') => nav(`/projects/${encodeId((p as Project).id)}`);

  function openForm(p: Project | 'new') {
    setErrs({}); setFiles([]); setRemoved([]); setFull(p === 'new' ? null : p); setEdit(p);
    setF(p === 'new' ? blank : { project_name: p.project_name, client: String(p.client) === selfId ? '' : String(p.client), project_type: p.project_type ?? '', description: p.description ?? '', start_date: p.start_date ?? '', end_date: p.end_date ?? '', deadline: p.deadline ?? '', priority: p.priority, status: p.status, total_cost: p.total_cost ? String(Number(p.total_cost)) : '', live_url: p.live_url ?? '' });
  }
  async function save() {
    const e: FieldErrors = {};
    const put = (k: string, m: string) => { if (m) e[k] = m; };
    put('project_name', checkRequired(f.project_name, 'Project name')); put('live_url', checkUrl(f.live_url));
    if (f.start_date && f.end_date && f.end_date < f.start_date) e.end_date = 'End date cannot be before the start date.';
    setErrs(e); if (Object.keys(e).length) return;
    const body: Record<string, unknown> = {
      project_name: f.project_name.trim(), ...(f.client ? { client: Number(f.client) } : selfId ? { client: Number(selfId) } : {}), project_type: f.project_type.trim(), description: f.description.trim(), priority: f.priority, status: f.status,
      start_date: f.start_date || null, end_date: f.end_date || null, deadline: f.deadline || null, total_cost: money(f.total_cost) || '0.00', live_url: f.live_url.trim(),
    };
    setBusy(true);
    const r = edit === 'new' ? await svc.projectCreate(body, files) : await svc.projectUpdate((edit as Project).id, { ...body, ...(removed.length ? { remove_document_ids: removed } : {}) }, files);
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); setEdit(null); list.reload();
  }
  async function deactivate(p: Project) {
    if (!(await confirm({ title: 'Deactivate project', message: `Deactivate “${p.project_name}”? It disappears from lists. Payments and tasks are kept.`, confirmText: 'Deactivate', danger: true }))) return;
    const r = await svc.projectDeactivate(p.id); toast.result(r); if (r.ok) list.reload();
  }
  // The full record (documents) is needed to edit; the list already carries them.
  void full;

  return (
    <div className="page">
      <PageHeader title="Projects" subtitle="Click a project to manage its team, tasks, payments and chat."
        actions={manage ? <button className="btn btn-primary" onClick={() => openForm('new')}><Plus size={16} /> Add project</button> : undefined} />
      <Card flush>
        <FilterBar>
          <SearchBox onSearch={setSearch} placeholder="Search project name or type" />
          <FilterSelect value={status} onChange={(v) => setQ('status', v)} placeholder="Any status" options={opts(PROJECT_STATUSES)} />
          <FilterSelect value={priority} onChange={(v) => setQ('priority', v)} placeholder="Any priority" options={opts(PRIORITIES)} />
          <FilterSelect value={client} onChange={(v) => setQ('client', v)} placeholder="Any client" options={clients} />
        </FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}><CapNote raw={list.raw} what="projects" />
          <DataTable rows={list.data ?? []} rowKey={(p) => p.id} onRowClick={open}
            emptyTitle="No projects found" emptyHint={manage ? 'Add a project, or clear the filters.' : 'Try clearing the filters.'} emptyAction={manage ? { label: 'Add project', onClick: () => openForm('new') } : undefined}
            columns={[
              { header: 'Project', render: (p) => <div><b>{p.project_name}</b><div className="small muted">{String(p.client) === selfId ? 'Your company (in-house)' : p.client_name}{p.project_type ? ` · ${p.project_type}` : ''}</div></div> },
              { header: 'Deadline', render: (p) => <span className={overdue(p.deadline, p.status === 'completed' || p.status === 'cancelled') ? 'text-bad' : ''}>{fmtDate(p.deadline)}</span>, hideOnMobile: true },
              { header: 'Priority', render: (p) => pretty(p.priority), hideOnMobile: true },
              { header: 'Value', render: (p) => fmtInr(p.total_cost), hideOnMobile: true },
              { header: 'Status', render: (p) => <StatusBadge status={p.status.toUpperCase()} label={pretty(p.status)} /> },
              { header: 'Active', render: (p) => <ActiveBadge active={p.is_active} />, hideOnMobile: true },
            ]}
            actions={[
              { label: 'Open', icon: <Eye size={16} />, inline: true, onClick: open },
              { label: 'Edit', icon: <Pencil size={16} />, hidden: () => !manage, onClick: openForm },
              { label: 'Deactivate', icon: <Power size={16} />, danger: true, hidden: (p) => !manage || !p.is_active, onClick: deactivate },
            ]} />
        </Async>
      </Card>
      <ProjectFormModal open={edit !== null} isNew={edit === 'new'} f={f} set={set} errs={errs} busy={busy} onClose={() => setEdit(null)} onSave={save}
        clients={clients} docs={(edit && edit !== 'new' ? edit.documents : undefined)} removed={removed} setRemoved={setRemoved} files={files} setFiles={setFiles} />
    </div>
  );
}

function ProjectFormModal({ open, isNew, f, set, errs, busy, onClose, onSave, clients, docs, removed, setRemoved, files, setFiles }: {
  open: boolean; isNew: boolean; f: typeof blank; set: (k: keyof typeof blank) => (v: string) => void; errs: FieldErrors; busy: boolean; onClose: () => void; onSave: () => void;
  clients: { value: string; label: string; self?: boolean }[]; docs: Project['documents']; removed: number[]; setRemoved: (v: number[]) => void; files: File[]; setFiles: (v: File[]) => void;
}) {
  return (
    <Modal guard open={open} title={isNew ? 'Add project' : 'Edit project'} onClose={onClose} width={760}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={onSave}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <div className="stack">
        <div className="form-2">
          <TextField label="Project name" required value={f.project_name} onChange={set('project_name')} error={errs.project_name} maxLength={200} />
          <SelectField label="Client" value={f.client} onChange={set('client')} error={errs.client} options={clients.filter((c) => !c.self)} allowEmpty placeholder={SELF_LABEL} hint="Leave it on “Your company” for in-house work." />
          <TextField label="Type" value={f.project_type} onChange={set('project_type')} error={errs.project_type} placeholder="e.g. Website, Mobile app" maxLength={100} />
          <TextField label="Project value (₹)" kind="decimal" maxLength={12} value={f.total_cost} onChange={set('total_cost')} error={errs.total_cost} hint="Payments added later cannot go above this." />
          <DateField label="Start date" value={f.start_date} onChange={set('start_date')} error={errs.start_date} />
          <DateField label="End date" value={f.end_date} min={f.start_date || undefined} onChange={set('end_date')} error={errs.end_date} />
          <DateField label="Deadline" value={f.deadline} onChange={set('deadline')} error={errs.deadline} />
          <SelectField label="Priority" allowEmpty={false} value={f.priority} onChange={set('priority')} options={opts(PRIORITIES)} error={errs.priority} />
          <SelectField label="Status" allowEmpty={false} value={f.status} onChange={set('status')} options={opts(PROJECT_STATUSES)} error={errs.status} />
          <TextField label="Live link" kind="no-space" value={f.live_url} onChange={set('live_url')} error={errs.live_url} placeholder="https://" />
        </div>
        <TextField label="Description" multiline rows={3} value={f.description} onChange={set('description')} error={errs.description} />
        <DocsEdit existing={docs} removed={removed} onRemoved={setRemoved} files={files} onFiles={setFiles} />
      </div>
    </Modal>
  );
}
