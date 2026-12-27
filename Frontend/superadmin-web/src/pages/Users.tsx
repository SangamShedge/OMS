import { useMemo, useState } from 'react';
import { CircleAlert, Eye, EyeOff, LockOpen, Pencil, Plus, RotateCcw, Search, ShieldOff, UserMinus, UserPlus, Users as UsersIcon } from 'lucide-react';
import { fmtDate, fullName } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Avatar, Badge, Card, Confirm, Empty, Field, Loading, Modal, PageHead, Pager, PhotoPick, Spinner, Switch, Tabs, usePaged } from '../components/ui';
import * as api from '../services/api';
import { checkAll, rules as R } from '../core/validate';
import type { Role, User, UserLookupResult } from '../services/models';

export default function Users() {
  const toast = useToast();
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE' | 'ALL'>('ACTIVE');
  const [q, setQ] = useState('');
  const [role, setRole] = useState<number | 0>(0);
  const users = useLoad(() => api.userList({ status, ...(q.trim() ? { search: q.trim() } : {}) }), [status, q]);
  const roles = useLoad(api.roleList);
  const [edit, setEdit] = useState<User | 'new' | null>(null);
  const [drop, setDrop] = useState<User | null>(null);
  const [react, setReact] = useState<User | null>(null);
  const [reactReason, setReactReason] = useState('');
  const [lookupOpen, setLookupOpen] = useState(false);
  const [editTab, setEditTab] = useState<'details' | 'security'>('details');
  const [busy, setBusy] = useState(false);

  const all = users.data ?? [];
  const rows = useMemo(() => all.filter((u) => !role || u.role === role), [all, role]);
  const paged = usePaged(rows, 25);
  const roleCount = (id: number) => all.filter((u) => u.role === id).length;

  const deactivate = async () => {
    if (!drop) return;
    setBusy(true);
    const r = await api.userDeactivate(drop.id);
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'User deactivated.' : 'Failed.'));
    if (r.ok) { setDrop(null); users.reload(); }
  };

  const reactivate = async () => {
    if (!react) return;
    setBusy(true);
    const r = await api.userReactivate(react.id, reactReason.trim() || undefined);
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'User reactivated.' : 'Failed.'));
    if (r.ok) { setReact(null); setReactReason(''); users.reload(); }
  };

  return (
    <>
      <PageHead icon={<UsersIcon />} title="Users" sub={`${all.length} ${status === 'ALL' ? '' : status.toLowerCase() + ' '}accounts across the platform`}
        actions={<>
          <button className="btn" onClick={() => setLookupOpen(true)}><Search />Find a Login</button>
          <button className="btn primary" onClick={() => setEdit('new')}><Plus />New User</button>
        </>} />
      <Card body={false}>
        <div className="toolbar">
          <div className="input-wrap"><Search /><input className="input" placeholder="Search Users" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="chips">
            {(['ACTIVE', 'INACTIVE', 'ALL'] as const).map((s) => (
              <button key={s} className={`chip ${status === s ? 'on' : ''}`} onClick={() => setStatus(s)}>{s === 'ACTIVE' ? 'Active' : s === 'INACTIVE' ? 'Inactive' : 'All'}</button>
            ))}
          </div>
          <div className="chips">
            <button className={`chip ${!role ? 'on' : ''}`} onClick={() => setRole(0)}>All Roles <span className="n">{all.length}</span></button>
            {(roles.data ?? []).map((r) => (
              <button key={r.id} className={`chip ${role === r.id ? 'on' : ''}`} onClick={() => setRole(r.id)}>{r.name} <span className="n">{roleCount(r.id)}</span></button>
            ))}
          </div>
        </div>
        {users.loading && !users.data ? <Loading /> : users.error ? <div className="card-body"><div className="alert bad">{users.error}</div></div> : rows.length === 0 ? (
          <Empty icon={<UsersIcon />} title="No Users" />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>User</th><th>Email</th><th>Mobile</th><th>Role</th><th>Status</th><th>Joined</th><th /></tr></thead>
                <tbody>
                  {paged.slice.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <div className="who">
                          <Avatar name={fullName(u)} src={u.profile_photo} />
                          <div><div className="cell-main">{fullName(u)}</div><div className="cell-sub">@{u.username}</div></div>
                        </div>
                      </td>
                      <td>{u.email}</td>
                      <td className="nowrap">{u.mobile}</td>
                      <td>{u.role_details ? <Badge tone={roleTone(u.role_details.name)}>{u.role_details.name}</Badge> : <span className="muted">–</span>}</td>
                      <td>{u.is_active ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>}</td>
                      <td className="nowrap muted">{fmtDate(u.date_joined || u.created_at)}</td>
                      <td className="act">
                        <button className="icon-btn" title="Edit" onClick={() => { setEditTab('details'); setEdit(u); }}><Pencil /></button>
                        <button className="icon-btn" title="Sign-In Security (Unlock, Reset 2-Step)" onClick={() => { setEditTab('security'); setEdit(u); }}><ShieldOff /></button>
                        {u.is_active
                          ? <button className="icon-btn danger" title="Deactivate" onClick={() => setDrop(u)}><UserMinus /></button>
                          : <button className="icon-btn" title="Reactivate" onClick={() => { setReactReason(''); setReact(u); }}><RotateCcw /></button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager {...paged} />
          </>
        )}
      </Card>
      <UserForm key={edit === null ? 'x' : edit === 'new' ? 'new' : `${edit.id}-${editTab}`} startTab={editTab} open={edit !== null} user={edit === 'new' ? null : edit} roles={roles.data ?? []} onClose={() => setEdit(null)} onSaved={() => users.reload()} />
      <Confirm open={!!drop} onClose={() => setDrop(null)} onConfirm={deactivate} busy={busy} icon={<UserMinus />}
        title="Deactivate User" confirmLabel="Deactivate" reversible
        text={<>The person is signed out everywhere and cannot sign in until reactivated. Their data is not deleted. ({drop && fullName(drop)})</>} />
      <Modal open={!!react} onClose={() => setReact(null)} title="Reactivate User" icon={<RotateCcw />}
        footer={<><button className="btn" onClick={() => setReact(null)}>Cancel</button><button className="btn primary" disabled={busy} onClick={reactivate}>{busy && <Spinner />}Reactivate</button></>}>
        <div className="stack" style={{ gap: 12 }}>
          <div className="cell-sub">Restore sign-in access for <b>{react && fullName(react)}</b>.</div>
          <Field label="Reason (optional)"><input className="input" value={reactReason} onChange={(e) => setReactReason(e.target.value)} placeholder="Optional note" /></Field>
        </div>
      </Modal>
      <LookupModal open={lookupOpen} onClose={() => setLookupOpen(false)} />
    </>
  );
}

function LookupModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [kind, setKind] = useState<'email' | 'mobile' | 'username'>('email');
  const [val, setVal] = useState('');
  const [res, setRes] = useState<UserLookupResult | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const search = async () => {
    const v = val.trim();
    if (!v) return;
    setBusy(true); setErr(''); setRes(null);
    const r = await api.userLookup({ [kind]: v });
    setBusy(false);
    if (!r.ok) { setErr(r.message || 'Not found.'); return; }
    setRes(r.data);
  };
  const companies = res?.companies ?? res?.organizations ?? [];
  const u = res?.user ?? res;

  return (
    <Modal open={open} onClose={onClose} title="Find a Login" icon={<Search />} wide
      footer={<button className="btn" onClick={onClose}>Close</button>}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="row wrap">
          <div className="chips">
            {(['email', 'mobile', 'username'] as const).map((k) => (
              <button key={k} className={`chip ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>{k[0].toUpperCase() + k.slice(1)}</button>
            ))}
          </div>
          <input className="input" style={{ flex: 1, minWidth: 200 }} placeholder={`Enter ${kind}`} value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void search()} />
          <button className="btn primary" disabled={busy || !val.trim()} onClick={search}>{busy && <Spinner />}Find</button>
        </div>
        {err && <div className="alert bad"><CircleAlert />{err}</div>}
        {res && (
          <div className="stack" style={{ gap: 12 }}>
            <dl className="dl">
              <div><dt>Username</dt><dd className="mono">{u?.username || '–'}</dd></div>
              <div><dt>Email</dt><dd>{u?.email || '–'}</dd></div>
              <div><dt>Mobile</dt><dd>{u?.mobile || '–'}</dd></div>
              <div><dt>Status</dt><dd>{u?.is_active === false ? <Badge tone="red">Inactive</Badge> : <Badge tone="green">Active</Badge>}</dd></div>
            </dl>
            <div>
              <div className="section-title">Companies ({companies.length})</div>
              {companies.length === 0 ? <div className="cell-sub">No company memberships.</div> : (
                <div className="table-wrap"><table className="table">
                  <thead><tr><th>Company</th><th>Role</th><th>Owner</th><th>Status</th></tr></thead>
                  <tbody>{companies.map((c, i) => (
                    <tr key={c.organization_id ?? c.id ?? i}>
                      <td>{c.name || c.organization_name || '–'}</td>
                      <td>{c.role || '–'}</td>
                      <td>{c.is_owner ? <Badge tone="amber">Owner</Badge> : 'No'}</td>
                      <td>{c.status || '–'}</td>
                    </tr>
                  ))}</tbody>
                </table></div>
              )}
            </div>
            {(res.employees?.length ?? 0) > 0 && (
              <div>
                <div className="section-title">Employee Records ({res.employees!.length})</div>
                <div className="table-wrap"><table className="table">
                  <thead><tr><th>Code</th><th>Name</th><th>Company</th><th>Status</th></tr></thead>
                  <tbody>{res.employees!.map((e, i) => (
                    <tr key={e.id ?? i}>
                      <td className="mono">{e.employee_code || '–'}</td>
                      <td>{e.name || '–'}</td>
                      <td>{e.organization_name || '–'}</td>
                      <td>{e.employment_status || '–'}</td>
                    </tr>
                  ))}</tbody>
                </table></div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

export function roleTone(name: string) {
  const n = name.toLowerCase();
  return n === 'admin' ? 'violet' : n === 'employee' ? 'blue' : 'cyan';
}

function UserForm({ open, user, roles, onClose, onSaved, startTab = 'details' }: { open: boolean; user: User | null; roles: Role[]; onClose: () => void; onSaved: () => void; startTab?: 'details' | 'security' }) {
  const [tab, setTab] = useState<'details' | 'security'>(startTab);
  const toast = useToast();
  const isNew = !user;
  const blank = { username: '', first_name: '', last_name: '', email: '', mobile: '', role: '', password: '', confirm_password: '' };
  const [f, setF] = useState(blank);
  const [active, setActive] = useState(true);
  const [removePic, setRemovePic] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadedFor, setLoadedFor] = useState<number | 'new' | null>(null);

  const key = open ? (user?.id ?? 'new') : null;
  if (key !== loadedFor) {
    setLoadedFor(key);
    if (open) {
      const employee = roles.find((r) => r.name.toLowerCase() === 'employee');
      setF(user ? { ...blank, first_name: user.first_name, last_name: user.last_name, email: user.email, mobile: user.mobile, role: user.role ? String(user.role) : '' }
        : { ...blank, role: employee ? String(employee.id) : '' });
      setActive(user?.is_active ?? true); setPhoto(null); setRemovePic(false); setErrors({}); setMsg('');
      if (user) api.userDetail(user.id).then((r) => { if (r.ok && r.data) { const d = r.data; setF((s) => ({ ...s, first_name: d.first_name, last_name: d.last_name, email: d.email, mobile: d.mobile, role: d.role ? String(d.role) : '' })); setActive(d.is_active); } });
    }
  }
  const set = (k: keyof typeof blank, v: string) => setF((s) => ({ ...s, [k]: v }));
  const e = (k: string) => errors[k]?.[0];

  const save = async () => {
    const bad = checkAll({
      first_name: [f.first_name, R.required],
      ...(isNew ? { username: [f.username, R.required], password: [f.password, R.required] } : {}),
      email: [f.email, R.required, R.email], mobile: [f.mobile, R.required, R.mobile],
      ...(isNew && f.confirm_password !== undefined && f.password && f.confirm_password && f.password !== f.confirm_password ? { confirm_password: ['', () => 'Passwords do not match.'] } : {}),
    } as Record<string, [unknown, ...((v: string) => string)[]]>);
    if (Object.keys(bad).length) { setErrors(bad); return; }
    setBusy(true); setErrors({}); setMsg('');
    let r;
    if (isNew) {
      r = await api.userCreate({ ...f, role: f.role || undefined }, photo);
    } else {
      const body: Record<string, unknown> = {};
      (['first_name', 'last_name', 'email', 'mobile'] as const).forEach((k) => { if (f[k] !== (user as User)[k]) body[k] = f[k]; });
      if (String(user!.role ?? '') !== f.role && f.role) body.role = f.role;
      if (active !== user!.is_active) body.is_active = active;
      if (removePic && !photo) body.remove_profile_photo = true;
      r = await api.userUpdate(user!.id, body, photo);
    }
    setBusy(false);
    if (!r.ok) { setMsg(r.message); setErrors(r.errors); return; }
    toast(true, r.message || 'Saved.');
    onSaved(); onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={isNew ? 'New User' : 'Edit User'} icon={isNew ? <UserPlus /> : <Pencil />} wide
      footer={tab === 'security' && !isNew ? <button className="btn" onClick={onClose}>Close</button>
        : <><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy} onClick={save}>{busy && <Spinner />}{isNew ? 'Create User' : 'Save'}</button></>}>
      {!isNew && (
        <div className="mb">
          <Tabs value={tab} onChange={setTab} items={[{ id: 'details', label: 'Details', icon: <Pencil /> }, { id: 'security', label: 'Security', icon: <ShieldOff /> }]} />
        </div>
      )}
      {tab === 'security' && user ? <UserSecurityPanel user={user} /> : <>
      {msg && <div className="alert bad mb"><CircleAlert />{msg}</div>}
      <div className="form-grid">
        <div className="full"><PhotoPick name={`${f.first_name} ${f.last_name}`} current={user?.profile_photo} file={photo} onFile={setPhoto} removed={removePic} onRemovedChange={isNew ? undefined : setRemovePic} /></div>
        <Field label="First Name" required error={e('first_name')}><input className="input" value={f.first_name} onChange={(ev) => set('first_name', ev.target.value)} /></Field>
        <Field label="Last Name" error={e('last_name')}><input className="input" value={f.last_name} onChange={(ev) => set('last_name', ev.target.value)} /></Field>
        {isNew ? (
          <Field label="Username" required error={e('username')}><input className="input" autoComplete="off" value={f.username} onChange={(ev) => set('username', ev.target.value)} /></Field>
        ) : (
          <Field label="Username"><input className="input" readOnly value={user!.username} /></Field>
        )}
        <Field label="Role" error={e('role')}>
          <select className="select" value={f.role} onChange={(ev) => set('role', ev.target.value)}>
            <option value="">No Role</option>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </Field>
        <Field label="Email" required error={e('email')}><input className="input" type="email" value={f.email} onChange={(ev) => set('email', ev.target.value)} /></Field>
        <Field label="Mobile" required error={e('mobile')}><input className="input" inputMode="tel" maxLength={15} value={f.mobile} onChange={(ev) => set('mobile', ev.target.value)} /></Field>
        {isNew ? (
          <>
            <Field label="Password" required error={e('password')} hint="Emailed to the user.">
              <div className="input-wrap">
                <input className="input" style={{ paddingLeft: 12 }} type={show ? 'text' : 'password'} autoComplete="new-password" value={f.password} onChange={(ev) => set('password', ev.target.value)} />
                <button type="button" className="icon-btn suffix" onClick={() => setShow((s) => !s)}>{show ? <EyeOff /> : <Eye />}</button>
              </div>
            </Field>
            <Field label="Confirm Password" required error={e('confirm_password')}>
              <input className="input" type={show ? 'text' : 'password'} autoComplete="new-password" value={f.confirm_password} onChange={(ev) => set('confirm_password', ev.target.value)} />
            </Field>
          </>
        ) : (
          <div className="full"><Switch checked={active} onChange={setActive} label="Active" /></div>
        )}
      </div>
      </>}
    </Modal>
  );
}

/** Unlock a locked login (batch 57) and reset its 2-step sign-in (batch 61). */
function UserSecurityPanel({ user }: { user: User }) {
  const toast = useToast();
  const [skip, setSkip] = useState(false);
  const [busy, setBusy] = useState<'' | 'unlock' | 'reset'>('');
  const [msg, setMsg] = useState('');
  const [done, setDone] = useState('');
  const unlock = async () => {
    setBusy('unlock'); setMsg('');
    const r = await api.secUnlock(user.id);
    setBusy('');
    if (!r.ok) { setMsg(r.message); return; }
    toast(true, r.message || 'Unlocked.');
  };
  const reset = async () => {
    setBusy('reset'); setMsg('');
    const r = await api.twoFactorReset(user.id, skip);
    setBusy('');
    if (!r.ok) { setMsg(r.message); return; }
    const d = r.data ?? {};
    setDone(`${r.message || '2-step sign-in reset.'}${d.devices_forgotten ? ` ${d.devices_forgotten} trusted device(s) forgotten.` : ''}${d.skip_until ? ` One sign-in without a code until ${fmtDate(d.skip_until)}.` : ''}`);
  };
  return (
      <div className="stack" style={{ gap: 16 }}>
        <div className="who"><Avatar name={fullName(user)} src={user.profile_photo} /><div><div className="cell-main">{fullName(user)}</div><div className="cell-sub">{user.username} · {user.email}</div></div></div>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        {done && <div className="alert ok"><CircleAlert />{done}</div>}
        <div className="stack" style={{ gap: 8 }}>
          <div className="section-title">Locked Out</div>
          <div className="cell-sub">Clears wrong-password locks so they can sign in again.</div>
          <button className="btn sm" style={{ alignSelf: 'flex-start' }} disabled={!!busy} onClick={unlock}>{busy === 'unlock' ? <Spinner /> : <LockOpen />}Unlock Login</button>
        </div>
        <div className="stack" style={{ gap: 8 }}>
          <div className="section-title">Reset 2-Step Sign-In</div>
          <div className="cell-sub">Removes their authenticator app and recovery codes and forgets trusted devices. Codes go back to email.</div>
          <Switch checked={skip} onChange={setSkip} label="Allow one sign-in without a code (24 hours)" />
          <button className="btn sm danger" style={{ alignSelf: 'flex-start' }} disabled={!!busy} onClick={reset}>{busy === 'reset' ? <Spinner /> : <RotateCcw />}Reset 2-Step Sign-In</button>
        </div>
        <div className="cell-sub">Platform-wide rules (lockout, 2-step for everyone) are in Security Rules.</div>
      </div>
  );
}
