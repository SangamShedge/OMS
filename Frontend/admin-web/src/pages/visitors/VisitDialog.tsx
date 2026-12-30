import { useEffect, useRef, useState } from 'react';
import { Modal } from '../../components/Modal';
import { SelectField, TextField } from '../../components/Field';
import { EmployeeSelect } from '../../components/EmployeePicker';
import { PhotoPicker } from '../../components/FileUpload';
import { Banner } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { fieldErrors } from '../../core/helpers';
import { checkEmail, checkName } from '../../core/validate';
import { fmtDate } from '../../core/format';
import type { FieldErrors } from '../../models/common';
import { ID_TEXT, ID_TYPES, PURPOSES, PURPOSE_TEXT } from '../../models/visitors';
import type { Lookup, Visit } from '../../models/visitors';
import * as svc from '../../services/visitors';

const blank = { name: '', mobile: '', email: '', company: '', count: '1', purpose: 'MEETING', note: '', host: '', badge: '', idType: '', idLast4: '', vehicle: '' , notes: '' };

/**
 * Check a visitor in (or edit a visit). Typing a known mobile number fills the name, email and company from the last visit.
 * Saving a new visit means the visitor is checked in right now.
 */
export function VisitDialog({ visit, open, onClose, onSaved }: { visit: Visit | null; open: boolean; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState(blank); const [photo, setPhoto] = useState<File | null>(null);
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false); const [known, setKnown] = useState<Lookup | null>(null);
  const touched = useRef(false);
  const set = (k: keyof typeof blank) => (v: string) => { touched.current = true; setF((p) => ({ ...p, [k]: v })); };

  useEffect(() => {
    if (!open) return; setErrs({}); setPhoto(null); setKnown(null); touched.current = false;
    setF(visit ? { name: visit.visitor_name, mobile: visit.visitor_mobile, email: visit.visitor_email ?? '', company: visit.visitor_company ?? '', count: String(visit.visitor_count), purpose: visit.purpose, note: visit.purpose_note ?? '',
      host: String(visit.host?.id ?? ''), badge: visit.badge_number ?? '', idType: visit.id_proof_type ?? '', idLast4: visit.id_proof_last4 ?? '', vehicle: visit.vehicle_number ?? '', notes: visit.notes ?? '' } : blank);
  }, [open, visit]);

  /** On leaving the mobile box: look the number up and pre-fill only the boxes still empty. */
  async function lookup() {
    if (visit || !/^\+?[0-9]{7,15}$/.test(f.mobile)) return;
    const r = await svc.visitLookup(f.mobile);
    if (!r.ok || !r.data) return;
    setKnown(r.data);
    if (r.data.found) setF((p) => ({ ...p, name: p.name || r.data!.visitor_name || '', email: p.email || r.data!.visitor_email || '', company: p.company || r.data!.visitor_company || '' }));
  }

  async function save() {
    const e: FieldErrors = {};
    const n = checkName(f.name, 'Name', { required: true }); if (n) e.visitor_name = n;
    if (!/^\+?[0-9]{7,15}$/.test(f.mobile)) e.visitor_mobile = 'Enter 7 to 15 digits (a leading + is fine).';
    const m = checkEmail(f.email); if (m) e.visitor_email = m;
    const c = Number(f.count); if (!c || c < 1 || c > 100) e.visitor_count = 'Between 1 and 100.';
    if (f.idLast4 && !/^[A-Z0-9]{4}$/i.test(f.idLast4)) e.id_proof_last4 = 'Exactly the last 4 letters or digits.';
    if (f.idLast4 && !f.idType) e.id_proof_type = 'Choose which ID it is.';
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    const body: Record<string, unknown> = { visitor_name: f.name.trim(), visitor_mobile: f.mobile, visitor_email: f.email.trim() || null, visitor_company: f.company.trim() || null, visitor_count: c, purpose: f.purpose,
      purpose_note: f.note.trim() || null, host_id: f.host ? Number(f.host) : null, badge_number: f.badge.trim() || null, id_proof_type: f.idType || null, id_proof_last4: f.idLast4 || null, vehicle_number: f.vehicle || null, notes: f.notes.trim() || null };
    const r = visit ? await svc.visitUpdate(visit.id, body, photo) : await svc.visitCreate(body, photo);
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); onSaved();
  }

  return (
    <Modal guard open={open} title={visit ? 'Edit visit' : 'Check in a visitor'} onClose={onClose} width={720}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : visit ? 'Save' : 'Check in'}</button></>}>
      <div className="stack-sm">
        {!visit && <Banner kind="info">Start with the mobile number. If the person has visited before, their details fill in by themselves. Saving checks them in right now.</Banner>}
        {known?.found && <Banner kind="success">Returning visitor: {known.visit_count} earlier visit{known.visit_count === 1 ? '' : 's'}, last on {fmtDate(known.last_visit_at)}.</Banner>}
        <div className="form-2">
          <TextField label="Mobile" required kind="phone" value={f.mobile} onChange={(v) => { set('mobile')(v); setKnown(null); }} onBlur={lookup} error={errs.visitor_mobile} maxLength={16} autoComplete="off" />
          <TextField label="Name" required kind="name" value={f.name} onChange={set('name')} error={errs.visitor_name} maxLength={150} />
          <TextField label="Company" value={f.company} onChange={set('company')} error={errs.visitor_company} maxLength={150} />
          <TextField label="Email" type="email" kind="no-space" value={f.email} onChange={set('email')} error={errs.visitor_email} />
          <SelectField label="Purpose" required value={f.purpose} onChange={set('purpose')} error={errs.purpose} allowEmpty={false} options={PURPOSES.map((p) => ({ value: p, label: PURPOSE_TEXT[p] }))} />
          <EmployeeSelect labelText="Meeting whom" value={f.host} onChange={set('host')} error={errs.host_id} placeholder="Nobody in particular" />
          <TextField label="People coming" kind="digits" value={f.count} onChange={set('count')} error={errs.visitor_count} maxLength={3} hint="Including this person." />
          <TextField label="Badge number" value={f.badge} onChange={set('badge')} error={errs.badge_number} maxLength={30} />
          <SelectField label="ID shown" value={f.idType} onChange={set('idType')} error={errs.id_proof_type} placeholder="Not checked" options={ID_TYPES.map((t) => ({ value: t, label: ID_TEXT[t] }))} />
          <TextField label="Last 4 of the ID" kind="upper-alnum" value={f.idLast4} onChange={set('idLast4')} error={errs.id_proof_last4} maxLength={4} hint="Never write the full number." />
          <TextField label="Vehicle number" kind="upper-alnum" value={f.vehicle} onChange={set('vehicle')} error={errs.vehicle_number} maxLength={20} />
          <TextField label="Purpose note" value={f.note} onChange={set('note')} error={errs.purpose_note} maxLength={255} />
        </div>
        <TextField label="Notes" multiline value={f.notes} onChange={set('notes')} error={errs.notes} />
        <div className="field"><label>Photo</label><PhotoPicker name={f.name} currentUrl={visit?.photo} file={photo} onChange={setPhoto} /></div>
      </div>
    </Modal>
  );
}
