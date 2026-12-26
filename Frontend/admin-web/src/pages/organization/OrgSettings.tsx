import { CompanyStatusCard } from './CompanyStatus';
import { useEffect, useState } from 'react';
import { useLeaveGuard } from '../../components/SaveBar';
import { FileBadge, Info, MapPin, Pencil, Phone, Save, X } from 'lucide-react';
import { PageHeader, Card } from '../../components/Page';
import { DetailHero, InfoSection } from '../../components/Detail';
import { Async } from '../../components/EmptyState';
import { TextField } from '../../components/Field';
import { PhotoPicker } from '../../components/FileUpload';
import { LocationPicker } from '../../components/LocationPicker';
import { GeoFields } from '../../components/GeoFields';
import { Avatar } from '../../components/Avatar';
import { ToneBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { fieldErrors } from '../../core/helpers';
import { orDash } from '../../core/format';
import { checkEmail, checkGst, checkLatLng, checkName, checkPan, checkPhone, checkPincode, checkRequired, checkUrl, compact, round6 } from '../../core/validate';
import type { FieldErrors } from '../../models/common';
import type { Organization } from '../../models/accounts';
import type { LocationValue } from '../../models/location';
import * as accounts from '../../services/accounts';
import './organization.css';

type Form = Record<string, string>;
const TEXT_KEYS = ['organization_name', 'legal_name', 'business_type', 'industry', 'description', 'registration_number', 'gst_number', 'pan_number', 'cin_number', 'email', 'phone_number', 'alternate_phone_number', 'website', 'address_line_1', 'address_line_2', 'city', 'pincode', 'country', 'latitude', 'longitude'] as const;
const toForm = (o: Organization): Form => Object.fromEntries(TEXT_KEYS.map((k) => [k, (o[k] as string | null) ?? '']));

function validate(f: Form): FieldErrors {
  return compact({
    organization_name: checkRequired(f.organization_name, 'Organization name'),
    email: checkEmail(f.email),
    phone_number: checkPhone(f.phone_number, 'Phone'),
    alternate_phone_number: checkPhone(f.alternate_phone_number, 'Alternate phone'),
    gst_number: checkGst(f.gst_number),
    pan_number: checkPan(f.pan_number),
    website: checkUrl(f.website),
    pincode: checkPincode(f.pincode),
    city: checkName(f.city, 'City'),
    ...checkLatLng(f.latitude, f.longitude),
  });
}

/** Details are shown read-only. The owner presses Edit to change them. State/district are TEXT names. */
export default function OrgSettings() {
  const { org, profile, refresh } = useAuth();
  const toast = useToast();
  const owner = !!profile?.is_org_owner;
  const [editing, setEditing] = useState(false);
  const [f, setF] = useState<Form>({});
  const [loc, setLoc] = useState<LocationValue | null>(null);
  const [logo, setLogo] = useState<File | null>(null);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (org && !editing) setF(toForm(org)); }, [org, editing]);
  // queued: warn before leaving with unsaved company details
  const dirty = editing && !!org && (!!logo || TEXT_KEYS.some((k) => (f[k] ?? '') !== (toForm(org)[k] ?? '')));
  useLeaveGuard(dirty, 'You changed the company details but have not saved them. If you leave now, those changes are lost.');
  const set = (k: string) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const T = (k: string, label: string, x: { required?: boolean; kind?: 'name' | 'digits' | 'upper-alnum' | 'no-space' | 'phone'; maxLength?: number; multiline?: boolean; type?: string } = {}) =>
    <TextField label={label} value={f[k] ?? ''} onChange={set(k)} error={errs[k]} {...x} />;

  function cancel() { setEditing(false); setErrs({}); setLogo(null); setLoc(null); if (org) setF(toForm(org)); }

  async function save() {
    if (!org) return;
    const e = validate(f);
    setErrs(e);
    if (Object.keys(e).length) { toast.err('Please fix the highlighted fields.'); return; }
    const orig = toForm(org);
    const changed: Record<string, unknown> = {};
    TEXT_KEYS.forEach((k) => { if ((f[k] ?? '') !== (orig[k] ?? '')) changed[k] = f[k] === '' && (k === 'latitude' || k === 'longitude') ? '' : f[k]; });
    (['latitude', 'longitude'] as const).forEach((k) => { if (typeof changed[k] === 'string' && changed[k] !== '') changed[k] = String(round6(Number(changed[k]))); });
    if (loc) {
      if ((loc.stateName ?? '') !== (org.state ?? '')) changed.state = loc.stateName ?? '';
      if ((loc.districtName ?? '') !== (org.district ?? '')) changed.district = loc.districtName ?? '';
    }
    if (Object.keys(changed).length === 0 && !logo) { setEditing(false); return; }
    setBusy(true);
    const r = await accounts.organizationUpdate(org.id, changed, logo);
    setBusy(false);
    toast.result(r);
    if (!r.ok) { setErrs(fieldErrors(r)); return; }
    await refresh();
    cancel();
  }

  const view = org && (
    <div className="detail-layout">
      <DetailHero media={<Avatar name={org.organization_name} src={org.logo} size={72} square zoom />} title={org.organization_name} subtitle={org.legal_name || undefined}
        tags={<>{org.organization_code && <span className="tag-code">{org.organization_code}</span>}
          {org.business_type && <ToneBadge tone="neutral">{org.business_type}</ToneBadge>}
          {org.industry && <ToneBadge tone="neutral">{org.industry}</ToneBadge>}</>}
        facts={[['Email', orDash(org.email)], ['Phone', orDash(org.phone_number)], ['City', orDash(org.city)], ['GST', orDash(org.gst_number)]]} />
      {org.description && <InfoSection icon={<Info size={16} />} title="About"><p>{org.description}</p></InfoSection>}
      <div className="info-cols">
        <InfoSection icon={<FileBadge size={16} />} title="Registration" rows={[['Registration no.', orDash(org.registration_number)], ['GST', orDash(org.gst_number)], ['PAN', orDash(org.pan_number)], ['CIN', orDash(org.cin_number)]]} />
        <InfoSection icon={<Phone size={16} />} title="Contact" rows={[['Email', orDash(org.email)], ['Phone', orDash(org.phone_number)], ['Alternate phone', orDash(org.alternate_phone_number)], ['Website', orDash(org.website)]]} />
      </div>
      <InfoSection icon={<MapPin size={16} />} title="Address and location" rows={[['Address', orDash([org.address_line_1, org.address_line_2, org.city, org.district, org.state, org.pincode, org.country].filter(Boolean).join(', ')), true], ['Latitude, longitude', org.latitude && org.longitude ? `${org.latitude}, ${org.longitude}` : '—']]}>
        {org.latitude && org.longitude && <div style={{ marginTop: 14 }}><GeoFields latitude={org.latitude} longitude={org.longitude} onChange={() => undefined} disabled height={240} /></div>}
      </InfoSection>
    </div>
  );

  const edit = org && (
    <div className="stack">
      <Card><div className="stack">
        <PhotoPicker name={f.organization_name} currentUrl={org.logo} file={logo} onChange={setLogo} square size={84} />
        <div className="two-col">{T('organization_name', 'Organization name', { required: true })}{T('legal_name', 'Legal name')}</div>
        <div className="two-col">{T('business_type', 'Business type')}{T('industry', 'Industry')}</div>
        {T('description', 'Description', { multiline: true })}
      </div></Card>
      <Card><div className="stack">
        <div className="section-title">Registration</div>
        <div className="three-col">{T('registration_number', 'Registration number')}{T('gst_number', 'GST number', { kind: 'upper-alnum', maxLength: 15 })}{T('pan_number', 'PAN', { kind: 'upper-alnum', maxLength: 10 })}</div>
        {T('cin_number', 'CIN', { kind: 'upper-alnum', maxLength: 21 })}
        <div className="section-title">Contact</div>
        <div className="three-col">{T('email', 'Email', { kind: 'no-space', type: 'email' })}{T('phone_number', 'Phone', { kind: 'phone', maxLength: 16 })}{T('alternate_phone_number', 'Alternate phone', { kind: 'phone', maxLength: 16 })}</div>
        {T('website', 'Website', { kind: 'no-space' })}
      </div></Card>
      <Card><div className="stack">
        <div className="section-title">Address</div>
        <div className="two-col">{T('address_line_1', 'Address line 1')}{T('address_line_2', 'Address line 2')}</div>
        <div className="three-col">
          <LocationPicker levels={2} initialState={org.state} initialDistrict={org.district} onChange={setLoc} errors={{ state: errs.state, district: errs.district }}
            pincode={{ value: f.pincode ?? '', onChange: (v) => setF((p) => ({ ...p, pincode: v })), error: errs.pincode }} allowTyping
            onPincodeInfo={(info) => { const town = info.cities?.[0]; if (town) setF((p) => (p.city?.trim() ? p : { ...p, city: town })); }} />
        </div>
        <div className="two-col">{T('city', 'City', { kind: 'name' })}{T('country', 'Country', { kind: 'name' })}</div>
        <div className="section-title">Office location for attendance</div>
        <span className="hint small muted">Used for attendance when an employee has no branch, or the branch has no location of its own.</span>
        <GeoFields latitude={f.latitude ?? ''} longitude={f.longitude ?? ''} onChange={(la, lo) => setF((p) => ({ ...p, latitude: la, longitude: lo }))} errors={errs} />
      </div></Card>
    </div>
  );

  return (
    <div className="org-page">
      <PageHeader title="Company details" subtitle={owner ? 'Your company’s details. Only you, the owner, can change them.' : 'Your company’s details, for reference.'}
        actions={owner ? (editing ? <>
          <button className="btn" onClick={cancel} disabled={busy}><X size={16} /> Cancel</button>
          <button className="btn btn-primary" disabled={busy} onClick={save}><Save size={16} /> {busy ? 'Saving…' : 'Save changes'}</button>
        </> : <button className="btn btn-primary" onClick={() => setEditing(true)}><Pencil size={16} /> Edit details</button>) : undefined} />
      <Async loading={false} error={org ? null : 'Organization details are unavailable.'} hasData={!!org}>
        {editing ? edit : view}
      </Async>
      {owner && !editing && <div id="status" style={{ marginTop: 12 }}><CompanyStatusCard /></div>}
    </div>
  );
}
