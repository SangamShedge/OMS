import { useEffect, useState } from 'react';
import { ArrowRight, Users } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { Banner } from '../../components/Page';
import { ToneBadge } from '../../components/Badge';
import type { Tone } from '../../components/Badge';
import { CheckField, DateField, SelectField, TextField } from '../../components/Field';
import { EmployeeSelect } from '../../components/EmployeePicker';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useRefs } from '../../components/useRefs';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { apiDate } from '../../core/format';
import { explain } from '../../core/helpers';
import { accessRoleList } from '../../services/accounts';
import { empBulkCreateLogins, empBulkResendLogin, empBulkTransfer, empManagerHandover } from '../../services/batch53';
import * as oc from '../../services/orgchart';
import type { OrgNode } from '../../services/orgchart';

/**
 * Batch 68: bulk employee tools on top of the batch 53 APIs.
 *  - BulkChangeDialog: department / designation / branch / reporting manager / access role for many people
 *    (employees/bulk-transfer/: preview first, then apply; one job-history row each).
 *  - BulkLoginDialog: create logins (preview, then apply) or resend the login email.
 *  - HandoverDialog: move everyone (or some) who report to one person to a new manager (employees/manager-handover/).
 */

type AnyRow = { id?: number; employee_id?: number; employee_code?: string; name?: string; status: string; changes?: { field: string; label: string; old: unknown; new: unknown }[]; errors?: unknown; username?: string };
const TONE: Record<string, Tone> = { READY: 'info', CHANGED: 'good', MOVED: 'good', CREATED: 'good', SENT: 'good', NO_CHANGE: 'neutral', SKIPPED: 'neutral', ERROR: 'bad' };
const LABEL: Record<string, string> = { READY: 'Will change', CHANGED: 'Changed', MOVED: 'Moved', CREATED: 'Login created', SENT: 'Email sent', NO_CHANGE: 'No change', SKIPPED: 'Skipped', ERROR: 'Problem' };
const errText = (e: unknown): string => {
  if (!e) return '';
  if (typeof e === 'string') return e;
  if (Array.isArray(e)) return e.map(errText).join(' ');
  if (typeof e === 'object') return Object.values(e as Record<string, unknown>).map(errText).join(' ');
  return String(e);
};
const show = (v: unknown) => (v === null || v === undefined || v === '' ? 'none' : String(v));

function Rows({ rows, readyLabel }: { rows: AnyRow[]; readyLabel?: string }) {
  const [onlyBad, setOnlyBad] = useState(false);
  const bad = rows.filter((r) => r.status === 'ERROR').length;
  const shown = rows.filter((r) => !onlyBad || r.status === 'ERROR');
  return (
    <div className="stack-sm">
      {bad > 0 && <label className="small" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={onlyBad} onChange={(e) => setOnlyBad(e.target.checked)} /> Show only the {bad} with a problem</label>}
      <div className="table-wrap bt-table"><table className="table">
        <thead><tr><th>Employee</th><th>What happens</th><th>Result</th></tr></thead>
        <tbody>{shown.map((r, i) => (
          <tr key={`${r.employee_id ?? r.id}-${i}`}>
            <td><b>{r.name || '—'}</b><div className="small muted">{r.employee_code}</div></td>
            <td className="small">
              {r.status === 'ERROR' ? <span className="text-danger">{errText(r.errors)}</span>
                : r.changes?.length ? r.changes.map((c) => <div key={c.field}>{c.label}: <span className="muted">{show(c.old)}</span> <ArrowRight size={11} /> <b>{show(c.new)}</b></div>)
                : r.username ? <>Login: <b>{r.username}</b></>
                : r.status === 'NO_CHANGE' ? <span className="muted">Already like this</span> : errText(r.errors) || '—'}
            </td>
            <td><ToneBadge tone={TONE[r.status] ?? 'neutral'}>{r.status === 'READY' && readyLabel ? readyLabel : LABEL[r.status] ?? r.status}</ToneBadge></td>
          </tr>
        ))}</tbody>
      </table></div>
    </div>
  );
}

const EVENTS = [
  { value: 'TRANSFER', label: 'Transfer' }, { value: 'ROLE_CHANGE', label: 'Designation / department change' }, { value: 'PROMOTION', label: 'Promotion' },
  { value: 'MANAGER_CHANGE', label: 'Reporting manager change' }, { value: 'OTHER', label: 'Other' },
];

/** Change department, designation, branch, reporting manager and / or access role of the picked people. */
export function BulkChangeDialog({ ids, onClose, onDone }: { ids: number[]; onClose: () => void; onDone: () => void }) {
  const refs = useRefs(); const toast = useToast(); const { can } = useAuth();
  const canRole = can('access.manage');
  const roles = useApi(() => accessRoleList({ is_active: true }), []);
  const [f, setF] = useState({ department_id: '', designation_id: '', branch_id: '', reports_to_id: '', access_role_id: '', event_type: '', effective_date: apiDate(new Date()), note: '' });
  const [noManager, setNoManager] = useState(false);
  const [res, setRes] = useState<{ applied: boolean; summary?: Record<string, number>; rows: AnyRow[] } | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (v: string) => { setF((p) => ({ ...p, [k]: v })); setRes(null); };
  const picked = !!(f.department_id || f.designation_id || f.branch_id || f.reports_to_id || noManager || f.access_role_id);
  const event = f.event_type || (f.reports_to_id || noManager) && !(f.department_id || f.designation_id || f.branch_id) ? (f.event_type || 'MANAGER_CHANGE') : (f.event_type || (f.branch_id ? 'TRANSFER' : 'ROLE_CHANGE'));

  async function run(apply: boolean) {
    if (!picked) { setErr('Choose at least one thing to change.'); return; }
    setBusy(true); setErr('');
    const body: Parameters<typeof empBulkTransfer>[0] = { employee_ids: ids, apply, effective_date: f.effective_date || undefined, note: f.note.trim() || undefined };
    if (f.department_id) body.department_id = Number(f.department_id);
    if (f.designation_id) body.designation_id = Number(f.designation_id);
    if (f.branch_id) body.branch_id = Number(f.branch_id);
    if (noManager) body.reports_to_id = null; else if (f.reports_to_id) body.reports_to_id = Number(f.reports_to_id);
    if (f.access_role_id) body.access_role_id = Number(f.access_role_id);
    if (f.department_id || f.designation_id || f.branch_id || f.reports_to_id || noManager) body.event_type = event;
    const r = await empBulkTransfer(body);
    setBusy(false);
    if (!r.ok || !r.data) { setErr(explain(r)); return; }
    setRes(r.data as unknown as typeof res);
    if (apply) { toast.ok(`${r.data.summary?.CHANGED ?? 0} people updated.`); onDone(); }
  }
  const s = res?.summary ?? {};
  const ready = res && !res.applied ? (s.READY ?? 0) : 0;
  const done = !!res?.applied;
  return (
    <Modal guard open title={`Change details for ${ids.length} ${ids.length === 1 ? 'person' : 'people'}`} onClose={onClose} width={res ? 820 : 640}
      footer={done ? <button className="btn btn-primary" onClick={onClose}>Done</button> : <>
        <button className="btn" onClick={onClose}>Cancel</button>
        {!res ? <button className="btn btn-primary" disabled={busy || !picked} onClick={() => void run(false)}>{busy ? 'Checking…' : 'Preview'}</button>
          : <button className="btn btn-primary" disabled={busy || ready === 0} onClick={() => void run(true)}>{busy ? 'Saving…' : `Apply to ${ready} ${ready === 1 ? 'person' : 'people'}`}</button>}
      </>}>
      <div className="stack">
        {!done && <>
          <p className="small muted" style={{ margin: 0 }}>Pick only what should change; the rest stays as it is. Each person gets one entry in their job history, and is notified.</p>
          <div className="form-2">
            <SelectField label="Department" value={f.department_id} onChange={set('department_id')} options={refs.departments} placeholder="Keep as is" />
            <SelectField label="Designation" value={f.designation_id} onChange={set('designation_id')} options={refs.designations} placeholder="Keep as is" />
            <SelectField label="Branch" value={f.branch_id} onChange={set('branch_id')} options={refs.branches} placeholder="Keep as is" />
            {canRole && <SelectField label="Access role" value={f.access_role_id} onChange={set('access_role_id')} options={(roles.data ?? []).map((r) => ({ value: String(r.id), label: r.name }))} placeholder="Keep as is" />}
          </div>
          <div className="form-2">
            <div className="stack-sm">
              <EmployeeSelect labelText="Reporting manager" value={noManager ? '' : f.reports_to_id} onChange={(v) => { set('reports_to_id')(v); if (v) setNoManager(false); }} placeholder="Keep as is" />
              <CheckField label="Remove their reporting manager" checked={noManager} onChange={(v) => { setNoManager(v); if (v) set('reports_to_id')(''); setRes(null); }} />
            </div>
            <DateField label="Effective from" value={f.effective_date} onChange={set('effective_date')} hint="Shown in their job history." />
          </div>
          {(f.department_id || f.designation_id || f.branch_id || f.reports_to_id || noManager) && (
            <div className="form-2">
              <SelectField label="Recorded as" allowEmpty={false} value={event} onChange={set('event_type')} options={EVENTS} />
              <TextField label="Note (optional)" value={f.note} onChange={set('note')} maxLength={250} placeholder="e.g. Pune team moved to the new branch" />
            </div>
          )}
        </>}
        {err && <Banner kind="error">{err}</Banner>}
        {res && (
          <>
            <Banner kind={done ? 'success' : ready ? 'info' : 'warn'}>
              {done
                ? <><b>{s.CHANGED ?? 0}</b> updated{s.NO_CHANGE ? <>, <b>{s.NO_CHANGE}</b> already like this</> : ''}{s.ERROR ? <>, <b>{s.ERROR}</b> with a problem (not changed)</> : ''}.</>
                : <><b>{ready}</b> will change{s.NO_CHANGE ? <>, <b>{s.NO_CHANGE}</b> already like this</> : ''}{s.ERROR ? <>, <b>{s.ERROR}</b> with a problem (skipped)</> : ''}. Nothing is saved until you click Apply.</>}
            </Banner>
            <Rows rows={res.rows} />
          </>
        )}
      </div>
    </Modal>
  );
}

/** Create logins (preview first) or resend the login email to the picked people. */
export function BulkLoginDialog({ ids, mode, onClose, onDone }: { ids: number[]; mode: 'create' | 'resend'; onClose: () => void; onDone: () => void }) {
  const toast = useToast(); const confirm = useConfirm();
  const [res, setRes] = useState<{ applied?: boolean; summary?: Record<string, number>; rows: AnyRow[] } | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const tooMany = ids.length > 200;
  useEffect(() => { if (mode === 'create' && !tooMany) void run(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function run(apply: boolean) {
    setBusy(true); setErr('');
    if (mode === 'create') {
      const r = await empBulkCreateLogins({ employee_ids: ids, apply });
      setBusy(false);
      if (!r.ok || !r.data) { setErr(explain(r)); return; }
      setRes({ applied: !!r.data.applied, summary: (r.data as { summary?: Record<string, number> }).summary, rows: (r.data.rows ?? []) as AnyRow[] });
      if (apply) { toast.ok(r.message || 'Logins created.'); onDone(); }
    } else {
      const r = await empBulkResendLogin({ employee_ids: ids });
      setBusy(false);
      if (!r.ok || !r.data) { setErr(explain(r)); return; }
      const rows = (r.data.rows ?? []) as AnyRow[];
      setRes({ applied: true, summary: { SENT: rows.filter((x) => x.status === 'SENT').length, ERROR: rows.filter((x) => x.status === 'ERROR').length }, rows });
      toast.ok(r.message || 'Emails sent.'); onDone();
    }
  }
  async function resend() {
    if (!(await confirm({ title: 'Resend login email', message: `Each of the ${ids.length} people gets a new temporary password by email. Their old password stops working.`, confirmText: 'Send emails' }))) return;
    await run(true);
  }
  const s = res?.summary ?? {};
  const ready = mode === 'create' && res && !res.applied ? (s.READY ?? 0) : 0;
  const done = !!res?.applied;
  return (
    <Modal open title={mode === 'create' ? `Create logins for ${ids.length} ${ids.length === 1 ? 'person' : 'people'}` : `Resend login email to ${ids.length} ${ids.length === 1 ? 'person' : 'people'}`} onClose={onClose} width={760}
      footer={done ? <button className="btn btn-primary" onClick={onClose}>Done</button> : <>
        <button className="btn" onClick={onClose}>Cancel</button>
        {mode === 'create'
          ? <button className="btn btn-primary" disabled={busy || ready === 0 || tooMany} onClick={() => void run(true)}>{busy ? 'Working…' : `Create ${ready} login${ready === 1 ? '' : 's'}`}</button>
          : <button className="btn btn-primary" disabled={busy || tooMany} onClick={() => void resend()}>{busy ? 'Sending…' : 'Send emails'}</button>}
      </>}>
      <div className="stack">
        {tooMany && <Banner kind="error">At most 200 people at a time. Pick fewer.</Banner>}
        {!res && mode === 'resend' && !tooMany && <p style={{ margin: 0 }}>Everyone picked gets an email with a new temporary password and the sign-in link. People without a login, or with a switched-off login, are listed as problems.</p>}
        {!res && mode === 'create' && busy && <div className="muted">Checking…</div>}
        {err && <Banner kind="error">{err}</Banner>}
        {res && (
          <>
            <Banner kind={done ? 'success' : ready ? 'info' : 'warn'}>
              {mode === 'create'
                ? done ? <><b>{s.CREATED ?? 0}</b> logins created; sign-in details are being emailed.{s.SKIPPED ? <> <b>{s.SKIPPED}</b> already had one.</> : ''}{s.ERROR ? <> <b>{s.ERROR}</b> could not be created.</> : ''}</>
                  : <><b>{ready}</b> logins will be created and emailed.{s.SKIPPED ? <> <b>{s.SKIPPED}</b> already have one.</> : ''}{s.ERROR ? <> <b>{s.ERROR}</b> have a problem (usually no email).</> : ''}</>
                : <><b>{s.SENT ?? 0}</b> emails sent.{s.ERROR ? <> <b>{s.ERROR}</b> not sent.</> : ''}</>}
            </Banner>
            <Rows rows={res.rows} readyLabel="Will get a login" />
          </>
        )}
      </div>
    </Modal>
  );
}

/** Move the people who report to one person to a new manager. */
export function HandoverDialog({ from, onClose, onDone }: { from: { id: number; name: string }; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const team = useApi(() => oc.orgChartChildren(from.id, 1), [from.id]);
  const people: OrgNode[] = team.data?.children ?? [];
  const [to, setTo] = useState('');
  const [pick, setPick] = useState<number[] | null>(null); // null = everyone
  const [note, setNote] = useState('');
  const [res, setRes] = useState<{ applied: boolean; summary: Record<string, number>; rows: AnyRow[]; pending_total?: number; to?: { name: string } } | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const chosen = pick ?? people.map((p) => p.id);
  async function run(apply: boolean) {
    if (!to) { setErr('Pick the new manager.'); return; }
    setBusy(true); setErr('');
    const r = await empManagerHandover({ from_employee_id: from.id, to_employee_id: Number(to), ...(pick ? { employee_ids: pick } : {}), note: note.trim() || undefined, apply });
    setBusy(false);
    if (!r.ok || !r.data) { setErr(explain(r)); return; }
    setRes(r.data as unknown as typeof res);
    if (apply) { toast.ok(r.message || 'Handover done.'); onDone(); }
  }
  const s = res?.summary ?? {};
  const ready = res && !res.applied ? (s.ready ?? 0) : 0;
  const done = !!res?.applied;
  return (
    <Modal guard open title={`Hand over ${from.name}'s team`} onClose={onClose} width={720}
      footer={done ? <button className="btn btn-primary" onClick={onClose}>Done</button> : <>
        <button className="btn" onClick={onClose}>Cancel</button>
        {!res ? <button className="btn btn-primary" disabled={busy || !to || chosen.length === 0} onClick={() => void run(false)}>{busy ? 'Checking…' : 'Preview'}</button>
          : <button className="btn btn-primary" disabled={busy || ready === 0} onClick={() => void run(true)}>{busy ? 'Moving…' : `Move ${ready} ${ready === 1 ? 'person' : 'people'}`}</button>}
      </>}>
      <div className="stack">
        {team.loading ? <div className="muted">Loading the team…</div> : people.length === 0 ? <Banner kind="info">Nobody reports to {from.name} right now.</Banner> : (
          <>
            {!done && <>
              <p className="small muted" style={{ margin: 0 }}><Users size={13} style={{ verticalAlign: -2 }} /> {people.length} {people.length === 1 ? 'person reports' : 'people report'} to {from.name}. Their requests waiting for approval move to the new manager too.</p>
              <div className="form-2">
                <EmployeeSelect labelText="New manager" value={to} onChange={(v) => { setTo(v); setRes(null); }} placeholder="Pick the new manager" required />
                <TextField label="Note (optional)" value={note} onChange={(v) => { setNote(v); setRes(null); }} maxLength={250} placeholder={`e.g. ${from.name.split(' ')[0]} is leaving`} />
              </div>
              <div className="stack-sm">
                <CheckField label={`Move everyone (${people.length})`} checked={pick === null} onChange={(v) => { setPick(v ? null : []); setRes(null); }} />
                {pick !== null && (
                  <div className="bt-pick">
                    {people.map((p) => (
                      <label key={p.id} className="bt-person">
                        <input type="checkbox" checked={pick.includes(p.id)} onChange={(e) => { setPick(e.target.checked ? [...pick, p.id] : pick.filter((x) => x !== p.id)); setRes(null); }} />
                        <span><b>{p.name}</b><span className="small muted"> · {p.designation || p.employee_code}</span></span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </>}
            {err && <Banner kind="error">{err}</Banner>}
            {res && (
              <>
                <Banner kind={done ? 'success' : ready ? 'info' : 'warn'}>
                  {done ? <><b>{s.moved ?? 0}</b> now report to {res.to?.name}.</> : <><b>{ready}</b> will report to {res.to?.name}.{(res.pending_total ?? 0) > 0 && <> Their <b>{res.pending_total}</b> waiting request{res.pending_total === 1 ? '' : 's'} move too.</>} Nothing is saved until you click Move.</>}
                  {s.errors ? <> <b>{s.errors}</b> with a problem.</> : null}
                </Banner>
                <Rows rows={res.rows.map((r) => ({ ...r, changes: r.status === 'READY' || r.status === 'MOVED' ? [{ field: 'm', label: 'Manager', old: from.name, new: res.to?.name }] : undefined }))} readyLabel="Will move" />
              </>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
