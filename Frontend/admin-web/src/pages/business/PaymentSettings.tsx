import { useEffect, useState } from 'react';
import { Async } from '../../components/EmptyState';
import { TextField, Toggle } from '../../components/Field';
import { Banner, Card, PageHeader } from '../../components/Page';
import { SaveBar, useUnsaved } from '../../components/SaveBar';
import { useToast } from '../../components/Toast';
import { explain } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import type { RemindSettings } from '../../models/payments64';
import * as p64 from '../../services/payments64';
import { ReminderLog } from './PaymentTools';

/** Settings › Payments (batch 64): automatic payment reminder emails to clients. */
export default function PaymentSettings() {
  const q = useApi(() => p64.remindSettings(), []);
  return (
    <div className="page stack">
      <PageHeader title="Payment settings" subtitle="Automatic emails that remind clients about project payments." />
      <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
        {q.data && <Form saved={q.data} onSaved={q.reload} />}
      </Async>
      <Card>
        <h2 style={{ marginTop: 0 }}>Reminder log</h2>
        <div className="small muted" style={{ marginBottom: 10 }}>Every reminder email for every project: sent, failed or skipped, newest first.</div>
        <ReminderLog />
      </Card>
    </div>
  );
}

function Form({ saved, onSaved }: { saved: RemindSettings; onSaved: () => void }) {
  const toast = useToast();
  const [on, setOn] = useState(saved.auto_reminders);
  const [before, setBefore] = useState(String(saved.days_before));
  const [dueDay, setDueDay] = useState(saved.on_due_date);
  const [every, setEvery] = useState(String(saved.overdue_every_days));
  const [history, setHistory] = useState(saved.include_transaction_history);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Record<string, string>>({});
  const current = { on, before, dueDay, every, history };
  const unsaved = useUnsaved(current);
  useEffect(() => { unsaved.reset(current); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    const e: Record<string, string> = {};
    for (const [k, v] of [['before', before], ['every', every]] as const) if (!/^\d+$/.test(v) || Number(v) > 60) e[k] = 'Enter 0 to 60.';
    setErr(e); if (Object.keys(e).length) return;
    setBusy(true);
    const r = await p64.remindSettings({ auto_reminders: on, days_before: Number(before), on_due_date: dueDay, overdue_every_days: Number(every), include_transaction_history: history });
    setBusy(false);
    if (!r.ok) { toast.err(explain(r)); return; }
    toast.result(r); unsaved.reset(current); onSaved();
  }
  function discard() { const o = unsaved.original; if (o) { setOn(o.on); setBefore(o.before); setDueDay(o.dueDay); setEvery(o.every); setHistory(o.history); } setErr({}); }

  return (
    <Card className="stack">
      <Toggle label="Send payment reminders automatically" checked={on} onChange={setOn} disabled={busy}
        info="Once a day, clients with money due get an email. You can still turn it off for one project from the project's Payments tab." />
      {on && <>
        <div className="form-3">
          <TextField label="Days before the due date" kind="digits" maxLength={2} value={before} onChange={setBefore} error={err.before} disabled={busy} hint="0 = no early reminder" placeholder="3" />
          <TextField label="While overdue, every (days)" kind="digits" maxLength={2} value={every} onChange={setEvery} error={err.every} disabled={busy} hint="0 = no overdue reminders" placeholder="7" />
        </div>
        <Toggle label="Also remind on the due date" checked={dueDay} onChange={setDueDay} disabled={busy} />
        <Toggle label="Show payments received so far in the email" checked={history} onChange={setHistory} disabled={busy}
          info="Adds a short list of what the client has already paid for the project." />
      </>}
      {saved.how_it_works && <Banner kind="info">{saved.how_it_works}</Banner>}
      <SaveBar dirty={unsaved.dirty} busy={busy} onSave={() => void save()} onDiscard={discard} />
    </Card>
  );
}
