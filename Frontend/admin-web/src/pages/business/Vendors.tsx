import { useState } from 'react';
import { Eye, Pencil, Plus, Power } from 'lucide-react';
import { PageHeader, Card, Banner, KeyValues } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, SearchBox } from '../../components/FilterBar';
import { Modal } from '../../components/Modal';
import { TextField } from '../../components/Field';
import { ActiveBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { explain, fieldErrors } from '../../core/helpers';
import { checkEmail, checkMobile, checkPincode, checkRequired } from '../../core/validate';
import type { FieldErrors } from '../../models/common';
import type { Vendor } from '../../models/business';
import * as svc from '../../services/business';
import { LocationPicker } from '../../components/LocationPicker';
import './vendors.css';
import { CapNote } from '../../components/CapNote';

const blank = { vendor_name: '', company_name: '', email: '', phone: '', address_line: '', state: '', district: '', taluka: '', pincode: '', tax_number: '', notes: '' };

const payoutFields = [
  { key: 'bank_account_holder_name', label: 'Bank account holder' },
  { key: 'bank_account_number', label: 'Bank account number' },
  { key: 'bank_ifsc', label: 'IFSC' },
  { key: 'upi_id', label: 'UPI ID' },
] as const;
type PayoutField = (typeof payoutFields)[number]['key'];

/** Vendors: who the company buys from. Pick a vendor on an expense. A deactivated vendor cannot be brought back. */
export default function Vendors() {
  const toast = useToast(); const confirm = useConfirm(); const { can } = useAuth();
  const manage = can('vendor.manage');
  const [search, setSearch] = useState('');
  const list = useApi(() => svc.vendorList({ search }), [search]);
  const [edit, setEdit] = useState<Vendor | 'new' | null>(null);
  const [f, setF] = useState(blank); const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const [payout, setPayout] = useState<Partial<Record<PayoutField, string>>>({});
  const [detail, setDetail] = useState<Vendor | null>(null);
  const [preview, setPreview] = useState(false);
  const beneficiary = detail?.payout_beneficiary;
  const [detailLoading, setDetailLoading] = useState(false);
  const [failure, setFailure] = useState('');
  const set = (k: keyof typeof blank) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  async function open(v: Vendor | 'new', readOnly = false) {
    setErrs({}); setEdit(v); setPayout({}); setDetail(null); setPreview(readOnly); setFailure('');
    if (v === 'new') { setF(blank); return; }
    setF(blank);
    // The list omits address and notes, so read the full record.
    setDetailLoading(true);
    const r = await svc.vendorDetail(v.id);
    setDetailLoading(false);
    if (!r.ok || !r.data) { setFailure(explain(r)); return; }
    const d = r.data;
    setDetail(d);
    setF({ vendor_name: d.vendor_name, company_name: d.company_name ?? '', email: d.email ?? '', phone: d.phone ?? '', address_line: d.address_line ?? '', state: d.state ?? '', district: d.district ?? '', taluka: d.taluka ?? '', pincode: d.pincode ?? '', tax_number: d.tax_number ?? '', notes: d.notes ?? '' });
  }
  async function save() {
    if (!manage || !edit || preview || detailLoading || busy || (edit !== 'new' && !detail)) return;
    const e: FieldErrors = {};
    const put = (k: string, m: string) => { if (m) e[k] = m; };
    put('vendor_name', checkRequired(f.vendor_name, 'Vendor name')); put('email', checkEmail(f.email)); put('phone', checkMobile(f.phone, 'Phone')); put('pincode', checkPincode(f.pincode));
    setErrs(e); if (Object.keys(e).length) return;
    const body = Object.fromEntries(Object.entries({ ...f, ...payout }).map(([k, v]) => [k, v.trim()]));
    setFailure('');
    setBusy(true);
    const r = edit === 'new' ? await svc.vendorCreate(body) : await svc.vendorUpdate((edit as Vendor).id, body);
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); setFailure(explain(r)); return; }
    toast.result(r); setEdit(null); list.reload();
  }
  async function deactivate(v: Vendor) {
    if (!(await confirm({ title: 'Deactivate vendor', message: `Deactivate “${v.vendor_name}”? This cannot be undone. Old expenses keep the vendor name.`, confirmText: 'Deactivate', danger: true }))) return;
    const r = await svc.vendorDeactivate(v.id); toast.result(r); if (r.ok) list.reload();
  }

  return (
    <div className="page">
      <PageHeader title="Vendors" subtitle="Suppliers and service providers you pay."
        actions={manage ? <button className="btn btn-primary" onClick={() => open('new')}><Plus size={16} /> Add vendor</button> : undefined} />
      <Card flush>
        <FilterBar><SearchBox onSearch={setSearch} placeholder="Search name, company, phone, email" /></FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}><CapNote raw={list.raw} what="vendors" hint="Search by name to find the rest." />
          <DataTable rows={list.data ?? []} rowKey={(v) => v.id} onRowClick={(vendor) => void open(vendor, true)}
            emptyTitle="No vendors yet" emptyAction={manage ? { label: 'Add vendor', onClick: () => open('new') } : undefined}
            columns={[
              { header: 'Vendor', render: (v) => <div><b>{v.vendor_name}</b><div className="small muted">{v.vendor_code}{v.company_name ? ` · ${v.company_name}` : ''}</div></div> },
              { header: 'Contact', render: (v) => <div>{v.phone || '—'}<div className="small muted">{v.email}</div></div>, hideOnMobile: true },
              { header: 'Location', render: (v) => [v.district, v.state].filter(Boolean).join(', ') || '—', hideOnMobile: true },
              { header: 'Tax number', render: (v) => v.tax_number || '—', hideOnMobile: true },
              { header: 'Status', render: (v) => <ActiveBadge active={v.is_active} /> },
            ]}
            actions={[
              { label: 'View details', icon: <Eye size={16} />, onClick: (vendor) => void open(vendor, true) },
              ...(manage ? [
              { label: 'Edit', icon: <Pencil size={16} />, inline: true, hidden: (v: Vendor) => !v.is_active, onClick: (vendor: Vendor) => void open(vendor) },
              { label: 'Deactivate', icon: <Power size={16} />, danger: true, hidden: (v: Vendor) => !v.is_active, onClick: deactivate },
              ] : []),
            ]} />
        </Async>
      </Card>
      <Modal guard open={edit !== null} title={preview ? 'Vendor details' : edit === 'new' ? 'Add vendor' : 'Edit vendor'}
        onClose={() => { if (!detailLoading && !busy) setEdit(null); }} width={720}
        footer={preview ? <>
          <button className="btn" disabled={detailLoading} onClick={() => setEdit(null)}>Close</button>
          {manage && detail?.is_active && <button className="btn btn-primary" onClick={() => setPreview(false)}><Pencil size={16} /> Edit vendor</button>}
        </> : <>
          <button className="btn" disabled={detailLoading || busy} onClick={() => setEdit(null)}>Cancel</button>
          <button className="btn btn-primary" disabled={busy || detailLoading || (edit !== 'new' && !detail)} onClick={save}>{busy ? 'Saving…' : 'Save vendor'}</button>
        </>}>
        <div className="stack">
          {detailLoading && <p className="muted" role="status">Loading vendor details…</p>}
          {failure && <Banner kind="error">{failure}</Banner>}
          {preview && detail && <>
            <div className="vendor-profile-head">
              <div><h2>{detail.vendor_name}</h2><span className="small muted">{detail.vendor_code}{detail.company_name ? ` · ${detail.company_name}` : ''}</span></div>
              <ActiveBadge active={detail.is_active} />
            </div>
            <div className="form-2">
              <Card><h3>Contact and tax</h3><KeyValues rows={[
                ['Phone', detail.phone || '—'], ['Email', detail.email || '—'], ['Tax number', detail.tax_number || '—'],
              ]} /></Card>
              <Card><h3>Location</h3><KeyValues rows={[
                ['Address', detail.address_line || '—'], ['State', detail.state || '—'], ['District', detail.district || '—'],
                ['Taluka', detail.taluka || '—'], ['Pincode', detail.pincode || '—'],
              ]} /></Card>
            </div>
            <Card><h3>Payout beneficiary</h3><KeyValues rows={payoutFields.map(({ key, label }) => [label,
              detail[key] || (key === 'bank_account_number' && beneficiary?.bank_account_last_four ? `•••• ${beneficiary.bank_account_last_four}` : '—'),
            ])} /></Card>
            {detail.notes && <Card><h3>Notes</h3><p>{detail.notes}</p></Card>}
          </>}
          {!preview && !detailLoading && (edit === 'new' || detail) && <>
          <div className="form-2">
            <TextField label="Vendor name" required value={f.vendor_name} onChange={set('vendor_name')} error={errs.vendor_name} maxLength={150} />
            <TextField label="Company" value={f.company_name} onChange={set('company_name')} error={errs.company_name} maxLength={150} />
            <TextField label="Phone" kind="digits" maxLength={10} value={f.phone} onChange={set('phone')} error={errs.phone} />
            <TextField label="Email" type="email" kind="no-space" value={f.email} onChange={set('email')} error={errs.email} />
            <TextField label="Tax number (GST / PAN)" uppercase kind="upper-alnum" maxLength={20} value={f.tax_number} onChange={set('tax_number')} error={errs.tax_number} />
            <LocationPicker initialState={detail?.state} initialDistrict={detail?.district} initialTaluka={detail?.taluka}
              disabled={busy} errors={errs} pincode={{ value: f.pincode, onChange: set('pincode'), error: errs.pincode }} allowTyping
              onChange={(location) => setF((current) => ({
                ...current,
                state: location.stateName ?? '',
                district: location.districtName ?? '',
                taluka: location.talukaName ?? '',
              }))} />
          </div>
          <TextField label="Address" multiline rows={2} value={f.address_line} onChange={set('address_line')} error={errs.address_line} />
          <TextField label="Notes" multiline rows={2} value={f.notes} onChange={set('notes')} error={errs.notes} />
          <Card>
            <h3>Payout beneficiary</h3>
            {beneficiary && <div className="row-actions small" style={{ marginBottom: 12 }}>
              <span className="badge neutral">Bank {beneficiary.bank_transfer_configured ? 'configured' : 'not configured'}{beneficiary.bank_account_last_four ? ` · •••• ${beneficiary.bank_account_last_four}` : ''}</span>
              <span className="badge neutral">UPI {beneficiary.upi_configured ? 'configured' : 'not configured'}</span>
            </div>}
            {edit !== 'new' && <p className="hint">Leave a field blank to keep its saved value, or use Clear saved value.</p>}
            <div className="form-2">
              {payoutFields.map(({ key, label }) => <div key={key} className="stack-sm">
                <TextField label={label} value={payout[key] ?? ''} placeholder={payout[key] === '' ? 'Will be cleared' : detail?.[key] ? 'Saved value on file' : undefined} disabled={detailLoading || busy} error={errs[key]}
                  kind={key === 'bank_account_number' ? 'digits' : key === 'upi_id' ? 'no-space' : undefined}
                  uppercase={key === 'bank_ifsc'} maxLength={key === 'bank_account_number' ? 34 : key === 'bank_ifsc' ? 11 : undefined}
                  onChange={(value) => setPayout((previous) => {
                    if (value) return { ...previous, [key]: value };
                    const next = { ...previous }; delete next[key]; return next;
                  })} />
                {edit !== 'new' && (detail?.[key] || (key === 'bank_account_number' && beneficiary?.bank_account_last_four) || (key === 'upi_id' && beneficiary?.upi_configured)) && <button type="button" className="btn btn-sm" disabled={busy || detailLoading}
                  onClick={() => setPayout((previous) => {
                    if (previous[key] !== '') return { ...previous, [key]: '' };
                    const next = { ...previous }; delete next[key]; return next;
                  })}>{payout[key] === '' ? 'Undo clear' : 'Clear saved value'}</button>}
              </div>)}
            </div>
          </Card>
          </>}
        </div>
      </Modal>
    </div>
  );
}
