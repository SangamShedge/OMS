import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, Copy, Minus, Plus, Power, Search, ShieldCheck, Users } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async, EmptyState } from '../../components/EmptyState';
import { ToneBadge } from '../../components/Badge';
import { SelectField, TextField } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import type { AccessRole, PermissionItem } from '../../models/accounts';
import * as accounts from '../../services/accounts';
import './organization.css';

/**
 * Access roles, master / detail:
 *  - left: every role (search, counts, inactive ones on request)
 *  - right: the chosen role, with its name, description and permissions edited in place
 *  - "New role" and "Duplicate" open a small popup (name, description, start from), then the
 *    new role opens on the right so its permissions can be ticked.
 */
export default function AccessRoles() {
  const toast = useToast();
  const confirm = useConfirm();
  const roles = useApi(() => accounts.accessRoleList(), []);
  const perms = useApi(() => accounts.permissionList(), []);
  const [selId, setSelId] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [creating, setCreating] = useState<{ from: AccessRole | null } | null>(null);
  const [openName, setOpenName] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const all = roles.data ?? [];
  const inactive = all.filter((r) => !r.is_active).length;
  const list = all.filter((r) => (showInactive || r.is_active) && (!q.trim() || r.name.toLowerCase().includes(q.trim().toLowerCase())));
  const selected = all.find((r) => r.id === selId) ?? null;

  // pick the first active role once the list arrives; open a just-created role by its name
  useEffect(() => {
    if (!roles.data) return;
    const made = openName ? roles.data.find((r) => r.name === openName) : undefined;
    if (made) { setSelId(made.id); setOpenName(null); return; }
    if (selId === null || !roles.data.some((r) => r.id === selId)) setSelId(roles.data.find((r) => r.is_active)?.id ?? roles.data[0]?.id ?? null);
  }, [roles.data, selId, openName]);

  async function choose(id: number) {
    if (id === selId) return;
    if (dirty && !(await confirm({ title: 'Discard changes?', message: 'This role has unsaved changes. Leave them?', confirmText: 'Discard', danger: true }))) return;
    setDirty(false); setSelId(id);
  }

  async function deactivate(r: AccessRole) {
    if (!(await confirm({ title: 'Deactivate role', message: `Deactivate “${r.name}”? A role that still has employees cannot be deactivated.`, confirmText: 'Deactivate', danger: true }))) return;
    const res = await accounts.accessRoleDeactivate(r.id);
    toast.result(res); if (res.ok) void roles.reload();
  }

  return (
    <div className="page stack">
      <PageHeader title="Access roles" subtitle="A role decides what people can see and do. Give each employee one role."
        actions={<button className="btn btn-primary" onClick={() => setCreating({ from: null })}><Plus size={16} /> New role</button>} />
      <Async loading={roles.loading || perms.loading} error={roles.error ?? perms.error} hasData={!!roles.data && !!perms.data} onRetry={() => { roles.retry(); perms.retry(); }}>
        {all.length === 0 ? (
          <Card><EmptyState title="No roles yet" hint="Create a role, tick what it may do, then assign it to employees." action={{ label: 'New role', onClick: () => setCreating({ from: null }) }} /></Card>
        ) : (
          <div className="ar-layout">
            <aside className="ar-list card">
              <div className="ar-list-head">
                <b>Roles</b><span className="small muted">{all.length - inactive} active</span>
              </div>
              <div className="perm-search">
                <Search size={15} aria-hidden="true" />
                <input className="input" placeholder="Find a role…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a role" />
              </div>
              <nav className="ar-items" aria-label="Roles">
                {list.map((r) => (
                  <button key={r.id} className={`ar-item ${r.id === selId ? 'active' : ''} ${r.is_active ? '' : 'inactive'}`} onClick={() => void choose(r.id)} aria-current={r.id === selId}>
                    <span className="ar-ico"><ShieldCheck size={16} /></span>
                    <span className="ar-item-text">
                      <b>{r.name}</b>
                      <span className="small muted"><Users size={12} /> {r.employee_count} · {r.permission_codes.length} permissions</span>
                    </span>
                    {!r.is_active && <ToneBadge tone="neutral">Inactive</ToneBadge>}
                  </button>
                ))}
                {list.length === 0 && <span className="small muted ar-none">No role matches “{q}”.</span>}
              </nav>
              {inactive > 0 && <button className="btn btn-sm btn-ghost ar-more" onClick={() => setShowInactive(!showInactive)}>{showInactive ? 'Hide' : 'Show'} {inactive} inactive {inactive === 1 ? 'role' : 'roles'}</button>}
              <button className="ar-new" onClick={() => setCreating({ from: null })}><Plus size={16} /> New role</button>
            </aside>
            <section className="ar-detail">
              {selected && perms.data
                ? <RoleEditor key={`${selected.id}:${selected.name}:${selected.permission_codes.join(',')}`} role={selected} perms={perms.data}
                    onDirty={setDirty} onSaved={() => { setDirty(false); void roles.reload(); }}
                    onDuplicate={() => setCreating({ from: selected })} onDeactivate={() => void deactivate(selected)} />
                : <Card><EmptyState title="Pick a role" hint="Choose a role on the left to see what it may do." /></Card>}
            </section>
          </div>
        )}
      </Async>
      {creating && <NewRoleDialog from={creating.from} roles={all.filter((r) => r.is_active)} onClose={() => setCreating(null)}
        onCreated={(name) => { setCreating(null); setDirty(false); setOpenName(name); void roles.reload(); }} />}
    </div>
  );
}

/** The chosen role, edited in place. A Save / Discard bar appears once something changes. */
function RoleEditor({ role, perms, onDirty, onSaved, onDuplicate, onDeactivate }: {
  role: AccessRole; perms: PermissionItem[]; onDirty: (d: boolean) => void; onSaved: () => void; onDuplicate: () => void; onDeactivate: () => void;
}) {
  const toast = useToast();
  const { refresh } = useAuth();
  const [name, setName] = useState(role.name);
  const [desc, setDesc] = useState(role.description ?? '');
  const [codes, setCodes] = useState<Set<string>>(new Set(role.permission_codes));
  const [q, setQ] = useState('');
  const [onlyOn, setOnlyOn] = useState(false);
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  const changed = name.trim() !== role.name || desc.trim() !== (role.description ?? '').trim()
    || codes.size !== role.permission_codes.length || role.permission_codes.some((c) => !codes.has(c));
  useEffect(() => { onDirty(changed); }, [changed, onDirty]);

  const groups = useMemo(() => {
    const m = new Map<string, PermissionItem[]>();
    const query = q.trim().toLowerCase();
    perms.filter((p) => (!query || `${p.label} ${p.group}`.toLowerCase().includes(query)) && (!onlyOn || role.permission_codes.includes(p.code) || codes.has(p.code)))
      .forEach((p) => m.set(p.group, [...(m.get(p.group) ?? []), p]));
    return Array.from(m.entries());
  }, [perms, q, onlyOn, codes, role.permission_codes]);

  const toggle = (c: string) => setCodes((s) => { const n = new Set(s); if (n.has(c)) n.delete(c); else n.add(c); return n; });
  const setGroup = (items: PermissionItem[], on: boolean) => setCodes((s) => { const n = new Set(s); items.forEach((i) => (on ? n.add(i.code) : n.delete(i.code))); return n; });
  const fold = (g: string) => setClosed((s) => { const n = new Set(s); if (n.has(g)) n.delete(g); else n.add(g); return n; });

  function discard() { setName(role.name); setDesc(role.description ?? ''); setCodes(new Set(role.permission_codes)); setErrs({}); }

  async function save() {
    if (!name.trim()) { setErrs({ name: 'Give the role a name.' }); return; }
    setBusy(true);
    const r = await accounts.accessRoleUpdate(role.id, name.trim(), desc.trim(), Array.from(codes));
    setBusy(false);
    toast.result(r);
    if (!r.ok) { setErrs(fieldErrors(r)); return; }
    void refresh(); // my own permissions may have changed
    onSaved();
  }

  const pct = perms.length ? Math.round((codes.size / perms.length) * 100) : 0;

  return (
    <div className="stack">
      <Card className="ar-hero">
        <div className="ar-hero-top">
          <span className="ar-hero-ico"><ShieldCheck size={22} /></span>
          <div className="ar-hero-fields">
            <TextField label="Role name" value={name} onChange={setName} required error={errs.name} disabled={!role.is_active} />
            <TextField label="Description" value={desc} onChange={setDesc} error={errs.description} placeholder="Who this role is for" disabled={!role.is_active} />
          </div>
        </div>
        <div className="ar-hero-foot">
          <span className="ar-stat"><Users size={14} /> {role.employee_count} {role.employee_count === 1 ? 'employee' : 'employees'}</span>
          <span className="ar-stat"><ShieldCheck size={14} /> {codes.size} of {perms.length} permissions</span>
          <span className="ar-meter" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
          <span className="ar-hero-actions">
            <button className="btn btn-sm" onClick={onDuplicate}><Copy size={14} /> Duplicate</button>
            {role.is_active && <button className="btn btn-sm btn-ghost danger-text" onClick={onDeactivate}><Power size={14} /> Deactivate</button>}
          </span>
        </div>
      </Card>
      {!role.is_active && <Banner kind="info">This role is inactive, so it can't be changed. Duplicate it to make a new one.</Banner>}
      {errs.permission_codes && <Banner kind="error">{errs.permission_codes}</Banner>}

      <Card>
        <div className="ar-perm-tools">
          <div className="perm-search">
            <Search size={15} aria-hidden="true" />
            <input className="input" placeholder="Find a permission…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a permission" />
          </div>
          <div className="ar-seg" role="group" aria-label="Show">
            <button className={!onlyOn ? 'on' : ''} onClick={() => setOnlyOn(false)}>All</button>
            <button className={onlyOn ? 'on' : ''} onClick={() => setOnlyOn(true)}>Allowed only</button>
          </div>
        </div>
        <div className="ar-groups">
          {groups.map(([g, items]) => {
            const on = items.filter((i) => codes.has(i.code)).length;
            const state = on === 0 ? 'none' : on === items.length ? 'all' : 'some';
            const open = !closed.has(g);
            return (
              <section className={`ar-group ${open ? 'open' : ''}`} key={g}>
                <header>
                  <button className={`ar-box ${state}`} role="checkbox" aria-checked={state === 'all' ? true : state === 'some' ? 'mixed' : false}
                    aria-label={`All of ${g}`} disabled={!role.is_active} onClick={() => setGroup(items, state !== 'all')}>
                    {state === 'all' ? <Check size={13} strokeWidth={3} /> : state === 'some' ? <Minus size={13} strokeWidth={3} /> : null}
                  </button>
                  <button className="ar-group-title" onClick={() => fold(g)} aria-expanded={open}>
                    <b>{g}</b>
                    <span className={`ar-pill ${state}`}>{on}/{items.length}</span>
                    <ChevronDown size={16} className="ar-chev" />
                  </button>
                </header>
                {open && (
                  <div className="ar-tiles">
                    {items.map((i) => {
                      const sel = codes.has(i.code);
                      return (
                        <button key={i.code} className={`ar-tile ${sel ? 'on' : ''}`} role="checkbox" aria-checked={sel} disabled={!role.is_active} onClick={() => toggle(i.code)}>
                          <span className={`ar-box ${sel ? 'all' : 'none'}`} aria-hidden="true">{sel && <Check size={13} strokeWidth={3} />}</span>
                          <span>{i.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
          {groups.length === 0 && <div className="muted small">{onlyOn ? 'Nothing allowed yet.' : `No permission matches “${q}”.`}</div>}
        </div>
      </Card>

      {changed && role.is_active && (
        <div className="ar-savebar" role="status">
          <span>Unsaved changes to <b>{name.trim() || role.name}</b></span>
          <button className="btn" onClick={discard} disabled={busy}>Discard</button>
          <button className="btn btn-primary" onClick={() => void save()} disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        </div>
      )}
    </div>
  );
}

/** Popup for a new role: name, description, and which role's permissions to start from. */
function NewRoleDialog({ from, roles, onClose, onCreated }: { from: AccessRole | null; roles: AccessRole[]; onClose: () => void; onCreated: (name: string) => void }) {
  const toast = useToast();
  const { refresh } = useAuth();
  const [name, setName] = useState(from ? `${from.name} (copy)` : '');
  const [desc, setDesc] = useState(from?.description ?? '');
  const [base, setBase] = useState(from ? String(from.id) : '');
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  async function create() {
    if (!name.trim()) { setErrs({ name: 'Give the role a name.' }); return; }
    setBusy(true);
    const codes = roles.find((r) => String(r.id) === base)?.permission_codes ?? [];
    const r = await accounts.accessRoleCreate(name.trim(), desc.trim(), codes);
    setBusy(false);
    toast.result(r);
    if (!r.ok) { setErrs(fieldErrors(r)); return; }
    void refresh();
    onCreated(name.trim());
  }

  return (
    <Modal guard open title={from ? `Duplicate ${from.name}` : 'New role'} onClose={onClose} width={480}
      footer={<><button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={busy} onClick={() => void create()}>{busy ? 'Creating…' : 'Create and set permissions'}</button></>}>
      <div className="stack">
        <TextField label="Role name" value={name} onChange={setName} required error={errs.name} placeholder="e.g. Team lead" autoFocus onEnter={() => void create()} />
        <TextField label="Description" value={desc} onChange={setDesc} error={errs.description} placeholder="Who this role is for" />
        <SelectField label="Start from" value={base} onChange={setBase} placeholder="Nothing (blank role)"
          options={roles.map((r) => ({ value: String(r.id), label: `${r.name} (${r.permission_codes.length} permissions)` }))}
          hint="Copies that role's permissions. You can change them on the next screen." />
        {errs.permission_codes && <Banner kind="error">{errs.permission_codes}</Banner>}
      </div>
    </Modal>
  );
}
