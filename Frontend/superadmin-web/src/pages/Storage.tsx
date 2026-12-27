/** Storage management (batch 48): usage, policies, clean now, orphan files, cleanup log. */
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Building2, CircleAlert, Eraser, FileQuestion, Files, HardDrive, History, Loader2, RefreshCw, RotateCcw, Save, Settings2, Trash2,
} from 'lucide-react';
import { ago, fmtDateTime, fmtNum } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Confirm, Empty, Field, Loading, Modal, PageHead, Pager, Spinner, Stat, Switch, Tabs, usePaged, Pagination as PageBar } from '../components/ui';
import type { Tone } from '../components/ui';
import * as api from '../services/api';
import { UnsavedBar } from '../core/unsaved';
import type { Organization, StPolicy, StPreview } from '../services/models';

type Tab = 'usage' | 'policies' | 'orphans' | 'log';
const PALETTE = ['#3355ff', '#0f9d6b', '#c47a06', '#7c3aed', '#0891b2', '#dc3545', '#64748b', '#f472b6', '#22c55e', '#a855f7', '#0ea5e9', '#f59e0b'];

export default function Storage() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'usage';
  const [clean, setClean] = useState<string | null>(null);
  const orgs = useLoad(() => api.orgList('ALL'));
  const go = (t: Tab) => setParams({ tab: t }, { replace: true });
  return (
    <>
      <PageHead icon={<HardDrive />} title="Storage" sub="File usage across every company, and automatic cleanup" />
      <Tabs value={tab} onChange={go} items={[
        { id: 'usage', label: 'Usage', icon: <HardDrive /> },
        { id: 'policies', label: 'Policies', icon: <Settings2 /> },
        { id: 'orphans', label: 'Orphan Files', icon: <FileQuestion /> },
        { id: 'log', label: 'Cleanup Log', icon: <History /> },
      ]} />
      {tab === 'usage' && <Usage onClean={setClean} />}
      {tab === 'policies' && <Policies onClean={setClean} />}
      {tab === 'orphans' && <Orphans onDone={() => go('log')} />}
      {tab === 'log' && <Log orgs={orgs.data ?? []} />}
      <CleanModal category={clean} orgs={orgs.data ?? []} onClose={() => setClean(null)} onStarted={() => { setClean(null); go('log'); }} />
    </>
  );
}

// ---------------------------------------------------------------- usage
function Usage({ onClean }: { onClean: (c: string) => void }) {
  const toast = useToast();
  const u = useLoad(api.stUsage);
  const [busy, setBusy] = useState(false);
  const running = !!u.data?.running;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => u.reload(), 30000);
    return () => clearInterval(t);
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps
  const refresh = async () => {
    setBusy(true);
    const r = await api.stRefresh();
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Scan started.' : 'Could not start.'));
    u.reload();
  };
  const l = u.data?.latest;
  const cats = useMemo(() => [...(l?.by_category ?? [])].sort((a, b) => b.bytes - a.bytes), [l]);
  const [sort, setSort] = useState<'bytes' | 'files' | 'name'>('bytes');
  const orgRows = useMemo(() => [...(l?.by_organization ?? [])].sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : b[sort] - a[sort]), [l, sort]);
  const paged = usePaged(orgRows, 15);
  const hist = [...(u.data?.history ?? [])].reverse();
  const max = Math.max(1, ...hist.map((h) => h.total_bytes));
  const refreshBtn = (
    <button className="btn sm" disabled={busy || running} onClick={refresh}>{busy || running ? <Loader2 className="spin" /> : <RefreshCw />}{running ? 'Scanning' : 'Refresh Now'}</button>
  );

  if (u.loading && !u.data) return <Loading />;
  if (u.error) return <div className="alert bad">{u.error}</div>;
  if (!l) return <Card><Empty icon={<HardDrive />} title={running ? 'Scanning' : 'No Scan Yet'} text={running ? 'This page updates every 30 seconds.' : undefined} action={refreshBtn} /></Card>;
  const total = Math.max(1, cats.reduce((s, c) => s + c.bytes, 0));

  return (
    <div className="stack">
      <div className="grid g4">
        <Stat icon={<HardDrive />} tone="blue" value={l.total_size} label="Total Size" />
        <Stat icon={<Files />} tone="violet" value={fmtNum(l.total_files)} label="Files" />
        <Stat icon={<FileQuestion />} tone="amber" value={l.orphan_size} label={`Orphans (${fmtNum(l.orphan_files)} Files)`} href="/storage?tab=orphans" />
        <Stat icon={<History />} tone="cyan" value={ago(l.finished_at)} label="Last Scan" />
      </div>
      {running && <div className="alert info"><Loader2 className="spin" />Scanning now. This page updates every 30 seconds.</div>}

      <div className="split">
        <Card title="By Category" icon={<Files />} actions={refreshBtn}>
          <div className="bar-h mb">{cats.map((c, i) => <span key={c.category} title={`${c.label} ${c.size}`} style={{ width: `${(c.bytes / total) * 100}%`, background: PALETTE[i % PALETTE.length] }} />)}</div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Category</th><th className="num">Files</th><th className="num">Size</th><th /></tr></thead>
              <tbody>{cats.map((c, i) => (
                <tr key={c.category}>
                  <td><div className="row gap-s"><span style={{ width: 10, height: 10, borderRadius: 3, background: PALETTE[i % PALETTE.length], flexShrink: 0 }} />{c.label}</div></td>
                  <td className="num">{fmtNum(c.files)}</td>
                  <td className="num nowrap">{c.size}</td>
                  <td className="num">{c.deletable
                    ? <button className="btn sm" onClick={() => onClean(c.category)}><Eraser />Clean</button>
                    : <Badge tone="grey">Kept</Badge>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
        <Card title="Trend" icon={<History />}>
          {hist.length < 2 ? <div className="muted">Trend shows after two scans.</div> : (
            <>
              <div className="trend">{hist.map((h) => <div key={h.id} title={`${fmtDateTime(h.finished_at)} · ${h.total_size}`} style={{ height: `${(h.total_bytes / max) * 100}%` }} />)}</div>
              <div className="row mt-s cell-sub" style={{ justifyContent: 'space-between' }}><span>{fmtDateTime(hist[0].finished_at)}</span><span>{hist[hist.length - 1].total_size}</span></div>
            </>
          )}
        </Card>
      </div>

      <Card title="By Company" icon={<Building2 />} body={false} actions={
        <select className="select" style={{ height: 30 }} value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
          <option value="bytes">Largest First</option><option value="files">Most Files</option><option value="name">Name</option>
        </select>}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Company</th><th className="num">Files</th><th className="num">Size</th></tr></thead>
            <tbody>{paged.slice.map((o, i) => (
              <tr key={`${o.organization_id}-${i}`}>
                <td>{o.unlinked ? <span className="muted">Not Linked To A Record</span> : o.organization_id == null ? <span className="muted">Platform</span> : o.name}</td>
                <td className="num">{fmtNum(o.files)}</td><td className="num nowrap">{o.size}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <Pager {...paged} />
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- policies
type Draft = { enabled: boolean; value: string };
function Policies({ onClean }: { onClean: (c: string) => void }) {
  const toast = useToast();
  const p = useLoad(api.stPolicies);
  const [draft, setDraft] = useState<Record<string, Draft>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const val = (x: StPolicy) => String((x.unit === 'backups' ? x.keep_last : x.retention_days) ?? '');
  useEffect(() => {
    if (!p.data) return;
    const d: Record<string, Draft> = {};
    p.data.forEach((x) => { d[x.category] = { enabled: x.enabled, value: val(x) }; });
    setDraft(d); setErrors({});
  }, [p.data]);
  const changed = (p.data ?? []).filter((x) => draft[x.category] && (draft[x.category].enabled !== x.enabled || draft[x.category].value !== val(x)));
  const set = (c: string, f: Partial<Draft>) => setDraft((s) => ({ ...s, [c]: { ...s[c], ...f } }));
  const save = async () => {
    setBusy(true); setErrors({});
    const body = changed.map((x) => {
      const d = draft[x.category];
      return { category: x.category, enabled: d.enabled, [x.unit === 'backups' ? 'keep_last' : 'retention_days']: Number(d.value) };
    });
    const r = await api.stPoliciesSave(body);
    setBusy(false);
    if (!r.ok) {
      const e: Record<string, string> = {};
      Object.entries(r.errors).forEach(([k, v]) => { const m = /^([A-Z_]+)/.exec(k); e[m ? m[1] : k] = v[0]; });
      setErrors(e);
      toast(false, r.message);
      return;
    }
    toast(true, r.message || 'Policies saved.');
    if (r.data) p.setData(r.data); else p.reload();
  };
  if (p.loading && !p.data) return <Loading />;
  if (p.error) return <div className="alert bad">{p.error}</div>;
  return (
    <Card body={false} title="Cleanup Policies" icon={<Settings2 />} actions={
      <button className="btn primary sm" disabled={!changed.length || busy} onClick={save}>{busy ? <Spinner /> : <Save />}Save{changed.length ? ` (${changed.length})` : ''}</button>}>
      <div className="check-list">
        {(p.data ?? []).map((x) => {
          const d = draft[x.category] ?? { enabled: x.enabled, value: val(x) };
          const isDefault = d.enabled === x.default_enabled && d.value === String(x.default_value);
          return (
            <div key={x.category} style={{ alignItems: 'center' }}>
              <Switch checked={d.enabled} onChange={(v) => set(x.category, { enabled: v })} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="cell-main">{x.label}</div>
                <div className="cell-sub">{x.rule}</div>
                <div className="cell-sub">{x.last_run_at ? `Last run ${ago(x.last_run_at)} · ${fmtNum(x.last_run_files)} files` : 'Not run yet'}</div>
                {errors[x.category] && <div className="error" style={{ color: 'var(--red)', fontSize: 12.5 }}>{errors[x.category]}</div>}
              </div>
              <div className="row gap-s">
                <span className="cell-sub">{x.unit === 'backups' ? 'Keep Last' : 'After'}</span>
                <input className="input" style={{ width: 80 }} type="number" min={x.unit === 'backups' ? 1 : 7} max={x.unit === 'backups' ? 100 : 3650}
                  value={d.value} disabled={!d.enabled} onChange={(e) => set(x.category, { value: e.target.value })} />
                <span className="cell-sub" style={{ width: 52 }}>{x.unit === 'backups' ? 'Backups' : 'Days'}</span>
                <button className="icon-btn" title="Reset To Default" disabled={isDefault} onClick={() => set(x.category, { enabled: x.default_enabled, value: String(x.default_value) })}><RotateCcw /></button>
                <button className="btn sm" onClick={() => onClean(x.category)}><Eraser />Clean Now</button>
              </div>
            </div>
          );
        })}
      </div>
    <UnsavedBar dirty={changed.length > 0} busy={busy} onSave={() => void save()} onDiscard={() => { if (p.data) { const d: Record<string, Draft> = {}; p.data.forEach((x) => { d[x.category] = { enabled: x.enabled, value: val(x) }; }); setDraft(d); setErrors({}); } }} saveLabel={`Save ${changed.length} Change${changed.length === 1 ? '' : 's'}`} />
    </Card>
  );
}

// ---------------------------------------------------------------- clean now
function CleanModal({ category, orgs, onClose, onStarted }: { category: string | null; orgs: Organization[]; onClose: () => void; onStarted: () => void }) {
  const toast = useToast();
  const policies = useLoad(api.stPolicies);
  const [cat, setCat] = useState('');
  const [value, setValue] = useState('');
  const [org, setOrg] = useState('');
  const [preview, setPreview] = useState<StPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const pol = policies.data?.find((x) => x.category === cat);
  const backups = pol?.unit === 'backups';
  useEffect(() => {
    if (!category) return;
    setCat(category); setOrg(''); setPreview(null); setMsg('');
  }, [category]);
  useEffect(() => { if (pol) setValue(String((backups ? pol.keep_last : pol.retention_days) ?? pol.default_value)); }, [pol, backups]);
  const body = () => ({ category: cat, ...(value ? (backups ? { keep_last: Number(value) } : { older_than_days: Number(value) }) : {}), ...(org ? { organization_id: Number(org) } : {}) });
  useEffect(() => {
    if (!category || !cat || !value) return;
    let live = true;
    const t = setTimeout(async () => {
      setBusy(true); setMsg('');
      const r = await api.stPreview(body());
      if (!live) return;
      setBusy(false);
      if (r.ok) setPreview(r.data);
      else {
        setPreview(null);
        const e = r.errors ?? {};
        setMsg(e.older_than_days ? 'Use at least 7 days (up to 3650). Newer files are never cleaned, so uploads in progress stay safe.'
          : e.keep_last ? 'Keep between 1 and 100 backups.'
          : Object.values(e)[0]?.[0] || r.message);
      }
    }, 400);
    return () => { live = false; clearTimeout(t); };
  }, [category, cat, value, org]); // eslint-disable-line react-hooks/exhaustive-deps
  const run = async () => {
    setBusy(true);
    const r = await api.stRun(body());
    setBusy(false);
    if (!r.ok) { setMsg(r.message); return; }
    toast(true, r.message || 'Cleanup started.');
    onStarted();
  };
  return (
    <Modal open={!!category} onClose={onClose} title="Clean Now" icon={<Eraser />} tone="red"
      footer={<><button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn danger" disabled={busy || !preview?.files} onClick={run}>{busy ? <Spinner /> : <Trash2 />}Delete {preview ? fmtNum(preview.files) : ''} Files</button></>}>
      <div className="stack" style={{ gap: 14 }}>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        <div className="form-grid">
          <Field label="Category" full>
            <select className="select" value={cat} onChange={(e) => setCat(e.target.value)}>
              {(policies.data ?? []).map((x) => <option key={x.category} value={x.category}>{x.label}</option>)}
            </select>
          </Field>
          <Field label={backups ? 'Keep Last (Backups)' : 'Older Than (Days)'} hint={backups ? '1 to 100 newest automatic backups are kept.' : 'At least 7 days.'}>
            <input className="input" type="number" min={backups ? 1 : 7} max={backups ? 100 : 3650} value={value} onChange={(e) => setValue(e.target.value)} onBlur={() => { const n = Number(value); if (value && !backups && n < 7) setValue('7'); }} />
          </Field>
          <Field label="Company">
            <select className="select" value={org} onChange={(e) => setOrg(e.target.value)}>
              <option value="">All Companies</option>
              {orgs.map((o) => <option key={o.id} value={o.id}>{o.organization_name}</option>)}
            </select>
          </Field>
        </div>
        {pol && <div className="cell-sub">{pol.rule}</div>}
        {preview && (
          <>
            <div className={`alert ${preview.files ? 'warn' : 'ok'}`}><CircleAlert />
              {preview.files ? <>{fmtNum(preview.files)} files{preview.estimated_size ? `, about ${preview.estimated_size}` : ' (size unknown until a storage scan runs)'} will be removed{org ? ' for this company' : ' across all companies'}. Records stay; only the file goes. This cannot be undone.</> : 'Nothing to clean with these settings.'}
            </div>
            {preview.by_organization.length > 0 && (
              <div className="cell-sub">{preview.by_organization.slice(0, 8).map((o) => `${o.name || 'Platform'} ${fmtNum(o.files)}`).join(' · ')}</div>
            )}
            {preview.sample.length > 0 && <div className="sample">{preview.sample.join('\n')}</div>}
          </>
        )}
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- orphans
function Orphans({ onDone }: { onDone: () => void }) {
  const toast = useToast();
  const o = useLoad(api.stOrphans);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const del = async () => {
    setBusy(true);
    const r = await api.stOrphansDelete();
    setBusy(false); setAsk(false);
    toast(r.ok, r.message || (r.ok ? 'Started.' : 'Failed.'));
    if (r.ok) onDone();
  };
  if (o.loading && !o.data) return <Loading />;
  if (o.error) return <div className="alert bad">{o.error}</div>;
  const d = o.data!;
  return (
    <div className="stack">
      <div className="grid g3">
        <Stat icon={<HardDrive />} tone="amber" value={d.size} label="Orphan Size" />
        <Stat icon={<Files />} tone="violet" value={fmtNum(d.files)} label="Orphan Files" />
        <Stat icon={<History />} tone="cyan" value={d.scanned_at ? ago(d.scanned_at) : 'Never'} label="From Scan" />
      </div>
      <div className="alert info"><CircleAlert />{d.note}</div>
      {d.running && <div className="alert warn"><Loader2 className="spin" />A delete is running.</div>}
      <div className="split">
        <Card title="By Folder" icon={<Files />} body={false}>
          {d.by_folder.length === 0 ? <Empty icon={<FileQuestion />} title="No Orphan Files" /> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Folder</th><th className="num">Files</th><th className="num">Size</th></tr></thead>
                <tbody>{d.by_folder.map((f) => <tr key={f.folder}><td className="mono">{f.folder}</td><td className="num">{fmtNum(f.files)}</td><td className="num">{f.size}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </Card>
        <Card title="Delete" icon={<Trash2 />}>
          <div className="stack" style={{ gap: 12 }}>
            <div className="cell-sub">Only files older than {d.min_age_days} days that no record uses.</div>
            <button className="btn danger" disabled={!d.files || !!d.running} onClick={() => setAsk(true)}><Trash2 />Delete Orphan Files</button>
            {d.sample.length > 0 && <div className="sample">{d.sample.join('\n')}</div>}
          </div>
        </Card>
      </div>
      <Confirm open={ask} onClose={() => setAsk(false)} onConfirm={del} busy={busy} title="Delete Orphan Files?" icon={<Trash2 />} permanent
        text={`About ${fmtNum(d.files)} files (${d.size}). These files are not linked to any record. Each one is checked again before it is deleted. Database backups are never touched.`} confirmLabel="Delete" />
    </div>
  );
}

// ---------------------------------------------------------------- log
const RUN_TONE: Record<string, Tone> = { AUTO: 'grey', MANUAL: 'blue', ORPHAN: 'violet' };
const STATUS_TONE: Record<string, Tone> = { RUNNING: 'blue', DONE: 'green', FAILED: 'red' };

function Log({ orgs }: { orgs: Organization[] }) {
  const policies = useLoad(api.stPolicies);
  const [runType, setRunType] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [org, setOrg] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(25);
  const [pg, setPg] = useState<{ total?: number; total_pages?: number } | null>(null);
  const logs = useLoad(() => api.stLogs({ page, page_size: size, ...(runType ? { run_type: runType } : {}), ...(category ? { category } : {}), ...(status ? { status } : {}), ...(org ? { organization_id: Number(org) } : {}) }).then((r) => { setPg((r.raw?.pagination as { total?: number; total_pages?: number }) ?? null); return r; }),
    [runType, category, status, org, page, size]);
  useEffect(() => { setPage(1); }, [runType, category, status, org]);
  const running = (logs.data ?? []).some((l) => l.status === 'RUNNING');
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => logs.reload(), 15000);
    return () => clearInterval(t);
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = logs.data ?? [];
  return (
    <Card body={false}>
      <div className="toolbar">
        <div className="chips">
          {['', 'AUTO', 'MANUAL', 'ORPHAN'].map((t) => <button key={t || 'all'} className={`chip ${runType === t ? 'on' : ''}`} onClick={() => setRunType(t)}>{t ? t[0] + t.slice(1).toLowerCase() : 'All'}</button>)}
        </div>
        <select className="select" style={{ maxWidth: 200 }} value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All Categories</option>
          {(policies.data ?? []).map((x) => <option key={x.category} value={x.category}>{x.label}</option>)}
        </select>
        <select className="select" style={{ maxWidth: 150 }} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All Statuses</option><option value="RUNNING">Running</option><option value="DONE">Done</option><option value="FAILED">Failed</option>
        </select>
        <select className="select" style={{ maxWidth: 200 }} value={org} onChange={(e) => setOrg(e.target.value)}>
          <option value="">All Companies</option>
          {orgs.map((o) => <option key={o.id} value={o.id}>{o.organization_name}</option>)}
        </select>
      </div>
      {logs.loading && !logs.data ? <Loading /> : logs.error ? <div className="card-body"><div className="alert bad">{logs.error}</div></div> : rows.length === 0 ? (
        <Empty icon={<History />} title="No Cleanups Yet" />
      ) : (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Started</th><th>Run</th><th>Category</th><th>Company</th><th>Rule</th><th>Status</th><th className="num">Files</th><th className="num">Freed</th><th>By</th></tr></thead>
              <tbody>{rows.map((l) => (
                <tr key={l.id}>
                  <td className="nowrap">{fmtDateTime(l.started_at)}</td>
                  <td><Badge tone={RUN_TONE[l.run_type] ?? 'grey'}>{l.run_type_label || l.run_type}</Badge></td>
                  <td>{l.category_label || <span className="muted">–</span>}</td>
                  <td>{l.organization?.name || <span className="muted">All</span>}</td>
                  <td className="nowrap muted">{l.keep_last ? `Keep ${l.keep_last}` : l.older_than_days ? `${l.older_than_days} Days` : '–'}</td>
                  <td title={l.error || undefined}>
                    <Badge tone={STATUS_TONE[l.status] ?? 'grey'} icon={l.status === 'RUNNING' ? <Loader2 className="spin" /> : undefined}>{l.status[0] + l.status.slice(1).toLowerCase()}</Badge>
                    {l.error && <div className="cell-sub" style={{ color: 'var(--red)', maxWidth: 220 }}>{l.error}</div>}
                  </td>
                  <td className="num">{fmtNum(l.files_deleted)}{l.files_failed > 0 && <div className="cell-sub" style={{ color: 'var(--red)' }}>{l.files_failed} Failed</div>}</td>
                  <td className="num nowrap">{l.bytes_estimated ? '~' : ''}{l.size_freed}</td>
                  <td className="muted">{l.started_by_name || '–'}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <PageBar page={page} pages={pg?.total_pages ?? undefined} total={pg?.total ?? undefined} noun="cleanups" hasNext={pg ? undefined : rows.length >= size} size={size} onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} sizes={[25, 50, 100]} />
        </>
      )}
    </Card>
  );
}

