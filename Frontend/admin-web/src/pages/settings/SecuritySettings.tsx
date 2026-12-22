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

  async function save() {
    setBusy(true);
    const r = await post(EP.secSettings, {
      ...(forced ? {} : { admin_2fa: f.admin_2fa }),
      employee_2fa: f.employee_2fa,
      trust_device_days: Number(f.trust_device_days) || 0,
      password_min_length: Number(f.password_min_length) || 8,
      password_require_mix: Boolean(f.password_require_mix),
      password_expiry_days: Number(f.password_expiry_days) || 0,
      lockout_attempts: Number(f.lockout_attempts) || 5,
      lockout_minutes: Number(f.lockout_minutes) || 15,
      idle_timeout_minutes: Number(f.idle_timeout_minutes) || 0,
      max_devices: Number(f.max_devices) || 0,
    });
    setBusy(false); toast.result(r);
    if (r.ok) d.reload();
  }

  return (
    <div className="page stack">
      <PageHeader title="Security settings" subtitle="Configure 2-step sign-in, password rules, account lockout, and session timeouts." />
      <Async loading={d.loading} error={d.error} hasData={!!d.data} onRetry={d.retry}>
        <Card>
          <h3>2-step sign-in (OTP)</h3>
          {forced && <Banner kind="info">Admin 2-step sign-in is required by the platform.</Banner>}
          <div className="form-3" style={{ marginTop: 12 }}>
            <SelectField label="Admins" allowEmpty={false} value={forced ? 'REQUIRED' : s('admin_2fa') || 'OFF'} onChange={set('admin_2fa')} options={TWO_FA_OPTS} disabled={forced}
              info="Applies to owners and users with admin permissions. Sends a one-time code by email at sign-in." />
            <SelectField label="Employees" allowEmpty={false} value={s('employee_2fa') || 'OFF'} onChange={set('employee_2fa')} options={TWO_FA_OPTS}
              info="Optional lets each employee turn 2-step sign-in on or off in their own security settings." />
            <TextField label="Trust device (days)" kind="digits" value={s('trust_device_days')} onChange={set('trust_device_days')} hint="0 = ask every sign-in"
              info="When a user ticks 'Trust this device', they skip the OTP code on that browser/phone for this many days." />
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
            <TextField label="Lockout after attempts" kind="digits" value={s('lockout_attempts')} onChange={set('lockout_attempts')}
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
