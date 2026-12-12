import { useEffect, useState } from 'react';
import { CircleAlert, Globe, KeyRound, LogIn, LogOut, Monitor, Pencil, Plus, ScrollText, Search, ShieldAlert, Trash2, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { ago, fmtDateTime, fullName, titleCase } from '../core/format';
import type { Pagination } from '../core/types';
import { useLoad } from '../core/useLoad';
import { Avatar, Badge, Card, Empty, Loading, PageHead } from '../components/ui';
import type { Tone } from '../components/ui';
import * as api from '../services/api';
import type { AuditRow } from '../services/models';

const ACTIONS: { id: string; label: string; tone: Tone; icon: ReactNode }[] = [
  { id: 'LOGIN', label: 'Login', tone: 'green', icon: <LogIn /> },
  { id: 'LOGIN_FAILED', label: 'Login Failed', tone: 'red', icon: <ShieldAlert /> },
  { id: 'LOGOUT', label: 'Logout', tone: 'grey', icon: <LogOut /> },
  { id: 'CREATE', label: 'Create', tone: 'blue', icon: <Plus /> },
  { id: 'UPDATE', label: 'Update', tone: 'violet', icon: <Pencil /> },
  { id: 'DELETE', label: 'Delete', tone: 'red', icon: <Trash2 /> },
  { id: 'PASSWORD_CHANGE', label: 'Password Change', tone: 'amber', icon: <KeyRound /> },
  { id: 'VIEW', label: 'View', tone: 'grey', icon: null },
  { id: 'UPLOAD', label: 'Upload', tone: 'cyan', icon: null },
  { id: 'DOWNLOAD', label: 'Download', tone: 'cyan', icon: null },
  { id: 'OTP_SENT', label: 'OTP Sent', tone: 'grey', icon: null },
  { id: 'OTP_VERIFIED', label: 'OTP Verified', tone: 'grey', icon: null },
  { id: 'OTHER', label: 'Other', tone: 'grey', icon: null },
];
const actionOf = (id: string) => ACTIONS.find((a) => a.id === id) ?? { id, label: titleCase(id), tone: 'grey' as Tone, icon: null };

const BLANK = { organization_id: '', action: '', user_id: '', module: '', date_from: '', date_to: '', search: '' };

export default function AuditLog() {
  const orgs = useLoad(api.orgList);
  const users = useLoad(api.userList);
  const [f, setF] = useState(BLANK);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  const [pg, setPg] = useState<Pagination | null>(null);
  const [error, setError] = useState('');

  useEffect(() => { const t = setTimeout(() => setF((s) => (s.search === search ? s : { ...s, search })), 350); return () => clearTimeout(t); }, [search]);
  useEffect(() => { setPage(1); }, [f]);
  useEffect(() => {
    let live = true;
    const body: Record<string, unknown> = { page, page_size: 50 };
    (Object.keys(f) as (keyof typeof BLANK)[]).forEach((k) => { if (f[k]) body[k] = f[k]; });
    setRows(null);
    api.auditList(body).then((r) => {
      if (!live) return;
      if (r.ok) { setRows(r.data ?? []); setPg((r.raw.pagination as Pagination) ?? null); setError(''); } else { setError(r.message); setRows([]); }
    });
    return () => { live = false; };
  }, [f, page]);

  const set = (k: keyof typeof BLANK, v: string) => setF((s) => ({ ...s, [k]: v }));
  const filtered = (Object.keys(BLANK) as (keyof typeof BLANK)[]).some((k) => f[k]);

  return (
    <>
      <PageHead icon={<ScrollText />} title="Audit Log" sub="Activity across every company and the platform" />
      <Card body={false}>
        <div className="toolbar">
          <div className="chips">
            <button className={`chip ${!f.action ? 'on' : ''}`} onClick={() => set('action', '')}>All</button>
            {ACTIONS.slice(0, 7).map((a) => <button key={a.id} className={`chip ${f.action === a.id ? 'on' : ''}`} onClick={() => set('action', a.id)}>{a.label}</button>)}
          </div>
        </div>
        <div className="toolbar">
          <div className="input-wrap"><Search /><input className="input" placeholder="Search Activity" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <select className="select" value={f.organization_id} onChange={(e) => set('organization_id', e.target.value)}>
            <option value="">All Companies</option>
            <option value="none">Platform Only</option>
            {(orgs.data ?? []).map((o) => <option key={o.id} value={o.id}>{o.organization_name}</option>)}
          </select>
          <select className="select" value={f.user_id} onChange={(e) => set('user_id', e.target.value)}>
            <option value="">Anyone</option>
            {(users.data ?? []).map((u) => <option key={u.id} value={u.id}>{fullName(u)}</option>)}
          </select>
          <select className="select" value={ACTIONS.slice(0, 7).some((a) => a.id === f.action) ? '' : f.action} onChange={(e) => set('action', e.target.value)} title="More Actions">
            <option value="">More Actions</option>
            {ACTIONS.slice(7).map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
          <input className="input" style={{ width: 130 }} placeholder="Module" value={f.module} onChange={(e) => set('module', e.target.value.toUpperCase())} />
          <input className="input" style={{ width: 150 }} type="date" title="From" value={f.date_from} onChange={(e) => set('date_from', e.target.value)} />
          <input className="input" style={{ width: 150 }} type="date" title="To" value={f.date_to} onChange={(e) => set('date_to', e.target.value)} />
          {filtered && <button className="btn ghost" onClick={() => { setF(BLANK); setSearch(''); }}><X />Clear</button>}
        </div>
        {error ? <div className="card-body"><div className="alert bad"><CircleAlert />{error}</div></div> : !rows ? <Loading /> : rows.length === 0 ? (
          <Empty icon={<ScrollText />} title="No Activity" />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Activity</th><th>Company</th><th>Source</th></tr></thead>
                <tbody>
                  {rows.map((r) => {
                    const a = actionOf(r.action);
                    return (
                      <tr key={r.id}>
                        <td className="nowrap"><div>{ago(r.created_at)}</div><div className="cell-sub">{fmtDateTime(r.created_at)}</div></td>
                        <td>
                          {r.user ? (
                            <div className="who">
                              <Avatar name={r.user.name} />
                              <div><div className="cell-main">{r.user.name}</div><div className="cell-sub">@{r.user.username}{r.user.employee_code ? ` · ${r.user.employee_code}` : ''}</div></div>
                            </div>
                          ) : <span className="muted">Unknown</span>}
                        </td>
                        <td><Badge tone={a.tone} icon={a.icon}>{r.action_label || a.label}</Badge></td>
                        <td style={{ maxWidth: 420 }}>
                          <div style={{ overflowWrap: 'anywhere' }}>{r.description || '–'}</div>
                          <div className="cell-sub">{[r.module && titleCase(r.module), r.object_type, r.object_id && `#${r.object_id}`].filter(Boolean).join(' · ')}</div>
                        </td>
                        <td>{r.organization?.name ?? <Badge tone="violet">Platform</Badge>}</td>
                        <td className="nowrap">
                          {r.ip_address && <div className="row gap-s cell-sub"><Globe size={13} />{r.ip_address}</div>}
                          {r.device && <div className="row gap-s cell-sub"><Monitor size={13} />{r.device}</div>}
                          {!r.ip_address && !r.device && <span className="muted">–</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {pg && (
              <div className="pager">
                <span>Page {pg.page} of {Math.max(1, pg.total_pages)} · {pg.total} entries</span>
                <div className="btns">
                  <button className="btn sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
                  <button className="btn sm" disabled={page >= pg.total_pages} onClick={() => setPage(page + 1)}>Next</button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>
    </>
  );
}
