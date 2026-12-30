import { useEffect, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Card } from '../../components/Page';
import { EmptyState } from '../../components/EmptyState';
import { Modal } from '../../components/Modal';
import { DateField, SelectField, TextField, Toggle } from '../../components/Field';
import { FileLink } from '../../components/FileLink';
import { FileUpload } from '../../components/FileUpload';
import { ToneBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useApi } from '../../core/useApi';
import { fmtDate } from '../../core/format';
import { fieldErrors } from '../../core/helpers';
import * as svc from '../../services/employees';
import type { Employee, EmployeeDocument } from '../../models/employees';
import type { FieldErrors } from '../../models/common';

const today = () => new Date().toISOString().slice(0, 10);
export function ExpiryBadge({ date }: { date: string | null | undefined }) {
  if (!date) return null;
  const days = Math.round((new Date(date).getTime() - new Date(today()).getTime()) / 86400000);
  return days < 0 ? <ToneBadge tone="bad">Expired {fmtDate(date)}</ToneBadge> : days <= 30 ? <ToneBadge tone="pending">Expires {fmtDate(date)}</ToneBadge> : <span className="small muted">Expires {fmtDate(date)}</span>;
}

/** Documents tab: type, expiry date and "employee must acknowledge" (batch 45). */
export function EmployeeDocuments({ e, canEdit, reload }: { e: Employee; canEdit: boolean; reload: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const types = useApi(() => svc.docTypes(), []);
  const [busy, setBusy] = useState(false);
  const [type, setType] = useState(''); const [expiry, setExpiry] = useState(''); const [ack, setAck] = useState(false);
  const [edit, setEdit] = useState<EmployeeDocument | null>(null);
  const typeLabel = (c?: string | null) => types.data?.find((t) => t.code === c)?.label ?? c ?? '';

  async function upload(files: File[]) {
    setBusy(true);
    for (const f of files) {
      const r = await svc.employeeDocUpload(e.id, f, f.name, undefined, { document_type: type || undefined, expiry_date: expiry || undefined, requires_acknowledgement: ack || undefined });
      toast.result(r); if (!r.ok) break;
    }
    setBusy(false); setExpiry(''); setAck(false); reload();
  }
  async function remove(d: EmployeeDocument) {
    if (!(await confirm({ title: 'Delete document', message: `Delete "${d.title}"? This cannot be undone.`, confirmText: 'Delete', danger: true }))) return;
    const r = await svc.employeeDocDelete(d.id); toast.result(r); if (r.ok) reload();
  }
  const docs = e.documents ?? [];
  return (
    <Card>
      <div className="stack">
        {canEdit && <div className="stack-sm">
          <div className="three-col">
            <SelectField label="Document type" value={type} onChange={setType} placeholder="Not set" options={(types.data ?? []).map((t) => ({ value: t.code, label: t.label }))} />
            <DateField label="Expires on (optional)" value={expiry} onChange={setExpiry} min={today()} hint="HR gets a reminder before this date." />
            <div style={{ alignSelf: 'end', paddingBottom: 6 }}><Toggle label="Employee must acknowledge" checked={ack} onChange={setAck} hint="They confirm in the app that they have read it." /></div>
          </div>
          <FileUpload multiple onFiles={upload} label={busy ? 'Uploading…' : 'Click to choose files or drop them here'} />
        </div>}
        {docs.length === 0 ? <EmptyState title="No documents" hint="Uploaded files appear here." /> : docs.map((d) => (
          <div className="doc-row" key={d.id}>
            <div>
              <FileLink file={d.file}>{d.title}</FileLink>
              <div className="doc-meta small muted">
                <span>{fmtDate(d.created_at)}</span>
                {d.document_type && <ToneBadge tone="neutral">{typeLabel(d.document_type)}</ToneBadge>}
                <ExpiryBadge date={d.expiry_date} />
                {d.requires_acknowledgement && (d.acknowledged_at ? <ToneBadge tone="good">Acknowledged {fmtDate(d.acknowledged_at)}</ToneBadge> : <ToneBadge tone="pending">Not acknowledged yet</ToneBadge>)}
              </div>
              {d.description && <div className="small muted">{d.description}</div>}
            </div>
            {canEdit && <div className="row-actions">
              <button className="icon-btn" aria-label="Edit document details" onClick={() => setEdit(d)}><Pencil size={17} /></button>
              <button className="icon-btn danger" aria-label="Delete document" onClick={() => void remove(d)}><Trash2 size={17} /></button>
            </div>}
          </div>
        ))}
      </div>
      <DocEdit doc={edit} types={types.data ?? []} onClose={() => setEdit(null)} onDone={reload} />
    </Card>
  );
}

function DocEdit({ doc, types, onClose, onDone }: { doc: EmployeeDocument | null; types: { code: string; label: string }[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ title: '', description: '', document_type: '', expiry_date: '', ack: false });
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  useEffect(() => { if (doc) { setF({ title: doc.title, description: doc.description ?? '', document_type: doc.document_type ?? '', expiry_date: doc.expiry_date ?? '', ack: !!doc.requires_acknowledgement }); setErrs({}); } }, [doc]);
  if (!doc) return null;
  async function save() {
    if (!doc) return;
    setBusy(true);
    const r = await svc.docUpdate(doc.id, { title: f.title.trim(), description: f.description, document_type: f.document_type || undefined, expiry_date: f.expiry_date || null, requires_acknowledgement: f.ack });
    setBusy(false); toast.result(r);
    if (r.ok) { onDone(); onClose(); } else setErrs(fieldErrors(r));
  }
  return (
    <Modal guard open title="Document details" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>Save</button></>}>
      <div className="stack">
        <TextField label="Title" value={f.title} onChange={(v) => setF((p) => ({ ...p, title: v }))} error={errs.title} />
        <SelectField label="Document type" value={f.document_type} onChange={(v) => setF((p) => ({ ...p, document_type: v }))} placeholder="Not set" options={types.map((t) => ({ value: t.code, label: t.label }))} error={errs.document_type} />
        <DateField label="Expires on" value={f.expiry_date} onChange={(v) => setF((p) => ({ ...p, expiry_date: v }))} error={errs.expiry_date} hint="Clear the date if it does not expire." />
        <TextField label="Description" multiline rows={2} value={f.description} onChange={(v) => setF((p) => ({ ...p, description: v }))} error={errs.description} />
        <Toggle label="Employee must acknowledge" checked={f.ack} onChange={(v) => setF((p) => ({ ...p, ack: v }))} />
      </div>
    </Modal>
  );
}
