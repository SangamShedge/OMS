import { useState } from 'react';
import { CalendarPlus, Check, Circle, CircleDot, ExternalLink, MapPin, Video } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { TextField, CheckField } from '../../components/Field';
import { Banner } from '../../components/Page';
import { EmployeeSelect } from '../../components/EmployeePicker';
import { useConfirm } from '../../components/ConfirmDialog';
import { explain } from '../../core/helpers';
import { fmtDateTime } from '../../core/format';
import * as svc from '../../services/recruitment';
import type { ApiResult } from '../../models/common';
import type { ApplicantDetail as Detail, Interview, InterviewResult, NextStep, RoundsInfo } from '../../models/recruitment';
import { ChoiceButtons } from './ChoiceButtons';
import { pretty } from './recruitLabels';

/** Batch 62: the interview pieces of the applicant page (rounds strip, schedule / edit form, result + next step). */

const RESULTS: InterviewResult[] = ['SCHEDULED', 'PASSED', 'FAILED', 'ON_HOLD', 'NO_SHOW', 'CANCELLED'];
export const MODES = [{ value: 'IN_PERSON', label: 'In person' }, { value: 'PHONE', label: 'Phone' }, { value: 'VIDEO', label: 'Video' }];
export const LENGTHS = [15, 30, 45, 60, 90, 120];

/** ✓ passed, ● scheduled, ○ not yet. */
export function RoundsStrip({ rounds }: { rounds?: RoundsInfo | null }) {
  if (!rounds || !rounds.rounds?.length) return null;
  return (
    <div className="rounds-strip" aria-label={`Interview rounds: ${rounds.done} of ${rounds.total} done`}>
      {rounds.rounds.map((r, i) => {
        const st = r.status;
        const cls = st === 'PASSED' ? 'done' : st === 'SCHEDULED' ? 'now' : st === 'FAILED' || st === 'NO_SHOW' ? 'bad' : st === 'ON_HOLD' ? 'hold' : 'todo';
        return (
          <div key={`${r.name}-${i}`} className={`round ${cls}`} title={pretty(st)}>
            <span className="round-ico" aria-hidden="true">{cls === 'done' ? <Check size={13} /> : cls === 'now' ? <CircleDot size={13} /> : <Circle size={13} />}</span>
            <span className="round-name">{r.name}</span>
            <span className="round-status">{pretty(st)}</span>
          </div>
        );
      })}
      <span className="rounds-count">{rounds.done}/{rounds.total} done{rounds.next_round ? ` · next: ${rounds.next_round}` : ''}</span>
    </div>
  );
}

/** Where / how line under an interview: link, place, length. */
export function InterviewWhere({ i }: { i: Interview }) {
  return (
    <div className="small muted iv-where">
      {i.mode ? pretty(i.mode) : ''}{i.duration_minutes ? ` · ${i.duration_minutes} min` : ''}
      {i.meeting_link && <> · <a href={i.meeting_link} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}><Video size={12} /> Join link <ExternalLink size={11} /></a></>}
      {i.location && <> · <MapPin size={12} /> {i.location}</>}
    </div>
  );
}

export type IvTarget = Interview | 'new' | { newRound: string } | null;
const isNewWithRound = (t: IvTarget): t is { newRound: string } => !!t && t !== 'new' && 'newRound' in t;

/** Schedule or edit one interview. Handles the clash warning ("Save anyway?") and shows the server's warnings. */
export function InterviewDialog({ target, applicantId, fullEdit, roundNames, onClose, onDone, onWarnings }: {
  target: IvTarget; applicantId: number; fullEdit: boolean; roundNames: string[]; onWarnings: (w: string[]) => void;
  onClose: () => void; onDone: (r: ApiResult<Detail>, quiet?: boolean) => Detail | null;
}) {
  const confirm = useConfirm();
  const [f, setF] = useState<Record<string, string>>({}); const [sendEmail, setSendEmail] = useState(true);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [was, setWas] = useState<unknown>(null);
  const editing: Interview | null = target && target !== 'new' && !isNewWithRound(target) ? target : null;
  if (target !== was) {
    setWas(target);
    if (target) {
      const i = editing; setErr(''); setSendEmail(true);
      setF({
        round_name: i?.round_name ?? (isNewWithRound(target) ? target.newRound : ''),
        scheduled_at: i?.scheduled_at ? i.scheduled_at.slice(0, 16) : '', mode: i?.mode ?? 'IN_PERSON',
        interviewer_id: String(i?.interviewer?.id ?? ''), result: i?.result ?? 'SCHEDULED', rating: String(i?.rating ?? ''), feedback: i?.feedback ?? '',
        meeting_link: i?.meeting_link ?? '', location: i?.location ?? '', instructions: i?.instructions ?? '', duration_minutes: String(i?.duration_minutes ?? 60),
      });
    }
  }
  const set = (k: string) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  async function save(allowClash = false) {
    if (fullEdit && !f.round_name.trim()) { setErr('Give the round a name, e.g. “Technical round”.'); return; }
    const mins = Number(f.duration_minutes || 60);
    if (fullEdit && (mins < 10 || mins > 480)) { setErr('Length must be between 10 and 480 minutes.'); return; }
    if (fullEdit && f.meeting_link.trim() && !/^https?:\/\//i.test(f.meeting_link.trim())) { setErr('The meeting link must start with http:// or https://'); return; }
    const row: Record<string, unknown> = { result: f.result, rating: f.rating ? Number(f.rating) : null, feedback: f.feedback };
    if (editing) row.id = editing.id;
    if (fullEdit) Object.assign(row, {
      round_name: f.round_name.trim(), mode: f.mode, duration_minutes: mins,
      meeting_link: f.mode === 'VIDEO' ? f.meeting_link.trim() : '', location: f.mode === 'IN_PERSON' ? f.location.trim() : '', instructions: f.instructions.trim(),
      ...(f.scheduled_at ? { scheduled_at: f.scheduled_at } : {}), ...(f.interviewer_id ? { interviewer_id: Number(f.interviewer_id) } : {}),
    });
    setBusy(true); setErr('');
    const r = await svc.applicantUpdate(applicantId, { interviews: [row], send_email: fullEdit ? sendEmail : false, ...(allowClash ? { allow_clash: true } : {}) });
    setBusy(false);
    if (!r.ok) {
      const d = (r.raw?.data ?? r.data ?? null) as { reason?: string; applicant_code?: string; scheduled_at?: string } | null;
      if (d?.reason === 'INTERVIEWER_CLASH' && !allowClash) {
        const ok = await confirm({ title: 'Interviewer is busy', message: `${r.message || `The interviewer already has an interview${d.scheduled_at ? ` at ${fmtDateTime(d.scheduled_at)}` : ''}${d.applicant_code ? ` with ${d.applicant_code}` : ''}.`} Save anyway?`, confirmText: 'Save anyway' });
        if (ok) void save(true);
        return;
      }
      setErr(explain(r)); return;
    }
    const warnings = Array.isArray(r.raw?.warnings) ? (r.raw.warnings as string[]) : [];
    onDone(r);
    onWarnings(warnings);
    onClose();
  }

  const title = editing ? (fullEdit ? 'Edit interview' : 'Record feedback') : 'Schedule interview';
  return (
    <Modal guard open={!!target} title={title} onClose={onClose} width={620}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : editing ? 'Save' : 'Schedule'}</button></>}>
      <div className="stack-sm">
        {fullEdit && <>
          <div className="form-2">
            <div>
              <TextField label="Round" required value={f.round_name ?? ''} onChange={set('round_name')} placeholder="e.g. Technical round" />
              {roundNames.length > 0 && <div className="round-picks">{roundNames.map((n) => <button key={n} type="button" className={`round-pick ${f.round_name === n ? "on" : ""}`} onClick={() => set('round_name')(n)}>{n}</button>)}</div>}
            </div>
            <TextField label="Date and time" type="datetime-local" value={f.scheduled_at ?? ''} onChange={set('scheduled_at')} />
          </div>
          <div className="form-2">
            <ChoiceButtons label="Interview mode" value={f.mode ?? ''} onChange={set('mode')} options={MODES} />
            <ChoiceButtons label="Length" value={f.duration_minutes ?? '60'} onChange={set('duration_minutes')} options={LENGTHS.map((m) => ({ value: String(m), label: m < 60 ? `${m} min` : `${m / 60} h` }))} />
          </div>
          <div className="form-2">
            <EmployeeSelect labelText="Interviewer" value={f.interviewer_id ?? ''} onChange={set('interviewer_id')} placeholder="Nobody" />
            {f.mode === 'VIDEO' && <TextField label="Meeting link" value={f.meeting_link ?? ''} onChange={set('meeting_link')} placeholder="https://meet.google.com/…" kind="no-space" />}
            {f.mode === 'IN_PERSON' && <TextField label="Place" value={f.location ?? ''} onChange={set('location')} placeholder="e.g. Head office, 2nd floor" />}
          </div>
          <TextField label="Note for the candidate" multiline rows={2} value={f.instructions ?? ''} onChange={set('instructions')} placeholder="e.g. Bring your ID card and a copy of your résumé." />
          <CheckField label="Email the candidate and interviewer (with a calendar invite)" checked={sendEmail} onChange={setSendEmail} />
        </>}
        {editing && <>
          <ChoiceButtons label="Interview result" value={f.result ?? ''} onChange={set('result')} options={RESULTS.map((result) => ({ value: result, label: pretty(result) }))} />
          <ChoiceButtons label="Rating" value={f.rating ?? ''} onChange={set('rating')}
            options={[{ value: '', label: 'No rating' }, ...[1, 2, 3, 4, 5].map((rating) => ({ value: String(rating), label: `${rating} / 5` }))]} />
          <TextField label="Feedback" multiline rows={3} value={f.feedback ?? ''} onChange={set('feedback')} />
        </>}
        {err && <Banner kind="error">{err}</Banner>}
      </div>
    </Modal>
  );
}

const RESULT_BUTTONS: { value: string; label: string; tone: string }[] = [
  { value: 'PASSED', label: 'Pass', tone: 'ok' }, { value: 'FAILED', label: 'Fail', tone: 'bad' },
  { value: 'ON_HOLD', label: 'On hold', tone: 'warn' }, { value: 'NO_SHOW', label: 'No-show', tone: 'muted' },
];

/** Mark an interview's result. Then show the suggested next step with ONE button; nothing else changes until it is clicked. */
export function ResultDialog({ interview, onClose, onSaved, onNext }: {
  interview: Interview | null; onClose: () => void; onSaved: () => void;
  onNext: (step: NextStep, interview: Interview) => void;
}) {
  const [result, setResult] = useState(''); const [feedback, setFeedback] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<NextStep | null>(null);
  const [was, setWas] = useState<Interview | null>(null);
  if (interview !== was) { setWas(interview); setResult(''); setFeedback(interview?.feedback ?? ''); setErr(''); setStep(null); }
  async function save() {
    if (!interview || !result) { setErr('Choose a result.'); return; }
    setBusy(true); setErr('');
    const r = await svc.interviewResult(interview.id, result, feedback.trim() || undefined);
    setBusy(false);
    if (!r.ok) { setErr(explain(r)); return; }
    onSaved();
    if (r.data?.next_step?.message) setStep(r.data.next_step); else onClose();
  }
  const btn = step?.action === 'SCHEDULE_NEXT' ? `Schedule ${step.round_name || 'next round'}` : step?.action === 'SELECT' ? 'Select for verification'
    : step?.action === 'REJECT' ? 'Reject' : step?.action === 'RESCHEDULE' ? 'Reschedule' : '';
  return (
    <Modal guard open={!!interview} title={interview ? `Result: ${interview.round_name}` : ''} onClose={onClose} width={520}
      footer={step
        ? <><button className="btn" onClick={onClose}>Not now</button>{btn && interview && <button className={`btn ${step.action === 'REJECT' ? 'btn-danger' : 'btn-primary'}`} onClick={() => { onNext(step, interview); onClose(); }}>{step.action === 'SCHEDULE_NEXT' && <CalendarPlus size={15} />} {btn}</button>}</>
        : <><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy || !result} onClick={() => void save()}>{busy ? 'Saving…' : 'Save result'}</button></>}>
      {interview && (step ? (
        <div className="stack-sm">
          <Banner kind="success">Result saved.</Banner>
          <p style={{ margin: 0 }}><b>Next step:</b> {step.message}</p>
          <p className="small muted" style={{ margin: 0 }}>The applicant's status does not change until you choose.</p>
        </div>
      ) : (
        <div className="stack-sm">
          <div className="small muted">{interview.scheduled_at ? fmtDateTime(interview.scheduled_at) : 'No time set'}{interview.interviewer ? ` · ${interview.interviewer.full_name}` : ''}</div>
          <div className="result-buttons" role="group" aria-label="Interview result">
            {RESULT_BUTTONS.map((b) => (
              <button key={b.value} type="button" className={`result-btn ${b.tone} ${result === b.value ? 'on' : ''}`} aria-pressed={result === b.value} onClick={() => setResult(b.value)}>{b.label}</button>
            ))}
          </div>
          <TextField label="Feedback (optional)" multiline rows={3} value={feedback} onChange={setFeedback} />
          {err && <Banner kind="error">{err}</Banner>}
        </div>
      ))}
    </Modal>
  );
}
