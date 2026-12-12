import { useState } from 'react';
import type { ReactNode } from 'react';
import { ApprovalSteps } from '../../components/ApprovalSteps';
import { TextField } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { Banner } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { explain } from '../../core/helpers';
import type { ApprovalBlock } from '../../models/approvals';
import type { ApiResult } from '../../models/common';

/**
 * Approve / Reject dialog for engine-backed requests (comp-off, optional holidays).
 * With 2 levels the first approval keeps the request PENDING; the server message says it waits for the final approver.
 */
export function RequestReviewDialog({ title, summary, approval, approve, send, onClose, onDone }: {
  title: string; summary: ReactNode; approval: ApprovalBlock | null; approve: boolean;
  send: (approve: boolean, note: string) => Promise<ApiResult<unknown>>; onClose: () => void; onDone: () => void;
}) {
  const toast = useToast();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit() {
    if (busy || (!approve && !note.trim())) return;
    setBusy(true); setError('');
    const r = await send(approve, note.trim());
    setBusy(false);
    if (!r.ok) { setError(r.status === 403 ? (r.message || 'You cannot review this request (your own, outside your scope, or you approved the first step).') : explain(r)); return; }
    toast.result(r);
    onDone();
  }
  return <Modal open title={`${approve ? 'Approve' : 'Reject'} ${title}`} onClose={() => { if (!busy) onClose(); }}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button>
      <button className={`btn ${approve ? 'btn-primary' : 'btn-danger'}`} disabled={busy || (!approve && !note.trim())} onClick={() => void submit()}>{busy ? 'Saving…' : approve ? 'Approve' : 'Reject'}</button></>}>
    <div className="stack">
      {summary}
      <ApprovalSteps approval={approval} />
      <TextField label={approve ? 'Note (optional)' : 'Reason for rejecting'} required={!approve} multiline value={note} onChange={setNote} disabled={busy} />
      {error && <Banner kind="error">{error}</Banner>}
    </div>
  </Modal>;
}

export const REQUEST_STATUSES = [
  { value: 'PENDING', label: 'Pending' }, { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' }, { value: 'CANCELLED', label: 'Cancelled' },
];
