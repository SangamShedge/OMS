import { useRef, useState } from 'react';
import { CircleAlert, DatabaseBackup, Download, FileUp, HardDrive, History, Plus, RotateCcw, TriangleAlert } from 'lucide-react';
import { saveBlob } from '../core/http';
import { ago, fileSize, fmtDateTime, fullName } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Card, Empty, Field, Loading, Modal, PageHead, Spinner, Stat } from '../components/ui';
import * as api from '../services/api';
import type { Backup } from '../services/models';

const PHRASE = 'RESTORE DATABASE';

export default function Backups() {
  const toast = useToast();
  const list = useLoad(api.backupList);
  const users = useLoad(api.userList);
  const [creating, setCreating] = useState(false);
  const [downloading, setDownloading] = useState<number | null>(null);
  const [restore, setRestore] = useState(false);
  const rows = list.data?.backups ?? [];
  const total = rows.reduce((s, b) => s + (b.file_size || 0), 0);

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
        <Stat icon={<History />} tone="blue" value={rows.length} label="Backups" />
        <Stat icon={<DatabaseBackup />} tone={rows.length ? 'green' : 'amber'} value={rows[0] ? ago(rows[0].created_at) : 'Never'} label="Latest" />
        <Stat icon={<HardDrive />} tone="violet" value={fileSize(total)} label="Total Size" />
      </div>
      <Card body={false}>
        {list.loading && !list.data ? <Loading /> : list.error ? <div className="card-body"><div className="alert bad">{list.error}</div></div> : rows.length === 0 ? (
          <Empty icon={<DatabaseBackup />} title="No Backups Yet" action={<button className="btn primary" onClick={create}><Plus />Create Backup</button>} />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>File</th><th>Created</th><th>By</th><th className="num">Size</th><th /></tr></thead>
              <tbody>
                {rows.map((b) => (
                  <tr key={b.id}>
                    <td><div className="who"><span className="avatar sq t-blue"><DatabaseBackup size={16} /></span><span className="mono">{b.file_name}</span></div></td>
                    <td className="nowrap">{fmtDateTime(b.created_at)}<div className="cell-sub">{ago(b.created_at)}</div></td>
                    <td>{who(b.created_by)}</td>
                    <td className="num">{b.file_size_mb} MB</td>
                    <td className="act"><button className="btn sm" disabled={downloading === b.id} onClick={() => download(b)}>{downloading === b.id ? <Spinner /> : <Download />}Download</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <RestoreModal open={restore} onClose={() => setRestore(false)} />
    </>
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
