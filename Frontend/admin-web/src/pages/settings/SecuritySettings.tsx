import { useEffect, useState } from 'react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { SelectField, TextField, Toggle } from '../../components/Field';
import { SaveBar, useUnsaved } from '../../components/SaveBar';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { post } from '../../core/http';
import { EP } from '../../config/api';

type AnyObj = Record<string, any>;

const TWO_FA_OPTS = [
  { value: 'OFF', label: 'Off' },
  { value: 'OPTIONAL', label: 'Optional (users choose)' },
  { value: 'REQUIRED', label: 'Required for everyone' },
];

export default function SecuritySettings() {
  const toast = useToast();
  const d = useApi(() => post<AnyObj>(EP.secSettings, {}), []);
  const [f, setF] = useState<AnyObj>({});
  const [busy, setBusy] = useState(false);
  const saved = useUnsaved(d.data ? f : null);

  useEffect(() => {
    if (!d.data) return;
    const next = { ...d.data };
    setF(next);
    saved.reset(next);
  }, [d.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const forced = Boolean(d.data?.admin_2fa_forced_by_platform);
  const set = (k: string) => (v: string | boolean) => setF((p) => ({ ...p, [k]: v }));
  const s = (k: string) => String(f[k] ?? '');

  const methodsOff = f.allow_email_2fa === false && f.allow_app_2fa === false;
  const num = (k: string, fallback: number) => { const v = String(f[k] ?? '').trim(); return v === '' ? fallback : Number(v); };

  async function save() {
    if (methodsOff) { toast.err('Keep at least one way to get codes: email or authenticator app.'); return; }
    setBusy(true);
    const r = await post(EP.secSettings, {
      ...(forced ? {} : { admin_2fa: f.admin_2fa }),
      employee_2fa: f.employee_2fa,
      trust_device_days: num('trust_device_days', 30),
      password_min_length: num('password_min_length', 8),
      password_require_mix: Boolean(f.password_require_mix),
      password_expiry_days: num('password_expiry_days', 0),
      // 0 is a real value here ("never lock"), so only an empty box falls back to the default
      lockout_attempts: num('lockout_attempts', 5),
      lockout_minutes: num('lockout_minutes', 15),
      idle_timeout_minutes: num('idle_timeout_minutes', 0),
      max_devices: num('max_devices', 0),
      // batch 61
      allow_email_2fa: f.allow_email_2fa !== false,
      allow_app_2fa: f.allow_app_2fa !== false,
      ...(d.data?.google_available === false ? {} : { allow_google_login: f.allow_google_login !== false }),
      reset_requires_app_code: f.reset_requires_app_code === true, // batch 64b, off by default
    });
    setBusy(false); toast.result(r);
    if (r.ok) d.reload();
  }

  return (
    <div className="page stack">
      <PageHeader title="Security & 2FA" subtitle="Configure two-factor authentication (2FA), password rules, account lockout, and session timeouts." />
      <Async loading={d.loading} error={d.error} hasData={!!d.data} onRetry={d.retry}>
        <Card>
          <h3>Two-factor authentication (2FA)</h3>
          {forced && <Banner kind="info">2FA for admins is required by the platform.</Banner>}
          <div className="form-3" style={{ marginTop: 12 }}>
            <SelectField label="2FA for admins" allowEmpty={false} value={forced ? 'REQUIRED' : s('admin_2fa') || 'OFF'} onChange={set('admin_2fa')} options={TWO_FA_OPTS} disabled={forced}
              info="Applies to owners and users with admin permissions. After the password, they enter a 2FA code (email or authenticator app)." />
            <SelectField label="2FA for employees" allowEmpty={false} value={s('employee_2fa') || 'OFF'} onChange={set('employee_2fa')} options={TWO_FA_OPTS}
              info="Optional lets each employee turn 2FA on or off on their own My security & 2FA page." />
            <TextField label="Trust device (days)" kind="digits" value={s('trust_device_days')} onChange={set('trust_device_days')} hint="0 = ask every sign-in"
              info="When a user ticks 'Trust this device', they skip the 2FA code on that browser/phone for this many days." />
          </div>
          <p className="small muted" style={{ marginTop: 10 }}>Admin 2FA rule = owner, Admin role, or an access role with company settings, people, payroll, payments or security permissions. Other access roles follow the employee 2FA rule.</p>
        </Card>
        <Card>
          <h3>Sign-in and 2FA methods</h3>
          <div className="stack-sm" style={{ marginTop: 10 }}>
            <Toggle label="2FA codes by email" hint="2FA codes are emailed to the person." checked={f.allow_email_2fa !== false} onChange={set('allow_email_2fa')}
              info="Off: everyone who needs 2FA must use an authenticator app." />
            <Toggle label="Authenticator app" hint="People can set up Google Authenticator or a similar app on their My security & 2FA page, and get recovery codes." checked={f.allow_app_2fa !== false} onChange={set('allow_app_2fa')}
              info="Off: codes always come by email. People who already set up an app go back to email codes." />
            {f.allow_app_2fa !== false && <Toggle label="Ask the authenticator code when someone resets a forgotten password" checked={f.reset_requires_app_code === true} onChange={set('reset_requires_app_code')}
              hint="Only people who sign in with an authenticator app are asked. Off: email code only."
              info="On: after the email code, these people also enter the code from their app (or a recovery code) before choosing a new password. Safer if someone else can read their email." />}
            {methodsOff && <Banner kind="error">Keep at least one way to get codes: email or authenticator app.</Banner>}
            <Toggle label="Sign in with Google" disabled={d.data?.google_available === false}
              hint={d.data?.google_available === false ? 'Not set up on the server.' : '“Continue with Google” on the sign-in page. The Google email must match the person’s login email.'}
              checked={d.data?.google_available === false ? false : f.allow_google_login !== false} onChange={set('allow_google_login')}
              info="Password sign-in keeps working. After a Google sign-in, 2FA codes are asked only when the rule is Required." />
          </div>
        </Card>
        <Card>
          <h3>Passwords &amp; sessions</h3>
          <div className="form-3">
            <TextField label="Min password length" kind="digits" value={s('password_min_length')} onChange={set('password_min_length')} />
            <TextField label="Password expiry (days)" kind="digits" value={s('password_expiry_days')} onChange={set('password_expiry_days')} hint="0 = never"
              info="After this many days, users are prompted to set a new password the next time they sign in." />
            <TextField label="Max devices per user" kind="digits" value={s('max_devices')} onChange={set('max_devices')} hint="0 = unlimited"
              info="Limits how many phones/browsers can stay signed in at the same time. Oldest session is signed out when exceeded." />
            <TextField label="Lockout after attempts" kind="digits" value={s('lockout_attempts')} onChange={set('lockout_attempts')} hint="0 = never lock"
              info="Consecutive wrong password attempts before sign-in is temporarily locked." />
            <TextField label="Lockout duration (min)" kind="digits" value={s('lockout_minutes')} onChange={set('lockout_minutes')} />
            <TextField label="Idle timeout (min)" kind="digits" value={s('idle_timeout_minutes')} onChange={set('idle_timeout_minutes')} hint="0 = off"
              info="Automatically signs out inactive sessions after this many minutes." />
          </div>
          <div style={{ marginTop: 12 }}>
            <Toggle label="Require mixed letters, numbers & symbols" checked={Boolean(f.password_require_mix)} onChange={set('password_require_mix')} />
          </div>
        </Card>
        <SaveBar
          dirty={saved.dirty}
          busy={busy}
          onSave={() => void save()}
          onDiscard={() => { if (saved.original) setF(saved.original); }}
        />
      </Async>
    </div>
  );
}
