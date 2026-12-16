import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Building2, Check, CircleAlert, FileText, Inbox, Mail, Phone, Plus, Search, X } from 'lucide-react';
import { fmtDate, fmtDateTime, fullName, mediaUrl } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Avatar, Badge, Card, Empty, Field, Loading, Modal, PageHead, Pager, Spinner, Tabs, usePaged } from '../components/ui';
import { REQUEST_STATUS, REQUEST_TYPE, orgStatusOf } from '../config/labels';
import * as api from '../services/api';
import type { StatusRequest } from '../services/models';
import OrgForm from './OrgForm';

type Tab = 'list' | 'requests';
type Filter = 'ACTIVE' | 'SUSPENDED' | 'CLOSED' | 'ALL' | 'NO_OWNER';

export default function Organizations() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'list';
  const pending = useLoad(() => api.statusRequests({ status: 'PENDING' }));
  return (
    <>
      <Tabs value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} items={[
        { id: 'list', label: 'Organizations', icon: <Building2 /> },
        { id: 'requests', label: 'Status Requests', icon: <Inbox />, count: pending.data?.length || undefined },
      ]} />
      {tab === 'list' ? <List /> : <Requests onChanged={pending.reload} />}
    </>
  );
}

function List() {
  const nav = useNavigate();
  const orgs = useLoad(() => api.orgList('ALL'));
  const users = useLoad(api.userList);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('ACTIVE');
  const [creating, setCreating] = useState(false);
  const all = useMemo(() => orgs.data ?? [], [orgs.data]);
  const match = (f: Filter, o: { owner: number | null; status?: string | null }) => f === 'ALL' || (f === 'NO_OWNER' ? !o.owner : (o.status || 'ACTIVE') === f);
  const count = (f: Filter) => all.filter((o) => match(f, o)).length;

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/-/g, '');
    return all
      .filter((o) => match(filter, o))
      .filter((o) => !s || [o.organization_name, o.legal_name, o.organization_code, o.city, o.state, o.email, o.gst_number].some((v) => (v || '').toLowerCase().replace(/-/g, '').includes(s)));
  }, [all, q, filter]);
  const paged = usePaged(rows, 20);
  const owner = (id: number | null) => users.data?.find((u) => u.id === id);
  const chips: { id: Filter; label: string }[] = [
    { id: 'ACTIVE', label: 'Active' }, { id: 'SUSPENDED', label: 'Suspended' }, { id: 'CLOSED', label: 'Closed' }, { id: 'NO_OWNER', label: 'No Owner' }, { id: 'ALL', label: 'All' },
  ];

  return (
    <>
      <PageHead icon={<Building2 />} title="Organizations" sub={`${count('ACTIVE')} active tenants`}
        actions={<button className="btn primary" onClick={() => setCreating(true)}><Plus />New Organization</button>} />
      <Card body={false}>
        <div className="toolbar">
          <div className="input-wrap"><Search /><input className="input" placeholder="Search Name Or Code" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="chips">
            {chips.map((c) => <button key={c.id} className={`chip ${filter === c.id ? 'on' : ''}`} onClick={() => setFilter(c.id)}>{c.label} <span className="n">{count(c.id)}</span></button>)}
          </div>
        </div>
        {orgs.loading && !orgs.data ? <Loading /> : orgs.error ? <div className="card-body"><div className="alert bad">{orgs.error}</div></div> : rows.length === 0 ? (
          <Empty icon={<Building2 />} title={all.length ? 'No Match' : 'No Organizations Yet'} action={!all.length && <button className="btn primary" onClick={() => setCreating(true)}><Plus />New Organization</button>} />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Organization</th><th>Status</th><th>Owner</th><th>Contact</th><th>Location</th><th>Created</th></tr></thead>
                <tbody>
                  {paged.slice.map((o) => {
                    const u = owner(o.owner);
                    const st = orgStatusOf(o.status);
                    return (
                      <tr key={o.id} className="click" onClick={() => nav(`/organizations/${o.id}`)}>
                        <td>
                          <div className="who">
                            <Avatar name={o.organization_name} src={o.logo} square />
                            <div><div className="cell-main">{o.organization_name}</div><div className="cell-sub mono">{o.organization_code}</div></div>
                          </div>
                        </td>
                        <td><Badge tone={st.tone}>{st.label}</Badge></td>
                        <td>{o.owner ? (u ? <div><div>{fullName(u)}</div><div className="cell-sub">{u.email}</div></div> : <span className="muted">User #{o.owner}</span>) : <Badge tone="amber">No Owner</Badge>}</td>
                        <td>
                          {o.email && <div className="row gap-s cell-sub"><Mail size={13} />{o.email}</div>}
                          {o.phone_number && <div className="row gap-s cell-sub"><Phone size={13} />{o.phone_number}</div>}
                          {!o.email && !o.phone_number && <span className="muted">–</span>}
                        </td>
                        <td>{[o.city, o.state].filter(Boolean).join(', ') || <span className="muted">–</span>}</td>
                        <td className="nowrap muted">{fmtDate(o.created_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager {...paged} />
          </>
        )}
      </Card>
      <OrgForm open={creating} onClose={() => setCreating(false)} onSaved={(o) => { orgs.reload(); nav(`/organizations/${o.id}`); }} />
    </>
  );
}

// ---------------------------------------------------------------- status requests (batch 50)
const cap = (s: string) => s[0] + s.slice(1).toLowerCase();

function Requests({ onChanged }: { onChanged: () => void }) {
  const [status, setStatus] = useState('PENDING');
  const [type, setType] = useState('');
  const list = useLoad(() => api.statusRequests({ ...(status ? { status } : {}), ...(type ? { request_type: type } : {}) }), [status, type]);
  const [open, setOpen] = useState<StatusRequest | null>(null);
  const rows = list.data ?? [];
  const paged = usePaged(rows, 20);
  return (
    <>
      <PageHead icon={<Inbox />} title="Status Requests" sub="Owners asking to deactivate, close or reactivate" />
      <Card body={false}>
        <div className="toolbar">
          <div className="chips">
            {['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', ''].map((s) => (
              <button key={s || 'all'} className={`chip ${status === s ? 'on' : ''}`} onClick={() => setStatus(s)}>{s ? cap(s) : 'All'}</button>
            ))}
          </div>
          <select className="select" style={{ maxWidth: 180 }} value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All Types</option>
            {Object.entries(REQUEST_TYPE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </div>
        {list.loading && !list.data ? <Loading /> : list.error ? <div className="card-body"><div className="alert bad">{list.error}</div></div> : rows.length === 0 ? (
          <Empty icon={<Inbox />} title={status === 'PENDING' ? 'Nothing Waiting' : 'No Requests'} />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Organization</th><th>Request</th><th>Reason</th><th>Effective</th><th>Status</th><th>Sent</th></tr></thead>
                <tbody>
                  {paged.slice.map((r) => {
                    const t = REQUEST_TYPE[r.request_type] ?? { label: r.request_type, tone: 'grey' as const };
                    return (
                      <tr key={r.id} className="click" onClick={() => setOpen(r)}>
                        <td><div className="cell-main">{r.organization?.name ?? '–'}</div><div className="cell-sub">{r.organization?.owner_name}</div></td>
                        <td><Badge tone={t.tone}>{t.label}</Badge></td>
                        <td style={{ maxWidth: 320 }}><div className="clip">{r.reason}</div></td>
                        <td className="nowrap">{r.effective_date ? fmtDate(r.effective_date) : <span className="muted">On Approval</span>}</td>
                        <td><Badge tone={REQUEST_STATUS[r.status] ?? 'grey'}>{cap(r.status)}</Badge></td>
                        <td className="nowrap muted">{fmtDateTime(r.created_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager {...paged} />
          </>
        )}
      </Card>
      <ReviewModal req={open} onClose={() => setOpen(null)} onDone={() => { list.reload(); onChanged(); }} />
    </>
  );
}

export function ReviewModal({ req, onClose, onDone }: { req: StatusRequest | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'' | 'yes' | 'no'>('');
  const [msg, setMsg] = useState('');
  const close = () => { setNote(''); setMsg(''); onClose(); };
  if (!req) return null;
  const t = REQUEST_TYPE[req.request_type] ?? { label: req.request_type, tone: 'grey' as const };
  const pending = req.status === 'PENDING';
  const act = async (approve: boolean) => {
    if (!approve && !note.trim()) { setMsg('Add a note to reject.'); return; }
    setBusy(approve ? 'yes' : 'no'); setMsg('');
    const r = await api.statusReview(req.id, approve, note.trim());
    setBusy('');
    if (!r.ok) { setMsg(r.errors.review_note?.[0] || r.message); return; }
    toast(true, r.message || (approve ? 'Approved.' : 'Rejected.'));
    onDone(); close();
  };
  return (
    <Modal open onClose={close} title={`${t.label} Request`} icon={<Inbox />} tone={t.tone}
      footer={pending ? <>
        <button className="btn" onClick={close}>Cancel</button>
        <button className="btn danger" disabled={!!busy} onClick={() => act(false)}>{busy === 'no' ? <Spinner /> : <X />}Reject</button>
        <button className="btn primary" disabled={!!busy} onClick={() => act(true)}>{busy === 'yes' ? <Spinner /> : <Check />}Approve</button>
      </> : <button className="btn" onClick={close}>Close</button>}>
      <div className="stack" style={{ gap: 14 }}>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        <dl className="dl">
          <div><dt>Organization</dt><dd>{req.organization ? <Link to={`/organizations/${req.organization.id}`}>{req.organization.name}</Link> : '–'}</dd></div>
          {req.organization && <div><dt>Current Status</dt><dd>{orgStatusOf(req.organization.status).label}</dd></div>}
          <div><dt>Requested By</dt><dd>{req.requested_by_name || '–'}</dd></div>
          <div><dt>Effective</dt><dd>{req.effective_date ? fmtDate(req.effective_date) : 'On Approval'}</dd></div>
          <div className="full"><dt>Reason</dt><dd style={{ fontWeight: 400, whiteSpace: 'pre-wrap' }}>{req.reason}</dd></div>
          {req.document && <div className="full"><dt>Document</dt><dd><a href={mediaUrl(req.document) ?? '#'} target="_blank" rel="noreferrer"><FileText size={13} /> Open</a></dd></div>}
          {!pending && <div><dt>Reviewed By</dt><dd>{req.reviewed_by_name || '–'}</dd></div>}
          {!pending && <div><dt>Reviewed</dt><dd>{fmtDateTime(req.reviewed_at)}</dd></div>}
          {!pending && req.review_note && <div className="full"><dt>Note</dt><dd style={{ fontWeight: 400 }}>{req.review_note}</dd></div>}
        </dl>
        {pending && (
          <Field label="Note" hint="Required to reject. The owner sees it.">
            <textarea className="textarea" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        )}
      </div>
    </Modal>
  );
}
