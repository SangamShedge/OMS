import { useEffect, useState } from 'react';
import { CircleAlert, Lock } from 'lucide-react';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Card, Field, Loading, PageHead, Spinner, Switch } from '../components/ui';
import * as api from '../services/api';

type AnyObj = Record<string, any>;

export default function SecuritySettings() {
  const toast = useToast();
  const s = useLoad(() => api.suSecuritySettings({}));
  const [f, setF] = useState<AnyObj>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!s.data) return;
    setF({ ...s.data });
  }, [s.data]);

  const warnings = Array.isArray((s.data as AnyObj | null)?.warnings) ? (s.data as AnyObj).warnings : [];

  const save = async () => {
    setBusy(true);
    const body: Record<string, unknown> = {
      superadmin_2fa: f.superadmin_2fa,
      superadmin_trust_device_days: Number(f.superadmin_trust_device_days) || 0,
      force_admin_2fa: Boolean(f.force_admin_2fa),
      lockout_attempts: Number(f.lockout_attempts) || 5,
      lockout_minutes: Number(f.lockout_minutes) || 15,
      password_min_length: Number(f.password_min_length) || 8,
    };
    const r = await api.suSecuritySettings(body);
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Security settings saved.' : 'Failed.'));
    if (r.ok) s.reload();
  };

  if (s.loading && !s.data) return <Loading />;
  return (
    <>
      <PageHead icon={<Lock />} title="Platform Security" sub="2-step sign-in policy, lockouts, and password rules for super admins and companies." />
      {warnings.map((w: string) => <div key={w} className="alert warn mb"><CircleAlert />{w}</div>)}
      <Card title="Sign-in Policy" icon={<Lock />}>
        <div className="form-grid">
          <Field label="Super admin 2-step sign-in">
            <select className="select" value={String(f.superadmin_2fa ?? 'OFF')} onChange={(e) => setF((p) => ({ ...p, superadmin_2fa: e.target.value }))}>
              <option value="OFF">Off</option>
              <option value="OPTIONAL">Optional</option>
              <option value="REQUIRED">Required</option>
            </select>
          </Field>
          <Field label="Trust device days"><input className="input" type="number" value={String(f.superadmin_trust_device_days ?? 30)} onChange={(e) => setF((p) => ({ ...p, superadmin_trust_device_days: e.target.value }))} /></Field>
          <Field label="Lockout attempts"><input className="input" type="number" value={String(f.lockout_attempts ?? 5)} onChange={(e) => setF((p) => ({ ...p, lockout_attempts: e.target.value }))} /></Field>
          <Field label="Lockout minutes"><input className="input" type="number" value={String(f.lockout_minutes ?? 15)} onChange={(e) => setF((p) => ({ ...p, lockout_minutes: e.target.value }))} /></Field>
          <Field label="Minimum password length"><input className="input" type="number" value={String(f.password_min_length ?? 8)} onChange={(e) => setF((p) => ({ ...p, password_min_length: e.target.value }))} /></Field>
          <div className="full"><Switch checked={Boolean(f.force_admin_2fa)} onChange={(v) => setF((p) => ({ ...p, force_admin_2fa: v }))} label="Force 2-step sign-in for all company admins" /></div>
        </div>
        <div style={{ marginTop: 14 }}><button className="btn primary" disabled={busy} onClick={() => void save()}>{busy && <Spinner />}Save Settings</button></div>
      </Card>
    </>
  );
}
