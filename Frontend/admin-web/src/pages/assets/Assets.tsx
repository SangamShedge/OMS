import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Pencil, Plus, Power, UserPlus, Undo2 } from 'lucide-react';
import { downloadBlob } from '../../core/xlsx';
import { PageHeader, Card } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect, SearchBox } from '../../components/FilterBar';
import { ToneBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { encodeId } from '../../core/idcode';
import { fmtDate } from '../../core/format';
import { ASSET_STATUSES } from '../../models/assets';
import type { Asset, AssetStatus } from '../../models/assets';
import * as svc from '../../services/assets';
import * as accounts from '../../services/accounts';
import { ASSET_STATUS_TEXT, ASSET_TONE } from './labels';
import { ExpiringDocs } from './AssetDocs';
import './asset-docs.css';
import { AssetFormDialog, AssignDialog, ReturnDialog } from './AssetDialogs';

/** /assets: the asset register. Tiles count by status; people with only asset.view can look but not change. */
export default function Assets() {
  const nav = useNavigate(); const toast = useToast(); const confirm = useConfirm(); const { can } = useAuth();
  const manage = can('asset.manage');
  const [search, setSearch] = useState(''); const [status, setStatus] = useState(''); const [cat, setCat] = useState(''); const [branch, setBranch] = useState(''); const [warranty, setWarranty] = useState(false);
  const filters = { search, status, category_id: cat ? Number(cat) : undefined, branch_id: branch ? Number(branch) : undefined, warranty_due_days: warranty ? 30 : undefined };
  const list = useApi(() => svc.assetList(filters), [search, status, cat, branch, warranty]);
  const [dl, setDl] = useState(false);
  /** Excel of exactly what the filters on screen show. */
  async function excel() {
    setDl(true); const r = await svc.assetExcel(filters); setDl(false);
    if (!r.ok || !r.data) { toast.err(r.message || 'Could not create the Excel file.'); return; }
    downloadBlob(r.data.blob, r.data.filename); toast.ok('Excel file downloaded.');
  }
  const cats = useApi(() => svc.categoryList(), []);
  const branches = useApi(() => accounts.branchList({ is_active: true }), []);
  const [form, setForm] = useState<Asset | 'new' | null>(null); const [give, setGive] = useState<Asset | null>(null); const [back, setBack] = useState<Asset | null>(null);
  const s = list.data?.summary; const rows = useMemo(() => list.data?.items ?? [], [list.data]);
  const n = (k: AssetStatus) => s?.by_status[k] ?? 0;
  const tile = (label: string, v: number, key: string) => <button type="button" className={`stat-tile ${status === key ? 'active' : ''}`} onClick={() => setStatus(status === key ? '' : key)}><span className="muted small">{label}</span><b>{v}</b></button>;

  async function remove(a: Asset) {
    if (!(await confirm({ title: 'Remove asset', message: `Remove “${a.name}” (${a.asset_code})? Use this only for a wrong entry. For a real disposal, set the status to Retired instead.`, confirmText: 'Remove', danger: true }))) return;
    const r = await svc.assetDeactivate(a.id); toast.result(r); if (r.ok) list.reload();
  }

  return (
    <div className="page">
      <PageHeader title="Assets" subtitle="Company equipment: who has what, and what is free."
        actions={<>
          <button className="btn" disabled={dl} onClick={excel}><Download size={16} /> {dl ? 'Preparing…' : 'Download Excel'}</button>
          {manage && <button className="btn btn-primary" onClick={() => setForm('new')}><Plus size={16} /> Add asset</button>}
        </>} />
      <div className="tiles-row">
        <button type="button" className={`stat-tile ${status === '' ? 'active' : ''}`} onClick={() => setStatus('')}><span className="muted small">All assets</span><b>{s?.total ?? 0}</b></button>
        {tile('Available', n('AVAILABLE'), 'AVAILABLE')}{tile('Assigned', n('ASSIGNED'), 'ASSIGNED')}{tile('In repair', n('IN_REPAIR'), 'IN_REPAIR')}
        <button type="button" className={`stat-tile ${status === 'RETIRED' ? 'active' : ''}`} onClick={() => setStatus(status === 'RETIRED' ? '' : 'RETIRED')}><span className="muted small">Retired / lost</span><b>{n('RETIRED') + n('LOST')}</b></button>
      </div>
      <ExpiringDocs />
      <Card flush>
        <FilterBar>
          <SearchBox onSearch={setSearch} placeholder="Search code, name, serial or person" />
          <FilterSelect value={status} onChange={setStatus} placeholder="Any status" options={ASSET_STATUSES.map((x) => ({ value: x, label: ASSET_STATUS_TEXT[x] }))} />
          <FilterSelect value={cat} onChange={setCat} placeholder="All categories" options={(cats.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))} />
          {(branches.data?.length ?? 0) > 0 && <FilterSelect value={branch} onChange={setBranch} placeholder="All branches" options={(branches.data ?? []).map((b) => ({ value: String(b.id), label: b.name }))} />}
          <label className="check-inline"><input type="checkbox" checked={warranty} onChange={(e) => setWarranty(e.target.checked)} /> Warranty ends in 30 days</label>
        </FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          <DataTable rows={rows} rowKey={(a) => a.id} onRowClick={(a) => nav(`/assets/${encodeId(a.id)}`)}
            emptyTitle="No assets found" emptyHint={manage ? 'Add your laptops, phones and other equipment to track who has them.' : 'Try different filters.'} emptyAction={manage ? { label: 'Add asset', onClick: () => setForm('new') } : undefined}
            columns={[
              { header: 'Asset', render: (a) => <div><b>{a.name}</b><div className="small muted">{a.asset_code}{a.serial_number ? ` · SN ${a.serial_number}` : ''}</div></div> },
              { header: 'Category', render: (a) => a.category?.name ?? '—', hideOnMobile: true },
              { header: 'With', render: (a) => a.current_holder ? `${a.current_holder.full_name}` : <span className="muted">—</span> },
              { header: 'Warranty', render: (a) => fmtDate(a.warranty_until), hideOnMobile: true },
              { header: 'Status', render: (a) => <ToneBadge tone={ASSET_TONE[a.status]}>{ASSET_STATUS_TEXT[a.status]}</ToneBadge> },
            ]}
            actions={manage ? [
              { label: 'Give to employee', icon: <UserPlus size={16} />, inline: true, hidden: (a) => a.status !== 'AVAILABLE', onClick: setGive },
              { label: 'Take back', icon: <Undo2 size={16} />, inline: true, hidden: (a) => a.status !== 'ASSIGNED', onClick: setBack },
              { label: 'Edit', icon: <Pencil size={16} />, onClick: async (a) => { const r = await svc.assetDetail(a.id); if (r.ok && r.data) setForm(r.data.asset); else toast.result(r); } },
              { label: 'Remove', icon: <Power size={16} />, danger: true, hidden: (a) => a.status === 'ASSIGNED', onClick: remove },
            ] : []} />
        </Async>
      </Card>
      <AssetFormDialog open={form !== null} asset={form === 'new' ? null : form} onClose={() => setForm(null)} onSaved={() => { setForm(null); list.reload(); }} />
      <AssignDialog asset={give} onClose={() => setGive(null)} onDone={() => { setGive(null); list.reload(); }} />
      <ReturnDialog asset={back} onClose={() => setBack(null)} onDone={() => { setBack(null); list.reload(); }} />
    </div>
  );
}
