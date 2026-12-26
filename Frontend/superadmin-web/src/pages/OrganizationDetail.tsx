import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, Building2, Calendar, CircleAlert, Crown, FileText, Globe, Hash, KeyRound, LifeBuoy, Mail, MapPin, Phone, Power, UserPlus,
} from 'lucide-react';
import { orgStatusOf } from '../config/labels';
import { CodeCard, DefaultsCard, StatusCard, StatusModal } from './OrgAdmin';
import { fmtDate, fullName } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Avatar, Badge, Card, Confirm, Empty, Field, Loading, Modal, Spinner } from '../components/ui';
import UserPicker from '../components/UserPicker';
import * as api from '../services/api';
import { check, rules as R } from '../core/validate';
import type { User } from '../services/models';

export default function OrganizationDetail() {
  const { id } = useParams();
  const orgId = Number(id);
  const org = useLoad(() => api.orgDetail(orgId), [orgId]);
  const users = useLoad(api.userList);
  const roles = useLoad(api.roleList);
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [ownerResetOpen, setOwnerResetOpen] = useState(false);
  const [ownerResetBusy, setOwnerResetBusy] = useState(false);
  const [memberOpen, setMemberOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const history = useLoad(() => api.statusHistory(orgId), [orgId]);
  const toast = useToast();

  const sendOwnerLogin = async () => {
    setOwnerResetBusy(true);
    const r = await api.orgOwnerLogin(orgId);
    setOwnerResetBusy(false);
    toast(r.ok, r.message || (r.ok ? 'New sign-in details emailed to owner.' : 'Failed.'));
    if (r.ok) setOwnerResetOpen(false);
  };

  if (org.loading && !org.data) return <Loading />;
  if (!org.data) return <Empty icon={<Building2 />} title="Organization Not Found" text={org.error} action={<Link className="btn" to="/organizations">Back</Link>} />;
  const o = org.data;
  const owner = users.data?.find((u) => u.id === o.owner) ?? null;
  const address = [o.address_line_1, o.address_line_2, o.city, o.district, o.state, o.pincode, o.country].filter(Boolean).join(', ');

  return (
    <>
      <Link to="/organizations" className="back-link"><ArrowLeft size={14} />Organizations</Link>
      <section className="card mb">
        <div className="hero">
          <Avatar name={o.organization_name} src={o.logo} size="xl" square />
          <div style={{ flex: 1, minWidth: 220 }}>
            <h2>{o.organization_name}</h2>
            <div className="cell-sub">{o.legal_name || o.business_type || '–'}</div>
            <div className="tags">
              <Badge tone="grey" icon={<Hash />}>{o.organization_code}</Badge>
              <Badge tone={orgStatusOf(o.status).tone}>{orgStatusOf(o.status).label}</Badge>
              {o.industry && <Badge tone="violet">{o.industry}</Badge>}
              {!o.owner && <Badge tone="amber">No Owner</Badge>}
            </div>
          </div>
          <div className="row wrap">
            <Link className="btn" to={`/support?organization_id=${o.id}`}><LifeBuoy />Tickets</Link>
            <button className="btn" onClick={() => setStatusOpen(true)}><Power />Change Status</button>
            <button className="btn" onClick={() => setMemberOpen(true)}><UserPlus />Add Member</button>
            {o.owner && <button className="btn" onClick={() => setOwnerResetOpen(true)}><KeyRound />Send Owner Sign-In</button>}
            <button className="btn primary" onClick={() => setOwnerOpen(true)}><Crown />{o.owner ? 'Change Owner' : 'Assign Owner'}</button>
          </div>
        </div>
      </section>

      <div className="split">
        <div className="stack">
          <Card title="Company" icon={<Building2 />}>
            <dl className="dl">
              <div><dt>Business Type</dt><dd>{o.business_type || '–'}</dd></div>
              <div><dt>Industry</dt><dd>{o.industry || '–'}</dd></div>
              <div><dt><FileText />GST</dt><dd className="mono">{o.gst_number || '–'}</dd></div>
              <div><dt><FileText />PAN</dt><dd className="mono">{o.pan_number || '–'}</dd></div>
              <div><dt><FileText />CIN</dt><dd className="mono">{o.cin_number || '–'}</dd></div>
              <div><dt><FileText />Registration No.</dt><dd className="mono">{o.registration_number || '–'}</dd></div>
              {o.description && <div className="full"><dt>Description</dt><dd style={{ fontWeight: 400 }}>{o.description}</dd></div>}
            </dl>
          </Card>
          <Card title="Contact And Address" icon={<MapPin />}>
            <dl className="dl">
              <div><dt><Mail />Email</dt><dd>{o.email || '–'}</dd></div>
              <div><dt><Globe />Website</dt><dd>{o.website ? <a href={o.website} target="_blank" rel="noreferrer">{o.website}</a> : '–'}</dd></div>
              <div><dt><Phone />Phone</dt><dd>{o.phone_number || '–'}</dd></div>
              <div><dt><Phone />Alternate Phone</dt><dd>{o.alternate_phone_number || '–'}</dd></div>
              <div className="full"><dt><MapPin />Address</dt><dd>{address || '–'}</dd></div>
              {o.latitude && o.longitude && (
                <div className="full"><dt>Map</dt><dd><a href={`https://www.google.com/maps?q=${o.latitude},${o.longitude}`} target="_blank" rel="noreferrer">{o.latitude}, {o.longitude}</a></dd></div>
              )}
            </dl>
          </Card>
        </div>
        <div className="stack">
          <Card title="Owner" icon={<Crown />}>
            {owner ? (
              <div className="who">
                <Avatar name={fullName(owner)} src={owner.profile_photo} size="lg" />
                <div style={{ minWidth: 0 }}>
                  <div className="cell-main">{fullName(owner)}</div>
                  <div className="cell-sub">{owner.email}</div>
                  <div className="cell-sub">{owner.mobile}</div>
                </div>
              </div>
            ) : o.owner ? <span className="muted">User #{o.owner}</span> : (
              <div className="alert warn"><CircleAlert />No owner yet. The organization can’t be used until one is assigned.</div>
            )}
          </Card>
          <StatusCard data={history.data} error={history.error} onChanged={() => { history.reload(); org.reload(); }} />
          <CodeCard org={o} onChanged={org.reload} />
          <DefaultsCard orgId={o.id} />
          <Card title="Record" icon={<Calendar />}>
            <dl className="dl">
              <div><dt>Created</dt><dd>{fmtDate(o.created_at)}</dd></div>
              <div><dt>Updated</dt><dd>{fmtDate(o.updated_at)}</dd></div>
            </dl>
          </Card>
        </div>
      </div>

      <OwnerModal open={ownerOpen} onClose={() => setOwnerOpen(false)} orgId={o.id} orgName={o.organization_name} current={o.owner}
        users={users.data ?? []} onDone={() => { org.reload(); users.reload(); }} />
      <Confirm open={ownerResetOpen} onClose={() => setOwnerResetOpen(false)} onConfirm={sendOwnerLogin} busy={ownerResetBusy} icon={<KeyRound />}
        title="Send Owner New Sign-In Details" confirmLabel="Send Now"
        text="A temporary password and link will be emailed to the owner, and they will be signed out everywhere." />
      <StatusModal open={statusOpen} onClose={() => setStatusOpen(false)} org={o} impact={history.data?.impact}
        onDone={() => { org.reload(); history.reload(); }} />
      <MemberModal open={memberOpen} onClose={() => setMemberOpen(false)} orgId={o.id} orgName={o.organization_name} owner={o.owner}
        users={users.data ?? []} roles={(roles.data ?? []).filter((r) => r.name.toLowerCase() !== 'admin')} />
    </>
  );
}

function OwnerModal({ open, onClose, orgId, orgName, current, users, onDone }: {
  open: boolean; onClose: () => void; orgId: number; orgName: string; current: number | null; users: User[]; onDone: () => void;
}) {
  const toast = useToast();
  const [uid, setUid] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const close = () => { setUid(null); setMsg(''); onClose(); };
  const save = async () => {
    if (!uid) return;
    setBusy(true); setMsg('');
    const r = await api.orgAssignOwner(orgId, uid);
    setBusy(false);
    if (!r.ok) { setMsg(r.message); return; }
    toast(true, r.message || 'Owner assigned.');
    onDone(); close();
  };
  return (
    <Modal open={open} onClose={close} title={current ? 'Change Owner' : 'Assign Owner'} icon={<Crown />} tone="amber"
      footer={<><button className="btn" onClick={close}>Cancel</button><button className="btn primary" disabled={!uid || busy} onClick={save}>{busy && <Spinner />}Assign</button></>}>
      <div className="stack" style={{ gap: 14 }}>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        <Field label="Organization"><input className="input" readOnly value={orgName} /></Field>
        <Field label="New Owner" hint={current ? 'The current owner becomes an Employee.' : 'Gets the Admin role.'}>
          <UserPicker users={users} value={uid} onChange={setUid} exclude={current ? [current] : []} />
        </Field>
      </div>
    </Modal>
  );
}

function MemberModal({ open, onClose, orgId, orgName, owner, users, roles }: {
  open: boolean; onClose: () => void; orgId: number; orgName: string; owner: number | null; users: User[]; roles: { id: number; name: string }[];
}) {
  const toast = useToast();
  const [mode, setMode] = useState<'pick' | 'email' | 'mobile'>('pick');
  const [uid, setUid] = useState<number | null>(null);
  const [contact, setContact] = useState('');
  const employee = useMemo(() => roles.find((r) => r.name.toLowerCase() === 'employee')?.id ?? null, [roles]);
  const [rid, setRid] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const role = rid ?? employee;
  const close = () => { setMode('pick'); setUid(null); setContact(''); setRid(null); setMsg(''); onClose(); };
  const ready = mode === 'pick' ? !!uid : !!contact.trim();
  const save = async () => {
    if (!ready) return;
    if (mode !== 'pick' && check(contact, R.required, mode === 'email' ? R.email : R.mobile)) return;
    setBusy(true); setMsg('');
    const target = mode === 'pick' ? { user_id: uid! } : mode === 'email' ? { email: contact.trim() } : { mobile: contact.trim() };
    const r = await api.orgAssignUser(orgId, target, role);
    setBusy(false);
    if (!r.ok) { setMsg(r.message); return; }
    toast(true, r.message || 'Member added.');
    close();
  };
  return (
    <Modal open={open} onClose={close} title="Add Member" icon={<UserPlus />}
      footer={<><button className="btn" onClick={close}>Cancel</button><button className="btn primary" disabled={!ready || busy} onClick={save}>{busy && <Spinner />}Add</button></>}>
      <div className="stack" style={{ gap: 14 }}>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        <Field label="Organization"><input className="input" readOnly value={orgName} /></Field>
        <div className="chips">
          <button className={`chip ${mode === 'pick' ? 'on' : ''}`} onClick={() => setMode('pick')}>Pick User</button>
          <button className={`chip ${mode === 'email' ? 'on' : ''}`} onClick={() => setMode('email')}>By Email</button>
          <button className={`chip ${mode === 'mobile' ? 'on' : ''}`} onClick={() => setMode('mobile')}>By Mobile</button>
        </div>
        {mode === 'pick' ? (
          <Field label="User" hint="A user can belong to one active organization.">
            <UserPicker users={users} value={uid} onChange={setUid} exclude={owner ? [owner] : []} />
          </Field>
        ) : (
          <Field label={mode === 'email' ? 'Email' : 'Mobile'} error={contact.trim() ? check(contact, mode === 'email' ? R.email : R.mobile) : undefined}>
            <input className="input" value={contact} onChange={(e) => setContact(e.target.value)} placeholder={mode === 'email' ? 'user@example.com' : '10-digit mobile'} />
          </Field>
        )}
        <Field label="Role (optional)">
          <select className="select" value={role ?? ''} onChange={(e) => setRid(Number(e.target.value) || null)}>
            <option value="">Default (Employee)</option>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </Field>
      </div>
    </Modal>
  );
}
