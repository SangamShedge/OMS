import { useState } from 'react';
import type { ReactNode } from 'react';
import { Banner } from '../../components/Page';
import { Modal } from '../../components/Modal';
import { TextField } from '../../components/Field';
import { useToast } from '../../components/Toast';
import type { ApiResult } from '../../models/common';

/** Asks for a reason, then runs the call. A failed call keeps the dialog open and shows the server's message. */
export function ReasonDialog<T>({ open, title, intro, confirmText, danger, onClose, onSubmit, onDone, extra }: {
  open: boolean; title: string; intro: ReactNode; confirmText: string; danger?: boolean;
  onClose: () => void; onSubmit: (reason: string) => Promise<ApiResult<T>>; onDone: () => void;
  /** Shown under the error, given the server's errors (e.g. payment ids to void first). */
  extra?: (errors: Record<string, unknown>) => ReactNode;
}) {
  const toast = useToast();
  const [reason, setReason] = useState(''); const [err, setErr] = useState(''); const [errors, setErrors] = useState<Record<string, unknown>>({});
  const [busy, setBusy] = useState(false); const [shown, setShown] = useState(false);
  if (open !== shown) { setShown(open); if (open) { setReason(''); setErr(''); setErrors({}); } }
  async function go() {
    if (!reason.trim()) { setErr('Enter a reason.'); return; }
    setBusy(true); const r = await onSubmit(reason.trim()); setBusy(false);
    if (r.ok) { toast.result(r); onDone(); } else { setErr(r.message || 'Could not complete this.'); setErrors((r.errors ?? {}) as Record<string, unknown>); }
  }
  return (
    <Modal open={open} title={title} onClose={onClose} width={480}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} disabled={busy} onClick={go}>{busy ? 'Working…' : confirmText}</button></>}>
      <div className="stack-sm">
        <div>{intro}</div>
        <TextField label="Reason" value={reason} onChange={(v) => { setReason(v); setErr(''); }} multiline rows={3} required placeholder="e.g. Wrong TDS for EMP-12" hint="Saved in the activity log." />
        {err && <Banner kind="error">{err}{extra?.(errors)}</Banner>}
      </div>
    </Modal>
  );
}
