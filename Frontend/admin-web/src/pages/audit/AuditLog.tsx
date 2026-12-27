import { useMemo, useState } from 'react';
import { QuickRange } from '../../components/DateRangeBar';
import { useSearchParams } from 'react-router-dom';
import { Activity, Download, KeyRound, ShieldAlert, Users } from 'lucide-react';
import { BarCard, DonutCard, LineCard, StatCard } from '../../components/Charts';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { EmployeeFilter } from '../../components/EmployeePicker';
import { DateField, Toggle } from '../../components/Field';
import { FilterBar, FilterSelect, SearchBox } from '../../components/FilterBar';
import { Modal } from '../../components/Modal';
import { Banner, Card, PageHeader } from '../../components/Page';
import { ServerPager } from '../../components/ServerPager';
import { Tabs } from '../../components/Tabs';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { fmtDate, fmtDateTime, localIso } from '../../core/format';
import { explain } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import { downloadBlob } from '../../core/xlsx';
import type { AuditRow } from '../../models/audit';
import type { Pagination } from '../../models/gatepass';
import * as svc from '../../services/audit';
import './audit.css';

const ACTIONS = [
  ['CREATE', 'Created'], ['UPDATE', 'Changed'], ['DELETE', 'Deleted'], ['UPLOAD', 'Uploaded'], ['DOWNLOAD', 'Downloaded'],
  ['LOGIN', 'Signed in'], ['LOGIN_FAILED', 'Failed sign-in'], ['LOGOUT', 'Signed out'], ['PASSWORD_CHANGE', 'Password changed'],
  ['OTP_SENT', 'OTP sent'], ['OTP_VERIFIED', 'OTP verified'], ['VIEW', 'Viewed'], ['OTHER', 'Other'],
].map(([value, label]) => ({ value, label }));
const ACTION_LABEL = Object.fromEntries(ACTIONS.map((a) => [a.value, a.label]));
const TONE: Record<string, string> = { CREATE: 'good', UPDATE: 'info', DELETE: 'bad', LOGIN_FAILED: 'bad', LOGIN: 'neutral', LOGOUT: 'neutral', PASSWORD_CHANGE: 'pending' };

const iso = localIso;
const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };
const pretty = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

function ActionBadge({ action, label }: { action: string; label?: string }) {
  return <span className={`badge ${TONE[action] ?? 'neutral'}`}>{ACTION_LABEL[action] ?? label ?? action}</span>;
}

/** Audit log (backend batch 41): who did what and when, sign-in history, CSV export. Owner by default. */
export default function AuditLog() {
  const [sp, setSp] = useSearchParams();
  const tab = sp.get('tab') ?? 'overview';
  const [from, setFrom] = useState(daysAgo(6));
  const [to, setTo] = useState(iso(new Date()));
  const [open, setOpen] = useState<number | null>(null);

  return <div className="page stack">
    <PageHeader title="Audit log" subtitle="Every change, upload and sign-in in your company, with who did it, when and from which device. Sensitive numbers are masked." />
    <Tabs tabs={[{ id: 'overview', label: 'Overview' }, { id: 'log', label: 'Activity' }, { id: 'logins', label: 'Sign-ins' }]} active={tab}
      onChange={(t) => setSp(t === 'overview' ? {} : { tab: t }, { replace: true })} />
    <Card><FilterBar>
      <DateField label="From" value={from} onChange={setFrom} max={to} />
      <DateField label="To" value={to} onChange={setTo} min={from} />
      <QuickRange from={from} to={to} onChange={(a, b) => { setFrom(a); setTo(b); }} />
    </FilterBar></Card>
    {tab === 'overview' && <Overview from={from} to={to} onOpen={setOpen} />}
    {tab === 'log' && <Log from={from} to={to} onOpen={setOpen} />}
    {tab === 'logins' && <Logins from={from} to={to} onOpen={setOpen} />}
    {open && <DetailDialog id={open} onClose={() => setOpen(null)} />}
  </div>;
}

function Overview({ from, to, onOpen }: { from: string; to: string; onOpen: (id: number) => void }) {
  const s = useApi(() => svc.summary(from, to), [from, to]);
  const recent = useApi(() => svc.list({ date_from: from, date_to: to, page: 1, page_size: 8 }), [from, to]);
  const d = s.data;
  const period = `${fmtDate(from)} to ${fmtDate(to)}`;
  return <Async loading={s.loading} error={s.error} hasData={!!d} onRetry={s.retry}>
    {d && <>
      <div className="au-stats">
        <StatCard icon={Activity} label="Actions recorded" value={d.total} />
        <StatCard icon={KeyRound} tone="ok" label="Sign-ins" value={d.sign_ins} />
        <StatCard icon={ShieldAlert} tone={d.failed_sign_ins ? 'danger' : 'info'} label="Failed sign-ins" value={d.failed_sign_ins} />
        <StatCard icon={Users} tone="info" label="People active" value={d.top_users.length} />
      </div>
      <div className="au-charts">
        <LineCard title="Activity by day" period={period} data={d.by_day.map((x) => ({ name: fmtDate(x.date).replace(/ \d{4}$/, ''), value: x.count }))} />
        <DonutCard title="By action" period={period} total={d.total}
          data={Object.entries(d.by_action).filter(([, v]) => v > 0).map(([k, v]) => ({ name: ACTION_LABEL[k] ?? pretty(k), value: v }))} />
        <BarCard title="By area" period={period} data={d.by_module.slice(0, 8).map((x) => ({ name: pretty(x.module || 'Other'), value: x.count }))} />
        <BarCard title="Most active people" period={period} data={d.top_users.slice(0, 8).map((x) => ({ name: x.name, value: x.count }))} />
      </div>
      {d.failed_by_ip.length > 0 && <Card>
        <h3>Failed sign-ins by address</h3>
        <p className="small muted">Many failures from one address can mean someone is guessing passwords.</p>
        <div className="au-ips">{d.failed_by_ip.map((x) => <span key={x.ip_address} className="au-ip"><code>{x.ip_address}</code><b>{x.count}</b></span>)}</div>
      </Card>}
      <Card flush>
        <div className="card-head"><h3>Latest activity</h3></div>
        <Async loading={recent.loading} error={recent.error} hasData={!!recent.data} onRetry={recent.retry}>
          <LogTable rows={recent.data ?? []} onOpen={onOpen} />
        </Async>
      </Card>
    </>}
  </Async>;
}

function Log({ from, to, onOpen }: { from: string; to: string; onOpen: (id: number) => void }) {
  const { can } = useAuth();
  const toast = useToast();
  const [module, setModule] = useState('');
  const [action, setAction] = useState('');
  const [employee, setEmployee] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const mods = useApi(() => svc.summary(from, to), [from, to]);
  const filters = { module, action, employee_id: employee ? Number(employee) : undefined, search, date_from: from, date_to: to };
  const list = useApi(() => svc.list({ ...filters, page, page_size: 25 }), [module, action, employee, search, from, to, page]);
  const reset = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };
  const modOpts = useMemo(() => (mods.data?.by_module ?? []).filter((m) => m.module).map((m) => ({ value: m.module, label: pretty(m.module) })), [mods.data]);
  const span = (Date.parse(to) - Date.parse(from)) / 86400000;

  async function exportCsv() {
    if (span > 93) { toast.err('Pick at most 93 days to download.'); return; }
    setBusy(true);
    const r = await svc.exportCsv(filters);
    setBusy(false);
    if (!r.ok || !r.data) { toast.err(explain(r)); return; }
    downloadBlob(r.data.blob, r.data.filename);
  }

  return <>
    <Card><FilterBar>
      <SearchBox onSearch={reset(setSearch)} placeholder="Search description" />
      <FilterSelect value={module} onChange={reset(setModule)} options={modOpts} placeholder="All areas" />
      <FilterSelect value={action} onChange={reset(setAction)} options={ACTIONS} placeholder="All actions" />
      <EmployeeFilter value={employee} onChange={reset(setEmployee)} />
      {can('audit.export') && <button className="btn" disabled={busy} onClick={() => void exportCsv()} title="Download the filtered log as CSV (up to 93 days)">
        <Download size={16} /> {busy ? 'Preparing…' : 'Download CSV'}</button>}
    </FilterBar></Card>
    <Card flush>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        <LogTable rows={list.data ?? []} onOpen={onOpen} />
        <ServerPager pagination={list.raw.pagination as Pagination | undefined} page={page} onPage={setPage} noun="entries" />
      </Async>
    </Card>
  </>;
}

function Logins({ from, to, onOpen }: { from: string; to: string; onOpen: (id: number) => void }) {
  const [employee, setEmployee] = useState('');
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);
  const list = useApi(() => svc.logins({ employee_id: employee ? Number(employee) : undefined, failed_only: failed || undefined, date_from: from, date_to: to, page, page_size: 25 }), [employee, failed, from, to, page]);
  return <>
    <Card><FilterBar>
      <EmployeeFilter value={employee} onChange={(v) => { setEmployee(v); setPage(1); }} />
      <Toggle label="Failed only" checked={failed} onChange={(v) => { setFailed(v); setPage(1); }} />
    </FilterBar></Card>
    <Card flush>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        <DataTable<AuditRow> rows={list.data ?? []} rowKey={(r) => r.id} pageSize={1000} onRowClick={(r) => onOpen(r.id)}
          emptyTitle={failed ? 'No failed sign-ins' : 'No sign-ins in this period'}
          columns={[
            { header: 'When', render: (r) => fmtDateTime(r.created_at) },
            { header: 'Who', render: (r) => <Who r={r} /> },
            { header: 'What', render: (r) => <ActionBadge action={r.action} label={r.action_label} /> },
            { header: 'Device', hideOnMobile: true, render: (r) => r.device ?? '—' },
            { header: 'Address', hideOnMobile: true, render: (r) => r.ip_address ? <code>{r.ip_address}</code> : '—' },
          ]} />
        <ServerPager pagination={list.raw.pagination as Pagination | undefined} page={page} onPage={setPage} noun="entries" />
      </Async>
    </Card>
  </>;
}

function Who({ r }: { r: AuditRow }) {
  if (!r.user) return <span className="muted">System</span>;
  return <div><b>{r.user.name || r.user.username}</b>{r.user.employee_code && <div className="small muted">{r.user.employee_code}</div>}</div>;
}

function LogTable({ rows, onOpen }: { rows: AuditRow[]; onOpen: (id: number) => void }) {
  return <DataTable<AuditRow> rows={rows} rowKey={(r) => r.id} pageSize={1000} onRowClick={(r) => onOpen(r.id)}
    emptyTitle="Nothing recorded" emptyHint="Try a wider date range or clear the filters."
    columns={[
      { header: 'When', render: (r) => <span className="nowrap">{fmtDateTime(r.created_at)}</span> },
      { header: 'Who', render: (r) => <Who r={r} /> },
      { header: 'Action', render: (r) => <ActionBadge action={r.action} label={r.action_label} /> },
      { header: 'What', render: (r) => <div><div>{r.description || '—'}</div><div className="small muted">{[r.module && pretty(r.module), r.object_type && `${r.object_type}${r.object_id ? ` #${r.object_id}` : ''}`].filter(Boolean).join(' · ')}{r.has_changes ? ' · has changes' : ''}</div></div> },
      { header: 'Device', hideOnMobile: true, render: (r) => <div className="small">{r.device ?? '—'}{r.ip_address && <div className="muted"><code>{r.ip_address}</code></div>}</div> },
    ]} />;
}

const show = (v: unknown) => (v === null || v === undefined || v === '' ? <span className="muted">empty</span> : typeof v === 'object' ? <code>{JSON.stringify(v)}</code> : String(v));

function DetailDialog({ id, onClose }: { id: number; onClose: () => void }) {
  const d = useApi(() => svc.detail(id), [id]);
  const e = d.data;
  return <Modal open title="Audit entry" width={680} onClose={onClose} footer={<button className="btn" onClick={onClose}>Close</button>}>
    <Async loading={d.loading} error={d.error} hasData={!!e} onRetry={d.retry}>
      {e && <div className="stack">
        <div className="au-head">
          <ActionBadge action={e.action} label={e.action_label} />
          <b>{e.description || pretty(e.action)}</b>
        </div>
        <dl className="info-grid cols-2">
          <div><dt>When</dt><dd>{fmtDateTime(e.created_at)}</dd></div>
          <div><dt>Who</dt><dd>{e.user ? `${e.user.name || e.user.username}${e.user.employee_code ? ` (${e.user.employee_code})` : ''}` : 'System'}</dd></div>
          <div><dt>Area</dt><dd>{e.module ? pretty(e.module) : '—'}</dd></div>
          <div><dt>Record</dt><dd>{e.object_type ? `${e.object_type}${e.object_id ? ` #${e.object_id}` : ''}` : '—'}</dd></div>
          <div><dt>Device</dt><dd>{e.device ?? '—'}</dd></div>
          <div><dt>Address</dt><dd>{e.ip_address ?? '—'}</dd></div>
        </dl>
        {e.changes.length > 0 ? <div>
          <b className="small">What changed</b>
          <table className="au-diff"><thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead>
            <tbody>{e.changes.map((c) => <tr key={c.field}><td>{pretty(c.field)}</td><td className="au-old">{show(c.old)}</td><td className="au-new">{show(c.new)}</td></tr>)}</tbody>
          </table>
        </div> : (e.new_data || e.old_data) ? <div>
          <b className="small">{e.new_data ? 'Saved values' : 'Removed values'}</b>
          <table className="au-diff"><tbody>{Object.entries((e.new_data ?? e.old_data) as Record<string, unknown>).map(([k, v]) => <tr key={k}><td>{pretty(k)}</td><td>{show(v)}</td></tr>)}</tbody></table>
        </div> : <Banner kind="info">No field changes were recorded for this action.</Banner>}
        {e.request_path && <span className="small muted">{e.request_method} {e.request_path}</span>}
      </div>}
    </Async>
  </Modal>;
}
