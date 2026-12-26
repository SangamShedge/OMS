import { useEffect, useRef, useState } from 'react';
import { CircleAlert, DatabaseBackup, Download, FileUp, HardDrive, History, Plus, RotateCcw, Settings2, TriangleAlert } from 'lucide-react';
import { saveBlob } from '../core/http';
import { ago, fileSize, fmtDateTime, fullName } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Empty, Field, Loading, Modal, PageHead, Spinner, Stat, Switch, Pager, usePaged } from '../components/ui';
import * as api from '../services/api';
import { UnsavedBar, isChanged } from '../core/unsaved';
import type { Backup } from '../services/models';

const PHRASE = 'RESTORE DATABASE';

export default function Backups() {
  const toast = useToast();
  const list = useLoad(api.backupList);
  const users = useLoad(api.userList);
  const [kindFilter, setKindFilter] = useState<'ALL' | 'AUTO' | 'MANUAL'>('ALL');
  const [creating, setCreating] = useState(false);
  const [downloading, setDownloading] = useState<number | null>(null);
  const [restore, setRestore] = useState(false);
  const allRows = list.data?.backups ?? [];
  const rows = kindFilter === 'ALL' ? allRows : allRows.filter((b) => String((b as unknown as Record<string, unknown>).kind || 'MANUAL') === kindFilter);
  const pb = usePaged(rows, 20);
  const total = allRows.reduce((s, b) => s + (b.file_size || 0), 0);

  const create = async () => {
    setCreating(true);
    const r = await api.backupCreate();
    setCreating(false);
    toast(r.ok, r.message || (r.ok ? 'Backup created.' : 'Failed.'));
    if (r.ok) list.reload();
  };
  const download = async (b: Backup) => {
    setDownloading(b.id);
    const r = await api.backupDownload(b);
    setDownloading(null);
    if (r.ok && r.data) saveBlob(r.data.blob, r.data.filename); else toast(false, r.message);
  };
  const who = (id: number | null) => { const u = users.data?.find((x) => x.id === id); return u ? fullName(u) : id ? `#${id}` : '–'; };

  return (
    <>
      <PageHead icon={<DatabaseBackup />} title="Backups" sub="Full database snapshots"
        actions={<>
          <button className="btn" onClick={() => setRestore(true)}><RotateCcw />Restore</button>
          <button className="btn primary" disabled={creating} onClick={create}>{creating ? <Spinner /> : <Plus />}{creating ? 'Creating' : 'Create Backup'}</button>
        </>} />
      <div className="grid g3 mb">
        <Stat icon={<History />} tone="blue" value={allRows.length} label="Backups" />
        <Stat icon={<DatabaseBackup />} tone={allRows.length ? 'green' : 'amber'} value={allRows[0] ? ago(allRows[0].created_at) : 'Never'} label="Latest" />
        <Stat icon={<HardDrive />} tone="violet" value={fileSize(total)} label="Total Size" />
      </div>
      <div className="mb"><AutoBackupCard onRan={() => list.reload()} /></div>
      <Card body={false}>
        <div className="toolbar">
          <div className="chips">
            {(['ALL', 'AUTO', 'MANUAL'] as const).map((k) => (
              <button key={k} className={`chip ${kindFilter === k ? 'on' : ''}`} onClick={() => setKindFilter(k)}>{k === 'ALL' ? 'All' : k === 'AUTO' ? 'Automatic' : 'Manual'}</button>
            ))}
          </div>
        </div>
        {list.loading && !list.data ? <Loading /> : list.error ? <div className="card-body"><div className="alert bad">{list.error}</div></div> : rows.length === 0 ? (
          <Empty icon={<DatabaseBackup />} title="No Backups Yet" action={<button className="btn primary" onClick={create}><Plus />Create Backup</button>} />
        ) : (
          <><div className="table-wrap">
            <table className="table">
              <thead><tr><th>File</th><th>Kind</th><th>Created</th><th>By</th><th className="num">Size</th><th /></tr></thead>
              <tbody>
                {pb.slice.map((b) => {
                  const raw = b as unknown as Record<string, unknown>;
                  const kind = String(raw.kind || 'MANUAL');
                  const dur = raw.duration_seconds != null ? `${raw.duration_seconds}s` : '';
                  return (
                    <tr key={b.id}>
                      <td><div className="who"><span className="avatar sq t-blue"><DatabaseBackup size={16} /></span><div><span className="mono">{b.file_name}</span>{dur && <div className="cell-sub">{dur}</div>}</div></div></td>
                      <td><Badge tone={kind === 'AUTO' ? 'blue' : 'grey'}>{kind}</Badge></td>
                      <td className="nowrap">{fmtDateTime(b.created_at)}<div className="cell-sub">{ago(b.created_at)}</div></td>
                      <td>{who(b.created_by)}</td>
                      <td className="num">{b.file_size_mb} MB</td>
                      <td className="act"><button className="btn sm" disabled={downloading === b.id} onClick={() => download(b)}>{downloading === b.id ? <Spinner /> : <Download />}Download</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pager {...pb} noun="backups" /></>
        )}
      </Card>
      <RestoreModal open={restore} onClose={() => setRestore(false)} />
    </>
  );
}

function AutoBackupCard({ onRan }: { onRan: () => void }) {
  const toast = useToast();
  const s = useLoad(() => api.backupSettings({}));
  const [enabled, setEnabled] = useState(false);
  const [keepAuto, setKeepAuto] = useState('7');
  const [keepManual, setKeepManual] = useState('30');
  const [busy, setBusy] = useState(false);

  const apply = (d: Record<string, unknown>) => {
    setEnabled(Boolean(d.auto_backup_enabled));
    setKeepAuto(String(d.keep_auto_backups ?? 7));
    setKeepManual(String(d.keep_manual_days ?? 30));
  };
  useEffect(() => { if (s.data) apply(s.data as Record<string, unknown>); }, [s.data]);
  const orig = (s.data ?? {}) as Record<string, unknown>;
  const dirty = !!s.data && isChanged({ enabled, keepAuto, keepManual }, { enabled: Boolean(orig.auto_backup_enabled), keepAuto: String(orig.keep_auto_backups ?? 7), keepManual: String(orig.keep_manual_days ?? 30) });

  const d = (s.data ?? {}) as Record<string, unknown>;
  const save = async (runNow = false) => {
    setBusy(true);
    const r = await api.backupSettings(
      runNow
        ? { run_now: true }
        : { auto_backup_enabled: enabled, keep_auto_backups: Number(keepAuto) || 7, keep_manual_days: Number(keepManual) || 30 },
    );
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? (runNow ? 'Backup started.' : 'Settings saved.') : 'Failed.'));
    if (r.ok) { s.reload(); if (runNow) onRan(); }
  };

  return (
    <Card title="Automatic Backup" icon={<Settings2 />} actions={<button className="btn sm" disabled={busy} onClick={() => void save(true)}>{busy && <Spinner />}Back up now</button>}>
      <div className="form-grid">
        <div className="full"><Switch checked={enabled} onChange={setEnabled} label="Run automatic daily database backup" /></div>
        <Field label="Keep auto backups"><input className="input" type="number" min={1} max={100} value={keepAuto} onChange={(e) => setKeepAuto(e.target.value)} /></Field>
        <Field label="Keep manual backups (days)"><input className="input" type="number" min={1} max={365} value={keepManual} onChange={(e) => setKeepManual(e.target.value)} /></Field>
      </div>
      {(d.last_run_at || d.last_status || d.last_error) ? (
        <div className="cell-sub" style={{ marginTop: 10 }}>
          Last run: {d.last_run_at ? fmtDateTime(String(d.last_run_at)) : '–'} · Status: {String(d.last_status || '–')}
          {d.last_error ? <span style={{ color: 'var(--red)' }}> · {String(d.last_error)}</span> : null}
        </div>
      ) : null}
      <div style={{ marginTop: 10 }}><button className="btn primary sm" disabled={busy} onClick={() => void save(false)}>Save Settings</button></div>
      <UnsavedBar dirty={dirty} busy={busy} onSave={() => void save(false)} onDiscard={() => s.data && apply(s.data as Record<string, unknown>)} />
    </Card>
  );
}

function RestoreModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [phrase, setPhrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const close = () => { if (busy) return; setFile(null); setPhrase(''); setMsg(''); onClose(); };
  const go = async () => {
    if (!file || phrase !== PHRASE) return;
    setBusy(true); setMsg('');
    const r = await api.backupRestore(file, phrase);
    setBusy(false);
    if (!r.ok) { setMsg(Object.values(r.errors)[0]?.[0] || r.message); return; }
    toast(true, r.message || 'Database restored.');
    setFile(null); setPhrase(''); onClose();
  };
  return (
    <Modal open={open} onClose={close} title="Restore Database" icon={<RotateCcw />} tone="red"
      footer={<><button className="btn" disabled={busy} onClick={close}>Cancel</button><button className="btn danger" disabled={!file || phrase !== PHRASE || busy} onClick={go}>{busy ? <Spinner /> : <RotateCcw />}{busy ? 'Restoring' : 'Restore'}</button></>}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="alert bad"><TriangleAlert />Replaces all current data for every organization. Create a backup first.</div>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        <input ref={ref} type="file" accept=".sql" hidden onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ''; }} />
        <div className="drop" onClick={() => ref.current?.click()}>
          <FileUp />
          {file ? <><b style={{ color: 'var(--text)' }}>{file.name}</b> · {fileSize(file.size)}</> : 'Choose A .sql File'}
        </div>
        <Field label={<>Type <span className="kbd">{PHRASE}</span> To Confirm</>}>
          <input className="input" value={phrase} onChange={(e) => setPhrase(e.target.value)} autoComplete="off" />
        </Field>
      </div>
    </Modal>
  );
}
