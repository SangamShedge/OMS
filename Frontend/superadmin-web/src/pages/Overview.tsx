import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlarmClock, ArrowRight, Building2, CircleCheck, CreditCard, DatabaseBackup, Gauge, Inbox, LifeBuoy, MapPinned, Star, Timer, UserX, Users } from 'lucide-react';
import { useAuth } from '../core/auth';
import { ago, fmtDate, fmtNum, fullName } from '../core/format';
import { Avatar, Badge, Card, Empty, Loading, PageHead, Stat } from '../components/ui';
import { PRIORITIES, TICKET_STATUS } from '../config/labels';
import * as api from '../services/api';
import type { Backup, Organization, PincodeStatus, SubDashboard, SupportSummary, User } from '../services/models';

export default function Overview() {
  const { profile } = useAuth();
  const [orgs, setOrgs] = useState<Organization[] | null>(null);
  const [users, setUsers] = useState<User[] | null>(null);
  const [sum, setSum] = useState<SupportSummary | null>(null);
  const [pin, setPin] = useState<PincodeStatus | null>(null);
  const [backups, setBackups] = useState<Backup[] | null>(null);
  const [requests, setRequests] = useState(0);
  const [subDash, setSubDash] = useState<SubDashboard | null>(null);

  useEffect(() => {
    api.orgList('ACTIVE').then((r) => setOrgs(r.data ?? []));
    api.statusRequests({ status: 'PENDING' }).then((r) => setRequests(r.data?.length ?? 0));
    api.userList().then((r) => setUsers(r.data ?? []));
    api.supportSummary().then((r) => r.ok && setSum(r.data));
    api.pincodeStatus().then((r) => r.ok && setPin(r.data));
    api.backupList().then((r) => setBackups(r.data?.backups ?? []));
    api.subDashboard().then((r) => r.ok && setSubDash(r.data));
  }, []);

  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
  const noOwner = orgs?.filter((o) => !o.owner).length ?? 0;
  const maxStatus = Math.max(1, ...Object.values(sum?.by_status ?? {}));
  const userName = (id: number | null) => users?.find((u) => u.id === id);

  return (
    <>
      <PageHead icon={<Gauge />} title={`${greet}, ${profile?.first_name || fullName(profile)}`} sub="Platform health at a glance." />
      {requests > 0 && <Link to="/organizations?tab=requests" className="alert warn mb" style={{ textDecoration: 'none' }}><Inbox />{requests} company status request{requests > 1 ? 's' : ''} waiting for review.</Link>}

      <div className="grid g4 mb">
        <Stat icon={<Building2 />} tone="blue" value={orgs ? fmtNum(orgs.length) : '–'} label="Active Organizations" href="/organizations" />
        <Stat icon={<Users />} tone="violet" value={users ? fmtNum(users.length) : '–'} label="Active Users" href="/users" />
        <Stat icon={<LifeBuoy />} tone="cyan" value={sum ? fmtNum(sum.open) : '–'} label="Open Tickets" href="/support" />
        <Stat icon={<AlarmClock />} tone={sum?.overdue ? 'red' : 'green'} value={sum ? fmtNum(sum.overdue) : '–'} label="Overdue Tickets" href="/support" />
      </div>

      <div className="split">
        <div className="stack">
          <Card title="Support Queue" icon={<LifeBuoy />} actions={<Link className="btn sm ghost" to="/support">Open Queue<ArrowRight /></Link>}>
            {!sum ? <Loading /> : (
              <div className="grid g2">
                <div className="bars">
                  {TICKET_STATUS.map((s) => (
                    <div className="bar-row" key={s.id}>
                      <span>{s.label}</span>
                      <span className="track"><span className="fill" style={{ width: `${((sum.by_status[s.id] ?? 0) / maxStatus) * 100}%`, background: `var(--${toneVar(s.tone)})` }} /></span>
                      <span className="n">{sum.by_status[s.id] ?? 0}</span>
                    </div>
                  ))}
                </div>
                <div className="stack" style={{ gap: 12 }}>
                  <div className="row wrap gap-s">
                    {PRIORITIES.map((p) => <Badge key={p.id} tone={p.tone}>{p.label} · {sum.by_priority[p.id] ?? 0}</Badge>)}
                  </div>
                  <ul className="list-plain">
                    <li><Timer size={16} className="muted" />First Response<span className="grow" style={{ flex: 1 }} /><b>{sum.avg_first_response_hours != null ? `${sum.avg_first_response_hours} h` : '–'}</b></li>
                    <li><CircleCheck size={16} className="muted" />Resolution<span style={{ flex: 1 }} /><b>{sum.avg_resolution_hours != null ? `${sum.avg_resolution_hours} h` : '–'}</b></li>
                    <li><UserX size={16} className="muted" />Unassigned<span style={{ flex: 1 }} /><b>{sum.unassigned_open}</b></li>
                    <li><Star size={16} className="muted" />Rating<span style={{ flex: 1 }} /><b>{sum.rating.average ?? '–'}</b><span className="muted">({sum.rating.count})</span></li>
                  </ul>
                </div>
              </div>
            )}
          </Card>

          <Card title="Newest Organizations" icon={<Building2 />} body={false}
            actions={<Link className="btn sm ghost" to="/organizations">View All<ArrowRight /></Link>}>
            {!orgs ? <Loading /> : orgs.length === 0 ? <Empty icon={<Building2 />} title="No Organizations Yet" /> : (
              <div className="table-wrap">
                <table className="table">
                  <tbody>
                    {orgs.slice(0, 6).map((o) => {
                      const owner = userName(o.owner);
                      return (
                        <tr key={o.id}>
                          <td>
                            <Link to={`/organizations/${o.id}`} className="who" style={{ color: 'inherit', textDecoration: 'none' }}>
                              <Avatar name={o.organization_name} src={o.logo} square />
                              <div><div className="cell-main">{o.organization_name}</div><div className="cell-sub">{[o.city, o.state].filter(Boolean).join(', ') || o.organization_code}</div></div>
                            </Link>
                          </td>
                          <td>{owner ? fullName(owner) : <Badge tone="amber">No Owner</Badge>}</td>
                          <td className="right muted nowrap">{fmtDate(o.created_at)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <div className="stack">
          {noOwner > 0 && (
            <Link to="/organizations" className="alert warn" style={{ textDecoration: 'none' }}>
              <Building2 /><span><b>{noOwner}</b> {noOwner === 1 ? 'organization has' : 'organizations have'} no owner yet.</span>
            </Link>
          )}
          <Card title="Pincode Directory" icon={<MapPinned />} actions={<Link className="btn sm ghost" to="/locations?tab=pincodes"><ArrowRight /></Link>}>
            {!pin ? <Loading /> : !pin.loaded ? (
              <div className="alert warn"><MapPinned />Not loaded. Run <span className="kbd">manage.py import_pincodes</span> on the server.</div>
            ) : (
              <dl className="dl">
                <div><dt>Pincodes</dt><dd>{fmtNum(pin.pincodes)}</dd></div>
                <div><dt>Post Offices</dt><dd>{fmtNum(pin.offices)}</dd></div>
                <div><dt>States</dt><dd>{pin.by_state.length}</dd></div>
                <div><dt>Imported</dt><dd>{fmtDate(pin.imported_at)}</dd></div>
              </dl>
            )}
          </Card>
          <Card title="Plans & Subscriptions" icon={<CreditCard />} actions={<Link className="btn sm ghost" to="/company-plans">Manage<ArrowRight /></Link>}>
            {!subDash ? <div className="cell-sub">No subscription data yet.</div> : (
              <dl className="dl">
                {Object.entries(subDash.by_status ?? {}).map(([k, v]) => <div key={k}><dt>{k.replace('_', ' ')}</dt><dd>{fmtNum(v)}</dd></div>)}
                <div><dt>Trials Ending</dt><dd>{Array.isArray(subDash.trials_ending) ? subDash.trials_ending.length : fmtNum(subDash.trials_ending ?? 0)}</dd></div>
                <div><dt>Over Limits</dt><dd>{Array.isArray(subDash.over_limits) ? subDash.over_limits.length : fmtNum(subDash.over_limits ?? 0)}</dd></div>
              </dl>
            )}
          </Card>
          <Card title="Backups" icon={<DatabaseBackup />} actions={<Link className="btn sm ghost" to="/backups"><ArrowRight /></Link>}>
            {!backups ? <Loading /> : backups.length === 0 ? (
              <div className="alert warn"><DatabaseBackup />No backup yet.</div>
            ) : (
              <dl className="dl">
                <div><dt>Latest</dt><dd>{ago(backups[0].created_at)}</dd></div>
                <div><dt>Size</dt><dd>{backups[0].file_size_mb} MB</dd></div>
                <div className="full"><dt>Total Backups</dt><dd>{backups.length}</dd></div>
              </dl>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

function toneVar(t: string) {
  return t === 'blue' ? 'accent' : t === 'grey' ? 'text-3' : t;
}
