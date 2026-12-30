import { useState } from 'react';
import { Modal } from '../../components/Modal';
import { TextField, CheckField } from '../../components/Field';
import { Banner } from '../../components/Page';
import { EmployeeSelect } from '../../components/EmployeePicker';
import { useToast } from '../../components/Toast';
import { explain } from '../../core/helpers';
import * as svc from '../../services/recruitment';
import type { BulkAction, BulkAnswer } from '../../services/recruitment';
import { ChoiceButtons } from './ChoiceButtons';
import { LENGTHS, MODES } from './Interviews';
import { pretty } from './recruitLabels';

/** Batch 62: one dialog for the bulk Reject / Schedule / Email actions on the applicant list (Shortlist needs no form). */
export function BulkDialog({ action, ids, onClose, onDone }: {
  action: BulkAction | null; ids: number[]; onClose: () => void; onDone: (a: BulkAnswer) => void;
}) {
  const toast = useToast();
  const [f, setF] = useState<Record<string, string>>({});
  const [sendEmail, setSendEmail] = useState(true); const [allowClash, setAllowClash] = useState(false);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [was, setWas] = useState<BulkAction | null>(null);
  if (action !== was) { setWas(action); setF({ when: 'same', mode: 'VIDEO', duration_minutes: '60', gap_minutes: '30' }); setSendEmail(true); setAllowClash(false); setErr(''); }
  const set = (k: string) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  async function go() {
    if (!action) return;
    let body: Record<string, unknown> = {};
    if (action === 'REJECT') {
      if (!f.reason?.trim()) { setErr('Give a reason.'); return; }
      body = { reason: f.reason.trim(), send_email: sendEmail };
    } else if (action === 'EMAIL') {
      if (!f.subject?.trim() || !f.message?.trim()) { setErr('Write a subject and a message.'); return; }
      body = { subject: f.subject.trim(), message: f.message.trim() };
    } else if (action === 'SCHEDULE') {
      if (!f.round_name?.trim()) { setErr('Give the round a name.'); return; }
      const at = f.when === 'same' ? f.scheduled_at : f.start_at;
      if (!at) { setErr('Choose the date and time.'); return; }
      if (f.mode === 'VIDEO' && f.meeting_link?.trim() && !/^https?:\/\//i.test(f.meeting_link.trim())) { setErr('The meeting link must start with http:// or https://'); return; }
      body = {
        round_name: f.round_name.trim(), mode: f.mode, duration_minutes: Number(f.duration_minutes || 60), send_email: sendEmail, allow_clash: allowClash,
        ...(f.when === 'same' ? { scheduled_at: at } : { start_at: at, gap_minutes: Number(f.gap_minutes || 30) }),
        ...(f.interviewer_id ? { interviewer_id: Number(f.interviewer_id) } : {}),
        ...(f.mode === 'VIDEO' && f.meeting_link?.trim() ? { meeting_link: f.meeting_link.trim() } : {}),
        ...(f.mode === 'IN_PERSON' && f.location?.trim() ? { location: f.location.trim() } : {}),
        ...(f.instructions?.trim() ? { instructions: f.instructions.trim() } : {}),
      };
    }
    setBusy(true); setErr('');
    const r = await svc.applicantBulk(ids, action, body);
    setBusy(false);
    if (!r.ok || !r.data) { setErr(explain(r)); return; }
    toast.ok(r.message || 'Done.');
    onDone(r.data);
  }

  const title = action === 'REJECT' ? `Reject ${ids.length} applicant(s)` : action === 'SCHEDULE' ? `Schedule interviews for ${ids.length}` : action === 'EMAIL' ? `Email ${ids.length} applicant(s)` : '';
  return (
    <Modal guard open={!!action && action !== 'SHORTLIST'} title={title} onClose={onClose} width={action === 'SCHEDULE' ? 620 : 520}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className={`btn ${action === 'REJECT' ? 'btn-danger' : 'btn-primary'}`} disabled={busy} onClick={() => void go()}>{busy ? 'Working…' : action === 'REJECT' ? 'Reject' : action === 'EMAIL' ? 'Send email' : 'Schedule'}</button></>}>
      <div className="stack-sm">
        {action === 'REJECT' && <>
          <TextField label="Reason" required multiline rows={3} value={f.reason ?? ''} onChange={set('reason')} placeholder="e.g. Not enough experience for this role" />
          <CheckField label="Email the candidates" checked={sendEmail} onChange={setSendEmail} />
        </>}
        {action === 'EMAIL' && <>
          <TextField label="Subject" required value={f.subject ?? ''} onChange={set('subject')} maxLength={200} />
          <TextField label="Message" required multiline rows={6} value={f.message ?? ''} onChange={set('message')} />
        </>}
        {action === 'SCHEDULE' && <>
          <TextField label="Round" required value={f.round_name ?? ''} onChange={set('round_name')} placeholder="e.g. Screening" />
          <ChoiceButtons label="Timing" value={f.when ?? 'same'} onChange={set('when')} options={[{ value: 'same', label: 'Same time for all' }, { value: 'slots', label: 'One after another' }]} />
          <div className="form-2">
            {f.when === 'same'
              ? <TextField label="Date and time" type="datetime-local" value={f.scheduled_at ?? ''} onChange={set('scheduled_at')} />
              : <TextField label="First slot starts" type="datetime-local" value={f.start_at ?? ''} onChange={set('start_at')} />}
            {f.when === 'slots' && <TextField label="Gap between slots (minutes)" kind="digits" value={f.gap_minutes ?? ''} onChange={set('gap_minutes')} hint="Slots follow the order of the list." />}
          </div>
          <div className="form-2">
            <ChoiceButtons label="Mode" value={f.mode ?? ''} onChange={set('mode')} options={MODES} />
            <ChoiceButtons label="Length" value={f.duration_minutes ?? '60'} onChange={set('duration_minutes')} options={LENGTHS.map((m) => ({ value: String(m), label: m < 60 ? `${m} min` : `${m / 60} h` }))} />
          </div>
          <div className="form-2">
            <EmployeeSelect labelText="Interviewer" value={f.interviewer_id ?? ''} onChange={set('interviewer_id')} placeholder="Nobody" />
            {f.mode === 'VIDEO' && <TextField label="Meeting link" kind="no-space" value={f.meeting_link ?? ''} onChange={set('meeting_link')} placeholder="https://meet.google.com/…" />}
            {f.mode === 'IN_PERSON' && <TextField label="Place" value={f.location ?? ''} onChange={set('location')} />}
          </div>
          <TextField label="Note for the candidates" multiline rows={2} value={f.instructions ?? ''} onChange={set('instructions')} />
          <CheckField label="Email the candidates and interviewer" checked={sendEmail} onChange={setSendEmail} />
          <CheckField label="Schedule even if the interviewer is busy at that time" checked={allowClash} onChange={setAllowClash} />
        </>}
        {err && <Banner kind="error">{err}</Banner>}
      </div>
    </Modal>
  );
}

/** "8 done, 2 skipped" with each skipped reason. */
export function BulkResult({ answer, names, onClose }: { answer: BulkAnswer | null; names: Map<number, string>; onClose: () => void }) {
  if (!answer) return null;
  return (
    <Banner kind={answer.skipped.length ? 'warn' : 'success'}>
      <b>{pretty(answer.action)}: {answer.done.length} done{answer.skipped.length ? `, ${answer.skipped.length} skipped` : ''}.</b>
      {answer.skipped.length > 0 && <ul className="bulk-skipped">{answer.skipped.map((s) => <li key={s.applicant_id}>{names.get(s.applicant_id) ?? `#${s.applicant_id}`}: {s.reason}</li>)}</ul>}
      <button type="button" className="btn btn-sm btn-ghost" style={{ marginLeft: 8 }} onClick={onClose}>Dismiss</button>
    </Banner>
  );
}
