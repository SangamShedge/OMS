import { useEffect, useState } from 'react';
import { Ban, LogOut, Power, RotateCcw, X } from 'lucide-react';
import { Banner, Card } from '../../components/Page';
import { Modal } from '../../components/Modal';
import { DateField, TextField } from '../../components/Field';
import { FileUpload } from '../../components/FileUpload';
import { FileLink } from '../../components/FileLink';
import { ToneBadge } from '../../components/Badge';
import { Async } from '../../components/EmptyState';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useApi } from '../../core/useApi';
import { useAuth } from '../../core/auth';
import { explain, fieldErrors } from '../../core/helpers';
import { apiDate, fmtDate, fmtDateTime } from '../../core/format';
import type { FieldErrors } from '../../models/common';
import type { OrgRequestType, OrgStatusCode, OrgStatusInfo } from '../../models/accounts';
import * as accounts from '../../services/accounts';
import './organization.css';

const STATUS: Record<OrgStatusCode, { label: string; tone: 'good' | 'pending' | 'bad' }> = {
  ACTIVE: { label: 'Active', tone: 'good' }, SUSPENDED: { label: 'Suspended', tone: 'pending' }, CLOSED: { label: 'Closed', tone: 'bad' },
};
export const statusLabel = (s?: string | null) => (s && s in STATUS ? STATUS[s as OrgStatusCode].label : s ?? '');
export function OrgStatusBadge({ status }: { status?: string | null }) {
  if (!status) return null;
  const s = STATUS[status as OrgStatusCode];
  return <ToneBadge tone={s?.tone ?? 'neutral'}>{s?.label ?? status}</ToneBadge>;
}
const REQ: Record<OrgRequestType, { title: string; button: string; icon: typeof Power; explain: string }> = {
  DEACTIVATE: { title: 'Request deactivation', button: 'Request deactivation', icon: Power, explain: 'The company is paused: nobody except you can sign in, and reminders and scheduled jobs stop. All data is kept and it can be reactivated.' },
  CLOSE: { title: 'Request closure', button: 'Request closure', icon: Ban, explain: 'The company is closed: nobody except you can sign in. All data is kept, and the platform team can still reactivate it later.' },
  REACTIVATE: { title: 'Request reactivation', button: 'Request reactivation', icon: RotateCcw, explain: 'Ask the platform team to switch the company back on. Everyone with a login can sign in again once it is approved.' },
};
const REQ_STATUS: Record<string, 'pending' | 'good' | 'bad' | 'neutral'> = { PENDING: 'pending', APPROVED: 'good', REJECTED: 'bad', CANCELLED: 'neutral' };

/**
 * Company status (batch 50), owner only: status, what a change affects, the open request (cancel it), history,
 * and the requests the server allows now (can_request). The platform team reviews every request.
 */
export function CompanyStatusCard({ organizationId, onChanged }: { organizationId?: number; onChanged?: () => void }) {
  const toast = useToast(); const confirm = useConfirm();
  const q = useApi(() => accounts.orgStatus(organizationId), [organizationId]);
  const [ask, setAsk] = useState<OrgRequestType | null>(null);
  // tolerate a partial answer: missing lists / numbers become empty, a wrong shape shows nothing instead of breaking the page
  const raw = q.data as Partial<OrgStatusInfo> | null | undefined;
  const d: OrgStatusInfo | null = raw && typeof raw === 'object' && !Array.isArray(raw) && raw.status ? {
    ...(raw as OrgStatusInfo), impact: { active_employees: raw.impact?.active_employees ?? 0, people_with_login: raw.impact?.people_with_login ?? 0 },
    requests: raw.requests ?? [], history: raw.history ?? [], can_request: raw.can_request ?? [], open_request: raw.open_request ?? null,
  } : null;
  useEffect(() => { if (d && window.location.hash === '#status') document.getElementById('status')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [d]);
  async function cancel(id: number) {
    if (!(await confirm({ title: 'Cancel request', message: 'Withdraw this request? The company stays as it is now.', confirmText: 'Cancel request', danger: true }))) return;
    const r = await accounts.orgStatusRequestCancel(id); toast.result(r); if (r.ok) { q.reload(); onChanged?.(); }
  }
  return (
    <Card>
      <div className="row-between" style={{ alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div><h3 style={{ marginBottom: 4 }}>Company status</h3><div className="small muted">Only you, the owner, see this. Deactivation, closure and reactivation are reviewed by the platform team.</div></div>
        {d && <OrgStatusBadge status={d.status} />}
      </div>
      <Async loading={q.loading} error={q.error ?? (!q.loading && q.data !== undefined && !d ? 'The company status could not be read.' : null)} hasData={!!d} onRetry={q.retry}>
        {d && <StatusBody d={d} onAsk={setAsk} onCancel={(id) => void cancel(id)} />}
      </Async>
      {d && <StatusRequestDialog type={ask} info={d} organizationId={organizationId} onClose={() => setAsk(null)} onDone={() => { q.reload(); onChanged?.(); }} />}
    </Card>
  );
}

function StatusBody({ d, onAsk, onCancel }: { d: OrgStatusInfo; onAsk: (t: OrgRequestType) => void; onCancel: (id: number) => void }) {
  const open = d.open_request;
  return (
    <div className="stack-sm" style={{ marginTop: 12 }}>
      {d.status !== 'ACTIVE' && <Banner kind="warn">{d.message || `The company is ${statusLabel(d.status).toLowerCase()}.`}{d.reason ? ` Reason: ${d.reason}` : ''}</Banner>}
      <div className="cs-impact">
        <div><span>Active employees</span><b>{d.impact.active_employees}</b></div>
        <div><span>People who can sign in</span><b>{d.impact.people_with_login}</b></div>
        <div><span>Status since</span><b>{d.changed_at ? fmtDate(d.changed_at) : '—'}</b></div>
      </div>
      {open && (
        <div className="cs-open">
          <div><b>{open.request_type_label}</b> requested {fmtDateTime(open.created_at)}{open.effective_date ? ` · from ${fmtDate(open.effective_date)}` : ''} <ToneBadge tone={REQ_STATUS[open.status] ?? 'neutral'}>{open.status === 'PENDING' ? 'Waiting for review' : open.status === 'APPROVED' ? 'Approved, not applied yet' : open.status}</ToneBadge>
            <div className="small muted">{open.reason}</div>{open.document && <div className="small"><FileLink file={open.document}>Attached document</FileLink></div>}</div>
          <button className="btn btn-sm" onClick={() => onCancel(open.id)}><X size={14} /> Cancel request</button>
        </div>
      )}
      {d.can_request.length > 0 && (
        <div className="row-actions">
          {d.can_request.map((t) => { const R = REQ[t]; return <button key={t} className={`btn ${t === 'REACTIVATE' ? 'btn-primary' : t === 'CLOSE' ? 'btn-ghost danger' : ''}`} onClick={() => onAsk(t)}><R.icon size={15} /> {R.button}</button>; })}
        </div>
      )}
      {(d.requests.length > 0 || d.history.length > 0) && (
        <details className="cs-history">
          <summary>History</summary>
          <ul>
            {d.history.map((h) => <li key={`h${h.id}`}><b>{statusLabel(h.from_status)} → {statusLabel(h.to_status)}</b> · {fmtDateTime(h.created_at)}{h.changed_by_name ? ` · ${h.changed_by_name}` : ''}{h.reason ? <div className="small muted">{h.reason}</div> : null}</li>)}
            {d.requests.filter((r) => r.id !== open?.id).map((r) => <li key={`r${r.id}`}>{r.request_type_label} · <ToneBadge tone={REQ_STATUS[r.status] ?? 'neutral'}>{r.status.toLowerCase()}</ToneBadge> · {fmtDateTime(r.created_at)}{r.review_note ? <div className="small muted">Platform team: {r.review_note}</div> : null}</li>)}
          </ul>
        </details>
      )}
    </div>
  );
}

export function StatusRequestDialog({ type, info, organizationId, onClose, onDone }: { type: OrgRequestType | null; info: { name: string; impact?: OrgStatusInfo['impact'] }; organizationId?: number; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [reason, setReason] = useState(''); const [date, setDate] = useState(''); const [doc, setDoc] = useState<File | null>(null);
  const [errs, setErrs] = useState<FieldErrors>({}); const [top, setTop] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (type) { setReason(''); setDate(''); setDoc(null); setErrs({}); setTop(''); } }, [type]);
  if (!type) return null;
  const R = REQ[type];
  const today = apiDate(new Date()); const max = apiDate(new Date(Date.now() + 90 * 864e5));
  async function send() {
    const e: FieldErrors = {};
    if (reason.trim().length < 10) e.reason = 'Write at least 10 characters so the platform team understands why.';
    if (date && (date < today || date > max)) e.effective_date = 'Choose a date from today up to 90 days ahead.';
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    const r = await accounts.orgStatusRequest({ organization_id: organizationId, request_type: type!, reason: reason.trim(), effective_date: type !== 'REACTIVATE' ? date || undefined : undefined }, doc);
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); setTop(explain(r)); return; }
    toast.ok('Request sent. The platform team will review it, and you will get a notification.'); onDone(); onClose();
  }
  return (
    <Modal guard open title={R.title} onClose={onClose} width={540}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className={`btn ${type === 'REACTIVATE' ? 'btn-primary' : 'btn-danger'}`} disabled={busy} onClick={() => void send()}>{busy ? 'Sending…' : 'Send request'}</button></>}>
      <div className="stack-sm">
        <p style={{ margin: 0 }}>{R.explain}</p>
        {type !== 'REACTIVATE' && <Banner kind="warn">{info.impact ? <><b>{info.impact.active_employees}</b> active employees and <b>{info.impact.people_with_login}</b> people with a login would lose access to {info.name}.</> : <>Everyone except the owner would lose access to {info.name}.</>}</Banner>}
        {top && <div className="err" role="alert">{top}</div>}
        <TextField label="Reason" required multiline rows={3} value={reason} onChange={setReason} error={errs.reason} maxLength={2000} placeholder="For example: we are moving to another system from next quarter" />
        {type !== 'REACTIVATE' && <DateField label="From (optional)" value={date} onChange={setDate} error={errs.effective_date} min={today} max={max} hint="Leave empty to apply as soon as it is approved. Up to 90 days ahead." />}
        <div className="field">
          <label>Supporting document (optional)</label>
          {doc ? <div className="row-actions"><span className="small">{doc.name}</span><button type="button" className="btn btn-sm" onClick={() => setDoc(null)}><X size={14} /> Remove</button></div>
            : <FileUpload accept=".pdf,.jpg,.jpeg,.png" label="Choose a PDF, JPG or PNG (up to 10 MB), or drop it here" onFiles={(f) => setDoc(f[0] ?? null)} />}
          {errs.document && <span className="err" role="alert">{errs.document}</span>}
        </div>
      </div>
    </Modal>
  );
}

/** What a suspended / closed company's owner sees instead of the panel. Everyone else is signed out with the message. */
export function CompanyStopped() {
  const { profile, logout } = useAuth();
  const st = profile?.organization_status;
  return (
    <div className="stopped-page">
      <div className="stopped-box">
        <img src="/brand/mo-mark.webp" alt="" width={36} height={36} />
        <h1>{st?.name ?? 'Your company'} is {statusLabel(st?.status).toLowerCase() || 'stopped'}</h1>
        <p className="muted">{st?.message || 'Nobody except you can sign in until it is reactivated. All data is kept.'}</p>
        <CompanyStatusCard />
        <button className="btn btn-ghost" onClick={() => void logout()}><LogOut size={15} /> Sign out</button>
      </div>
    </div>
  );
}
