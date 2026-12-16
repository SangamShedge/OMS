/**
 * Company status (batch 50) and company codes (batch 51) on the organization page:
 *  - status card: current status, impact, open request, Suspend / Close / Reactivate (reason), history
 *  - code card: company code + letters, "Change letters" (preview -> confirm), "Renumber employees" (preview -> confirm)
 *  - LettersInput: 2-4 letters with a live availability check and a suggestion (also used by the create form)
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, CircleAlert, FileText, Hash, History, Pause, Play, ShieldAlert, Users } from 'lucide-react';
import { fmtDate, fmtDateTime } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Field, Loading, Modal, Spinner } from '../components/ui';
import { mediaUrl } from '../core/format';
import { orgStatusOf, requestStatusOf } from '../config/labels';
import * as api from '../services/api';
import type { CodeCheck, CodeSetPreview, OrgStatus, RenumberPreview } from '../services/models';

export function OrgStatusBadge({ status }: { status?: string | null }) {
  const s = orgStatusOf(status ?? 'ACTIVE');
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

/** Letters from a company code such as QS261023 (2-4 letters + YYMMDD). Older codes in another format give null. */
export const lettersOf = (code?: string | null) => code?.match(/^([A-Z]{2,4})\d{6}$/)?.[1] ?? null;

// ============================================================================ status
const ACTIONS: Record<OrgStatus, { label: string; icon: JSX.Element; tone: 'amber' | 'red' | 'green'; text: string }> = {
  SUSPENDED: { label: 'Suspend', icon: <Pause />, tone: 'amber', text: 'Nobody except the owner can sign in, and scheduled jobs skip the company. All data is kept; you can reactivate it.' },
  CLOSED: { label: 'Close', icon: <Ban />, tone: 'red', text: 'The company is closed: nobody except the owner can sign in. All data is kept and it can still be reactivated.' },
  ACTIVE: { label: 'Reactivate', icon: <Play />, tone: 'green', text: 'Everyone with a login can sign in again and scheduled jobs resume.' },
};

export function StatusCard({ orgId, onChanged }: { orgId: number; onChanged: () => void }) {
  const h = useLoad(() => api.orgStatusHistory(orgId), [orgId]);
  const [to, setTo] = useState<OrgStatus | null>(null);
  const d = h.data;
  const status = d?.status ?? 'ACTIVE';
  const targets: OrgStatus[] = status === 'ACTIVE' ? ['SUSPENDED', 'CLOSED'] : status === 'SUSPENDED' ? ['ACTIVE', 'CLOSED'] : ['ACTIVE'];
  return (
    <Card title="Status" icon={<ShieldAlert />} actions={d && targets.map((t) => (
      <button key={t} className={`btn sm ${t === 'ACTIVE' ? 'primary' : t === 'CLOSED' ? 'danger' : ''}`} onClick={() => setTo(t)}>{ACTIONS[t].icon}{ACTIONS[t].label}</button>
    ))}>
      {h.loading && !d ? <Loading /> : h.error ? <div className="alert bad"><CircleAlert />{h.error}</div> : d && (
        <div className="stack" style={{ gap: 12 }}>
          <dl className="dl">
            <div><dt>Status</dt><dd><OrgStatusBadge status={d.status} /></dd></div>
            <div><dt>Since</dt><dd>{d.changed_at ? fmtDate(d.changed_at) : '–'}</dd></div>
            <div><dt><Users />Active Employees</dt><dd>{d.impact?.active_employees ?? '–'}</dd></div>
            <div><dt><Users />People With Login</dt><dd>{d.impact?.people_with_login ?? '–'}</dd></div>
            {d.reason && <div className="full"><dt>Reason</dt><dd style={{ fontWeight: 400 }}>{d.reason}</dd></div>}
          </dl>
          {d.open_request && (
            <div className="alert warn">
              <CircleAlert />
              <div>
                <b>{d.open_request.request_type_label} requested</b> by {d.open_request.requested_by_name || 'the owner'} · {fmtDateTime(d.open_request.created_at)}
                {d.open_request.effective_date && ` · from ${fmtDate(d.open_request.effective_date)}`}
                <div className="mt-s"><Link to="/company-requests">Review in Company Requests</Link></div>
              </div>
            </div>
          )}
          {(d.history?.length ?? 0) + (d.requests?.length ?? 0) > 0 && (
            <div>
              <div className="section-title" style={{ marginTop: 0 }}><History size={14} /> History</div>
              <ul className="list-plain">
                {(d.history ?? []).map((c) => (
                  <li key={`c${c.id}`}>
                    <div className="row gap-s wrap"><OrgStatusBadge status={c.from_status} /> → <OrgStatusBadge status={c.to_status} /><span className="cell-sub">{fmtDateTime(c.created_at)}{c.changed_by_name ? ` · ${c.changed_by_name}` : ''}</span></div>
                    {c.reason && <div className="cell-sub">{c.reason}</div>}
                  </li>
                ))}
                {(d.requests ?? []).filter((r) => r.id !== d.open_request?.id).map((r) => (
                  <li key={`r${r.id}`}>
                    <div className="row gap-s wrap"><b>{r.request_type_label} request</b><Badge tone={requestStatusOf(r.status).tone}>{requestStatusOf(r.status).label}</Badge><span className="cell-sub">{fmtDateTime(r.created_at)}</span></div>
                    {r.review_note && <div className="cell-sub">Note: {r.review_note}</div>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      <SetStatusModal orgId={orgId} to={to} impact={d?.impact} onClose={() => setTo(null)} onDone={() => { h.reload(); onChanged(); }} />
    </Card>
  );
}

function SetStatusModal({ orgId, to, impact, onClose, onDone }: { orgId: number; to: OrgStatus | null; impact?: { active_employees: number; people_with_login: number }; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { setReason(''); setErr(''); }, [to]);
  if (!to) return null;
  const a = ACTIONS[to];
  const go = async () => {
    if (reason.trim().length < 5) { setErr('Write at least 5 characters. The owner sees this reason.'); return; }
    setBusy(true); setErr('');
    const r = await api.orgSetStatus(orgId, to, reason.trim());
    setBusy(false);
    if (!r.ok) { setErr(r.errors.reason?.[0] || r.message); return; }
    toast(true, r.message || 'Status changed.');
    onDone(); onClose();
  };
  return (
    <Modal open onClose={onClose} title={`${a.label} Company`} icon={a.icon} tone={a.tone}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className={`btn ${to === 'ACTIVE' ? 'primary' : 'danger'}`} disabled={busy} onClick={go}>{busy && <Spinner />}{a.label}</button></>}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="muted">{a.text}</div>
        {to !== 'ACTIVE' && impact && <div className="alert warn"><CircleAlert />{impact.active_employees} active employees and {impact.people_with_login} people with a login lose access.</div>}
        <div className="alert info"><CircleAlert />Any pending request from the owner is cancelled.</div>
        <Field label="Reason" required error={err} hint="5 to 2000 characters. Shown to the owner.">
          <textarea className={`textarea ${err ? 'err' : ''}`} rows={3} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: payment overdue since October" autoFocus />
        </Field>
      </div>
    </Modal>
  );
}

// ============================================================================ codes
/** 2-4 letters, checked while typing (debounced). Shows availability and a "Use suggestion" link. */
export function LettersInput({ value, onChange, organizationId, name, error, onCheck }: {
  value: string; onChange: (v: string) => void; organizationId?: number; name?: string; error?: string; onCheck?: (c: CodeCheck | null) => void;
}) {
  const [check, setCheck] = useState<CodeCheck | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const letters = value.trim();
    if (!letters && !name?.trim()) { setCheck(null); onCheck?.(null); return undefined; }
    const t = window.setTimeout(async () => {
      setBusy(true);
      const r = await api.codeCheck({ letters: letters || undefined, organization_id: organizationId, name: letters ? undefined : name?.trim() });
      setBusy(false);
      const c = r.ok ? r.data : null;
      setCheck(c); onCheck?.(c);
    }, 350);
    return () => window.clearTimeout(t);
  }, [value, organizationId, name]); // eslint-disable-line react-hooks/exhaustive-deps
  const typed = !!value.trim();
  return (
    <>
      <div className="input-group">
        <input className={`input mono ${error || (typed && check && !check.available) ? 'err' : ''}`} value={value} maxLength={4} placeholder="e.g. QS"
          onChange={(e) => onChange(e.target.value.replace(/[^a-zA-Z]/g, '').toUpperCase())} style={{ textTransform: 'uppercase' }} />
      </div>
      {error ? <span className="error">{error}</span>
        : busy ? <span className="hint">Checking…</span>
        : typed && check ? (check.available
          ? <span className="hint" style={{ color: 'var(--green, #15803d)' }}>Available</span>
          : <span className="error">{check.reason}{check.suggestion && <> · <button type="button" className="btn ghost sm" style={{ padding: '0 4px', height: 'auto' }} onClick={() => onChange(check.suggestion!)}>Use {check.suggestion}</button></>}</span>)
        : !typed && check?.suggestion ? <span className="hint">Leave empty to use {check.suggestion}, or <button type="button" className="btn ghost sm" style={{ padding: '0 4px', height: 'auto' }} onClick={() => onChange(check.suggestion!)}>use it now</button></span>
        : <span className="hint">2 to 4 letters. Employee codes become letters + number (QS001).</span>}
    </>
  );
}

export function CodeCard({ orgId, code, onChanged }: { orgId: number; code: string | null; onChanged: () => void }) {
  const [letters, setLetters] = useState(false);
  const [renumber, setRenumber] = useState(false);
  const current = lettersOf(code);
  return (
    <Card title="Company Code" icon={<Hash />}>
      <dl className="dl">
        <div><dt>Code</dt><dd className="mono">{code || '–'}</dd></div>
        <div><dt>Letters</dt><dd className="mono">{current || <span className="muted">Not set (older code)</span>}</dd></div>
        <div className="full"><dt>Employee Codes</dt><dd style={{ fontWeight: 400 }}>{current ? <>New employees get <span className="mono">{current}001</span>, <span className="mono">{current}002</span>… Existing codes stay, because they are login names.</> : 'Set the letters to start the new numbering.'}</dd></div>
      </dl>
      <div className="row wrap gap-s mt">
        <button className="btn sm" onClick={() => setLetters(true)}><Hash />Change Letters</button>
        <button className="btn sm" onClick={() => setRenumber(true)}><Users />Renumber Employees</button>
      </div>
      <LettersModal open={letters} orgId={orgId} current={current} onClose={() => setLetters(false)} onDone={onChanged} />
      <RenumberModal open={renumber} orgId={orgId} onClose={() => setRenumber(false)} onDone={onChanged} />
    </Card>
  );
}

function LettersModal({ open, orgId, current, onClose, onDone }: { open: boolean; orgId: number; current: string | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [val, setVal] = useState('');
  const [check, setCheck] = useState<CodeCheck | null>(null);
  const [preview, setPreview] = useState<CodeSetPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { if (open) { setVal(''); setPreview(null); setErr(''); setCheck(null); } }, [open]);
  const close = () => { if (!busy) onClose(); };
  const doPreview = async () => {
    setBusy(true); setErr('');
    const r = await api.orgSetCode(orgId, val);
    setBusy(false);
    if (!r.ok || !r.data) { setErr(r.errors.letters?.[0] || r.message); return; }
    setPreview(r.data);
  };
  const apply = async () => {
    setBusy(true); setErr('');
    const r = await api.orgSetCode(orgId, val, true);
    setBusy(false);
    if (!r.ok) { setErr(r.errors.letters?.[0] || r.message); return; }
    toast(true, r.message || 'Company letters changed.');
    onDone(); onClose();
  };
  return (
    <Modal open={open} onClose={close} title="Change Company Letters" icon={<Hash />}
      footer={<><button className="btn" onClick={close}>Cancel</button>
        {preview ? <button className="btn primary" disabled={busy} onClick={apply}>{busy && <Spinner />}Change To {preview.letters}</button>
          : <button className="btn primary" disabled={busy || val.length < 2 || (check !== null && !check.available)} onClick={doPreview}>{busy && <Spinner />}Preview</button>}</>}>
      <div className="stack" style={{ gap: 14 }}>
        {err && <div className="alert bad"><CircleAlert />{err}</div>}
        {!preview ? (
          <Field label={current ? `New Letters (now ${current})` : 'New Letters'} required>
            <LettersInput value={val} onChange={setVal} organizationId={orgId} onCheck={setCheck} />
          </Field>
        ) : (
          <>
            <dl className="dl">
              <div><dt>Letters</dt><dd className="mono">{preview.old_letters || '–'} → {preview.letters}</dd></div>
              <div><dt>Company Code</dt><dd className="mono">{preview.old_company_code || '–'} → {preview.company_code}</dd></div>
              {preview.next_employee_code && <div><dt>Next Employee</dt><dd className="mono">{preview.next_employee_code}</dd></div>}
            </dl>
            {preview.warning && <div className="alert warn"><CircleAlert />{preview.warning}</div>}
            <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => setPreview(null)}>Back</button>
          </>
        )}
      </div>
    </Modal>
  );
}

function RenumberModal({ open, orgId, onClose, onDone }: { open: boolean; orgId: number; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [preview, setPreview] = useState<RenumberPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!open) return;
    setPreview(null); setErr(''); setLoading(true);
    api.orgRenumber(orgId).then((r) => { setLoading(false); if (r.ok && r.data) setPreview(r.data); else setErr(r.message); });
  }, [open, orgId]);
  const close = () => { if (!busy) onClose(); };
  const apply = async () => {
    setBusy(true); setErr('');
    const r = await api.orgRenumber(orgId, true);
    setBusy(false);
    if (!r.ok) { setErr(r.message); return; }
    toast(true, r.message || 'Employees renumbered.');
    onDone(); onClose();
  };
  const rows = preview?.employees ?? [];
  const changes = rows.filter((e) => e.old_code !== e.new_code);
  return (
    <Modal open={open} onClose={close} wide title="Renumber Employees" icon={<Users />}
      footer={<><button className="btn" onClick={close}>{preview ? 'Cancel' : 'Close'}</button>
        {preview && changes.length > 0 && <button className="btn danger" disabled={busy} onClick={apply}>{busy && <Spinner />}Renumber {changes.length}</button>}</>}>
      {loading ? <Loading text="Preparing preview" /> : err ? <div className="alert bad"><CircleAlert />{err}</div> : preview && (
        <div className="stack" style={{ gap: 12 }}>
          <div className="alert warn"><CircleAlert />Employee codes are also login names. Everyone renumbered signs in with the new code from now on. This is only possible before the company’s first finalised payroll.</div>
          {changes.length === 0 ? <div className="muted">Every employee already has a {preview.letters} code. Nothing to change.</div> : (
            <div className="table-wrap" style={{ maxHeight: 360 }}>
              <table className="table">
                <thead><tr><th>Employee</th><th>Now</th><th>New</th></tr></thead>
                <tbody>{changes.map((e) => <tr key={e.id}><td>{e.name}</td><td className="mono muted">{e.old_code}</td><td className="mono">{e.new_code}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

/** Document link used in the requests queue. */
export function DocLink({ url }: { url: string | null }) {
  const href = mediaUrl(url);
  if (!href) return null;
  return <a className="row gap-s" href={href} target="_blank" rel="noreferrer"><FileText size={14} />Document</a>;
}
