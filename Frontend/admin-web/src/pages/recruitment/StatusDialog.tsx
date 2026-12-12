import { useState } from 'react';
import { Modal } from '../../components/Modal';
import { TextField } from '../../components/Field';
import { Banner } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { explain } from '../../core/helpers';
import * as svc from '../../services/recruitment';
import type { ApplicantDetail, AStatus } from '../../models/recruitment';
import { pretty } from './recruitLabels';

/** Change an applicant's status with an optional note. Used by the list menu and the detail page. */
export function StatusDialog({ target, onClose, onDone }: {
  target: { id: number; name: string; to: AStatus; label: string; danger?: boolean } | null;
  onClose: () => void; onDone: (d: ApplicantDetail) => void;
}) {
  const toast = useToast();
  const [note, setNote] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [was, setWas] = useState(false);
  if (!!target !== was) { setWas(!!target); if (target) { setNote(''); setErr(''); } }
  async function go() {
    if (!target) return;
    setBusy(true); setErr('');
    const r = await svc.applicantStatus(target.id, target.to, note.trim() || undefined);
    setBusy(false);
    if (!r.ok || !r.data) { setErr(explain(r)); return; }
    toast.result(r); onDone(r.data);
  }
  return (
    <Modal open={!!target} title={target ? `${target.label}: ${target.name}` : ''} onClose={onClose} width={480}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className={`btn ${target?.danger ? 'btn-danger' : 'btn-primary'}`} disabled={busy} onClick={go}>{busy ? 'Saving…' : target?.label}</button></>}>
      {target && <div className="stack-sm">
        {target.to === 'SELECTED' && <Banner kind="info">Selecting moves the applicant to <b>Verification</b>, where documents are checked and the offer is made.</Banner>}
        {(target.to === 'REJECTED' || target.to === 'WITHDRAWN') && <Banner kind="warn">The applicant stays in the list as <b>Closed</b>. Any open offer is revoked. You can reopen later.</Banner>}
        <TextField label="Note (optional)" value={note} onChange={setNote} multiline rows={3} placeholder={`Why ${pretty(target.to).toLowerCase()}?`} />
        {err && <Banner kind="error">{err}</Banner>}
      </div>}
    </Modal>
  );
}
