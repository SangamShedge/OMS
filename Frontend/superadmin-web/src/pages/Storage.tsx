/**
 * Storage (batch 48): how much file storage is used, retention rules per file category, manual clean-up with a
 * preview, orphan files, and the clean-up log. Super admin only; companies never see these endpoints.
 */
import { useEffect, useMemo, useState } from 'react';
import { CircleAlert, Eraser, FileWarning, HardDrive, History, RefreshCw, RotateCcw, Save, ScrollText, Settings2, Trash2 } from 'lucide-react';
import { ago, fmtDate, fmtDateTime, fmtNum } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Confirm, Empty, Field, Loading, Modal, PageHead, Spinner, Stat, Switch, Tabs } from '../components/ui';
import * as api from '../services/api';
import type { CleanupPreview, StoragePolicy } from '../services/models';

type Tab = 'usage' | 'policies' | 'orphans' | 'log';
type CleanTarget = { category: string; label: string; unit: 'days' | 'backups'; value: number | null };

export default function Storage() {
  const [tab, setTab] = useState<Tab>('usage');
  const [clean, setClean] = useState<CleanTarget | null>(null);
  const policies = useLoad(api.storagePolicies);
  const openClean = (category: string) => {
    const p = policies.data?.find((x) => x.category === category);
    if (!p) return;
    setClean({ category, label: p.label, unit: p.unit, value: p.unit === 'backups' ? p.keep_last : p.retention_days });
  };
  return (
    <>
      <PageHead icon={<HardDrive />} title="Storage" sub="File storage across all companies: usage, retention rules and clean-up" />
      <Tabs<Tab> value={tab} onChange={setTab} items={[
        { id: 'usage', label: 'Usage', icon: <HardDrive size={15} /> },
        { id: 'policies', label: 'Retention Rules', icon: <Settings2 size={15} /> },
        { id: 'orphans', label: 'Orphan Files', icon: <FileWarning size={15} /> },
        { id: 'log', label: 'Clean-up Log', icon: <ScrollText size={15} /> },
      ]} />
      <div className="mt">
        {tab === 'usage' && <Usage onClean={openClean} deletable={new Set((policies.data ?? []).map((p) => p.category))} />}
        {tab === 'policies' && <Policies list={policies} onClean={openClean} />}
        {tab === 'orphans' && <OrphanFiles onStarted={() => setTab('log')} />}
        {tab === 'log' && <Log categories={(policies.data ?? []).map((p) => ({ id: p.category, label: p.label }))} />}
      </div>
      <CleanModal target={clean} onClose={() => setClean(null)} onStarted={() => { setClean(null); setTab('log'); policies.reload(); }} />
    </>
  );
}

// ============================================================================ usage
function Usage({ onClean, deletable }: { onClean: (category: string) => void; deletable: Set<string> }) {
  const toast = useToast();
  const u = useLoad(api.storageUsage);
  const [starting, setStarting] = useState(false);
  const [sort, setSort] = useState<'bytes' | 'files' | 'name'>('bytes');
  const running = u.data?.running ?? null;
  // While a scan runs, check every 30 seconds.
  useEffect(() => {
    if (!running) return undefined;
    const t = window.setInterval(() => u.reload(), 30000);
    return () => window.clearInterval(t);
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps
  const refresh = async () => {
    setStarting(true);
    const r = await api.storageRefresh();
    setStarting(false);
    toast(r.ok, r.message || (r.ok ? 'Scan started.' : 'Could not start the scan.'));
    if (r.ok) u.reload();
  };
  const l = u.data?.latest ?? null;
  const orgs = useMemo(() => {
    const rows = [...(l?.by_organization ?? [])];
    rows.sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : (b[sort] ?? 0) - (a[sort] ?? 0)));
    return rows;
  }, [l, sort]);
  const scanBtn = (
    <button className="btn primary" disabled={!!running || starting} onClick={refresh}>
      {running || starting ? <Spinner /> : <RefreshCw />}{running ? 'Scanning…' : 'Scan Now'}
    </button>
  );
  if (u.loading && !u.data) return <Loading />;
  if (u.error) return <div className="alert bad"><CircleAlert />{u.error}</div>;
  if (!l) return (
    <Card>
      <Empty icon={<HardDrive />} title={running ? 'First Scan Running' : 'No Scan Yet'} text={running ? 'This page updates when it finishes.' : 'Scan the storage to see how much space each company and file type uses. It also runs every night.'} action={scanBtn} />
    </Card>
  );
  const maxCat = Math.max(1, ...l.by_category.map((c) => c.bytes));
  return (
    <div className="stack">
      <div className="row between wrap">
        <div className="muted">Last scan {fmtDateTime(l.finished_at)} ({ago(l.finished_at)}){l.requested_by_name ? ` by ${l.requested_by_name}` : ''}. Also runs every night.</div>
        {scanBtn}
      </div>
      {running && <div className="alert info"><Spinner />A scan started {ago(running.started_at)}. The numbers update when it finishes.</div>}
      <div className="grid g4">
        <Stat icon={<HardDrive />} tone="blue" value={l.total_size} label="Total Size" />
        <Stat icon={<ScrollText />} tone="violet" value={fmtNum(l.total_files)} label="Files" />
        <Stat icon={<FileWarning />} tone={l.orphan_files ? 'amber' : 'green'} value={l.orphan_size} label={`Orphan Files (${fmtNum(l.orphan_files)})`} />
        <Stat icon={<History />} tone="cyan" value={ago(l.finished_at)} label="Last Scan" />
      </div>
      <div className="split">
        <Card title="By File Type" icon={<HardDrive />}>
          <div className="bars">
            {[...l.by_category].sort((a, b) => b.bytes - a.bytes).map((c) => (
              <div className="bar-row storage-bar" key={c.category}>
                <span title={c.label}>{c.label}</span>
                <span className="track"><span className="fill" style={{ width: `${(c.bytes / maxCat) * 100}%`, background: c.deletable ? 'var(--accent)' : 'var(--text-3)' }} /></span>
                <span className="n">{c.size}</span>
                {!c.deletable ? <Badge tone="grey">Kept</Badge> : deletable.has(c.category) ? <button className="btn sm ghost" onClick={() => onClean(c.category)}><Eraser />Clean</button> : <Badge tone="blue">Can Clean</Badge>}
              </div>
            ))}
          </div>
          <div className="cell-sub mt">Blue bars can be cleaned by a retention rule; grey ones are always kept.</div>
        </Card>
        <Card title="Trend" icon={<History />}>
          <Trend points={(u.data?.history ?? []).slice().reverse()} />
        </Card>
      </div>
      <Card title="By Company" icon={<HardDrive />} body={false} actions={
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
          <option value="bytes">Largest First</option><option value="files">Most Files</option><option value="name">Name</option>
        </select>}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Company</th><th className="num">Size</th><th className="num">Files</th></tr></thead>
            <tbody>
              {orgs.map((o, i) => (
                <tr key={`${o.organization_id ?? 'x'}-${i}`}>
                  <td>{o.name}{o.organization_id === null && <div className="cell-sub">{o.unlinked ? 'Files no record points to (new uploads and orphans)' : 'Platform files (super admin photos, backups, social media)'}</div>}</td>
                  <td className="num">{o.size}</td>
                  <td className="num">{fmtNum(o.files)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/** Total size over the last scans, drawn as a small line chart. */
function Trend({ points }: { points: { finished_at: string; total_bytes: number; total_size: string }[] }) {
  if (points.length < 2) return <div className="muted">The trend appears after two or more scans.</div>;
  const W = 520, H = 150, P = 8;
  const max = Math.max(...points.map((p) => p.total_bytes)), min = Math.min(...points.map((p) => p.total_bytes));
  const span = Math.max(1, max - min);
  const xy = points.map((p, i) => [P + (i * (W - 2 * P)) / (points.length - 1), H - P - ((p.total_bytes - min) / span) * (H - 2 * P)]);
  const last = points[points.length - 1], first = points[0];
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label={`Storage grew from ${first.total_size} to ${last.total_size}`}>
        <polyline points={xy.map(([x, y]) => `${x},${y}`).join(' ')} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {xy.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.5" fill="var(--accent)"><title>{fmtDate(points[i].finished_at)}: {points[i].total_size}</title></circle>)}
      </svg>
      <div className="row between cell-sub"><span>{fmtDate(first.finished_at)} · {first.total_size}</span><span>{fmtDate(last.finished_at)} · {last.total_size}</span></div>
    </div>
  );
}

// ============================================================================ policies
function Policies({ list, onClean }: { list: ReturnType<typeof useLoad<StoragePolicy[]>>; onClean: (category: string) => void }) {
  const toast = useToast();
  const [edit, setEdit] = useState<Record<string, { enabled: boolean; value: string }>>({});
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const rows = list.data ?? [];
  useEffect(() => { setEdit(Object.fromEntries(rows.map((p) => [p.category, { enabled: p.enabled, value: String((p.unit === 'backups' ? p.keep_last : p.retention_days) ?? '') }]))); setErrs({}); }, [list.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const valueOf = (p: StoragePolicy) => (p.unit === 'backups' ? p.keep_last : p.retention_days);
  const changed = rows.filter((p) => edit[p.category] && (edit[p.category].enabled !== p.enabled || Number(edit[p.category].value) !== valueOf(p)));
  const set = (c: string, k: 'enabled' | 'value', v: boolean | string) => setEdit((e) => ({ ...e, [c]: { ...e[c], [k]: v } }));
  const save = async () => {
    const bad: Record<string, string> = {};
    const body = changed.map((p) => {
      const e = edit[p.category]; const n = Number(e.value);
      if (p.unit === 'backups' ? !(n >= 1 && n <= 100) : !(n >= 7 && n <= 3650)) bad[p.category] = p.unit === 'backups' ? 'Keep 1 to 100 backups.' : '7 to 3650 days.';
      return { category: p.category, enabled: e.enabled, ...(p.unit === 'backups' ? { keep_last: n } : { retention_days: n }) };
    });
    setErrs(bad); if (Object.keys(bad).length) return;
    setBusy(true);
    const r = await api.storagePoliciesSave(body);
    setBusy(false);
    if (!r.ok) {
      const e: Record<string, string> = {};
      Object.entries(r.errors).forEach(([k, v]) => { e[k] = Array.isArray(v) ? v.join(' ') : String(v); });
      setErrs(e); toast(false, r.message); return;
    }
    toast(true, r.message || 'Retention rules saved.');
    list.reload();
  };
  if (list.loading && !list.data) return <Loading />;
  if (list.error) return <div className="alert bad"><CircleAlert />{list.error}</div>;
  const general = Object.entries(errs).filter(([k]) => !rows.some((p) => p.category === k));
  return (
    <Card title="Retention Rules" icon={<Settings2 />} body={false}
      foot={<div className="row between wrap"><span className="cell-sub">Rules that are on run every day. Deleting a file keeps its record; the file shows as removed.</span>
        <button className="btn primary" disabled={!changed.length || busy} onClick={save}>{busy ? <Spinner /> : <Save />}Save{changed.length ? ` (${changed.length})` : ''}</button></div>}>
      {general.length > 0 && <div className="card-body"><div className="alert bad"><CircleAlert />{general.map(([, v]) => v).join(' ')}</div></div>}
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>File Type</th><th>On</th><th>Keep</th><th>Last Run</th><th /></tr></thead>
          <tbody>
            {rows.map((p) => {
              const e = edit[p.category]; if (!e) return null;
              const isDefault = e.enabled === p.default_enabled && Number(e.value) === p.default_value;
              return (
                <tr key={p.category}>
                  <td style={{ maxWidth: 380 }}><div className="cell-main">{p.label}</div><div className="cell-sub">{p.rule}</div></td>
                  <td><Switch checked={e.enabled} onChange={(v) => set(p.category, 'enabled', v)} /></td>
                  <td className="nowrap">
                    <div className="row gap-s">
                      {p.unit === 'backups' && <span className="cell-sub">Last</span>}
                      <input className={`input ${errs[p.category] ? 'err' : ''}`} style={{ width: 84 }} inputMode="numeric" value={e.value} disabled={!e.enabled}
                        onChange={(ev) => set(p.category, 'value', ev.target.value.replace(/\D/g, ''))} aria-label={`${p.label} ${p.unit}`} />
                      <span className="cell-sub">{p.unit === 'backups' ? 'backups' : 'days'}</span>
                    </div>
                    {errs[p.category] && <div className="error" style={{ color: 'var(--red)', fontSize: 12 }}>{errs[p.category]}</div>}
                  </td>
                  <td className="nowrap">{p.last_run_at ? <>{fmtDate(p.last_run_at)}<div className="cell-sub">{fmtNum(p.last_run_files ?? 0)} {p.last_run_files === 1 ? 'file' : 'files'}</div></> : <span className="muted">Never</span>}</td>
                  <td className="act nowrap">
                    <div className="row gap-s">
                      {!isDefault && <button className="btn sm ghost" title="Reset to the default" onClick={() => { set(p.category, 'enabled', p.default_enabled); set(p.category, 'value', String(p.default_value)); }}><RotateCcw />Default</button>}
                      <button className="btn sm" onClick={() => onClean(p.category)}><Eraser />Clean Now</button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

// ============================================================================ clean now
function CleanModal({ target, onClose, onStarted }: { target: CleanTarget | null; onClose: () => void; onStarted: () => void }) {
  const toast = useToast();
  const orgs = useLoad(() => (target ? api.orgList('ALL') : Promise.resolve({ ok: true, status: 200, message: '', data: [], errors: {}, raw: {} } as never)), [!!target]);
  const [value, setValue] = useState('');
  const [org, setOrg] = useState('');
  const [preview, setPreview] = useState<CleanupPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { if (target) { setValue(String(target.value ?? '')); setOrg(''); setPreview(null); setErr(''); } }, [target]);
  if (!target) return null;
  const backups = target.unit === 'backups';
  const body = () => ({ category: target.category, ...(backups ? { keep_last: Number(value) || undefined } : { older_than_days: Number(value) || undefined }), organization_id: org ? Number(org) : undefined });
  const doPreview = async () => {
    setBusy(true); setErr('');
    const r = await api.storagePreview(body());
    setBusy(false);
    if (!r.ok || !r.data) { setErr(Object.values(r.errors)[0]?.[0] || r.message); return; }
    setPreview(r.data);
  };
  const run = async () => {
    setBusy(true); setErr('');
    const r = await api.storageRun(body());
    setBusy(false);
    if (!r.ok) { setErr(Object.values(r.errors)[0]?.[0] || r.message); return; }
    toast(true, 'Clean-up started. Follow it in the log.');
    onStarted();
  };
  return (
    <Modal open onClose={() => !busy && onClose()} wide title={`Clean Now: ${target.label}`} icon={<Eraser />} tone="red"
      footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button>
        {preview ? <button className="btn danger" disabled={busy || preview.files === 0} onClick={run}>{busy ? <Spinner /> : <Trash2 />}Delete {fmtNum(preview.files)} Files</button>
          : <button className="btn primary" disabled={busy} onClick={doPreview}>{busy && <Spinner />}Preview</button>}</>}>
      <div className="stack" style={{ gap: 14 }}>
        {err && <div className="alert bad"><CircleAlert />{err}</div>}
        <div className="form-grid">
          <Field label={backups ? 'Keep The Last' : 'Older Than (Days)'} hint={backups ? 'Backups; older ones are deleted with their row.' : 'Uses the rule’s days when left as it is.'}>
            <input className="input" inputMode="numeric" value={value} onChange={(e) => { setValue(e.target.value.replace(/\D/g, '')); setPreview(null); }} />
          </Field>
          <Field label="Company" hint="Leave as All for every company.">
            <select className="select" value={org} onChange={(e) => { setOrg(e.target.value); setPreview(null); }}>
              <option value="">All Companies</option>
              {(orgs.data ?? []).map((o) => <option key={o.id} value={o.id}>{o.organization_name}</option>)}
            </select>
          </Field>
        </div>
        {preview && (
          <>
            <div className={`alert ${preview.files ? 'warn' : 'ok'}`}><CircleAlert />
              {preview.files ? <>{fmtNum(preview.files)} files{preview.estimated_size ? <>, about <b>{preview.estimated_size}</b></> : ''} will be deleted. This cannot be undone.</> : 'Nothing matches. No files would be deleted.'}
            </div>
            <div className="muted">{preview.rule}</div>
            {preview.by_organization.length > 0 && (
              <div className="table-wrap" style={{ maxHeight: 200 }}>
                <table className="table"><thead><tr><th>Company</th><th className="num">Files</th></tr></thead>
                  <tbody>{preview.by_organization.map((o, i) => <tr key={`${o.organization_id}-${i}`}><td>{o.name}</td><td className="num">{fmtNum(o.files)}</td></tr>)}</tbody></table>
              </div>
            )}
            {preview.sample.length > 0 && <div><div className="section-title" style={{ marginTop: 0 }}>Examples</div><ul className="list-plain mono cell-sub">{preview.sample.map((k) => <li key={k}>{k}</li>)}</ul></div>}
          </>
        )}
      </div>
    </Modal>
  );
}

// ============================================================================ orphans
function OrphanFiles({ onStarted }: { onStarted: () => void }) {
  const toast = useToast();
  const o = useLoad(api.storageOrphans);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const del = async () => {
    setBusy(true);
    const r = await api.storageOrphansDelete();
    setBusy(false); setAsk(false);
    toast(r.ok, r.message || (r.ok ? 'Deleting orphan files.' : 'Could not start.'));
    if (r.ok) onStarted();
  };
  if (o.loading && !o.data) return <Loading />;
  if (o.error) return <div className="alert bad"><CircleAlert />{o.error}</div>;
  const d = o.data!;
  return (
    <div className="stack">
      <div className="grid g3">
        <Stat icon={<FileWarning />} tone={d.files ? 'amber' : 'green'} value={fmtNum(d.files)} label="Orphan Files" />
        <Stat icon={<HardDrive />} tone="violet" value={d.size} label="Space Used" />
        <Stat icon={<History />} tone="cyan" value={d.scanned_at ? ago(d.scanned_at) : 'Never'} label="From The Scan" />
      </div>
      <div className="alert info"><CircleAlert />{d.note}</div>
      {d.running && <div className="alert warn"><Spinner />Orphan clean-up started {ago(d.running.started_at)}.</div>}
      <Card title="By Folder" icon={<FileWarning />} body={false}
        actions={<button className="btn sm danger" disabled={!d.files || !!d.running} onClick={() => setAsk(true)}><Trash2 />Delete Orphan Files</button>}>
        {d.by_folder.length === 0 ? <Empty icon={<FileWarning />} title="No Orphan Files" text={d.scanned_at ? undefined : 'Run a scan on the Usage tab first.'} /> : (
          <div className="table-wrap">
            <table className="table"><thead><tr><th>Folder</th><th className="num">Files</th><th className="num">Size</th></tr></thead>
              <tbody>{d.by_folder.map((f) => <tr key={f.folder}><td className="mono">{f.folder}</td><td className="num">{fmtNum(f.files)}</td><td className="num">{f.size}</td></tr>)}</tbody></table>
          </div>
        )}
      </Card>
      {d.sample.length > 0 && <Card title="Examples"><ul className="list-plain mono cell-sub">{d.sample.map((k) => <li key={k}>{k}</li>)}</ul></Card>}
      <Confirm open={ask} onClose={() => setAsk(false)} onConfirm={del} busy={busy} icon={<Trash2 />} title="Delete Orphan Files"
        text={`Every file is checked again before it is deleted, and only orphans older than ${d.min_age_days} days are removed. This cannot be undone.`} confirmLabel="Delete" />
    </div>
  );
}

// ============================================================================ log
const RUN_TONE: Record<string, 'grey' | 'blue' | 'violet'> = { AUTO: 'grey', MANUAL: 'blue', ORPHAN: 'violet' };
function Log({ categories }: { categories: { id: string; label: string }[] }) {
  const [f, setF] = useState({ run_type: '', category: '', status: '' });
  const logs = useLoad(() => api.storageLogs(f), [f.run_type, f.category, f.status]);
  const rows = logs.data ?? [];
  const running = rows.some((r) => r.status === 'RUNNING');
  useEffect(() => {
    if (!running) return undefined;
    const t = window.setInterval(() => logs.reload(), 15000);
    return () => window.clearInterval(t);
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: keyof typeof f, v: string) => setF((s) => ({ ...s, [k]: v }));
  return (
    <Card body={false}>
      <div className="toolbar">
        <select className="select" value={f.run_type} onChange={(e) => set('run_type', e.target.value)} aria-label="Run type"><option value="">All Runs</option><option value="AUTO">Automatic</option><option value="MANUAL">Manual</option><option value="ORPHAN">Orphans</option></select>
        <select className="select" value={f.category} onChange={(e) => set('category', e.target.value)} aria-label="File type"><option value="">All File Types</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
        <select className="select" value={f.status} onChange={(e) => set('status', e.target.value)} aria-label="Status"><option value="">Any Status</option><option value="RUNNING">Running</option><option value="DONE">Done</option><option value="FAILED">Failed</option></select>
        <button className="btn sm ghost" onClick={() => logs.reload()}><RefreshCw />Refresh</button>
      </div>
      {logs.loading && !logs.data ? <Loading /> : logs.error ? <div className="card-body"><div className="alert bad">{logs.error}</div></div> : rows.length === 0 ? (
        <Empty icon={<ScrollText />} title="No Clean-ups Yet" />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Started</th><th>Run</th><th>File Type</th><th>Company</th><th className="num">Deleted</th><th className="num">Freed</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="nowrap">{fmtDateTime(r.started_at)}<div className="cell-sub">{r.started_by_name || '–'}</div></td>
                  <td><Badge tone={RUN_TONE[r.run_type] ?? 'grey'}>{r.run_type_label}</Badge></td>
                  <td>{r.category_label || '–'}<div className="cell-sub">{r.older_than_days ? `Older than ${r.older_than_days} days` : r.keep_last ? `Keep last ${r.keep_last}` : ''}</div></td>
                  <td>{r.organization?.name || <span className="muted">All</span>}</td>
                  <td className="num">{fmtNum(r.files_deleted)}{r.files_failed > 0 && <div className="cell-sub" style={{ color: 'var(--red)' }}>{fmtNum(r.files_failed)} failed</div>}</td>
                  <td className="num">{r.bytes_estimated ? '~' : ''}{r.size_freed}</td>
                  <td className="nowrap">
                    {r.status === 'RUNNING' ? <span className="row gap-s"><Spinner />Running</span>
                      : r.status === 'FAILED' ? <span title={r.error ?? undefined}><Badge tone="red">Failed</Badge>{r.error && <div className="cell-sub" style={{ maxWidth: 240, whiteSpace: 'normal' }}>{r.error}</div>}</span>
                      : <Badge tone="green">Done</Badge>}
                    {r.finished_at && <div className="cell-sub">{ago(r.finished_at)}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

