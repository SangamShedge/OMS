import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Mail, Phone, Plus, Search } from 'lucide-react';
import { fmtDate, fullName } from '../core/format';
import { useLoad } from '../core/useLoad';
import { Avatar, Badge, Card, Empty, Loading, PageHead, Pager, usePaged } from '../components/ui';
import * as api from '../services/api';
import OrgForm from './OrgForm';
import { OrgStatusBadge } from './OrgStatus';
import { ORG_STATUS, orgStatusOf } from '../config/labels';

type Filter = 'all' | 'owner' | 'none';

export default function Organizations() {
  const nav = useNavigate();
  const [status, setStatus] = useState('ACTIVE');
  const orgs = useLoad(() => api.orgList(status), [status]);
  const users = useLoad(api.userList);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [creating, setCreating] = useState(false);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (orgs.data ?? [])
      .filter((o) => filter === 'all' || (filter === 'owner' ? !!o.owner : !o.owner))
      .filter((o) => !s || [o.organization_name, o.legal_name, o.organization_code, o.city, o.state, o.email, o.gst_number].some((v) => (v || '').toLowerCase().includes(s)));
  }, [orgs.data, q, filter]);
  const paged = usePaged(rows, 20);
  const all = orgs.data ?? [];
  const owner = (id: number | null) => users.data?.find((u) => u.id === id);

  return (
    <>
      <PageHead icon={<Building2 />} title="Organizations" sub={`${all.length} ${status === 'ALL' ? '' : `${orgStatusOf(status).label.toLowerCase()} `}tenants`}
        actions={<button className="btn primary" onClick={() => setCreating(true)}><Plus />New Organization</button>} />
      <Card body={false}>
        <div className="toolbar">
          <div className="input-wrap"><Search /><input className="input" placeholder="Search Organizations" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <select className="select" style={{ maxWidth: 170 }} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            {ORG_STATUS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            <option value="ALL">All Statuses</option>
          </select>
          <div className="chips">
            <button className={`chip ${filter === 'all' ? 'on' : ''}`} onClick={() => setFilter('all')}>All <span className="n">{all.length}</span></button>
            <button className={`chip ${filter === 'owner' ? 'on' : ''}`} onClick={() => setFilter('owner')}>With Owner <span className="n">{all.filter((o) => o.owner).length}</span></button>
            <button className={`chip ${filter === 'none' ? 'on' : ''}`} onClick={() => setFilter('none')}>No Owner <span className="n">{all.filter((o) => !o.owner).length}</span></button>
          </div>
        </div>
        {orgs.loading && !orgs.data ? <Loading /> : orgs.error ? <div className="card-body"><div className="alert bad">{orgs.error}</div></div> : rows.length === 0 ? (
          <Empty icon={<Building2 />} title={all.length ? 'No Match' : 'No Organizations Yet'} action={!all.length && <button className="btn primary" onClick={() => setCreating(true)}><Plus />New Organization</button>} />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Organization</th><th>Owner</th><th>Contact</th><th>Location</th><th>Created</th></tr></thead>
                <tbody>
                  {paged.slice.map((o) => {
                    const u = owner(o.owner);
                    return (
                      <tr key={o.id} className="click" onClick={() => nav(`/organizations/${o.id}`)}>
                        <td>
                          <div className="who">
                            <Avatar name={o.organization_name} src={o.logo} square />
                            <div><div className="cell-main">{o.organization_name}{o.status && o.status !== 'ACTIVE' && <> <OrgStatusBadge status={o.status} /></>}</div><div className="cell-sub mono">{o.organization_code}</div></div>
                          </div>
                        </td>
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
