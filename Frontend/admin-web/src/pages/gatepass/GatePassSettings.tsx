import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SelectField, TextField, Toggle } from '../../components/Field';
import { Async } from '../../components/EmptyState';
import { Banner, Card, PageHeader } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { SaveBar, useUnsaved } from '../../components/SaveBar';
import { useAuth } from '../../core/auth';
import { explain, fieldErrors } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import type { GatePassSettings as Settings } from '../../models/gatepass';
import { APPROVAL_HELP } from '../../config/approvalHelp';
import * as svc from '../../services/gatepass';

const LEVELS = [
  { value: '0', label: 'No approval (approved at once)' },
  { value: '1', label: 'Reporting manager' },
  { value: '2', label: 'Reporting manager, then HR' },
];
const TRACKING = [
  { value: 'NONE', label: 'Not tracked' },
  { value: 'SELF', label: 'Employee marks out and in from the app' },
  { value: 'DESK', label: 'Security desk marks out and in' },
];

/** Gate pass settings (batch 27). Approval levels are the same value as Approvals > Workflows "Gate pass" (batch 29). */
export default function GatePassSettings() {
  const toast = useToast();
  const { can } = useAuth();
  const s = useApi(() => svc.gatePassSettings(), []);
  const [f, setF] = useState<Record<string, string | boolean>>({});
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const saved = useUnsaved(f);
  useEffect(() => {
    if (!s.data) return;
    const d = s.data;
    const next = {
      approval_levels: String(d.approval_levels), exit_tracking: d.exit_tracking, max_passes_per_month: String(d.max_passes_per_month),
      max_minutes_per_pass: String(d.max_minutes_per_pass), same_day_only: d.same_day_only, overdue_grace_minutes: String(d.overdue_grace_minutes),
      require_location_on_self_mark: d.require_location_on_self_mark,
    };
    setF(next); saved.reset(next);
  }, [s.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: string) => (v: string | boolean) => setF((o) => ({ ...o, [k]: v }));

  async function save() {
    setBusy(true); setError('');
    const body: Partial<Settings> = {
      approval_levels: Number(f.approval_levels), exit_tracking: f.exit_tracking as Settings['exit_tracking'],
      max_passes_per_month: Number(f.max_passes_per_month || 0), max_minutes_per_pass: Number(f.max_minutes_per_pass || 0),
      same_day_only: !!f.same_day_only, overdue_grace_minutes: Number(f.overdue_grace_minutes || 0),
      require_location_on_self_mark: !!f.require_location_on_self_mark,
    };
    const r = await svc.gatePassSettings(body);
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); setError(explain(r)); return; }
    setErrs({});
    toast.result(r);
    void s.reload();
  }

  return <div className="page stack">
    <PageHeader title="Gate pass settings" subtitle="Who approves a gate pass, how exits are recorded, and the limits." />
    <Async loading={s.loading} error={s.error} hasData={!!s.data} onRetry={s.retry}>
      <Card><div className="stack">
        <div className="grid-2">
          <SelectField label="Approval" value={String(f.approval_levels ?? '1')} onChange={set('approval_levels')} options={LEVELS} allowEmpty={false} error={errs.approval_levels} info={APPROVAL_HELP.levels}
            hint="Passes already requested keep the levels they were made with." />
          <SelectField label="Exit tracking" info="Who records the actual time out and back in: the employee from the app, the security desk, or nobody (the pass is only approved)." value={String(f.exit_tracking ?? 'SELF')} onChange={set('exit_tracking')} options={TRACKING} allowEmpty={false} error={errs.exit_tracking} />
          <TextField label="Personal passes per month" kind="digits" value={String(f.max_passes_per_month ?? '')} onChange={set('max_passes_per_month')} error={errs.max_passes_per_month} hint="0 = no limit" />
          <TextField label="Longest time out per pass (minutes)" kind="digits" value={String(f.max_minutes_per_pass ?? '')} onChange={set('max_minutes_per_pass')} error={errs.max_minutes_per_pass} hint="0 = no limit, at most 1440" />
          <TextField label="Grace before a pass is overdue (minutes)" info="Extra minutes allowed after the expected return time before the pass is marked overdue." kind="digits" value={String(f.overdue_grace_minutes ?? '')} onChange={set('overdue_grace_minutes')} error={errs.overdue_grace_minutes} />
        </div>
        <Toggle label="Same day only" hint="Off: passes can be requested up to 30 days ahead." checked={!!f.same_day_only} onChange={set('same_day_only')} />
        <Toggle label="Ask for location when employees mark themselves out or in" checked={!!f.require_location_on_self_mark} onChange={set('require_location_on_self_mark')} />
        {can('settings.manage') && <div className="small muted">Approval levels are also shown on <Link to="/approvals/workflows">Approval workflows</Link>; changing either changes both.</div>}
        {error && <Banner kind="error">{error}</Banner>}
      </div></Card>
      <SaveBar dirty={saved.dirty} busy={busy} onSave={() => void save()} onDiscard={() => { if (saved.original) setF(saved.original); setErrs({}); setError(''); }} />
    </Async>
  </div>;
}
