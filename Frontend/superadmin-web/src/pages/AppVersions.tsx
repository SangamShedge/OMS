/** Batch 62: latest / minimum version per mobile app. Apps below the minimum are blocked until they update. */
import { useEffect, useState } from 'react';
import { CircleAlert, Pencil, Smartphone } from 'lucide-react';
import { useLoad } from '../core/useLoad';
import { ago } from '../core/format';
import { useToast } from '../components/toast';
import { Badge, Card, Empty, Field, InfoTip, Loading, Modal, PageHead, Spinner, Switch } from '../components/ui';
import * as api from '../services/api';
import { checkAll, rules as R } from '../core/validate';
import type { AppVersionRow } from '../services/api';

const GROUPS: { title: string; prefix: string }[] = [
  { title: 'Employee App', prefix: 'EMPLOYEE_' },
  { title: 'Admin App', prefix: 'ADMIN_' },
  { title: 'Kiosk App', prefix: 'KIOSK_' },
];
const os = (p: string) => (p.endsWith('_IOS') ? 'iOS' : 'Android');

export default function AppVersions() {
  const list = useLoad(() => api.suAppVersions());
  const [edit, setEdit] = useState<AppVersionRow | null>(null);
  const rows = Array.isArray(list.data) ? list.data : [];

  return (
    <>
      <PageHead icon={<Smartphone />} title="App Versions" sub="Ask mobile apps to update, or block versions that are too old." />
      {list.loading && !list.data ? <Loading /> : list.error ? <div className="alert bad"><CircleAlert />{list.error}</div> : rows.length === 0 ? (
        <Empty icon={<Smartphone />} title="No Apps Listed" />
      ) : (
        <div className="grid g3">
          {GROUPS.map((g) => (
            <Card key={g.prefix} title={g.title} icon={<Smartphone />} body={false}>
              <div className="ver-list">
                {rows.filter((r) => r.platform.startsWith(g.prefix)).map((r) => (
                  <div key={r.platform} className="ver-row">
                    <div className="ver-main">
                      <div className="row gap-s">
                        <b>{os(r.platform)}</b>
                        {r.is_active ? <Badge tone="green">Checking</Badge> : <Badge tone="grey">Off</Badge>}
                      </div>
                      <div className="ver-nums">
                        <span><small>Latest</small>{r.latest_version || '–'}</span>
                        <span><small>Minimum</small>{r.min_supported_version || '–'}</span>
                      </div>
                      {r.updated_at && <div className="cell-sub">Updated {ago(r.updated_at)}</div>}
                    </div>
                    <button className="btn sm" onClick={() => setEdit(r)}><Pencil />Edit</button>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
      <EditModal row={edit} onClose={() => setEdit(null)} onSaved={() => list.reload()} />
    </>
  );
}

function EditModal({ row, onClose, onSaved }: { row: AppVersionRow | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ latest_version: '', min_supported_version: '', store_url: '', message: '', force_message: '' });
  const [active, setActive] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!row) return;
    setF({ latest_version: row.latest_version, min_supported_version: row.min_supported_version, store_url: row.store_url, message: row.message, force_message: row.force_message });
    setActive(row.is_active); setErrors({}); setMsg('');
  }, [row]);
  if (!row) return null;
  const set = (k: keyof typeof f, v: string) => setF((s) => ({ ...s, [k]: v }));

  const save = async () => {
    const bad = checkAll({
      latest_version: [f.latest_version, R.version], min_supported_version: [f.min_supported_version, R.version],
      store_url: [f.store_url, R.url, R.maxLen(200)], message: [f.message, R.maxLen(300)], force_message: [f.force_message, R.maxLen(300)],
    });
    const newer = (a: string, b: string) => { const x = a.replace(/^v/, '').split('.').map(Number), y = b.replace(/^v/, '').split('.').map(Number); for (let i = 0; i < 4; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
    if (!bad.min_supported_version && !bad.latest_version && f.latest_version && f.min_supported_version && newer(f.min_supported_version, f.latest_version)) bad.min_supported_version = ['Cannot be newer than the latest version.'];
    if (active && !f.latest_version.trim()) bad.latest_version = ['Needed while checking is on.'];
    if (Object.keys(bad).length) { setErrors(bad); return; }
    setBusy(true); setErrors({}); setMsg('');
    const r = await api.suAppVersions({ platform: row.platform, ...f, is_active: active });
    setBusy(false);
    if (!r.ok) { setErrors(r.errors); setMsg(r.message); return; }
    toast(true, r.message || 'Saved.');
    onSaved(); onClose();
  };

  return (
    <Modal open onClose={onClose} title={row.label} icon={<Smartphone />} wide
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy} onClick={save}>{busy && <Spinner />}Save</button></>}>
      <div className="stack" style={{ gap: 14 }}>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        <Switch checked={active} onChange={setActive} label="Check this app's version" />
        <div className="form-grid">
          <Field label={<>Latest Version <InfoTip>Older versions see an "Update available" dialog they can skip.</InfoTip></>} error={errors.latest_version?.[0]}>
            <input className="input mono" placeholder="1.4.2" value={f.latest_version} onChange={(e) => set('latest_version', e.target.value)} />
          </Field>
          <Field label={<>Minimum Version <InfoTip>Versions below this are blocked until they update. Cannot be newer than the latest version.</InfoTip></>} error={errors.min_supported_version?.[0]}>
            <input className="input mono" placeholder="1.2.0" value={f.min_supported_version} onChange={(e) => set('min_supported_version', e.target.value)} />
          </Field>
          <div className="full"><Field label="Store Link" error={errors.store_url?.[0]}>
            <input className="input" placeholder={row.platform.endsWith('_IOS') ? 'https://apps.apple.com/…' : 'https://play.google.com/store/apps/…'} value={f.store_url} onChange={(e) => set('store_url', e.target.value)} />
          </Field></div>
          <div className="full"><Field label="Update Message" hint="Shown in the optional update dialog.">
            <textarea className="textarea" rows={2} maxLength={300} value={f.message} onChange={(e) => set('message', e.target.value)} />
          </Field></div>
          <div className="full"><Field label="Forced Update Message" hint="Shown on the blocking screen when the version is below the minimum.">
            <textarea className="textarea" rows={2} maxLength={300} value={f.force_message} onChange={(e) => set('force_message', e.target.value)} />
          </Field></div>
        </div>
        <div className="cell-sub">Changes reach the apps within 5 minutes. The web panels are never blocked.</div>
      </div>
    </Modal>
  );
}
