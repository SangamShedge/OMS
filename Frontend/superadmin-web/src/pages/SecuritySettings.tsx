import { useEffect, useState } from 'react';
import { Building2, CircleAlert, KeyRound, Lock, Save, ShieldCheck, UserRound, Users } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Card, Field, Loading, PageHead, Spinner, Switch, Tabs } from '../components/ui';
import { GoogleMark } from '../components/GoogleButton';
import * as api from '../services/api';
import { UnsavedBar, isChanged } from '../core/unsaved';
import { checkAll, rules as R } from '../core/validate';
import type { SuSecurity } from '../services/api';

const BLANK: SuSecurity = {
  superadmin_2fa: false, superadmin_trust_device_days: 7, force_admin_2fa: false, lockout_attempts: 5, lockout_minutes: 15,
  password_min_length: 8, google_login_enabled: true, google_signup_enabled: true, superadmin_reset_app_code: false,
};

type Tab = 'super-admins' | 'companies' | 'passwords' | 'google';
const TABS: Tab[] = ['super-admins', 'companies', 'passwords', 'google'];

function AppliesTo({ children }: { children: React.ReactNode }) {
  return <div className="applies-to"><Users size={14} /><span>Applies to: <b>{children}</b></span></div>;
}

export default function SecuritySettings() {
  const { tab: raw } = useParams();
  const nav = useNavigate();
  const tab: Tab = TABS.includes(raw as Tab) ? (raw as Tab) : 'super-admins';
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
    if (Object.keys(bad).length) { setErrors(bad); nav(`/security/${bad.superadmin_trust_device_days ? 'super-admins' : 'passwords'}`, { replace: true }); return; }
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
      <PageHead icon={<Lock />} title="Security Rules" sub="Platform-wide sign-in rules. Pick who they apply to."
        actions={<button className="btn primary" disabled={busy} onClick={() => void save()}>{busy ? <Spinner /> : <Save />}Save</button>} />
      {(s.data?.warnings ?? []).map((w) => <div key={w} className="alert warn mb"><CircleAlert />{w}</div>)}
      <div className="row between wrap gap-s mb">
        <div className="sec-tabs"><Tabs value={tab} onChange={(t) => nav(`/security/${t}`, { replace: true })} items={[
          { id: 'super-admins', label: 'Super Admins', icon: <ShieldCheck /> },
          { id: 'companies', label: 'Companies', icon: <Building2 /> },
          { id: 'passwords', label: 'Passwords', icon: <KeyRound /> },
          { id: 'google', label: 'Google', icon: <GoogleMark /> },
        ]} /></div>
        <Link className="btn sm ghost" to="/account/security"><UserRound />Your own 2-step and app are in My Account</Link>
      </div>
      <div className="sec-pane">
        {tab === 'super-admins' && (
          <Card title="Super Admin Sign-In" icon={<ShieldCheck />}>
            <AppliesTo>every super admin on the platform</AppliesTo>
            <div className="stack" style={{ gap: 16 }}>
              <Switch checked={f.superadmin_2fa} onChange={(v) => set('superadmin_2fa', v)} label="Super admins must use 2-step sign-in" />
              <Field label="Trust A Device For (Days)" hint="After a code, that browser is not asked again for this many days. 0 asks every time. Up to 90." error={e('superadmin_trust_device_days')}>{num('superadmin_trust_device_days')}</Field>
              <div>
                <Switch checked={!!f.superadmin_reset_app_code} onChange={(v) => set('superadmin_reset_app_code', v)} label="Ask the security code on forgot password" />
                <div className="cell-sub" style={{ marginTop: 4 }}>Off: email code only. On: after the email code, super admins who sign in with an authenticator app also enter its code.</div>
              </div>
            </div>
          </Card>
        )}
        {tab === 'companies' && (
          <Card title="Company Sign-In" icon={<Building2 />}>
            <AppliesTo>admins of every company</AppliesTo>
            <div className="stack" style={{ gap: 16 }}>
              <Switch checked={f.force_admin_2fa} onChange={(v) => set('force_admin_2fa', v)} label="Every company's admins must use 2-step sign-in" />
              <div className="alert info"><CircleAlert />Each company sets the rest for its own people in the admin website (Settings → Security): 2-step for employees, authenticator app, and the forgot-password security code.</div>
            </div>
          </Card>
        )}
        {tab === 'passwords' && (
          <Card title="Passwords And Lockout" icon={<KeyRound />}>
            <AppliesTo>everyone: super admins, company admins and employees</AppliesTo>
            <div className="form-grid g3">
              <Field label="Wrong Attempts Before Lock" hint="0 turns it off." error={e('lockout_attempts')}>{num('lockout_attempts')}</Field>
              <Field label="Lock For (Minutes)" error={e('lockout_minutes')}>{num('lockout_minutes')}</Field>
              <Field label="Minimum Password Length" hint="Also used for sign-up." error={e('password_min_length')}>{num('password_min_length')}</Field>
            </div>
            <div className="cell-sub mt-s">A locked login can be opened early from Users → open the user → Security.</div>
          </Card>
        )}
        {tab === 'google' && (
          <Card title="Google" icon={<GoogleMark />}>
            <AppliesTo>everyone who signs in on the web or the apps</AppliesTo>
            <div className="stack" style={{ gap: 14 }}>
              {!google && <div className="alert warn"><CircleAlert />Not set up on the server: GOOGLE_CLIENT_IDS is empty in the server .env.</div>}
              <Switch checked={f.google_login_enabled} disabled={!google} onChange={(v) => set('google_login_enabled', v)} label="Continue with Google (sign-in)" />
              <Switch checked={f.google_signup_enabled} disabled={!google} onChange={(v) => set('google_signup_enabled', v)} label="Sign up with Google (new companies)" />
              <div className="cell-sub">Google sign-in only works for an existing login with the same email.</div>
            </div>
          </Card>
        )}
      </div>
      <UnsavedBar dirty={dirty} busy={busy} onSave={() => void save()} onDiscard={() => { if (s.data) setF({ ...BLANK, ...s.data }); setErrors({}); }} />
    </>
  );
}
