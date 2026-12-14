import { useEffect, useState } from 'react';
import { StatusBadge } from '../../components/Badge';
import { Async } from '../../components/EmptyState';
import { DateField, SelectField } from '../../components/Field';
import { Guide } from '../../components/Guide';
import { Banner, Card, PageHeader } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { explain, fieldErrors } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import type { TaxSettings as Settings, WindowState } from '../../models/tax';
import * as svc from '../../services/tax';
import { SaveBar, useUnsaved } from '../../components/SaveBar';

const MODES = [{ value: 'MANUAL', label: 'Manual (type TDS on each payslip)' }, { value: 'AUTO', label: 'Automatic (worked out every month)' }];
const WINDOWS = [
  { key: 'regime', title: 'Regime choice', hint: 'Employees can pick the old or new tax regime between these dates.' },
  { key: 'declaration', title: 'Investment declarations', hint: 'Employees can add or change what they plan to invest or claim.' },
  { key: 'proof', title: 'Proof submission', hint: 'Employees upload proofs. After the end date only approved proof amounts count for TDS.' },
] as const;
const STATE_LABEL: Record<WindowState, string> = { OPEN: 'Open now', NOT_OPEN: 'Not open yet', CLOSED: 'Closed' };
const tone = (s: WindowState) => (s === 'OPEN' ? 'APPROVED' : s === 'CLOSED' ? 'CLOSED' : 'PENDING');

/** Income tax settings (batch 30): TDS mode and the regime / declaration / proof windows. */
export default function TaxSettings() {
  const toast = useToast();
  const s = useApi(() => svc.taxSettings(), []);
  const [f, setF] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const saved = useUnsaved(f);
  useEffect(() => { if (s.data) { setF(s.data); saved.reset(s.data); } }, [s.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: keyof Settings) => (v: string) => setF((o) => (o ? { ...o, [k]: v || null } : o));

  async function save() {
    if (!f) return;
    setBusy(true);
    const r = await svc.taxSettings({
      tds_mode: f.tds_mode, regime_window_start: f.regime_window_start, regime_window_end: f.regime_window_end,
      declaration_window_start: f.declaration_window_start, declaration_window_end: f.declaration_window_end,
      proof_window_start: f.proof_window_start, proof_window_end: f.proof_window_end,
    });
    setBusy(false); setErrs(fieldErrors(r));
    if (!r.ok) { toast.err(explain(r)); return; }
    toast.result(r); if (r.data) { setF(r.data); saved.reset(r.data); }
  }

  return <div className="page stack">
    <PageHeader title="Income tax settings" subtitle="How TDS on salary is worked out, and when employees can choose a regime, declare investments and upload proofs." />
    <Guide title="How automatic TDS works">
      <p>Each payroll month the system estimates the employee’s salary for the whole tax year (April to March): salary already paid, this month, and the full monthly package for the months left. It takes off exemptions and deductions allowed in the employee’s regime, works out the yearly tax, and spreads what is still due over the months left.</p>
      <p>A TDS amount typed on a payslip always wins. If employees were paid this year before you started using this system, enter that salary and TDS as “previous employer” on their declaration, or TDS will be too low.</p>
      <p>Leave a date empty to keep that window always open.</p>
    </Guide>
    <Async loading={s.loading} error={s.error} hasData={!!f} onRetry={s.retry}>
      {f && <>
        <Card><div className="stack">
          <SelectField label="TDS on salary" value={f.tds_mode} onChange={(v) => setF({ ...f, tds_mode: v as Settings['tds_mode'] })} options={MODES} allowEmpty={false} error={errs.tds_mode}
            info="Manual: payroll staff type the TDS amount on each payslip. Automatic: the system works it out every month from the employee’s salary, regime and approved investments. This is the same setting as TDS mode in Payroll settings. It works with both payslip styles: with the Simple style TDS is still worked out and deducted, only PF, ESI, PT and LWF are skipped (so they don’t lower taxable income)." />
          {f.tds_mode === 'AUTO' && <Banner kind="info">Before the first automatic run, set TAN and deductor details under Payroll › Statutory settings and switch on TDS there.</Banner>}
        </div></Card>
        {WINDOWS.map((w) => {
          const st = f.windows?.[w.key];
          return <Card key={w.key}><div className="stack">
            <div className="row-between"><div><b>{w.title}</b><div className="small muted">{w.hint}</div></div>{st && <StatusBadge status={tone(st.state)} label={STATE_LABEL[st.state]} />}</div>
            <div className="grid-2">
              <DateField label="Opens on" value={(f[`${w.key}_window_start` as keyof Settings] as string) ?? ''} onChange={set(`${w.key}_window_start` as keyof Settings)} error={errs[`${w.key}_window_start`]} />
              <DateField label="Closes on" value={(f[`${w.key}_window_end` as keyof Settings] as string) ?? ''} onChange={set(`${w.key}_window_end` as keyof Settings)} error={errs[`${w.key}_window_end`]} />
            </div>
          </div></Card>;
        })}
        <SaveBar dirty={saved.dirty} busy={busy} onSave={() => void save()} onDiscard={() => { setF(saved.original); setErrs({}); }} />
      </>}
    </Async>
  </div>;
}
