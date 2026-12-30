import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, FileText, Plus, Trash2 } from 'lucide-react';
import { Card } from '../../components/Page';
import { Modal } from '../../components/Modal';
import { DataTable } from '../../components/DataTable';
import { ToneBadge } from '../../components/Badge';
import { FileUpload } from '../../components/FileUpload';
import { FileLink } from '../../components/FileLink';
import { TextField, SelectField, DateField } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useApi } from '../../core/useApi';
import { explain, fieldErrors } from '../../core/helpers';
import { fmtDate } from '../../core/format';
import { encodeId } from '../../core/idcode';
import type { FieldErrors } from '../../models/common';
import type { AssetDocType, AssetDocument } from '../../models/assets';
import * as svc from '../../services/assets';

export const DOC_TYPES: { value: AssetDocType; label: string }[] = [
  { value: 'INVOICE', label: 'Invoice' }, { value: 'WARRANTY', label: 'Warranty' }, { value: 'INSURANCE', label: 'Insurance' },
  { value: 'MANUAL', label: 'Manual' }, { value: 'OTHER', label: 'Other' },
];
const typeLabel = (d: AssetDocument) => d.doc_type_label || DOC_TYPES.find((t) => t.value === d.doc_type)?.label || d.doc_type;
const ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp,.heic,.doc,.docx,.xls,.xlsx,.txt';

/** Expiry badge: red when expired, amber within 30 days, nothing when there is no expiry date. */
export function ExpiryBadge({ d }: { d: AssetDocument }) {
  if (!d.expiry_date) return <span className="muted small">No expiry</span>;
  if (d.expiry_status === 'EXPIRED') return <div><ToneBadge tone="bad">Expired</ToneBadge><div className="small muted">{fmtDate(d.expiry_date)}</div></div>;
  if (d.expiry_status === 'EXPIRING_SOON') return <div><ToneBadge tone="pending">{d.days_left === 0 ? 'Expires today' : `Expires in ${d.days_left} day${d.days_left === 1 ? '' : 's'}`}</ToneBadge><div className="small muted">{fmtDate(d.expiry_date)}</div></div>;
  return <span>{fmtDate(d.expiry_date)}</span>;
}

/** Asset detail › Documents: invoice, warranty card, insurance, manual. Upload in a pop-up; delete with a confirm. */
export function AssetDocuments({ assetId, docs, manage, onChanged }: { assetId: number; docs: AssetDocument[]; manage: boolean; onChanged: () => void }) {
  const toast = useToast(); const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  async function remove(d: AssetDocument) {
    if (!(await confirm({ title: 'Delete document', message: `Delete “${d.title}”? The file is removed for good.`, confirmText: 'Delete', danger: true }))) return;
    const r = await svc.docDelete(d.id); toast.result(r); if (r.ok) onChanged();
  }
  return (
    <Card flush>
      <div className="card-head row-between"><h3>Documents</h3>
        {manage && <button className="btn btn-sm btn-primary" onClick={() => setOpen(true)}><Plus size={14} /> Add document</button>}</div>
      <DataTable rows={docs} rowKey={(d) => d.id} emptyTitle="No documents yet"
        emptyHint={manage ? 'Keep the invoice, warranty card and insurance here. You get a reminder 30 days before one expires.' : undefined}
        emptyAction={manage ? { label: 'Add document', onClick: () => setOpen(true) } : undefined}
        columns={[
          { header: 'Document', render: (d) => <div className="ad-doc"><FileText size={18} /><div><FileLink file={d.file}>{d.title}</FileLink>{d.notes && <div className="small muted">{d.notes}</div>}</div></div> },
          { header: 'Type', render: (d) => typeLabel(d) },
          { header: 'Expiry', render: (d) => <ExpiryBadge d={d} /> },
          { header: 'Added', render: (d) => <div>{fmtDate(d.created_at)}{d.uploaded_by && <div className="small muted">{d.uploaded_by}</div>}</div>, hideOnMobile: true },
        ]}
        actions={manage ? [{ label: 'Delete', icon: <Trash2 size={16} />, danger: true, onClick: remove }] : []} />
      <UploadDialog assetId={assetId} open={open} onClose={() => setOpen(false)} onDone={() => { setOpen(false); onChanged(); }} />
    </Card>
  );
}

function UploadDialog({ assetId, open, onClose, onDone }: { assetId: number; open: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [f, setF] = useState({ title: '', doc_type: 'INVOICE', expiry_date: '', notes: '' });
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  function close() { setFile(null); setF({ title: '', doc_type: 'INVOICE', expiry_date: '', notes: '' }); setErrs({}); onClose(); }
  async function save() {
    if (!file) { setErrs({ file: 'Choose a file.' }); return; }
    if (file.size > 10 * 1024 * 1024) { setErrs({ file: 'The file is too big. Max 10 MB.' }); return; }
    setBusy(true);
    const r = await svc.docUpload({ asset_id: assetId, title: f.title.trim(), doc_type: f.doc_type, expiry_date: f.expiry_date || undefined, notes: f.notes.trim() }, file);
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.err(explain(r)); return; }
    toast.result(r); setFile(null); setF({ title: '', doc_type: 'INVOICE', expiry_date: '', notes: '' }); onDone();
  }
  const needsExpiry = f.doc_type === 'WARRANTY' || f.doc_type === 'INSURANCE';
  return (
    <Modal guard open={open} title="Add document" onClose={close} width={560}
      footer={<><button className="btn" onClick={close}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Uploading…' : 'Upload'}</button></>}>
      <div className="stack-sm">
        {file ? <div className="ad-picked"><FileText size={18} /><span>{file.name}</span><span className="small muted">{(file.size / 1024 / 1024).toFixed(1)} MB</span><button className="link-btn" onClick={() => setFile(null)}>Change</button></div>
          : <FileUpload accept={ACCEPT} onFiles={(fs) => { setFile(fs[0] ?? null); setErrs({}); if (fs[0] && !f.title) set('title')(fs[0].name.replace(/\.[^.]+$/, '')); }} label="Click to choose a file or drop it here (PDF, image, Word or Excel, up to 10 MB)" />}
        {errs.file && <span className="err" role="alert">{errs.file}</span>}
        <div className="form-2">
          <SelectField label="Type" allowEmpty={false} value={f.doc_type} onChange={set('doc_type')} options={DOC_TYPES} error={errs.doc_type} />
          <TextField label="Title" value={f.title} onChange={set('title')} maxLength={200} placeholder="e.g. Purchase invoice" error={errs.title} />
          <DateField label="Expires on" value={f.expiry_date} onChange={set('expiry_date')} error={errs.expiry_date} hint={needsExpiry ? 'You get a reminder 30 days before.' : 'Optional'} />
        </div>
        <TextField label="Notes" multiline rows={2} value={f.notes} onChange={set('notes')} placeholder="e.g. Policy number, who to call for a claim" />
      </div>
    </Modal>
  );
}

/** Assets page: documents that expired or expire within 30 days. Hidden when there are none. */
export function ExpiringDocs() {
  const q = useApi(() => svc.docList({ expiring_within_days: 30 }), []);
  const rows = q.data ?? [];
  if (!rows.length) return null;
  const expired = rows.filter((d) => d.expiry_status === 'EXPIRED').length;
  return (
    <Card flush className="ad-expiring">
      <div className="card-head"><h3><CalendarClock size={16} /> Documents expiring</h3>
        <span className="small muted">{expired ? `${expired} expired · ` : ''}{rows.length - expired} in the next 30 days</span></div>
      <DataTable rows={rows.slice(0, 8)} rowKey={(d) => d.id}
        columns={[
          { header: 'Asset', render: (d) => <Link to={`/assets/${encodeId(d.asset_id)}`}><b>{d.asset_name}</b><div className="small muted">{d.asset_code}</div></Link> },
          { header: 'Document', render: (d) => <div><FileLink file={d.file}>{d.title}</FileLink><div className="small muted">{typeLabel(d)}</div></div> },
          { header: 'Expiry', render: (d) => <ExpiryBadge d={d} /> },
        ]} />
      {rows.length > 8 && <div className="small muted" style={{ padding: '8px 16px' }}>and {rows.length - 8} more. Open an asset to see all its documents.</div>}
    </Card>
  );
}
