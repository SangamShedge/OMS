import { useState } from 'react';
import { ApprovalSteps } from '../../components/ApprovalSteps';
import { ToneBadge } from '../../components/Badge';
import { TextField } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { Banner, KeyValues } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { fmtDate, fmtDateTime } from '../../core/format';
import { explain, hhmm } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import type { GatePass } from '../../models/gatepass';
import * as svc from '../../services/gatepass';

/** Status chips: PENDING amber, APPROVED blue, OUT purple (red when overdue), CLOSED green, REJECTED red, CANCELLED / EXPIRED grey. */
export function PassStatus({ pass }: { pass: Pick<GatePass, 'status' | 'status_display' | 'overdue'> }) {
  if (pass.status === 'OUT' && pass.overdue) return <ToneBadge tone="bad">Out · overdue</ToneBadge>;
  const tone = ({ PENDING: 'pending', APPROVED: 'info', OUT: 'info', CLOSED: 'good', REJECTED: 'bad' } as const)[pass.status as 'PENDING'] ?? 'neutral';
  return <span className={`badge ${tone}`} style={pass.status === 'OUT' ? { background: 'var(--tone-violet-bg)', color: 'var(--tone-violet-fg)' } : undefined}>{pass.status_display}</span>;
}

export const passTimes = (p: GatePass) =>
  `${hhmm(p.out_time)}${p.returning ? ` – ${hhmm(p.expected_return_time)}` : ' · not returning'}`;

export function PassSummary({ p }: { p: GatePass }) {
  const m = p.movement;
  return <KeyValues rows={[
    ['Pass number', p.pass_number],
    ['Employee', `${p.employee.name} (${p.employee.employee_code})${p.employee.department ? ` · ${p.employee.department}` : ''}`],
    ['Date', fmtDate(p.pass_date)],
    ['Type', p.pass_type_display],
    ['Planned', `${passTimes(p)}${p.planned_minutes ? ` (${p.planned_minutes} min)` : ''}`],
    ['Reason', p.reason || '—'],
    ['Destination', p.destination || '—'],
    ['Status', <PassStatus key="s" pass={p} />],
    ...(p.issued_by_name ? [['Issued by', p.issued_by_name] as [string, string]] : []),
    ...(m.actual_out_at ? [['Went out', `${fmtDateTime(m.actual_out_at)}${m.out_marked_by_name ? ` · marked by ${m.out_marked_by_name}` : ''}`] as [string, string]] : []),
    ...(m.actual_in_at ? [['Came back', `${fmtDateTime(m.actual_in_at)}${m.in_marked_by_name ? ` · marked by ${m.in_marked_by_name}` : ''}`] as [string, string]] : []),
    ...(m.late_return_minutes > 0 ? [['Late by', `${m.late_return_minutes} min`] as [string, string]] : []),
    ...(m.return_not_recorded ? [['Return', 'Not recorded'] as [string, string]] : []),
    ...(p.cancel_reason ? [['Cancel reason', p.cancel_reason] as [string, string]] : []),
  ]} />;
}

/** Full pass with approval steps and history. */
export function PassDetailDialog({ id, onClose }: { id: number; onClose: () => void }) {
  const d = useApi(() => svc.gatePassDetail(id), [id]);
  const p = d.data;
  return <Modal open title={p ? `Gate pass ${p.pass_number}` : 'Gate pass'} onClose={onClose} width={620}
    footer={<button className="btn" onClick={onClose}>Close</button>}>
    {d.loading ? <div className="muted">Loading…</div> : d.error ? <Banner kind="error">{d.error}</Banner> : p && <div className="stack">
      <PassSummary p={p} />
      <div><h3 className="small muted">Approval</h3><ApprovalSteps approval={p.approval} /></div>
      {!!p.history?.length && <div><h3 className="small muted">History</h3>
        <ul className="stack-sm" style={{ paddingLeft: 18, margin: 0 }}>
          {p.history.map((h, i) => <li key={i} className="small">
            <b>{h.action.replace(/_/g, ' ').toLowerCase()}</b>{h.stage ? ` (step ${h.stage})` : ''} · {h.from_status || '—'} → {h.to_status}
            {' · '}{h.by_name ?? 'System'} · {fmtDateTime(h.at)}{h.note ? ` · “${h.note}”` : ''}
          </li>)}
        </ul></div>}
    </div>}
  </Modal>;
}

/** Approve / Reject (note required) or Revoke (reason required). */
export function PassActionDialog({ pass, action, onClose, onDone }: {
  pass: GatePass; action: 'Approve' | 'Reject' | 'Revoke'; onClose: () => void; onDone: () => void;
}) {
  const toast = useToast();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const needNote = action !== 'Approve';
  async function submit() {
    if (busy || (needNote && !note.trim())) return;
    setBusy(true); setError('');
    const r = action === 'Revoke' ? await svc.gatePassRevoke(pass.id, note.trim()) : await svc.gatePassReview(pass.id, action === 'Approve', note.trim());
    setBusy(false);
    if (!r.ok) { setError(explain(r)); return; }
    toast.result(r);
    onDone();
  }
  return <Modal open title={`${action} gate pass`} onClose={() => { if (!busy) onClose(); }}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button>
      <button className={`btn ${action === 'Approve' ? 'btn-primary' : 'btn-danger'}`} disabled={busy || (needNote && !note.trim())} onClick={() => void submit()}>{busy ? 'Saving…' : action}</button></>}>
    <div className="stack">
      <div><b>{pass.employee.name}</b> · {pass.pass_number}<div className="small muted">{fmtDate(pass.pass_date)} · {passTimes(pass)} · {pass.reason}</div></div>
      {action !== 'Revoke' && <ApprovalSteps approval={pass.approval} />}
      <TextField label={action === 'Revoke' ? 'Reason' : action === 'Reject' ? 'Reason for rejecting' : 'Note (optional)'} required={needNote} multiline value={note} onChange={setNote} disabled={busy} />
      {error && <Banner kind="error">{error}</Banner>}
    </div>
  </Modal>;
}
