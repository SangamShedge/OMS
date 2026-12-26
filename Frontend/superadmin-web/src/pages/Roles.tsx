import { useState } from 'react';
import { CircleAlert, Lock, Pencil, Plus, ShieldCheck, Trash2, Users } from 'lucide-react';
import { fmtDate } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Confirm, Empty, Field, Loading, Modal, PageHead, Spinner, Switch } from '../components/ui';
import * as api from '../services/api';
import type { Role } from '../services/models';

const SYSTEM = ['admin', 'employee'];
const isSystem = (r: Role) => SYSTEM.includes(r.name.toLowerCase());

export default function Roles() {
  const toast = useToast();
  const roles = useLoad(api.roleList);
  const users = useLoad(api.userList);
  const [edit, setEdit] = useState<Role | 'new' | null>(null);
  const [drop, setDrop] = useState<Role | null>(null);
  const [busy, setBusy] = useState(false);
  const count = (id: number) => (users.data ?? []).filter((u) => u.role === id).length;

  const remove = async () => {
    if (!drop) return;
    setBusy(true);
    const r = await api.roleDelete(drop.id);
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Role deleted.' : 'Failed.'));
    if (r.ok) { setDrop(null); roles.reload(); }
  };

  return (
    <>
      <PageHead icon={<ShieldCheck />} title="Roles" sub="Global account roles shared by every organization"
        actions={<button className="btn primary" onClick={() => setEdit('new')}><Plus />New Role</button>} />
      {roles.loading && !roles.data ? <Loading /> : roles.error ? <div className="alert bad">{roles.error}</div> : !roles.data?.length ? (
        <Card><Empty icon={<ShieldCheck />} title="No Roles" text="Create Admin and Employee first." /></Card>
      ) : (
        <div className="grid g3">
          {roles.data.map((r) => (
            <section className="card" key={r.id}>
              <div className="card-body">
                <div className="row between">
                  <span className={`badge t-${isSystem(r) ? 'violet' : 'cyan'}`} style={{ height: 36, width: 36, padding: 0, justifyContent: 'center', borderRadius: 10 }}>
                    {isSystem(r) ? <Lock size={17} /> : <ShieldCheck size={17} />}
                  </span>
                  <div className="row gap-s">
                    <button className="icon-btn" title="Edit" onClick={() => setEdit(r)}><Pencil /></button>
                    {!isSystem(r) && <button className="icon-btn danger" title="Delete" onClick={() => setDrop(r)}><Trash2 /></button>}
                  </div>
                </div>
                <h3 style={{ fontSize: 16, marginTop: 12 }}>{r.name}</h3>
                <div className="row gap-s mt-s">
                  <Badge tone="grey" icon={<Users />}>{count(r.id)} Users</Badge>
                  {isSystem(r) && <Badge tone="violet">System</Badge>}
                </div>
                <div className="cell-sub mt-s">Created {fmtDate(r.created_at)}</div>
              </div>
            </section>
          ))}
        </div>
      )}
      <RoleForm open={edit !== null} role={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={() => roles.reload()} />
      <Confirm open={!!drop} onClose={() => setDrop(null)} onConfirm={remove} busy={busy} icon={<Trash2 />} title="Delete Role" confirmLabel="Delete" permanent
        text={<>“{drop?.name}” disappears from role lists. Users who have it keep it.</>} />
    </>
  );
}

function RoleForm({ open, role, onClose, onSaved }: { open: boolean; role: Role | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [active, setActive] = useState(true);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadedFor, setLoadedFor] = useState<number | 'new' | null>(null);
  const key = open ? (role?.id ?? 'new') : null;
  if (key !== loadedFor) {
    setLoadedFor(key);
    if (open) {
      setName(role?.name ?? ''); setActive(role?.is_active ?? true); setMsg('');
      if (role) api.roleDetail(role.id).then((r) => { if (r.ok && r.data) { setName(r.data.name); setActive(r.data.is_active); } });
    }
  }
  const save = async () => {
    if (!name.trim()) { setMsg('Enter a name.'); return; }
    setBusy(true); setMsg('');
    const r = role ? await api.roleUpdate(role.id, { name: name.trim(), is_active: active }) : await api.roleCreate(name.trim());
    setBusy(false);
    if (!r.ok) { setMsg(r.errors.name?.[0] || r.message); return; }
    toast(true, r.message || 'Saved.');
    onSaved(); onClose();
  };
  const system = role ? isSystem(role) : false;
  return (
    <Modal open={open} onClose={onClose} title={role ? 'Edit Role' : 'New Role'} icon={<ShieldCheck />}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy} onClick={save}>{busy && <Spinner />}Save</button></>}>
      <div className="stack" style={{ gap: 14 }}>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        {system && <div className="alert warn"><Lock />Owner assignment depends on this role. Keep the name.</div>}
        <Field label="Name" required><input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} /></Field>
        {role && !system && <Switch checked={active} onChange={setActive} label="Active" />}
      </div>
    </Modal>
  );
}
