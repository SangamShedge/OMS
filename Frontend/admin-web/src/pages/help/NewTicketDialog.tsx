import { useState } from 'react';
import { Paperclip, X } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { SelectField, TextField } from '../../components/Field';
import { FileUpload } from '../../components/FileUpload';
import { useToast } from '../../components/Toast';
import { explain, fieldErrors } from '../../core/helpers';
import type { SupportOptions, SupportPriority } from '../../models/support';
import * as svc from '../../services/support';

const MODULES = ['Employees', 'Attendance', 'Leave', 'Payroll', 'Income tax', 'Expenses', 'Projects', 'Helpdesk', 'Assets', 'Front desk', 'Recruitment', 'Exits', 'Reports', 'Settings', 'Other'];

/** Raise a support ticket (batch 34): subject, category, priority (with the reply target), area, details and up to 5 files. */
export function NewTicketDialog({ options, subject = '', onClose, onDone }: { options: SupportOptions; subject?: string; onClose: () => void; onDone: (id: number) => void }) {
  const toast = useToast();
  const [f, setF] = useState({ subject: subject.slice(0, 150), category: options.categories[0]?.code ?? 'OTHER', priority: 'NORMAL' as SupportPriority, module: '', description: '' });
  const [files, setFiles] = useState<File[]>([]);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const maxBytes = options.max_file_mb * 1024 * 1024;

  function addFiles(list: File[]) {
    const ok = list.filter((x) => x.size <= maxBytes);
    if (ok.length < list.length) toast.err(`Files must be ${options.max_file_mb} MB or smaller.`);
    setFiles((cur) => [...cur, ...ok].slice(0, options.max_files));
  }
  async function send() {
    const e: Record<string, string> = {};
    if (!f.subject.trim()) e.subject = 'Write a short subject.';
    if (!f.description.trim()) e.description = 'Tell us what happened or what you need.';
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    const r = await svc.ticketCreate({ ...f, subject: f.subject.trim(), description: f.description.trim(), source: 'WEB', app_version: 'admin-web' }, files);
    setBusy(false);
    if (!r.ok || !r.data) { setErrs(fieldErrors(r)); toast.err(explain(r)); return; }
    toast.result(r); onDone(r.data.id);
  }
  const prio = options.priorities.find((p) => p.code === f.priority);
  return <Modal guard open title="Raise a support ticket" onClose={onClose} width={620}
    footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void send()}>{busy ? 'Sending…' : 'Send ticket'}</button></>}>
    <div className="stack-sm">
      <TextField label="Subject" required value={f.subject} onChange={set('subject')} maxLength={200} error={errs.subject} placeholder="e.g. Payslip PDF shows the wrong month" />
      <div className="form-2">
        <SelectField label="What is it about?" allowEmpty={false} value={f.category} onChange={set('category')} options={options.categories.map((c) => ({ value: c.code, label: c.label }))} error={errs.category} />
        <SelectField label="Part of the app" value={f.module} onChange={set('module')} placeholder="Choose (optional)" options={MODULES.map((m) => ({ value: m, label: m }))} />
      </div>
      <div className="field">
        <span className="label">How urgent is it?</span>
        <div className="sp-prio" role="radiogroup" aria-label="Priority">
          {options.priorities.map((p) => <button key={p.code} type="button" role="radio" aria-checked={f.priority === p.code} className={`sp-prio-opt sp-p-${p.code.toLowerCase()} ${f.priority === p.code ? 'on' : ''}`} onClick={() => set('priority')(p.code)}>{p.label}</button>)}
        </div>
        {prio && <span className="hint">First reply within {prio.first_response_hours} hours, usually solved within {Math.round(prio.resolution_hours / 24)} day{prio.resolution_hours >= 48 ? 's' : ''}.</span>}
      </div>
      <TextField label="Details" required multiline rows={5} value={f.description} onChange={set('description')} error={errs.description}
        hint="What did you do, what did you expect, and what happened instead? Employee codes or dates help us find it fast." />
      <div className="field">
        <span className="label">Screenshots or files ({files.length}/{options.max_files})</span>
        {files.length < options.max_files && <FileUpload multiple onFiles={addFiles} accept={options.allowed_extensions?.length ? options.allowed_extensions.map((x) => (x.startsWith('.') ? x : `.${x}`)).join(',') : undefined} label={`Click to add files or drop them here (up to ${options.max_file_mb} MB each)`} />}
        {files.map((x, i) => <div key={i} className="sp-file"><Paperclip size={14} /><span className="ellipsis">{x.name}</span><button type="button" className="icon-btn" aria-label={`Remove ${x.name}`} onClick={() => setFiles((c) => c.filter((_, j) => j !== i))}><X size={14} /></button></div>)}
      </div>
    </div>
  </Modal>;
}
