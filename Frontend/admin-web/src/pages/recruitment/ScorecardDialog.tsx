import { useEffect, useState } from 'react';
import { Modal } from '../../components/Modal';
import { SelectField, TextField } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import { RECOMMENDATIONS } from '../../models/recruitment';
import type { Interview } from '../../models/recruitment';
import * as svc from '../../services/recruitment';
import { Stars } from '../performance/Stars';

const RESULTS = [{ value: 'PASSED', label: 'Passed' }, { value: 'FAILED', label: 'Failed' }, { value: 'ON_HOLD', label: 'On hold' }];

/** Interview scorecard: 1 to 5 stars for each criterion, a recommendation and feedback. The overall rating is the average. */
export function ScorecardDialog({ interview, onClose, onDone }: { interview: Interview | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const crit = useApi(() => svc.criteriaList(), []);
  const [rate, setRate] = useState<Record<string, number>>({}); const [note, setNote] = useState<Record<string, string>>({});
  const [rec, setRec] = useState(''); const [result, setResult] = useState(''); const [fb, setFb] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!interview) return;
    setRate(Object.fromEntries((interview.scores ?? []).map((x) => [x.criterion, x.rating]))); setNote(Object.fromEntries((interview.scores ?? []).map((x) => [x.criterion, x.comment ?? ''])));
    setRec(interview.recommendation ?? ''); setResult(''); setFb(interview.feedback ?? ''); setErrs({});
  }, [interview]);
  if (!interview) return null;
  const names = [...(crit.data ?? []).map((c) => c.name), ...(interview.scores ?? []).map((x) => x.criterion).filter((n) => !(crit.data ?? []).some((c) => c.name === n))];
  async function save() {
    const e: FieldErrors = {};
    const scores = names.filter((n) => rate[n]).map((n) => ({ criterion: n, rating: rate[n], ...(note[n]?.trim() ? { comment: note[n].trim() } : {}) }));
    if (!scores.length) e.scores = 'Rate at least one criterion.';
    if (!rec) e.recommendation = 'Choose a recommendation.';
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    const r = await svc.scorecardSubmit({ interview_id: interview!.id, scores, recommendation: rec, ...(result ? { result } : {}), ...(fb.trim() ? { feedback: fb.trim() } : {}) });
    setBusy(false); toast.result(r as never); if (r.ok) onDone(); else setErrs(fieldErrors(r));
  }
  return (
    <Modal guard open title={`Scorecard · ${interview.round_name}`} onClose={onClose} width={640} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>Save scorecard</button></>}>
      <div className="stack">
        {crit.data && crit.data.length === 0 && <div className="muted">No criteria are set up. Add them under Recruitment → Interview criteria.</div>}
        {names.map((n) => (
          <div key={n} className="row-between" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div style={{ minWidth: 140 }}><b>{n}</b><div className="small muted">{crit.data?.find((c) => c.name === n)?.description}</div></div>
            <div style={{ flex: 1, minWidth: 200 }}><Stars value={rate[n]} onChange={(v) => setRate((p) => ({ ...p, [n]: v }))} label={n} /><TextField label="" value={note[n] ?? ''} onChange={(v) => setNote((p) => ({ ...p, [n]: v }))} placeholder="Comment (optional)" /></div>
          </div>
        ))}
        {errs.scores && <div className="err">{errs.scores}</div>}
        <div className="two-col">
          <SelectField label="Recommendation" value={rec} onChange={setRec} options={RECOMMENDATIONS} error={errs.recommendation} required />
          <SelectField label="Interview result (optional)" value={result} onChange={setResult} options={RESULTS} placeholder="Leave as it is" error={errs.result} />
        </div>
        <TextField label="Feedback" multiline rows={3} value={fb} onChange={setFb} error={errs.feedback} />
      </div>
    </Modal>
  );
}
