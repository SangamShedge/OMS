import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Eye, EyeOff, KeyRound, Pencil, Plus, Power, RotateCcw } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect, SearchBox } from '../../components/FilterBar';
import { ActiveBadge, ToneBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { SelectField, TextField } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import { fmtDateTime } from '../../core/format';
import type { FieldErrors } from '../../models/common';
import type { AttendanceDevice } from '../../models/attendance';
import * as svc from '../../services/attendance';
import * as acc from '../../services/accounts';
import './attendance.css';

const HIDE_AFTER_MS = 30_000; // a revealed password hides itself again
const blank = { name: '', code: '', branch: '', notes: '' };

/** Password cell: dots by default (always the same length, so the real length is not leaked), eye to reveal, copy only while shown. */
function Secret({ value, shown, onToggle }: { value: string; shown: boolean; onToggle: () => void }) {
  const toast = useToast(); const [copied, setCopied] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); toast.ok('Password copied.'); }
    catch { toast.err('Could not copy. Select the password and copy it by hand.'); }
  }
  return (
    <span className="dev-secret">
      <code className={shown ? 'shown' : ''} aria-label={shown ? 'Password' : 'Password hidden'}>{shown ? value : '••••••••••'}</code>
      <button type="button" className="icon-btn" onClick={onToggle} aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown} title={shown ? 'Hide' : 'Show'}>
        {shown ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
      {shown && <button type="button" className="icon-btn" onClick={copy} aria-label="Copy password" title="Copy">{copied ? <Check size={16} /> : <Copy size={16} />}</button>}
    </span>
  );
}

export default function AttendanceDevices() {
  const toast = useToast(); const confirm = useConfirm();
  const [search, setSearch] = useState(''); const [branch, setBranch] = useState(''); const [status, setStatus] = useState('1');
  const list = useApi(() => svc.deviceList({ search: search || undefined, branch_id: branch ? Number(branch) : undefined, include_inactive: status === '' }), [search, branch, status]);
  const branches = useApi(() => acc.branchList({ is_active: true }), []);
  const [edit, setEdit] = useState<AttendanceDevice | 'new' | null>(null);
  const [f, setF] = useState(blank); const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof blank) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  // which rows show their password, and the timers that hide them again
  const [shown, setShown] = useState<Set<number>>(new Set());
  const timers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);
  function reveal(id: number, on: boolean) {
    clearTimeout(timers.current[id]);
    setShown((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });
    if (on) timers.current[id] = setTimeout(() => reveal(id, false), HIDE_AFTER_MS);
  }

  const branchOpts = (branches.data ?? []).map((b) => ({ value: String(b.id), label: b.name }));

  function open(d: AttendanceDevice | 'new') {
    setEdit(d); setErrs({});
    setF(d === 'new' ? blank : { name: d.name, code: d.device_code, branch: d.branch ? String(d.branch.id) : '', notes: d.notes ?? '' });
  }
  async function save() {
    const e: FieldErrors = {};
    if (!f.name.trim()) e.name = 'Name is required.';
    const code = f.code.trim();
    if (code && !/^[A-Za-z0-9_-]{3,50}$/.test(code)) e.device_code = 'Use 3 to 50 letters, digits, - or _.';
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    let r;
    if (edit === 'new') r = await svc.deviceCreate({ name: f.name.trim(), device_code: code || undefined, branch_id: f.branch ? Number(f.branch) : undefined, notes: f.notes.trim() || undefined });
    else {
      const d = edit as AttendanceDevice;
      r = await svc.deviceUpdate(d.id, { name: f.name.trim(), branch_id: f.branch ? Number(f.branch) : null, notes: f.notes.trim(), ...(code && code.toUpperCase() !== d.device_code ? { device_code: code } : {}) });
    }
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); setEdit(null);
    if (edit === 'new' && r.data) reveal(r.data.id, true); // the admin needs the new password to set the tablet up
    list.reload();
  }
  async function reset(d: AttendanceDevice) {
    if (!(await confirm({ title: 'Reset password', message: `Make a new password for "${d.name}"? The tablet will be logged out and must sign in again with the new password.`, confirmText: 'Reset password', danger: true }))) return;
    const r = await svc.deviceResetPassword(d.id); toast.result(r);
    if (r.ok) { reveal(d.id, true); list.reload(); }
  }
  async function deactivate(d: AttendanceDevice) {
    if (!(await confirm({ title: 'Deactivate device', message: `Deactivate "${d.name}"? The tablet is logged out and cannot sign in until you reactivate it.`, confirmText: 'Deactivate', danger: true }))) return;
    const r = await svc.deviceDeactivate(d.id); toast.result(r); if (r.ok) list.reload();
  }
  async function reactivate(d: AttendanceDevice) {
    const r = await svc.deviceUpdate(d.id, { is_active: true }); toast.result(r); if (r.ok) list.reload();
  }

  return (
    <div className="att-page">
      <PageHeader title="Attendance devices" subtitle="Shared tablets at the office entrance. Employees punch on them with their employee code and face."
        actions={<button className="btn btn-primary" onClick={() => open('new')}><Plus size={16} /> Add device</button>} />
      <Card flush>
        <FilterBar>
          <SearchBox onSearch={setSearch} placeholder="Search name or code" />
          <FilterSelect value={branch} onChange={setBranch} placeholder="All branches" options={branchOpts} />
          <FilterSelect value={status} onChange={setStatus} placeholder="All" options={[{ value: '1', label: 'Active' }]} />
        </FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          <DataTable rows={list.data ?? []} rowKey={(d) => d.id}
            emptyTitle="No devices yet" emptyHint="Add a device, then sign in on the tablet with its code and password." emptyAction={{ label: 'Add device', onClick: () => open('new') }}
            columns={[
              { header: 'Device', render: (d) => <><b>{d.name}</b>{d.notes && <div className="muted small">{d.notes}</div>}</> },
              { header: 'Code', render: (d) => <code>{d.device_code}</code> },
              { header: 'Password', render: (d) => <Secret value={d.password} shown={shown.has(d.id)} onToggle={() => reveal(d.id, !shown.has(d.id))} /> },
              { header: 'Branch', render: (d) => d.branch?.name ?? <span className="muted">—</span>, hideOnMobile: true },
              { header: 'Tablet', render: (d) => !d.is_active ? <ActiveBadge active={false} /> : d.locked_until && new Date(d.locked_until) > new Date() ? <ToneBadge tone="bad">Locked</ToneBadge> : d.logged_in ? <ToneBadge tone="good">Logged in</ToneBadge> : <ToneBadge tone="neutral">Logged out</ToneBadge> },
              { header: 'Last seen', render: (d) => (d.last_seen_at ? <>{fmtDateTime(d.last_seen_at)}{d.last_ip && <div className="muted small">{d.last_ip}</div>}</> : <span className="muted">Never</span>), hideOnMobile: true },
            ]}
            actions={[
              { label: 'Edit', icon: <Pencil size={16} />, inline: true, onClick: open },
              { label: 'Reset password', icon: <KeyRound size={16} />, hidden: (d) => !d.is_active, onClick: reset },
              { label: 'Reactivate', icon: <RotateCcw size={16} />, hidden: (d) => d.is_active, onClick: reactivate },
              { label: 'Deactivate', icon: <Power size={16} />, danger: true, hidden: (d) => !d.is_active, onClick: deactivate },
            ]} />
        </Async>
      </Card>
      <Modal guard open={edit !== null} title={edit === 'new' ? 'Add device' : 'Edit device'} onClose={() => setEdit(null)} width={520}
        footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
        <div className="stack">
          <TextField label="Name" value={f.name} onChange={set('name')} required error={errs.name} maxLength={100} placeholder="Lobby tablet" onEnter={save} />
          <TextField label="Device code" value={f.code} onChange={(v) => set('code')(v.toUpperCase())} error={errs.device_code} maxLength={50}
            hint={edit === 'new' ? 'Leave empty to make one automatically (KSK-XXXXXX). The password is always made for you.' : 'Changing the code logs the tablet out.'} />
          <SelectField label="Branch" value={f.branch} onChange={set('branch')} options={branchOpts} placeholder="No branch" error={errs.branch_id} hint="Only a label. The punch location is checked against the employee’s own branch." />
          <TextField label="Notes" value={f.notes} onChange={set('notes')} error={errs.notes} maxLength={200} />
          {edit === 'new' && <Banner>The password appears in the list after you save. Use the eye icon to see it.</Banner>}
        </div>
      </Modal>
    </div>
  );
}
