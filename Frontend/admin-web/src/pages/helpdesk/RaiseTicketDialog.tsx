import { useEffect, useState } from 'react';
import { Modal } from '../../components/Modal';
import { SelectField, TextField } from '../../components/Field';
import { FileUpload } from '../../components/FileUpload';
import { EmployeeSelect } from '../../components/EmployeePicker';
import { Banner } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import { TICKET_PRIORITIES } from '../../models/helpdesk';
import * as svc from '../../services/helpdesk';
import { PRIORITY_TEXT } from './labels';

/** Raise a ticket (any employee). A helpdesk manager can also raise it for somebody else (`forOthers`). */
export function RaiseTicketDialog({ open, forOthers = false, onClose, onCreated }: { open: boolean; forOthers?: boolean; onClose: () => void; onCreated: (ticketId: number) => void }) {
  const toast = useToast();
  const cats = useApi(() => (open ? svc.categoryOptions() : Promise.resolve({ ok: true, status: 200, message: '', data: [], errors: {}, raw: {} })), [open]);
  const [f, setF] = useState({ category: '', subject: '', description: '', priority: 'MEDIUM', for: '' });
  const [file, setFile] = useState<File | null>(null); const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setF({ category: '', subject: '', description: '', priority: 'MEDIUM', for: '' }); setFile(null); setErrs({}); } }, [open]);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const options = cats.data ?? [];
  const chosen = options.find((c) => String(c.id) === f.category);

  async function save() {
    const e: FieldErrors = {};
    if (!f.category) e.category_id = 'Choose what the problem is about.';
    if (!f.subject.trim()) e.subject = 'Write a short title.';
    if (!f.description.trim()) e.description = 'Describe the problem.';
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    const r = await svc.ticketCreate({ category_id: Number(f.category), subject: f.subject.trim(), description: f.description.trim(), priority: f.priority, raised_by_id: forOthers && f.for ? Number(f.for) : undefined }, file);
    setBusy(false);
    if (!r.ok || !r.data) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); onCreated(r.data.ticket.id);
  }

  return (
    <Modal open={open} title="Raise a ticket" onClose={onClose} width={620}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy || options.length === 0} onClick={save}>{busy ? 'Sending…' : 'Raise ticket'}</button></>}>
      <div className="stack-sm">
        {!cats.loading && options.length === 0 && <Banner kind="warn">No ticket categories exist yet. Ask the helpdesk manager to add some (IT, HR…).</Banner>}
        <div className="form-2">
          <SelectField label="What is it about?" required value={f.category} onChange={set('category')} error={errs.category_id} options={options.map((c) => ({ value: String(c.id), label: c.name }))} placeholder="Choose…"
            hint={chosen?.description ?? undefined} />
          <SelectField label="How urgent?" allowEmpty={false} value={f.priority} onChange={set('priority')} error={errs.priority} options={TICKET_PRIORITIES.map((p) => ({ value: p, label: PRIORITY_TEXT[p] }))} />
        </div>
        {forOthers && <EmployeeSelect labelText="Raise on behalf of (optional)" value={f.for} onChange={set('for')} placeholder="Myself" error={errs.raised_by_id} />}
        <TextField label="Title" required value={f.subject} onChange={set('subject')} error={errs.subject} maxLength={200} placeholder="e.g. Laptop does not start" />
        <TextField label="What is wrong?" required multiline rows={4} value={f.description} onChange={set('description')} error={errs.description} placeholder="Say what happened, since when, and what you already tried." />
        <div className="field"><label>Screenshot or file (optional)</label>
          {file ? <div className="row-between"><span>{file.name}</span><button className="btn btn-sm" onClick={() => setFile(null)}>Remove</button></div>
            : <FileUpload onFiles={(fs) => setFile(fs[0] ?? null)} accept="image/*,.pdf" label="Click to choose a file or drop it here" />}</div>
      </div>
    </Modal>
  );
}
