import { useEffect, useState } from 'react';
import { CircleAlert, Lock, Save } from 'lucide-react';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Card, Field, Loading, PageHead, Spinner, Switch } from '../components/ui';
import { GoogleMark } from '../components/GoogleButton';
import * as api from '../services/api';
import { UnsavedBar, isChanged } from '../core/unsaved';
import { checkAll, rules as R } from '../core/validate';
import type { SuSecurity } from '../services/api';

const BLANK: SuSecurity = {
  superadmin_2fa: false, superadmin_trust_device_days: 7, force_admin_2fa: false, lockout_attempts: 5, lockout_minutes: 15,
  password_min_length: 8, google_login_enabled: true, google_signup_enabled: true, superadmin_reset_app_code: false,
};

export default function SecuritySettings() {
  const toast = useToast();
  const s = useLoad(() => api.suSecurity());
  const [f, setF] = useState<SuSecurity>(BLANK);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  useEffect(() => { if (s.data) setF({ ...BLANK, ...s.data }); }, [s.data]);
  const set = <K extends keyof SuSecurity>(k: K, v: SuSecurity[K]) => setF((p) => ({ ...p, [k]: v }));
  const num = (k: keyof SuSecurity) => (
    <input className={`input ${errors[k] ? 'err' : ''}`} type="number" value={String(f[k] ?? '')} onChange={(e) => set(k, e.target.value as never)} />
  );

  const save = async () => {
    const bad = checkAll({
      superadmin_trust_device_days: [f.superadmin_trust_device_days, R.num(0, 90, true)], lockout_attempts: [f.lockout_attempts, R.num(0, 20, true)],
      lockout_minutes: [f.lockout_minutes, R.num(1, 1440, true)], password_min_length: [f.password_min_length, R.num(6, 64, true)],
    });
    if (Object.keys(bad).length) { setErrors(bad); return; }
    setBusy(true); setErrors({});
    const r = await api.suSecurity({
      superadmin_2fa: f.superadmin_2fa,
      superadmin_trust_device_days: Number(f.superadmin_trust_device_days) || 0,
      force_admin_2fa: f.force_admin_2fa,
      lockout_attempts: Number(f.lockout_attempts) || 0,
      lockout_minutes: Number(f.lockout_minutes) || 0,
      password_min_length: Number(f.password_min_length) || 8,
      google_login_enabled: f.google_login_enabled,
      google_signup_enabled: f.google_signup_enabled,
      superadmin_reset_app_code: !!f.superadmin_reset_app_code,
    });
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Security settings saved.' : 'Failed.'));
    if (r.ok && r.data) s.setData(r.data); else setErrors(r.errors);
  };

  const dirty = !!s.data && isChanged(f, { ...BLANK, ...s.data });
  if (s.loading && !s.data) return <Loading />;
  if (s.error && !s.data) return <div className="alert bad">{s.error}</div>;
  const google = s.data?.google_configured !== false;
  const e = (k: string) => errors[k]?.[0];
  return (
    <>
      <PageHead icon={<Lock />} title="Sign-In Security" sub="Sign-in rules for super admins and every company."
        actions={<button className="btn primary" disabled={busy} onClick={() => void save()}>{busy ? <Spinner /> : <Save />}Save</button>} />
      {(s.data?.warnings ?? []).map((w) => <div key={w} className="alert warn mb"><CircleAlert />{w}</div>)}
      <div className="split">
        <div className="stack">
          <Card title="2-Step Sign-In" icon={<Lock />}>
            <div className="stack" style={{ gap: 14 }}>
              <Switch checked={f.superadmin_2fa} onChange={(v) => set('superadmin_2fa', v)} label="Super admins must use 2-step sign-in" />
              <Switch checked={f.force_admin_2fa} onChange={(v) => set('force_admin_2fa', v)} label="Every company's admins must use 2-step sign-in" />
              <div>
                <Switch checked={!!f.superadmin_reset_app_code} onChange={(v) => set('superadmin_reset_app_code', v)} label="Ask the security code on forgot password (super admins)" />
                <div className="cell-sub" style={{ marginTop: 4 }}>Off: email code only. On: after the email code, super admins who sign in with an authenticator app also enter its code. Companies set this for their own people in the admin website.</div>
              </div>
              <Field label="Trust A Device For (Days)" hint="0 asks for a code every time. Up to 90." error={e('superadmin_trust_device_days')}>{num('superadmin_trust_device_days')}</Field>
            </div>
          </Card>
          <Card title="Lockout And Passwords" icon={<Lock />}>
            <div className="form-grid g3">
              <Field label="Wrong Attempts Before Lock" hint="0 turns it off." error={e('lockout_attempts')}>{num('lockout_attempts')}</Field>
              <Field label="Lock For (Minutes)" error={e('lockout_minutes')}>{num('lockout_minutes')}</Field>
              <Field label="Minimum Password Length" hint="Also used for sign-up." error={e('password_min_length')}>{num('password_min_length')}</Field>
            </div>
          </Card>
        </div>
        <Card title="Google" icon={<GoogleMark />}>
          <div className="stack" style={{ gap: 14 }}>
            {!google && <div className="alert warn"><CircleAlert />Not set up on the server: GOOGLE_CLIENT_IDS is empty in the server .env.</div>}
            <Switch checked={f.google_login_enabled} disabled={!google} onChange={(v) => set('google_login_enabled', v)} label="Continue with Google (sign-in)" />
            <Switch checked={f.google_signup_enabled} disabled={!google} onChange={(v) => set('google_signup_enabled', v)} label="Sign up with Google (new companies)" />
            <div className="cell-sub">Google sign-in only works for an existing login with the same email.</div>
          </div>
        </Card>
      </div>
      <UnsavedBar dirty={dirty} busy={busy} onSave={() => void save()} onDiscard={() => { if (s.data) setF({ ...BLANK, ...s.data }); setErrors({}); }} />
    </>
  );
}
