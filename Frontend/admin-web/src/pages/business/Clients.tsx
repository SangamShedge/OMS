import { useState } from 'react';
import { Pencil, Plus, Power } from 'lucide-react';
import { PageHeader, Card } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, SearchBox } from '../../components/FilterBar';
import { Modal } from '../../components/Modal';
import { TextField } from '../../components/Field';
import { LocationPicker } from '../../components/LocationPicker';
import { DocsEdit } from '../../components/DocsEdit';
import { ActiveBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import { checkEmail, checkGst, checkMobile, checkPincode, checkRequired } from '../../core/validate';
import type { FieldErrors } from '../../models/common';
import type { Client } from '../../models/business';
import * as svc from '../../services/business';
import { CapNote } from '../../components/CapNote';

const blank = { client_name: '', company_name: '', mobile: '', email: '', gst_number: '', address: '', state: '', district: '', taluka: '', pincode: '', notes: '' };

/** Clients. Projects belong to a client, so add the client first. Documents (agreements, GST certificate) upload with the form. */
export default function Clients() {
  const toast = useToast(); const confirm = useConfirm(); const { can } = useAuth();
  const manage = can('client.manage');
  const [search, setSearch] = useState('');
  const list = useApi(() => svc.clientList({ search }), [search]);
  const [edit, setEdit] = useState<Client | 'new' | null>(null);
  const [f, setF] = useState(blank); const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<File[]>([]); const [removed, setRemoved] = useState<number[]>([]);
  const [full, setFull] = useState<Client | null>(null);
  const set = (k: keyof typeof blank) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  async function open(c: Client | 'new') {
    setErrs({}); setFiles([]); setRemoved([]); setFull(null); setEdit(c);
    if (c === 'new') { setF(blank); return; }
    setF({ client_name: c.client_name, company_name: c.company_name ?? '', mobile: c.mobile ?? '', email: c.email ?? '', gst_number: c.gst_number ?? '', address: c.address ?? '', state: c.state ?? '', district: c.district ?? '', taluka: c.taluka ?? '', pincode: c.pincode ?? '', notes: c.notes ?? '' });
    setFull(c);
  }
  async function save() {
    const e: FieldErrors = {};
    const put = (k: string, m: string) => { if (m) e[k] = m; };
    put('client_name', checkRequired(f.client_name, 'Client name'));
    put('mobile', checkMobile(f.mobile)); put('email', checkEmail(f.email)); put('gst_number', checkGst(f.gst_number)); put('pincode', checkPincode(f.pincode));
    setErrs(e); if (Object.keys(e).length) return;
    const body: Record<string, unknown> = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()]));
    setBusy(true);
    const r = edit === 'new' ? await svc.clientCreate(body, files) : await svc.clientUpdate((edit as Client).id, { ...body, ...(removed.length ? { remove_document_ids: removed } : {}) }, files);
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); setEdit(null); list.reload();
  }
  async function deactivate(c: Client) {
    if (!(await confirm({ title: 'Deactivate client', message: `Deactivate “${c.client_name}”? They stop appearing in new project forms. Existing projects are kept.`, confirmText: 'Deactivate', danger: true }))) return;
    const r = await svc.clientDeactivate(c.id); toast.result(r); if (r.ok) list.reload();
  }

  return (
    <div className="page">
      <PageHeader title="Clients" subtitle="Add the client first, then create their projects."
        actions={manage ? <button className="btn btn-primary" onClick={() => open('new')}><Plus size={16} /> Add client</button> : undefined} />
      <Card flush>
        <FilterBar><SearchBox onSearch={setSearch} placeholder="Search name, company, mobile, email" /></FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}><CapNote raw={list.raw} what="clients" hint="Search by name to find the rest." />
          <DataTable rows={[...(list.data ?? [])].sort((a, b) => Number(!!b.is_self) - Number(!!a.is_self))} rowKey={(c) => c.id} onRowClick={manage ? open : undefined}
            emptyTitle="No clients yet" emptyHint={manage ? 'Add your first client.' : undefined} emptyAction={manage ? { label: 'Add client', onClick: () => open('new') } : undefined}
            columns={[
              { header: 'Client', render: (c) => <div><b>{c.client_name}</b>{c.is_self && <span className="chip-self">Your company</span>}<div className="small muted">{c.client_code}{c.company_name ? ` · ${c.company_name}` : ''}</div></div> },
              { header: 'Contact', render: (c) => <div>{c.mobile || '—'}<div className="small muted">{c.email}</div></div>, hideOnMobile: true },
              { header: 'Location', render: (c) => [c.district, c.state].filter(Boolean).join(', ') || '—', hideOnMobile: true },
              { header: 'GST', render: (c) => c.gst_number || '—', hideOnMobile: true },
              { header: 'Status', render: (c) => <ActiveBadge active={c.is_active} /> },
            ]}
            actions={manage ? [
              { label: 'Edit', icon: <Pencil size={16} />, inline: true, onClick: open },
              { label: 'Deactivate', icon: <Power size={16} />, danger: true, hidden: (c) => !c.is_active || !!c.is_self, onClick: deactivate },
            ] : []} />
        </Async>
      </Card>
      <Modal guard open={edit !== null} title={edit === 'new' ? 'Add client' : 'Edit client'} onClose={() => setEdit(null)} width={720}
        footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
        <div className="stack">
          <div className="form-2">
            <TextField label="Client name" required value={f.client_name} onChange={set('client_name')} error={errs.client_name} maxLength={150} />
            <TextField label="Company" value={f.company_name} onChange={set('company_name')} error={errs.company_name} maxLength={150} />
            <TextField label="Mobile" kind="digits" maxLength={10} value={f.mobile} onChange={set('mobile')} error={errs.mobile} />
            <TextField label="Email" type="email" kind="no-space" value={f.email} onChange={set('email')} error={errs.email} hint="Payment reminders are emailed here." />
            <TextField label="GST number" uppercase kind="upper-alnum" maxLength={15} value={f.gst_number} onChange={set('gst_number')} error={errs.gst_number} />
            <LocationPicker key={edit === 'new' ? 'new' : edit?.id ?? 'none'}
              initialState={edit && edit !== 'new' ? edit.state : null} initialDistrict={edit && edit !== 'new' ? edit.district : null} initialTaluka={edit && edit !== 'new' ? edit.taluka : null}
              disabled={busy} errors={{ state: errs.state, district: errs.district, taluka: errs.taluka }}
              pincode={{ value: f.pincode, onChange: set('pincode'), error: errs.pincode }} allowTyping
              onChange={(location) => setF((current) => ({ ...current, state: location.stateName ?? '', district: location.districtName ?? '', taluka: location.talukaName ?? '' }))} />
          </div>
          <TextField label="Address" multiline rows={2} value={f.address} onChange={set('address')} error={errs.address} />
          <TextField label="Notes" multiline rows={2} value={f.notes} onChange={set('notes')} error={errs.notes} />
          <DocsEdit existing={full?.documents} removed={removed} onRemoved={setRemoved} files={files} onFiles={setFiles} />
        </div>
      </Modal>
    </div>
  );
}
