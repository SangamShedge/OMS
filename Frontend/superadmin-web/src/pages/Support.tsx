import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlarmClock, BarChart3, CircleAlert, CircleCheck, Inbox, LifeBuoy, ListFilter, Save, Search, Settings2, Star, Timer, UserX } from 'lucide-react';
import { ago, fmtNum } from '../core/format';
import type { Pagination } from '../core/types';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Empty, Field, Loading, PageHead, Spinner, Stat, Switch, Tabs, Pagination as PageBar } from '../components/ui';
import { CATEGORIES, PRIORITIES, TICKET_STATUS, categoryOf, priorityOf, statusOf } from '../config/labels';
import * as api from '../services/api';
import { UnsavedBar } from '../core/unsaved';
import { check, checkAll, rules as R } from '../core/validate';
import type { SupportSettings, TicketRow } from '../services/models';

type Tab = 'queue' | 'dashboard' | 'settings';

export default function Support() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'queue';
  const setTab = (t: Tab) => { const p = new URLSearchParams(params); p.set('tab', t); setParams(p, { replace: true }); };
  return (
    <>
      <PageHead icon={<LifeBuoy />} title="Support" sub="Tickets raised by organizations" />
      <Tabs value={tab} onChange={setTab} items={[
        { id: 'queue', label: 'Queue', icon: <Inbox /> },
        { id: 'dashboard', label: 'Dashboard', icon: <BarChart3 /> },
        { id: 'settings', label: 'Settings', icon: <Settings2 /> },
      ]} />
      {tab === 'queue' && <Queue />}
      {tab === 'dashboard' && <Dashboard />}
      {tab === 'settings' && <SettingsTab />}
    </>
  );
}

// ---------------------------------------------------------------- queue
function Queue() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const orgs = useLoad(api.orgList);
  const settings = useLoad(() => api.supportSettings());
  const [f, setF] = useState({
    status: 'OPEN_ANY', priority: '', category: '', assigned_to: '', organization_id: params.get('organization_id') || '',
    overdue: false, order: 'activity', search: '',
  });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(25);
  const [rows, setRows] = useState<TicketRow[] | null>(null);
  const [pg, setPg] = useState<Pagination | null>(null);
  const [error, setError] = useState('');

  useEffect(() => { const t = setTimeout(() => setF((s) => ({ ...s, search })), 350); return () => clearTimeout(t); }, [search]);
  useEffect(() => { setPage(1); }, [f]);
  useEffect(() => {
    let live = true;
    const body: Record<string, unknown> = { page, page_size: size, order: f.order };
    (['status', 'priority', 'category', 'assigned_to', 'organization_id', 'search'] as const).forEach((k) => { if (f[k]) body[k] = f[k]; });
    if (f.overdue) body.overdue = true;
    api.ticketList(body).then((r) => {
      if (!live) return;
      if (r.ok) { setRows(r.data ?? []); setPg((r.raw.pagination as Pagination) ?? null); setError(''); } else setError(r.message);
    });
    return () => { live = false; };
  }, [f, page, size]);

  const set = (k: keyof typeof f, v: string | boolean) => setF((s) => ({ ...s, [k]: v }));
  const statuses = [{ id: 'OPEN_ANY', label: 'Open' }, ...TICKET_STATUS.filter((s) => s.id !== 'OPEN'), { id: '', label: 'All' }];

  return (
    <Card body={false}>
      <div className="toolbar">
        <div className="chips">
          {statuses.map((s) => <button key={s.id || 'all'} className={`chip ${f.status === s.id ? 'on' : ''}`} onClick={() => set('status', s.id)}>{s.label}</button>)}
        </div>
      </div>
      <div className="toolbar">
        <div className="input-wrap"><Search /><input className="input" placeholder="Search Tickets" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <select className="select" value={f.organization_id} onChange={(e) => set('organization_id', e.target.value)}>
          <option value="">All Organizations</option>
          {(orgs.data ?? []).map((o) => <option key={o.id} value={o.id}>{o.organization_name}</option>)}
        </select>
        <select className="select" value={f.priority} onChange={(e) => set('priority', e.target.value)}>
          <option value="">Any Priority</option>
          {PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
        <select className="select" value={f.category} onChange={(e) => set('category', e.target.value)}>
          <option value="">Any Category</option>
          {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <select className="select" value={f.assigned_to} onChange={(e) => set('assigned_to', e.target.value)}>
          <option value="">Anyone</option>
          <option value="me">Assigned To Me</option>
          <option value="none">Unassigned</option>
          {(settings.data?.agents ?? []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <select className="select" value={f.order} onChange={(e) => set('order', e.target.value)} title="Sort">
          <option value="activity">Latest Activity</option>
          <option value="due">Due Soonest</option>
          <option value="priority">Priority</option>
        </select>
        <Switch checked={f.overdue} onChange={(v) => set('overdue', v)} label="Overdue" />
      </div>
      {error ? <div className="card-body"><div className="alert bad"><CircleAlert />{error}</div></div> : !rows ? <Loading /> : rows.length === 0 ? (
        <Empty icon={<ListFilter />} title="No Tickets" />
      ) : (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Ticket</th><th>Organization</th><th>Priority</th><th>Status</th><th>Assignee</th><th>Activity</th></tr></thead>
              <tbody>
                {rows.map((t) => {
                  const st = statusOf(t.status); const pr = priorityOf(t.priority);
                  return (
                    <tr key={t.id} className="click" onClick={() => nav(`/support/${t.id}`)}>
                      <td style={{ maxWidth: 380 }}>
                        <div className="row gap-s"><span className="mono muted">{t.number}</span>{t.is_overdue && <Badge tone="red" icon={<AlarmClock />}>Overdue</Badge>}</div>
                        <div className="cell-main" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.subject}</div>
                        <div className="cell-sub">{categoryOf(t.category)}{t.module ? ` · ${t.module}` : ''}</div>
                      </td>
                      <td><div>{t.organization?.name}</div><div className="cell-sub">{t.raised_by?.name}</div></td>
                      <td><Badge tone={pr.tone}>{pr.label}</Badge></td>
                      <td><Badge tone={st.tone}>{st.label}</Badge></td>
                      <td>{t.assigned_to_name || <span className="muted">Unassigned</span>}</td>
                      <td className="nowrap muted">{ago(t.last_activity_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {pg && <PageBar page={page} pages={pg.total_pages} total={pg.total} size={size} onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} sizes={[25, 50, 100]} noun="tickets" />}
        </>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- dashboard
function Dashboard() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const sum = useLoad(() => api.supportSummary(from, to), [from, to]);
  const s = sum.data;
  const bars = (map: Record<string, number>, items: { id: string; label: string; tone?: string }[]) => {
    const max = Math.max(1, ...Object.values(map));
    return (
      <div className="bars">
        {items.map((i) => (
          <div className="bar-row" key={i.id}>
            <span>{i.label}</span>
            <span className="track"><span className="fill" style={{ width: `${((map[i.id] ?? 0) / max) * 100}%`, background: i.tone ? `var(--${i.tone === 'blue' ? 'accent' : i.tone === 'grey' ? 'text-3' : i.tone})` : undefined }} /></span>
            <span className="n">{map[i.id] ?? 0}</span>
          </div>
        ))}
      </div>
    );
  };
  return (
    <div className="stack">
      <div className="row wrap">
        <Field label="From"><input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        {(from || to) && <button className="btn ghost" style={{ alignSelf: 'flex-end' }} onClick={() => { setFrom(''); setTo(''); }}>Clear</button>}
      </div>
      {sum.error ? <div className="alert bad">{sum.error}</div> : !s ? <Loading /> : (
        <>
          <div className="grid g4">
            <Stat icon={<Inbox />} tone="blue" value={fmtNum(s.open)} label="Open" />
            <Stat icon={<AlarmClock />} tone={s.overdue ? 'red' : 'green'} value={fmtNum(s.overdue)} label="Overdue" />
            <Stat icon={<UserX />} tone="amber" value={fmtNum(s.unassigned_open)} label="Unassigned" />
            <Stat icon={<Star />} tone="violet" value={s.rating.average ?? '–'} label={`Rating (${s.rating.count})`} />
          </div>
          <div className="grid g2">
            <Stat icon={<Timer />} tone="cyan" value={s.avg_first_response_hours != null ? `${s.avg_first_response_hours} h` : '–'} label="Avg First Response" />
            <Stat icon={<CircleCheck />} tone="green" value={s.avg_resolution_hours != null ? `${s.avg_resolution_hours} h` : '–'} label="Avg Resolution" />
          </div>
          <div className="grid g3">
            <Card title="By Status">{bars(s.by_status, TICKET_STATUS)}</Card>
            <Card title="Open By Priority">{bars(s.by_priority, PRIORITIES)}</Card>
            <Card title="By Category">{bars(s.by_category, CATEGORIES)}</Card>
          </div>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- settings
function SettingsTab() {
  const toast = useToast();
  const st = useLoad(() => api.supportSettings());
  const [draft, setDraft] = useState<{
    first_response_hours: Record<string, number>;
    resolution_hours: Record<string, number>;
    auto_close_days: number;
    alert_emails: string;
    alert_email_events: string[];
    daily_digest: boolean;
  } | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const toDraft = (d: SupportSettings) => ({
    first_response_hours: { ...d.first_response_hours },
    resolution_hours: { ...d.resolution_hours },
    auto_close_days: d.auto_close_days,
    alert_emails: (d.alert_emails ?? []).join(', '),
    alert_email_events: [...(d.alert_email_events ?? [])],
    daily_digest: !!d.daily_digest,
  });
  useEffect(() => { if (st.data) setDraft(toDraft(st.data)); }, [st.data]);
  const changed = useMemo(() => !!st.data && !!draft && JSON.stringify(draft) !== JSON.stringify(toDraft(st.data)), [draft, st.data]);

  if (st.error) return <div className="alert bad">{st.error}</div>;
  if (!st.data || !draft) return <Loading />;
  const setH = (k: 'first_response_hours' | 'resolution_hours', p: string, v: string) =>
    setDraft((d) => d && ({ ...d, [k]: { ...d[k], [p]: v === '' ? 0 : Number(v) } }));
  const toggleEvent = (code: string) =>
    setDraft((d) => d && ({
      ...d,
      alert_email_events: d.alert_email_events.includes(code)
        ? d.alert_email_events.filter((x) => x !== code)
        : [...d.alert_email_events, code],
    }));
  const save = async () => {
    const bad = checkAll({ alert_emails: [draft.alert_emails, R.emailList], auto_close_days: [draft.auto_close_days, R.num(1, 90, true)] });
    for (const k of ['first_response_hours', 'resolution_hours'] as const) if (Object.values(draft[k]).some((v) => check(v, R.num(0.1, 10000)))) bad[k] = ['Hours must be above 0.'];
    if (Object.keys(bad).length) { setErrors(bad); return; }
    setBusy(true); setErrors({});
    const emails = draft.alert_emails.split(/[,\n]+/).map((x) => x.trim()).filter(Boolean);
    const r = await api.supportSettings({
      first_response_hours: draft.first_response_hours,
      resolution_hours: draft.resolution_hours,
      auto_close_days: draft.auto_close_days,
      alert_emails: emails,
      alert_email_events: draft.alert_email_events,
      daily_digest: draft.daily_digest,
    });
    setBusy(false);
    if (!r.ok) { setErrors(r.errors); toast(false, r.message); return; }
    toast(true, r.message || 'Saved.');
    st.setData(r.data);
  };

  return (
    <div className="split">
      <Card title="Response Targets" icon={<Timer />} body={false}
        foot={<button className="btn primary" disabled={!changed || busy} onClick={save}>{busy ? <Spinner /> : <Save />}Save</button>}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Priority</th><th>First Response</th><th>Resolution</th></tr></thead>
            <tbody>
              {PRIORITIES.map((p) => (
                <tr key={p.id}>
                  <td><Badge tone={p.tone}>{p.label}</Badge></td>
                  {(['first_response_hours', 'resolution_hours'] as const).map((k) => (
                    <td key={k}>
                      <div className="input-group" style={{ maxWidth: 160 }}>
                        <input className="input" type="number" min={0.5} step={0.5} value={draft[k][p.id] ?? ''} onChange={(e) => setH(k, p.id, e.target.value)} />
                        <span className="addon">Hours</span>
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card-body">
          {(errors.first_response_hours || errors.resolution_hours) && <div className="alert bad mb"><CircleAlert />Hours must be above 0.</div>}
          <Field label="Auto Close After" error={errors.auto_close_days?.[0]} hint="Resolved or waiting tickets with no activity (1 to 90 days).">
            <div className="input-group" style={{ maxWidth: 160 }}>
              <input className="input" type="number" min={1} max={90} value={draft.auto_close_days} onChange={(e) => setDraft((d) => d && ({ ...d, auto_close_days: Number(e.target.value) }))} />
              <span className="addon">Days</span>
            </div>
          </Field>
          <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border)' }} className="stack">
            <b>Platform Alert Emails</b>
            <Field label="Alert Emails" error={errors.alert_emails?.[0]} hint="Comma-separated email addresses to receive platform alerts.">
              <input className="input" value={draft.alert_emails} placeholder="ops@example.com, admin@example.com" onChange={(e) => setDraft((d) => d && ({ ...d, alert_emails: e.target.value }))} />
            </Field>
            <Switch checked={draft.daily_digest} onChange={(v) => setDraft((d) => d && ({ ...d, daily_digest: v }))} label="Send daily digest email" />
            {(st.data.alert_events ?? []).length > 0 && (
              <div className="stack" style={{ gap: 6 }}>
                <span className="cell-sub">Also email for:</span>
                {(st.data.alert_events ?? []).map((ev) => (
                  <label key={ev.code} className="row gap-s" style={{ cursor: 'pointer', alignItems: 'center' }}>
                    <input
                      type="checkbox"
                      checked={draft.alert_email_events.includes(ev.code)}
                      onChange={() => toggleEvent(ev.code)}
                    />
                    <span>{ev.label}</span>
                    {ev.email && <span className="cell-sub">(default email)</span>}
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      </Card>
      <Card title="Agents" icon={<LifeBuoy />}>
        {st.data.agents.length === 0 ? <span className="muted">No super admins.</span> : (
          <ul className="list-plain">{st.data.agents.map((a) => <li key={a.id}><span className="avatar" style={{ width: 28, height: 28, fontSize: 11 }}>{a.name.slice(0, 2).toUpperCase()}</span>{a.name}</li>)}</ul>
        )}
      </Card>
      <UnsavedBar dirty={changed} busy={busy} onSave={() => void save()} onDiscard={() => { setDraft(toDraft(st.data!)); setErrors({}); }} />
    </div>
  );
}
