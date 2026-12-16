import { useEffect, useState } from 'react';
import { Async } from '../../components/EmptyState';
import { TextField, Toggle } from '../../components/Field';
import { SaveBar, useUnsaved } from '../../components/SaveBar';
import { Card, PageHeader } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import * as svc from '../../services/engagement';
import './engagement.css';

export default function EngSettings() {
  const toast = useToast();
  const q = useApi(() => svc.settingsGet(), []);
  const [on, setOn] = useState(true); const [limit, setLimit] = useState('0');
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const saved = useUnsaved(q.data ? { on, limit } : null);
  useEffect(() => { if (q.data) { setOn(q.data.recognition_enabled); setLimit(String(q.data.recognition_monthly_limit)); saved.reset({ on: q.data.recognition_enabled, limit: String(q.data.recognition_monthly_limit) }); } }, [q.data]); // eslint-disable-line react-hooks/exhaustive-deps
  async function save() {
    if (!(Number(limit) >= 0 && Number(limit) <= 1000)) { setErrs({ recognition_monthly_limit: 'Enter 0 to 1000.' }); return; }
    setBusy(true); const r = await svc.settingsSave({ recognition_enabled: on, recognition_monthly_limit: Number(limit) }); setBusy(false); toast.result(r);
    if (r.ok) { setErrs({}); q.reload(); } else setErrs(fieldErrors(r));
  }
  return (
    <div className="eng-page">
      <PageHeader title="Engagement settings" subtitle="Peer recognition (kudos) rules." />
      <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
        <div className="stack">
          <Card><h3>Recognition</h3><div className="stack-sm">
            <Toggle label="Employees can give kudos" checked={on} onChange={setOn} hint="Turn off to hide the Recognition tab in the employee app." />
            <div className="form-3"><TextField label="Kudos one person can give each month" kind="digits" maxLength={4} value={limit} onChange={setLimit} error={errs.recognition_monthly_limit} hint="0 = no limit." disabled={!on} /></div>
            {q.data && <div className="small muted">Badges: {q.data.badges.map((b) => b.label).join(', ')}.</div>}
          </div></Card>
          <SaveBar dirty={saved.dirty} busy={busy} onSave={() => void save()} onDiscard={() => { if (saved.original) { setOn(saved.original.on); setLimit(saved.original.limit); } setErrs({}); }} />
        </div>
      </Async>
    </div>
  );
}
