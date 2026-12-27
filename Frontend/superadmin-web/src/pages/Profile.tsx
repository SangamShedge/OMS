import { useEffect, useState } from 'react';
import { Building2, CircleAlert, KeyRound, LogOut, MonitorSmartphone, Save, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../core/auth';
import { fmtDate, fullName } from '../core/format';
import { useLoad } from '../core/useLoad';
import { clearTokens } from '../core/http';
import { useToast } from '../components/toast';
import { Badge, Card, Confirm, Field, PageHead, PhotoPick, Spinner } from '../components/ui';
import * as api from '../services/api';
import { UnsavedBar } from '../core/unsaved';
import { checkAll, rules as R } from '../core/validate';

export default function ProfilePage({ embedded = false }: { embedded?: boolean }) {
  const { profile, refreshProfile } = useAuth();
  const toast = useToast();
  const orgs = useLoad(api.myOrganizations);
  const [f, setF] = useState({ first_name: '', last_name: '', email: '', mobile: '' });
  const [photo, setPhoto] = useState<File | null>(null);
  const [removePic, setRemovePic] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile) setF({ first_name: profile.first_name, last_name: profile.last_name, email: profile.email, mobile: profile.mobile });
  }, [profile]);
  if (!profile) return null;

  const save = async () => {
    const bad = checkAll({ first_name: [f.first_name, R.required], email: [f.email, R.required, R.email], mobile: [f.mobile, R.required, R.mobile] });
    if (Object.keys(bad).length) { setErrors(bad); return; }
    setBusy(true); setErrors({});
    const body: Record<string, unknown> = {};
    (Object.keys(f) as (keyof typeof f)[]).forEach((k) => { if (f[k] !== profile[k]) body[k] = f[k]; });
    if (removePic && !photo) body.remove_profile_photo = true;
    const r = await api.myProfileUpdate(body, photo);
    setBusy(false);
    if (!r.ok) { setErrors(r.errors); toast(false, r.message); return; }
    toast(true, r.message || 'Profile saved.');
    setPhoto(null); setRemovePic(false); refreshProfile();
  };
  const e = (k: string) => errors[k]?.[0];
  const dirty = photo || removePic || (Object.keys(f) as (keyof typeof f)[]).some((k) => f[k] !== profile[k]);

  return (
    <>
      {!embedded && <PageHead icon={<UserRound />} title="My Profile" />}
      <div className="split">
        <div className="stack">
          <Card title="Details" icon={<UserRound />} foot={<button className="btn primary" disabled={!dirty || busy} onClick={save}>{busy ? <Spinner /> : <Save />}Save</button>}>
            <div className="form-grid">
              <div className="full"><PhotoPick name={fullName(profile)} current={profile.profile_photo} file={photo} onFile={setPhoto} removed={removePic} onRemovedChange={setRemovePic} /></div>
              <Field label="First Name" error={e('first_name')}><input className="input" value={f.first_name} onChange={(ev) => setF({ ...f, first_name: ev.target.value })} /></Field>
              <Field label="Last Name" error={e('last_name')}><input className="input" value={f.last_name} onChange={(ev) => setF({ ...f, last_name: ev.target.value })} /></Field>
              <Field label="Email" error={e('email')}><input className="input" type="email" value={f.email} onChange={(ev) => setF({ ...f, email: ev.target.value })} /></Field>
              <Field label="Mobile" error={e('mobile')}><input className="input" value={f.mobile} onChange={(ev) => setF({ ...f, mobile: ev.target.value })} /></Field>
              <Field label="Username"><input className="input" readOnly value={profile.username} /></Field>
              <Field label="Member Since"><input className="input" readOnly value={fmtDate(profile.date_joined)} /></Field>
            </div>
          </Card>
        </div>
        <div className="stack">
          <Card title="Access" icon={<ShieldCheck />}>
            <div className="row wrap gap-s">
              <Badge tone="violet" icon={<ShieldCheck />}>Super Admin</Badge>
              {profile.role_details && <Badge tone="grey">{profile.role_details.name}</Badge>}
            </div>
          </Card>
          <Card title="My Organizations" icon={<Building2 />}>
            {!orgs.data?.length ? <span className="muted">None</span> : (
              <ul className="list-plain">{orgs.data.map((o) => <li key={o.id}><Building2 size={15} className="muted" />{o.organization_name}</li>)}</ul>
            )}
          </Card>
        </div>
      </div>
      <UnsavedBar dirty={!!dirty} busy={busy} onSave={() => void save()} onDiscard={() => { setF({ first_name: profile.first_name, last_name: profile.last_name, email: profile.email, mobile: profile.mobile }); setPhoto(null); setRemovePic(false); setErrors({}); }} />
    </>
  );
}

/** Change my password (moved to My Account → Security). */
export function PasswordCard() {
  const toast = useToast();
  const [pw, setPw] = useState({ old: '', next: '', confirm: '' });
  const [pwErr, setPwErr] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const changePw = async () => {
    if (!pw.old || !pw.next) { setPwErr('Enter your current and new password.'); return; }
    if (pw.next !== pw.confirm) { setPwErr('New passwords do not match.'); return; }
    if (pw.next === pw.old) { setPwErr('The new password must be different.'); return; }
    setPwBusy(true); setPwErr('');
    const r = await api.changePassword(pw.old, pw.next, pw.confirm);
    setPwBusy(false);
    if (!r.ok) { setPwErr(Object.values(r.errors)[0]?.[0] || r.message); return; }
    toast(true, r.message || 'Password changed.');
    setPw({ old: '', next: '', confirm: '' });
  };
  return (
          <Card title="Change Password" icon={<KeyRound />} foot={<button className="btn primary" disabled={pwBusy || !pw.old || !pw.next} onClick={changePw}>{pwBusy ? <Spinner /> : <KeyRound />}Change Password</button>}>
            {pwErr && <div className="alert bad mb"><CircleAlert />{pwErr}</div>}
            <div className="stack" style={{ gap: 12 }}>
              <Field label="Current Password"><input className="input" type="password" autoComplete="current-password" value={pw.old} onChange={(ev) => setPw({ ...pw, old: ev.target.value })} /></Field>
              <Field label="New Password"><input className="input" type="password" autoComplete="new-password" value={pw.next} onChange={(ev) => setPw({ ...pw, next: ev.target.value })} /></Field>
              <Field label="Confirm Password"><input className="input" type="password" autoComplete="new-password" value={pw.confirm} onChange={(ev) => setPw({ ...pw, confirm: ev.target.value })} /></Field>
            </div>
          </Card>
  );
}

/** Sign out of every device. */
export function SessionsCard() {
  const toast = useToast();
  const [all, setAll] = useState(false);
  const [allBusy, setAllBusy] = useState(false);
  const signOutAll = async () => {
    setAllBusy(true);
    const r = await api.logoutAll();
    setAllBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Signed out everywhere.' : 'Failed.'));
    if (r.ok) { clearTokens(); window.location.assign('/login'); }
  };
  return (
    <>
      <Card title="Sessions" icon={<MonitorSmartphone />}>
        <div className="cell-sub mb-s">Lost a device or used a shared computer? End every session of this account.</div>
        <button className="btn w-full" onClick={() => setAll(true)}><LogOut />Sign Out Of All Devices</button>
      </Card>
      <Confirm open={all} onClose={() => setAll(false)} onConfirm={signOutAll} busy={allBusy} icon={<LogOut />} title="Sign Out Everywhere" confirmLabel="Sign Out"
        text="Ends every session of this account, including this one." />
    </>
  );
}
