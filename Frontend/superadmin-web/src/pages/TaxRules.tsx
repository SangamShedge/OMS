import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleAlert, Copy, Layers, Percent, Plus, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { fmtDateTime } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Field, Loading, PageHead, Seg, Spinner, Switch } from '../components/ui';
import { DEDUCTION_KEYS } from '../config/labels';
import * as api from '../services/api';
import { UnsavedBar, isChanged } from '../core/unsaved';
import type { TaxRule } from '../services/models';

type Regime = 'NEW' | 'OLD';
const label = (y: number) => `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
const currentYear = () => { const d = new Date(); return d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; };

const blank = (tax_year: number, regime: Regime): TaxRule => ({
  tax_year, regime, standard_deduction: '0', rebate_income_limit: '0', rebate_max: '0', rebate_marginal_relief: false, cess_percentage: '4',
  surcharge_slabs: [], senior_exemption_limit: null, super_senior_exemption_limit: null, deduction_limits: {},
  allow_chapter_deductions: false, allow_hra_exemption: false, allow_home_loan_interest: false, allow_professional_tax: false, notes: '',
});

export default function TaxRules() {
  const toast = useToast();
  const rules = useLoad(() => api.taxRuleList());
  const [year, setYear] = useState(currentYear());
  const [regime, setRegime] = useState<Regime>('NEW');
  const [draft, setDraft] = useState<TaxRule | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);

  const years = useMemo(() => {
    const ys = new Set<number>((rules.data ?? []).map((r) => r.tax_year));
    ys.add(currentYear()); ys.add(currentYear() + 1);
    return [...ys].sort((a, b) => b - a);
  }, [rules.data]);
  const saved = (rules.data ?? []).find((r) => r.tax_year === year && r.regime === regime) ?? null;
  const previous = (rules.data ?? []).filter((r) => r.regime === regime && r.tax_year < year).sort((a, b) => b.tax_year - a.tax_year)[0] ?? null;

  useEffect(() => { setDraft(saved ? structuredClone(saved) : blank(year, regime)); setErrors({}); }, [saved, year, regime]);
  if (rules.loading && !rules.data) return <Loading />;
  if (!draft) return null;

  const set = <K extends keyof TaxRule>(k: K, v: TaxRule[K]) => setDraft((d) => d && { ...d, [k]: v });
  const e = (k: string) => errors[k]?.[0];

  const save = async () => {
    setBusy(true); setErrors({});
    const body: Record<string, unknown> = { ...draft, tax_year: year, regime };
    delete body.id; delete body.tax_year_label; delete body.updated_at;
    body.surcharge_slabs = draft.surcharge_slabs.filter((s) => s.above !== '' && s.rate !== '').map((s) => ({ above: Number(s.above), rate: Number(s.rate) }));
    body.deduction_limits = Object.fromEntries(Object.entries(draft.deduction_limits).filter(([, v]) => v !== '' && v != null).map(([k, v]) => [k, Number(v)]));
    const r = await api.taxRuleSave(body);
    setBusy(false);
    if (!r.ok) { setErrors(r.errors); toast(false, r.message); return; }
    toast(true, r.message || 'Saved.');
    rules.reload();
  };
  const dirty = isChanged(draft, saved ?? blank(year, regime));
  const copyPrev = () => previous && setDraft({ ...structuredClone(previous), id: undefined, tax_year: year, updated_at: undefined });
  const money = (k: 'standard_deduction' | 'rebate_income_limit' | 'rebate_max', lbl: string) => (
    <Field label={lbl} error={e(k)}>
      <div className="input-group"><input className="input" type="number" min={0} value={draft[k]} onChange={(ev) => set(k, ev.target.value)} /><span className="addon">₹</span></div>
    </Field>
  );

  return (
    <>
      <PageHead icon={<Percent />} title="Tax Rules" sub="Income tax rules per tax year and regime"
        actions={<Link className="btn" to={`/statutory?tab=slabs&type=${regime === 'NEW' ? 'TDS_NEW_REGIME' : 'TDS_OLD_REGIME'}`}><Layers />Tax Slabs</Link>} />
      {rules.error && <div className="alert bad mb"><CircleAlert />{rules.error}</div>}

      <div className="row wrap between mb">
        <div className="chips">
          {years.map((y) => {
            const has = (rules.data ?? []).filter((r) => r.tax_year === y).length;
            return <button key={y} className={`chip ${year === y ? 'on' : ''}`} onClick={() => setYear(y)}>{label(y)}<span className="n">{has}/2</span></button>;
          })}
          <button className="chip" title="Add Year" onClick={() => { const n = Math.max(...years) + 1; setYear(n); }}><Plus size={14} /></button>
        </div>
        <Seg value={regime} onChange={setRegime} items={[{ id: 'NEW', label: 'New Regime' }, { id: 'OLD', label: 'Old Regime' }]} />
      </div>

      <div className="row wrap between mb">
        <div className="row gap-s">
          {saved ? <Badge tone="green" icon={<ShieldCheck />}>Saved · {fmtDateTime(saved.updated_at)}</Badge> : <Badge tone="amber">Not Set For {label(year)}</Badge>}
        </div>
        <div className="row gap-s">
          {!saved && previous && <button className="btn" onClick={copyPrev}><Copy />Copy {label(previous.tax_year)}</button>}
          <button className="btn primary" disabled={busy} onClick={save}>{busy ? <Spinner /> : <Save />}Save Rule</button>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <Card title="Deduction, Rebate And Cess">
            <div className="form-grid">
              {money('standard_deduction', 'Standard Deduction')}
              <Field label="Health And Education Cess" error={e('cess_percentage')}>
                <div className="input-group"><input className="input" type="number" min={0} step="0.01" value={draft.cess_percentage} onChange={(ev) => set('cess_percentage', ev.target.value)} /><span className="addon">%</span></div>
              </Field>
              {money('rebate_income_limit', 'Rebate Income Limit')}
              {money('rebate_max', 'Maximum Rebate')}
              <div className="full"><Switch checked={draft.rebate_marginal_relief} onChange={(v) => set('rebate_marginal_relief', v)} label="Marginal Relief Above The Rebate Limit" /></div>
            </div>
          </Card>

          <Card title="Surcharge" actions={<button className="btn sm" onClick={() => set('surcharge_slabs', [...draft.surcharge_slabs, { above: '', rate: '' }])}><Plus />Add Band</button>}>
            {e('surcharge_slabs') && <div className="alert bad mb"><CircleAlert />{e('surcharge_slabs')}</div>}
            {draft.surcharge_slabs.length === 0 ? <div className="muted">No surcharge.</div> : (
              <div className="money-list">
                <div className="money-row cell-sub"><span>Income Above (₹)</span><span>Rate (%)</span><span /></div>
                {draft.surcharge_slabs.map((s, i) => (
                  <div className="money-row" key={i}>
                    <input className="input" type="number" min={0} value={s.above} onChange={(ev) => set('surcharge_slabs', draft.surcharge_slabs.map((x, j) => (j === i ? { ...x, above: ev.target.value } : x)))} />
                    <input className="input" type="number" min={0} step="0.01" value={s.rate} onChange={(ev) => set('surcharge_slabs', draft.surcharge_slabs.map((x, j) => (j === i ? { ...x, rate: ev.target.value } : x)))} />
                    <button className="icon-btn danger" onClick={() => set('surcharge_slabs', draft.surcharge_slabs.filter((_, j) => j !== i))}><Trash2 /></button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title="Deduction Limits">
            {e('deduction_limits') && <div className="alert bad mb"><CircleAlert />{e('deduction_limits')}</div>}
            <div className="form-grid">
              {DEDUCTION_KEYS.map((k) => (
                <Field key={k.id} label={k.label} hint={k.hint}>
                  <div className="input-group">
                    <input className="input" type="number" min={0} placeholder="No Limit" value={draft.deduction_limits[k.id] ?? ''}
                      onChange={(ev) => set('deduction_limits', { ...draft.deduction_limits, [k.id]: ev.target.value })} />
                    <span className="addon">₹</span>
                  </div>
                </Field>
              ))}
            </div>
          </Card>
        </div>

        <div className="stack">
          <Card title="Allowed In This Regime">
            <div className="stack" style={{ gap: 14 }}>
              <Switch checked={draft.allow_chapter_deductions} onChange={(v) => set('allow_chapter_deductions', v)} label="Chapter Deductions (123 / 124 / 126)" />
              <Switch checked={draft.allow_hra_exemption} onChange={(v) => set('allow_hra_exemption', v)} label="HRA Exemption" />
              <Switch checked={draft.allow_home_loan_interest} onChange={(v) => set('allow_home_loan_interest', v)} label="Home Loan Interest" />
              <Switch checked={draft.allow_professional_tax} onChange={(v) => set('allow_professional_tax', v)} label="Professional Tax" />
            </div>
          </Card>
          <Card title="Senior Citizen Nil Band">
            <div className="stack" style={{ gap: 14 }}>
              <Field label="Senior (60+)" error={e('senior_exemption_limit')} hint="Empty = same as everyone.">
                <div className="input-group"><input className="input" type="number" min={0} value={draft.senior_exemption_limit ?? ''} onChange={(ev) => set('senior_exemption_limit', ev.target.value || null)} /><span className="addon">₹</span></div>
              </Field>
              <Field label="Super Senior (80+)" error={e('super_senior_exemption_limit')}>
                <div className="input-group"><input className="input" type="number" min={0} value={draft.super_senior_exemption_limit ?? ''} onChange={(ev) => set('super_senior_exemption_limit', ev.target.value || null)} /><span className="addon">₹</span></div>
              </Field>
            </div>
          </Card>
          <Card title="Notes">
            <textarea className="textarea" rows={4} value={draft.notes} onChange={(ev) => set('notes', ev.target.value)} />
          </Card>
        </div>
      </div>
      <UnsavedBar dirty={dirty} busy={busy} onSave={() => void save()} onDiscard={() => { setDraft(saved ? structuredClone(saved) : blank(year, regime)); setErrors({}); }} />
    </>
  );
}
