import { useEffect, useState } from 'react';
import { Async } from '../../components/EmptyState';
import { TextField, Toggle } from '../../components/Field';
import { SaveBar, useUnsaved } from '../../components/SaveBar';
import { InfoTip } from '../../components/InfoTip';
import { Card, PageHeader } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import { WEIGHT_PARTS } from '../../models/performance';
import type { Weights } from '../../models/performance';
import * as svc from '../../services/performance';
import './perf.css';

export default function PerfSettings() {
  const toast = useToast();
  const q = useApi(() => svc.settingsGet(), []);
  const [rate, setRate] = useState(false); const [w, setW] = useState<Record<string, string>>({});
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const saved = useUnsaved(q.data ? { rate, w } : null);
  useEffect(() => { if (q.data) { const nw = Object.fromEntries(Object.entries(q.data.default_weights).map(([k, v]) => [k, String(v)])); setRate(q.data.task_rating_enabled); setW(nw); saved.reset({ rate: q.data.task_rating_enabled, w: nw }); } }, [q.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const sum = WEIGHT_PARTS.reduce((s, p) => s + (Number(w[p.key]) || 0), 0);
  async function save() {
    if (sum !== 100) { setErrs({ default_weights: `The four numbers add up to ${sum}. They must add up to 100.` }); return; }
    setBusy(true);
    const r = await svc.settingsSave({ task_rating_enabled: rate, default_weights: Object.fromEntries(WEIGHT_PARTS.map((p) => [p.key, Number(w[p.key]) || 0])) as unknown as Weights });
    setBusy(false); toast.result(r); if (r.ok) { setErrs({}); q.reload(); } else setErrs(fieldErrors(r));
  }
  return (
    <div className="perf-page">
      <PageHeader title="Performance settings" subtitle="Rules for reviews and task ratings." />
      <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
        <div className="stack">
          <Card><h3>Task ratings</h3>
            <Toggle label="Rate finished tasks" checked={rate} onChange={setRate} hint="Project heads can give a 1 to 5 rating when a task is done. It feeds the suggested score."
              info="Only the project head, someone who manages projects, or the person who created the task can rate it, never the person it was given to. The rating and whether it was on time show on the task." /></Card>
          <Card><h3>Default score weights <InfoTip>Used for every new cycle. Each cycle can change them before it starts.</InfoTip></h3>
            <div className="weights" style={{ marginTop: 10 }}>{WEIGHT_PARTS.map((p) => <TextField key={p.key} label={p.label} kind="digits" maxLength={3} value={w[p.key] ?? ''} onChange={(v) => setW((x) => ({ ...x, [p.key]: v }))} hint={p.hint} />)}</div>
            <div className="small muted">Total {sum}%</div>{errs.default_weights && <div className="err">{errs.default_weights}</div>}</Card>
          <SaveBar dirty={saved.dirty} busy={busy} onSave={() => void save()} onDiscard={() => { if (saved.original) { setRate(saved.original.rate); setW(saved.original.w); } setErrs({}); }} />
        </div>
      </Async>
    </div>
  );
}
