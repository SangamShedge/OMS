import { useState } from 'react';
import { Pencil, Plus, Power } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, SearchBox, FilterSelect } from '../../components/FilterBar';
import { ActiveBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { TextField } from '../../components/Field';
import { LocationPicker } from '../../components/LocationPicker';
import { GeoFields } from '../../components/GeoFields';
import { checkLatLng, checkRequired, compact, round6 } from '../../core/validate';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import type { Branch } from '../../models/accounts';
import type { LocationValue } from '../../models/location';
import * as accounts from '../../services/accounts';
import './organization.css';

const num = (s: string) => (s.trim() === '' ? null : Number(s));

export default function Branches() {
  const toast = useToast();
  const confirm = useConfirm();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const list = useApi(() => accounts.branchList({ search: search || undefined, is_active: status === '' ? undefined : status === '1' }), [search, status]);
  const [edit, setEdit] = useState<Branch | 'new' | null>(null);
  const [f, setF] = useState({ name: '', code: '', address: '', city: '', latitude: '', longitude: '', radius: '' });
  const [stateId, setStateId] = useState<number | null>(null);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  function open(b: Branch | 'new') {
    setEdit(b); setErrs({});
    if (b === 'new') { setF({ name: '', code: '', address: '', city: '', latitude: '', longitude: '', radius: '' }); setStateId(null); }
    else {
      setF({ name: b.name, code: b.code ?? '', address: b.address ?? '', city: b.city ?? '', latitude: b.latitude ?? '', longitude: b.longitude ?? '', radius: b.allowed_radius_meters != null ? String(b.allowed_radius_meters) : '' });
      setStateId(b.state_id);
    }
  }
  async function save() {
    const e: FieldErrors = compact({
      name: checkRequired(f.name, 'Name'),
      ...checkLatLng(f.latitude, f.longitude),
      radius: f.radius && Number(f.radius) < 1 ? 'Radius must be at least 1 metre.' : '',
    });
    setErrs(e);
    if (Object.keys(e).length) { toast.err('Please fix the highlighted fields.'); return; }
    const body = {
      name: f.name.trim(), code: f.code.trim(), address: f.address.trim(), city: f.city.trim(),
      state_id: stateId, latitude: f.latitude.trim() ? round6(Number(f.latitude)) : null, longitude: f.longitude.trim() ? round6(Number(f.longitude)) : null, allowed_radius_meters: num(f.radius),
    };
    setBusy(true);
    const r = edit === 'new' ? await accounts.branchCreate(body) : await accounts.branchUpdate((edit as Branch).id, body);
    setBusy(false);
    toast.result(r);
    if (!r.ok) { setErrs(fieldErrors(r)); return; }
    setEdit(null); list.reload();
  }
  async function deactivate(b: Branch) {
    if (!(await confirm({ title: 'Deactivate branch', message: `Deactivate "${b.name}"? It cannot be deactivated while employees are assigned to it.`, confirmText: 'Deactivate', danger: true }))) return;
    const r = await accounts.branchDeactivate(b.id);
    toast.result(r); if (r.ok) list.reload();
  }
  const onLoc = (v: LocationValue) => setStateId(v.stateId);

  return (
    <div className="org-page">
      <PageHeader title="Branches" subtitle="Optional. Add branches only if you have more than one office."
        actions={<button className="btn btn-primary" onClick={() => open('new')}><Plus size={16} /> Add branch</button>} />
      <Banner kind="info">Attendance location: employees of a branch that has its own location are checked against that branch. Everyone else, and branches without a location, use the organization location (Organization page).</Banner>
      <Card flush>
        <FilterBar>
          <SearchBox onSearch={setSearch} placeholder="Search branches" />
          <FilterSelect value={status} onChange={setStatus} placeholder="All" options={[{ value: '1', label: 'Active' }, { value: '0', label: 'Inactive' }]} />
        </FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          <DataTable rows={list.data ?? []} rowKey={(b) => b.id}
            emptyTitle="No branches yet" emptyHint="Not needed unless you have more than one office." emptyAction={{ label: 'Add branch', onClick: () => open('new') }}
            columns={[
              { header: 'Branch', render: (b) => <><b>{b.name}</b>{b.code && <span className="muted small"> · {b.code}</span>}</> },
              { header: 'City / State', render: (b) => [b.city, b.state_name].filter(Boolean).join(', ') || '—', hideOnMobile: true },
              { header: 'Lat, long', render: (b) => (b.latitude && b.longitude ? <span title="Latitude, longitude">{Number(b.latitude).toFixed(5)}, {Number(b.longitude).toFixed(5)}</span> : <span className="muted">Uses organization location</span>), hideOnMobile: true },
              { header: 'Radius', render: (b) => (b.allowed_radius_meters != null ? `${b.allowed_radius_meters} m` : 'Default'), hideOnMobile: true },
              { header: 'Employees', render: (b) => b.employee_count },
              { header: 'Status', render: (b) => <ActiveBadge active={b.is_active} /> },
            ]}
            actions={[
              { label: 'Edit', icon: <Pencil size={16} />, inline: true, onClick: open },
              { label: 'Deactivate', icon: <Power size={16} />, danger: true, hidden: (b) => !b.is_active, onClick: deactivate },
            ]} />
        </Async>
      </Card>
      <Modal guard open={edit !== null} title={edit === 'new' ? 'Add branch' : 'Edit branch'} onClose={() => setEdit(null)} width={760}
        footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
        <div className="stack">
          <div className="two-col">
            <TextField label="Name" value={f.name} onChange={set('name')} required error={errs.name} />
            <TextField label="Code" value={f.code} onChange={set('code')} error={errs.code} kind="upper-alnum" maxLength={30} />
          </div>
          <TextField label="Address" value={f.address} onChange={set('address')} error={errs.address} multiline rows={2} />
          <div className="two-col">
            <TextField label="City" value={f.city} onChange={set('city')} error={errs.city} kind="name" />
            <LocationPicker levels={1} initialStateId={edit !== 'new' && edit ? edit.state_id : null} onChange={onLoc} errors={{ state: errs.state_id }} />
          </div>
          <div className="section-title">Branch location (optional)</div>
          <span className="hint small muted">Leave empty to use the organization location. Radius empty uses the default from attendance settings.</span>
          <GeoFields latitude={f.latitude} longitude={f.longitude} radius={f.radius} onRadius={set('radius')}
            onChange={(la, lo) => setF((p) => ({ ...p, latitude: la, longitude: lo }))}
            errors={{ latitude: errs.latitude, longitude: errs.longitude, radius: errs.radius ?? errs.allowed_radius_meters }} />
        </div>
      </Modal>
    </div>
  );
}
