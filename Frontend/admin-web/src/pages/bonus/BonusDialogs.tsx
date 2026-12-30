import { useState } from 'react';
import { Banner } from '../../components/Page';
import { DateField, SelectField, TextField, Toggle } from '../../components/Field';
import { EmployeeChecklist } from '../../components/EmployeePicker';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { fmtDate, fmtInr } from '../../core/format';
import { explain, fieldErrors } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import { MONTHS } from '../../models/bonus';
import type { BonusPlan, BonusType, PayoutRow, PreparePreview } from '../../models/bonus';
import * as svc from '../../services/bonus';

export const TYPE_HELP: Record<BonusType, string> = {
  ACCRUAL: 'Accrued monthly when payroll is finalised, then paid later. For example, ₹1,000 per month paid at Diwali.',
  STATUTORY: 'Payment of Bonus Act: 8.33% to 20% of basic + DA (capped) for employees earning up to the wage ceiling, worked out from finalised payroll.',
  ONE_TIME: 'Performance, spot or joining bonus: one amount for chosen people, or a different amount each.',
};

type PlanForm = { name: string; bonus_type: BonusType; description: string; accrual_mode: 'FIXED' | 'PERCENT_BASIC'; accrual_value: string; prorate: boolean;
  rate_percent: string; wage_ceiling: string; calculation_ceiling: string; min_working_days: string; payout_month: string; on_exit: 'PAY' | 'FORFEIT';
  min_service_months: string; is_active: boolean };
const toForm = (p?: BonusPlan | null): PlanForm => ({
  name: p?.name ?? '', bonus_type: p?.bonus_type ?? 'ACCRUAL', description: p?.description ?? '', accrual_mode: p?.accrual_mode ?? 'FIXED',
  accrual_value: p?.accrual_value ?? '', prorate: p?.prorate ?? true, rate_percent: p?.rate_percent ?? '8.33', wage_ceiling: p?.wage_ceiling ?? '21000',
  calculation_ceiling: p?.calculation_ceiling ?? '7000', min_working_days: String(p?.min_working_days ?? 30), payout_month: p?.payout_month ? String(p.payout_month) : '',
  on_exit: p?.on_exit ?? 'PAY', min_service_months: String(p?.min_service_months ?? 0), is_active: p?.is_active ?? true,
});

/** Create or edit a bonus plan. The fields shown depend on the type. */
export function PlanDialog({ plan, onClose, onSaved }: { plan: BonusPlan | null; onClose: () => void; onSaved: (p: BonusPlan) => void }) {
  const toast = useToast();
  const [f, setF] = useState<PlanForm>(toForm(plan));
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof PlanForm>(k: K) => (v: PlanForm[K]) => setF((p) => ({ ...p, [k]: v }));
  const t = f.bonus_type;

  async function save() {
    if (!f.name.trim()) { setErrs({ name: 'Give the plan a name.' }); return; }
    setBusy(true);
    const body: Record<string, unknown> = { name: f.name.trim(), bonus_type: t, description: f.description.trim(), payout_month: f.payout_month ? Number(f.payout_month) : null,
      min_service_months: Number(f.min_service_months) || 0, is_active: f.is_active };
    if (t === 'ACCRUAL') Object.assign(body, { accrual_mode: f.accrual_mode, accrual_value: f.accrual_value || '0', prorate: f.prorate, on_exit: f.on_exit });
    if (t === 'STATUTORY') Object.assign(body, { rate_percent: f.rate_percent, wage_ceiling: f.wage_ceiling, calculation_ceiling: f.calculation_ceiling, min_working_days: Number(f.min_working_days) || 0 });
    const r = plan ? await svc.planUpdate(plan.id, body) : await svc.planCreate(body);
    setBusy(false);
    if (!r.ok || !r.data) { setErrs(fieldErrors(r)); toast.err(explain(r)); return; }
    toast.result(r); onSaved(r.data);
  }

  return <Modal guard open title={plan ? `Edit ${plan.name}` : 'New bonus plan'} width={640} onClose={() => { if (!busy) onClose(); }}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save plan'}</button></>}>
    <div className="stack">
      {!plan && <div className="bn-types" role="radiogroup" aria-label="Bonus type">
        {(['ACCRUAL', 'STATUTORY', 'ONE_TIME'] as BonusType[]).map((k) => <button key={k} type="button" role="radio" aria-checked={t === k} className={`bn-type tone-${k.toLowerCase()} ${t === k ? 'on' : ''}`} onClick={() => set('bonus_type')(k)}>
          <b>{k === 'ACCRUAL' ? 'Accrued bonus' : k === 'STATUTORY' ? 'Statutory bonus' : 'One-time bonus'}</b><span>{TYPE_HELP[k]}</span>
        </button>)}
      </div>}
      {plan && <Banner kind="info">{TYPE_HELP[t]}</Banner>}
      <div className="two-col">
        <TextField label="Plan name" required value={f.name} onChange={set('name')} error={errs.name} placeholder={t === 'ACCRUAL' ? 'e.g. Diwali bonus' : t === 'STATUTORY' ? 'e.g. Statutory bonus' : 'e.g. Q3 performance bonus'} />
        <SelectField label="Usual payout month" info="The month this bonus is normally paid, for example October for Diwali. New payouts default to it." value={f.payout_month} onChange={set('payout_month')} error={errs.payout_month} placeholder="No fixed month"
          options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))} />
      </div>
      <TextField label="Description" value={f.description} onChange={set('description')} error={errs.description} />
      {t === 'ACCRUAL' && <>
        <div className="two-col">
          <SelectField label="Set aside" info="How the monthly amount is worked out: a fixed rupee amount, or a percentage of basic salary. It is set aside when each payroll is finalised." value={f.accrual_mode} onChange={(v) => set('accrual_mode')(v as PlanForm['accrual_mode'])} allowEmpty={false}
            options={[{ value: 'FIXED', label: 'A fixed amount a month' }, { value: 'PERCENT_BASIC', label: '% of earned basic + DA' }]} />
          <TextField label={f.accrual_mode === 'FIXED' ? 'Amount a month (₹)' : 'Percent of basic + DA'} kind="decimal" value={f.accrual_value} onChange={set('accrual_value')} error={errs.accrual_value}
            hint="Members can have their own amount." />
        </div>
        {f.accrual_mode === 'FIXED' && <Toggle label="Reduce for unpaid days" checked={f.prorate} onChange={set('prorate')} hint="A month with unpaid leave sets aside less." />}
        <SelectField label="When someone leaves" info="Pay: the balance set aside so far is added to their full and final settlement. Forfeit: they lose the balance when they leave." value={f.on_exit} onChange={(v) => set('on_exit')(v as PlanForm['on_exit'])} allowEmpty={false}
          options={[{ value: 'PAY', label: 'Pay the balance in the final settlement' }, { value: 'FORFEIT', label: 'Forfeit the balance' }]} />
      </>}
      {t === 'STATUTORY' && <div className="two-col">
        <TextField label="Bonus rate (%)" kind="decimal" value={f.rate_percent} onChange={set('rate_percent')} error={errs.rate_percent} hint="8.33 minimum, 20 maximum." />
        <TextField label="Eligible up to (basic + DA, ₹ a month)" kind="decimal" value={f.wage_ceiling} onChange={set('wage_ceiling')} error={errs.wage_ceiling} hint="Act limit 21,000." />
        <TextField label="Calculated on at most (₹ a month)" kind="decimal" value={f.calculation_ceiling} onChange={set('calculation_ceiling')} error={errs.calculation_ceiling} hint="7,000, or the minimum wage if higher." />
        <TextField label="Minimum days worked in the year" info="Statutory bonus rule: someone who worked fewer days than this in the financial year gets no bonus. The law says 30." kind="digits" maxLength={3} value={f.min_working_days} onChange={set('min_working_days')} error={errs.min_working_days} />
      </div>}
      <TextField label="Eligible after (months of service)" info="How long someone must have worked here before they can be in this plan. 0 = from joining." kind="digits" maxLength={3} value={f.min_service_months} onChange={set('min_service_months')} error={errs.min_service_months} />
      {plan && <Toggle label="Active" checked={f.is_active} onChange={set('is_active')} hint={t === 'ACCRUAL' ? 'Turning it off stops the monthly set-aside. Balances stay.' : 'Inactive plans take no new payouts.'} />}
      {errs.non_field_errors && <Banner kind="error">{errs.non_field_errors}</Banner>}
    </div>
  </Modal>;
}

/** Prepare a payout: options -> preview (dry run) -> create (goes to approval). */
export function PayoutDialog({ plans, planId, onClose, onDone }: { plans: BonusPlan[]; planId?: number; onClose: () => void; onDone: (p: PayoutRow) => void }) {
  const toast = useToast();
  const active = plans.filter((p) => p.is_active);
  const [pid, setPid] = useState(planId ? String(planId) : active[0] ? String(active[0].id) : '');
  const plan = active.find((p) => String(p.id) === pid);
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [note, setNote] = useState('');
  const [percent, setPercent] = useState('100');
  const fy0 = (() => { const d = new Date(); return d.getMonth() >= 3 ? d.getFullYear() - 1 : d.getFullYear() - 2; })();
  const [fy, setFy] = useState(String(fy0));
  const [amount, setAmount] = useState('');
  const [people, setPeople] = useState<number[]>([]);
  const [preview, setPreview] = useState<PreparePreview | null>(null);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const changed = () => setPreview(null);

  async function run(dry: boolean) {
    if (!plan) { setErrs({ plan_id: 'Choose a plan.' }); return; }
    const body: Record<string, unknown> = { plan_id: plan.id, title: title.trim() || undefined, due_on: due || undefined, note: note.trim() || undefined, dry_run: dry };
    if (plan.bonus_type === 'ACCRUAL') { body.percent = percent || '100'; if (people.length) body.employee_ids = people; }
    if (plan.bonus_type === 'STATUTORY') { body.financial_year = Number(fy); if (people.length) body.employee_ids = people; }
    if (plan.bonus_type === 'ONE_TIME') {
      if (!(Number(amount) > 0) || people.length === 0) { setErrs({ amount: !(Number(amount) > 0) ? 'Enter the amount for each person.' : '', employee_ids: people.length ? '' : 'Choose who gets it.' }); return; }
      body.amount = amount; body.employee_ids = people;
    }
    setBusy(true); setErrs({});
    const r = await svc.prepare(body);
    setBusy(false);
    if (!r.ok || !r.data) { setErrs({ ...fieldErrors(r), top: explain(r) }); return; }
    if (dry) { setPreview(r.data as PreparePreview); return; }
    toast.result(r); onDone(r.data as PayoutRow);
  }

  return <Modal guard open title="New bonus payout" width={720} onClose={() => { if (!busy) onClose(); }}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button>
      {!preview ? <button className="btn btn-primary" disabled={busy || !plan} onClick={() => void run(true)}>{busy ? 'Working out…' : 'Preview'}</button>
        : <button className="btn btn-primary" disabled={busy || preview.count === 0} onClick={() => void run(false)}>{busy ? 'Saving…' : `Send ${fmtInr(preview.total)} for approval`}</button>}</>}>
    <div className="stack">
      <SelectField label="Plan" required value={pid} onChange={(v) => { setPid(v); changed(); }} allowEmpty={false} error={errs.plan_id}
        options={active.map((p) => ({ value: String(p.id), label: `${p.name} (${p.bonus_type === 'ACCRUAL' ? 'Accrued bonus' : p.bonus_type_label})` }))} />
      <div className="two-col">
        <TextField label="Title" value={title} onChange={(v) => { setTitle(v); changed(); }} placeholder={plan ? `${plan.name} ${new Date().getFullYear()}` : ''} hint="Shown on the payslip." />
        <DateField label="Pay with the run of" info="The payroll month this bonus is added to as a one-time earning, after it is approved." value={due} onChange={(v) => { setDue(v); changed(); }} hint={plan?.payout_month ? `Empty = ${MONTHS[plan.payout_month - 1]}.` : 'Empty = next month.'} />
      </div>
      {plan?.bonus_type === 'ACCRUAL' && <>
        <Banner kind="info">This payout uses accrued balances, not the plan's monthly amount. Finalise payroll after adding employees to the plan to build balances, or add opening balances on the plan's Balances tab.</Banner>
        <TextField label="Pay this % of each balance" info="How much of what has been accrued to pay now. 100 pays everything, 50 pays half and keeps the rest for later." kind="decimal" value={percent} onChange={(v) => { setPercent(v); changed(); }} hint="100 pays everything accrued so far." />
      </>}
      {plan?.bonus_type === 'STATUTORY' && <SelectField label="Financial year" info="The April to March year the statutory bonus is calculated for." value={fy} onChange={(v) => { setFy(v); changed(); }} allowEmpty={false}
        options={[fy0 + 1, fy0, fy0 - 1].map((y) => ({ value: String(y), label: `April ${y} to March ${y + 1}` }))} />}
      {plan?.bonus_type === 'ONE_TIME' && <TextField label="Amount for each person" required kind="decimal" value={amount} onChange={(v) => { setAmount(v); changed(); }} error={errs.amount} />}
      {plan && <div>
        <EmployeeChecklist value={people} onChange={(v) => { setPeople(v); changed(); }} error={errs.employee_ids || undefined} />
        <span className="small muted">{plan.bonus_type === 'ONE_TIME' ? 'Choose who gets it.' : 'Leave empty for everyone in the plan.'}</span>
      </div>}
      <TextField label="Note" value={note} onChange={setNote} />
      {preview && <>
        <Banner kind={preview.count ? 'info' : 'warn'}>{preview.count ? <>{preview.count} people, <b>{fmtInr(preview.total)}</b>, paid with the run of {fmtDate(preview.due_on)} after approval.</> : plan?.bonus_type === 'ACCRUAL' ? 'No accrued balance is available to pay. The monthly plan amount creates a balance only when a payroll run is finalised for plan members. Check the plan’s Balances tab, or add an opening balance there if this plan started after earlier payroll runs.' : 'Nobody gets a bonus from this payout.'}</Banner>
        {preview.lines.length > 0 && <div className="table-wrap bn-preview"><table className="table"><thead><tr><th>Employee</th><th className="right">Amount</th></tr></thead>
          <tbody>{preview.lines.map((x) => <tr key={x.employee_id}><td><b>{x.name}</b> <span className="small muted">{x.employee_code}</span></td><td className="right">{fmtInr(x.amount)}</td></tr>)}</tbody></table></div>}
        {preview.skipped.length > 0 && <details className="small"><summary>{preview.skipped.length} skipped</summary>
          <ul>{preview.skipped.map((x) => <li key={x.employee_id}>Employee #{x.employee_id}: {x.reason}</li>)}</ul></details>}
      </>}
      {errs.top && <Banner kind="error">{errs.top}</Banner>}
    </div>
  </Modal>;
}
