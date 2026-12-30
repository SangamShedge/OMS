import { useEffect, useState } from 'react';
import { Modal } from '../../components/Modal';
import { DateField, SelectField, TextField } from '../../components/Field';
import { EmployeeSelect } from '../../components/EmployeePicker';
import { Banner } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { apiDate } from '../../core/format';
import { fieldErrors } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import { CONDITIONS, EDITABLE_ASSET_STATUSES } from '../../models/assets';
import type { Asset } from '../../models/assets';
import * as svc from '../../services/assets';
import * as accounts from '../../services/accounts';
import { ASSET_STATUS_TEXT, COND_TEXT } from './labels';

const condOpts = CONDITIONS.map((c) => ({ value: c, label: COND_TEXT[c] }));
const blank = { category: '', name: '', brand: '', model: '', serial: '', branch: '', purchase_date: '', cost: '', warranty: '', notes: '', status: 'AVAILABLE' };

/** Add or edit an asset (one form). While an asset is assigned its status is fixed: return it first. */
export function AssetFormDialog({ asset, open, onClose, onSaved }: { asset: Asset | null; open: boolean; onClose: () => void; onSaved: (id: number) => void }) {
  const toast = useToast();
  const cats = useApi(() => (open ? svc.categoryList() : Promise.resolve({ ok: true, status: 200, message: '', data: [], errors: {}, raw: {} })), [open]);
  const branches = useApi(() => (open ? accounts.branchList({ is_active: true }) : Promise.resolve({ ok: true, status: 200, message: '', data: [], errors: {}, raw: {} })), [open]);
  const [f, setF] = useState(blank); const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof blank) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  useEffect(() => {
    if (!open) return; setErrs({});
    setF(asset ? { category: String(asset.category?.id ?? ''), name: asset.name, brand: asset.brand ?? '', model: asset.model_number ?? '', serial: asset.serial_number ?? '', branch: String(asset.branch?.id ?? ''),
      purchase_date: asset.purchase_date ?? '', cost: asset.purchase_cost ? String(Number(asset.purchase_cost)) : '', warranty: asset.warranty_until ?? '', notes: asset.notes ?? '', status: asset.status } : blank);
  }, [open, asset]);
  const assigned = asset?.status === 'ASSIGNED';

  async function save() {
    const e: FieldErrors = {};
    if (!f.category) e.category_id = 'Choose a category.';
    if (!f.name.trim()) e.name = 'Give the asset a name.';
    if (f.purchase_date && f.warranty && f.warranty < f.purchase_date) e.warranty_until = 'Warranty cannot end before the purchase date.';
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    const body: Record<string, unknown> = { category_id: Number(f.category), name: f.name.trim(), brand: f.brand.trim(), model_number: f.model.trim(), serial_number: f.serial.trim(), branch_id: f.branch ? Number(f.branch) : null,
      purchase_date: f.purchase_date || null, purchase_cost: f.cost || null, warranty_until: f.warranty || null, notes: f.notes.trim(), ...(assigned ? {} : { status: f.status }) };
    const r = asset ? await svc.assetUpdate(asset.id, body) : await svc.assetCreate(body);
    setBusy(false);
    if (!r.ok || !r.data) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); onSaved(r.data.asset.id);
  }

  return (
    <Modal guard open={open} title={asset ? 'Edit asset' : 'Add asset'} onClose={onClose} width={680}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <div className="stack-sm">
        {(cats.data?.length ?? 0) === 0 && !cats.loading && <Banner kind="warn">Add an asset category first (Assets → Categories).</Banner>}
        <div className="form-2">
          <SelectField label="Category" required value={f.category} onChange={set('category')} error={errs.category_id} placeholder="Choose…" options={(cats.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))} />
          <TextField label="Name" required value={f.name} onChange={set('name')} error={errs.name} maxLength={150} placeholder="e.g. Dell Latitude 5440" />
          <TextField label="Brand" value={f.brand} onChange={set('brand')} error={errs.brand} maxLength={100} />
          <TextField label="Model number" value={f.model} onChange={set('model')} error={errs.model_number} maxLength={100} />
          <TextField label="Serial number" value={f.serial} onChange={set('serial')} error={errs.serial_number} maxLength={100} hint="Must be different for every asset." />
          {(branches.data?.length ?? 0) > 0 && <SelectField label="Branch" value={f.branch} onChange={set('branch')} error={errs.branch_id} placeholder="Not set" options={(branches.data ?? []).map((b) => ({ value: String(b.id), label: b.name }))} />}
          <DateField label="Purchase date" value={f.purchase_date} onChange={set('purchase_date')} error={errs.purchase_date} max={apiDate(new Date())} />
          <TextField label="Purchase cost (₹)" kind="decimal" maxLength={12} value={f.cost} onChange={set('cost')} error={errs.purchase_cost} />
          <DateField label="Warranty until" value={f.warranty} onChange={set('warranty')} error={errs.warranty_until} min={f.purchase_date || undefined} />
          <SelectField label="Status" allowEmpty={false} value={assigned ? 'ASSIGNED' : f.status} onChange={set('status')} disabled={assigned} error={errs.status}
            options={(assigned ? ['ASSIGNED'] : EDITABLE_ASSET_STATUSES).map((s) => ({ value: s, label: ASSET_STATUS_TEXT[s as keyof typeof ASSET_STATUS_TEXT] }))}
            hint={assigned ? 'Return the asset first to change its status.' : 'Use Retired for a proper disposal. Remove is only for wrong entries.'} />
        </div>
        <TextField label="Notes" multiline rows={2} value={f.notes} onChange={set('notes')} error={errs.notes} />
      </div>
    </Modal>
  );
}

/** Give an available asset to an employee. */
export function AssignDialog({ asset, onClose, onDone }: { asset: Asset | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [emp, setEmp] = useState(''); const [day, setDay] = useState(apiDate(new Date())); const [cond, setCond] = useState('GOOD'); const [note, setNote] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  useEffect(() => { if (asset) { setEmp(''); setDay(apiDate(new Date())); setCond(asset.status === 'AVAILABLE' ? 'GOOD' : 'GOOD'); setNote(''); setErrs({}); } }, [asset]);
  async function go() {
    if (!asset) return;
    if (!emp) { setErrs({ employee_id: 'Choose who gets it.' }); return; }
    setBusy(true);
    const r = await svc.assetAssign({ asset_id: asset.id, employee_id: Number(emp), assigned_on: day || undefined, condition: cond, note: note.trim() || undefined });
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); onDone();
  }
  return (
    <Modal open={!!asset} title={asset ? `Give “${asset.name}” to an employee` : ''} onClose={onClose} width={500}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={go}>{busy ? 'Saving…' : 'Assign'}</button></>}>
      <div className="stack-sm">
        <EmployeeSelect labelText="Employee" required value={emp} onChange={(v) => { setEmp(v); setErrs({}); }} error={errs.employee_id} />
        <div className="form-2">
          <DateField label="Given on" value={day} onChange={setDay} error={errs.assigned_on} max={apiDate(new Date())} />
          <SelectField label="Condition now" allowEmpty={false} value={cond} onChange={setCond} options={condOpts} error={errs.condition} />
        </div>
        <TextField label="Note" value={note} onChange={setNote} error={errs.note} placeholder="e.g. With charger and bag" />
        <div className="small muted">The employee is notified.</div>
      </div>
    </Modal>
  );
}

/** Take an assigned asset back and say where it goes next. */
export function ReturnDialog({ asset, onClose, onDone }: { asset: Asset | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [day, setDay] = useState(apiDate(new Date())); const [cond, setCond] = useState('GOOD'); const [note, setNote] = useState(''); const [after, setAfter] = useState('AVAILABLE');
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  useEffect(() => { if (asset) { setDay(apiDate(new Date())); setCond('GOOD'); setNote(''); setAfter('AVAILABLE'); setErrs({}); } }, [asset]);
  async function go() {
    if (!asset) return;
    setBusy(true);
    const r = await svc.assetReturn({ asset_id: asset.id, returned_on: day || undefined, condition: cond, note: note.trim() || undefined, status_after: after });
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); onDone();
  }
  return (
    <Modal open={!!asset} title={asset ? `Take back “${asset.name}”` : ''} onClose={onClose} width={500}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={go}>{busy ? 'Saving…' : 'Mark as returned'}</button></>}>
      <div className="stack-sm">
        {asset?.current_holder && <div>Currently with <b>{asset.current_holder.full_name}</b> ({asset.current_holder.employee_code}).</div>}
        <div className="form-2">
          <DateField label="Returned on" value={day} onChange={setDay} error={errs.returned_on} max={apiDate(new Date())} />
          <SelectField label="Condition now" allowEmpty={false} value={cond} onChange={setCond} options={condOpts} error={errs.condition} />
        </div>
        <SelectField label="After this, the asset is" allowEmpty={false} value={after} onChange={setAfter} error={errs.status_after}
          options={EDITABLE_ASSET_STATUSES.map((s) => ({ value: s, label: ASSET_STATUS_TEXT[s] }))} hint="Available means it can be given to somebody else." />
        <TextField label="Note" value={note} onChange={setNote} error={errs.note} placeholder="e.g. Screen scratched" />
      </div>
    </Modal>
  );
}
