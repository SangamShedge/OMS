import { useMemo, useState } from 'react';
import { CircleAlert, Eye, EyeOff, Pencil, Plus, Search, UserMinus, UserPlus, Users as UsersIcon } from 'lucide-react';
import { fmtDate, fullName } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Avatar, Badge, Card, Confirm, Empty, Field, Loading, Modal, PageHead, Pager, PhotoPick, Spinner, Switch, usePaged } from '../components/ui';
import * as api from '../services/api';
import type { Role, User } from '../services/models';

export default function Users() {
  const toast = useToast();
  const users = useLoad(api.userList);
  const roles = useLoad(api.roleList);
  const [q, setQ] = useState('');
  const [role, setRole] = useState<number | 0>(0);
  const [edit, setEdit] = useState<User | 'new' | null>(null);
  const [drop, setDrop] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);

  const all = users.data ?? [];
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return all
      .filter((u) => !role || u.role === role)
      .filter((u) => !s || [fullName(u), u.username, u.email, u.mobile].some((v) => (v || '').toLowerCase().includes(s)));
  }, [all, q, role]);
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

  return (
    <>
      <PageHead icon={<UsersIcon />} title="Users" sub={`${all.length} active accounts across the platform`}
        actions={<button className="btn primary" onClick={() => setEdit('new')}><Plus />New User</button>} />
      <Card body={false}>
        <div className="toolbar">
          <div className="input-wrap"><Search /><input className="input" placeholder="Search Users" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="chips">
            <button className={`chip ${!role ? 'on' : ''}`} onClick={() => setRole(0)}>All <span className="n">{all.length}</span></button>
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
                <thead><tr><th>User</th><th>Email</th><th>Mobile</th><th>Role</th><th>Joined</th><th /></tr></thead>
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
                      <td className="nowrap muted">{fmtDate(u.date_joined || u.created_at)}</td>
                      <td className="act">
                        <button className="icon-btn" title="Edit" onClick={() => setEdit(u)}><Pencil /></button>
                        <button className="icon-btn danger" title="Deactivate" onClick={() => setDrop(u)}><UserMinus /></button>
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
      <UserForm open={edit !== null} user={edit === 'new' ? null : edit} roles={roles.data ?? []} onClose={() => setEdit(null)} onSaved={() => users.reload()} />
      <Confirm open={!!drop} onClose={() => setDrop(null)} onConfirm={deactivate} busy={busy} icon={<UserMinus />}
        title="Deactivate User" confirmLabel="Deactivate"
        text={<>“{drop && fullName(drop)}” will no longer be able to sign in.</>} />
    </>
  );
}

export function roleTone(name: string) {
  const n = name.toLowerCase();
  return n === 'admin' ? 'violet' : n === 'employee' ? 'blue' : 'cyan';
}

function UserForm({ open, user, roles, onClose, onSaved }: { open: boolean; user: User | null; roles: Role[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const isNew = !user;
  const blank = { username: '', first_name: '', last_name: '', email: '', mobile: '', role: '', password: '', confirm_password: '' };
  const [f, setF] = useState(blank);
  const [active, setActive] = useState(true);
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
      setActive(user?.is_active ?? true); setPhoto(null); setErrors({}); setMsg('');
      if (user) api.userDetail(user.id).then((r) => { if (r.ok && r.data) { const d = r.data; setF((s) => ({ ...s, first_name: d.first_name, last_name: d.last_name, email: d.email, mobile: d.mobile, role: d.role ? String(d.role) : '' })); setActive(d.is_active); } });
    }
  }
  const set = (k: keyof typeof blank, v: string) => setF((s) => ({ ...s, [k]: v }));
  const e = (k: string) => errors[k]?.[0];

  const save = async () => {
    setBusy(true); setErrors({}); setMsg('');
    let r;
    if (isNew) {
      r = await api.userCreate({ ...f, role: f.role || undefined }, photo);
    } else {
      const body: Record<string, unknown> = {};
      (['first_name', 'last_name', 'email', 'mobile'] as const).forEach((k) => { if (f[k] !== (user as User)[k]) body[k] = f[k]; });
      if (String(user!.role ?? '') !== f.role && f.role) body.role = f.role;
      if (active !== user!.is_active) body.is_active = active;
      r = await api.userUpdate(user!.id, body, photo);
    }
    setBusy(false);
    if (!r.ok) { setMsg(r.message); setErrors(r.errors); return; }
    toast(true, r.message || 'Saved.');
    onSaved(); onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={isNew ? 'New User' : 'Edit User'} icon={isNew ? <UserPlus /> : <Pencil />} wide
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy} onClick={save}>{busy && <Spinner />}{isNew ? 'Create User' : 'Save'}</button></>}>
      {msg && <div className="alert bad mb"><CircleAlert />{msg}</div>}
      <div className="form-grid">
        <div className="full"><PhotoPick name={`${f.first_name} ${f.last_name}`} current={user?.profile_photo} file={photo} onFile={setPhoto} /></div>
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
    </Modal>
  );
}
