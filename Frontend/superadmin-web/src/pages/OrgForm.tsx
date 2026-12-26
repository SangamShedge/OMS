import { useState } from 'react';
import type { InputHTMLAttributes } from 'react';
import { Building2, CircleAlert } from 'lucide-react';
import { useToast } from '../components/toast';
import { Field, Modal, PhotoPick, Spinner } from '../components/ui';
import PincodeInput from '../components/PincodeInput';
import * as api from '../services/api';
import { checkAll, rules as R } from '../core/validate';
import { LettersInput } from './OrgAdmin';
import type { Organization, PincodeLookup } from '../services/models';

const EMPTY = {
  code_letters: '',
  organization_name: '', legal_name: '', business_type: '', industry: '', description: '',
  registration_number: '', gst_number: '', pan_number: '', cin_number: '',
  email: '', phone_number: '', alternate_phone_number: '', website: '',
  pincode: '', address_line_1: '', address_line_2: '', city: '', district: '', state: '', country: 'India', latitude: '', longitude: '',
};
type F = typeof EMPTY;
const BUSINESS_TYPES = ['Private Limited', 'Public Limited', 'LLP', 'Partnership', 'Proprietorship', 'One Person Company', 'Trust / NGO', 'Government'];

/** Create an organization (owner is assigned afterwards). */
export default function OrgForm({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: (o: Organization) => void }) {
  const toast = useToast();
  const [f, setF] = useState<F>(EMPTY);
  const [logo, setLogo] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [cities, setCities] = useState<string[]>([]);
  const set = (k: keyof F, v: string) => setF((s) => ({ ...s, [k]: v }));

  const onPin = (r: PincodeLookup) => {
    setCities([...(r.cities ?? []), ...(r.talukas ?? []), ...(r.localities ?? [])].filter((v, i, a) => v && a.indexOf(v) === i));
    setF((s) => ({
      ...s,
      state: r.state || s.state,
      district: r.district || s.district,
      city: s.city || r.cities?.[0] || r.talukas?.[0] || '',
      latitude: s.latitude || (r.latitude != null ? String(r.latitude) : ''),
      longitude: s.longitude || (r.longitude != null ? String(r.longitude) : ''),
    }));
  };

  const close = () => { setF(EMPTY); setLogo(null); setErrors({}); setMsg(''); onClose(); };
  const save = async () => {
    const bad = checkAll({
      organization_name: [f.organization_name, R.required, R.maxLen(255)],
      email: [f.email, R.email], website: [f.website, R.url],
      phone_number: [f.phone_number, R.phone], alternate_phone_number: [f.alternate_phone_number, R.phone],
      gst_number: [f.gst_number, R.gstin], pan_number: [f.pan_number, R.pan], pincode: [f.pincode, R.pincode],
      latitude: [f.latitude, R.num(-90, 90)], longitude: [f.longitude, R.num(-180, 180)],
    });
    if (Object.keys(bad).length) { setErrors(bad); return; }
    setBusy(true); setMsg(''); setErrors({});
    const body: Record<string, unknown> = {};
    (Object.keys(f) as (keyof F)[]).forEach((k) => { const v = f[k].trim(); if (v) body[k] = k === 'gst_number' || k === 'pan_number' || k === 'cin_number' ? v.toUpperCase() : v; });
    const r = await api.orgCreate(body, logo);
    setBusy(false);
    if (!r.ok || !r.data) { setMsg(r.message); setErrors(r.errors); return; }
    toast(true, 'Organization created.');
    onSaved(r.data);
    close();
  };

  const e = (k: string) => errors[k]?.[0];
  const inp = (k: keyof F, props: InputHTMLAttributes<HTMLInputElement> = {}) =>
    <input className={`input ${e(k) ? 'err' : ''}`} value={f[k]} onChange={(ev) => set(k, ev.target.value)} {...props} />;

  return (
    <Modal open={open} onClose={close} wide title="New Organization" icon={<Building2 />}
      footer={<><button className="btn" onClick={close}>Cancel</button><button className="btn primary" disabled={busy} onClick={save}>{busy && <Spinner />}Create Organization</button></>}>
      {msg && <div className="alert bad mb"><CircleAlert />{msg}</div>}
      <div className="form-grid">
        <div className="full"><PhotoPick name={f.organization_name || 'Org'} file={logo} onFile={setLogo} square /></div>
        <div className="section-title">Company</div>
        <Field label="Organization Name" required error={e('organization_name')}>{inp('organization_name', { autoFocus: true })}</Field>
        <Field label="Legal Name" error={e('legal_name')}>{inp('legal_name')}</Field>
        <Field label="Business Type" error={e('business_type')}>
          <input className="input" list="biz-types" value={f.business_type} onChange={(ev) => set('business_type', ev.target.value)} />
          <datalist id="biz-types">{BUSINESS_TYPES.map((b) => <option key={b} value={b} />)}</datalist>
        </Field>
        <Field label="Industry" error={e('industry')}>{inp('industry')}</Field>
        <LettersInput value={f.code_letters} onChange={(v) => set('code_letters', v)} name={f.organization_name} error={e('code_letters')} />
        <Field label="Description" full error={e('description')}>
          <textarea className="textarea" rows={2} value={f.description} onChange={(ev) => set('description', ev.target.value)} />
        </Field>

        <div className="section-title">Registration</div>
        <Field label="GST Number" error={e('gst_number')}>{inp('gst_number', { maxLength: 15, style: { textTransform: 'uppercase' } })}</Field>
        <Field label="PAN Number" error={e('pan_number')}>{inp('pan_number', { maxLength: 10, style: { textTransform: 'uppercase' } })}</Field>
        <Field label="CIN Number" error={e('cin_number')}>{inp('cin_number', { maxLength: 21, style: { textTransform: 'uppercase' } })}</Field>
        <Field label="Registration Number" error={e('registration_number')}>{inp('registration_number')}</Field>

        <div className="section-title">Contact</div>
        <Field label="Email" error={e('email')}>{inp('email', { type: 'email' })}</Field>
        <Field label="Website" error={e('website')}>{inp('website', { placeholder: 'https://' })}</Field>
        <Field label="Phone" error={e('phone_number')}>{inp('phone_number', { inputMode: 'tel' })}</Field>
        <Field label="Alternate Phone" error={e('alternate_phone_number')}>{inp('alternate_phone_number', { inputMode: 'tel' })}</Field>

        <div className="section-title">Address</div>
        <Field label="Pincode" error={e('pincode')}>
          <PincodeInput value={f.pincode} onChange={(v) => set('pincode', v)} onFound={onPin} error={!!e('pincode')} />
        </Field>
        <Field label="City" error={e('city')}>
          <input className="input" list="org-cities" value={f.city} onChange={(ev) => set('city', ev.target.value)} />
          <datalist id="org-cities">{cities.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field label="Address Line 1" full error={e('address_line_1')}>{inp('address_line_1')}</Field>
        <Field label="Address Line 2" full error={e('address_line_2')}>{inp('address_line_2')}</Field>
        <Field label="District" error={e('district')}>{inp('district')}</Field>
        <Field label="State" error={e('state')}>{inp('state')}</Field>
        <Field label="Country" error={e('country')}>{inp('country')}</Field>
        <div className="form-grid" style={{ gap: 10 }}>
          <Field label="Latitude" error={e('latitude')}>{inp('latitude', { inputMode: 'decimal' })}</Field>
          <Field label="Longitude" error={e('longitude')}>{inp('longitude', { inputMode: 'decimal' })}</Field>
        </div>
      </div>
    </Modal>
  );
}
