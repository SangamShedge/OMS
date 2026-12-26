import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { Tabs } from '../../components/Tabs';
import { InfoTip } from '../../components/InfoTip';
import { Guide } from '../../components/Guide';
import { SelectField, TextField, Toggle } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { useAuth } from '../../core/auth';
import { Plus, Trash2 } from 'lucide-react';
import { fieldErrors } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import * as svc from '../../services/payroll';
import * as loc from '../../services/location';
import type { PayslipMode } from '../../models/payroll';
import { setCachedPayslipMode, usePayslipMode } from './usePayslipMode';
import './payroll.css';
import { SaveBar, useUnsaved } from '../../components/SaveBar';

type F = Record<string, string | boolean>;
const NUM = ['cycle_start_day', 'default_pay_day', 'absent_deduction_multiplier', 'half_day_deduction_multiplier', 'unpaid_leave_multiplier', 'overtime_rate_multiplier', 'late_deduction_multiplier', 'standard_work_hours_per_day'];

const LATE_HINT: Record<string, string> = {
  NONE: 'Late minutes are recorded in attendance; pay is not cut.',
  PER_MINUTE: 'Late minutes are cut from the salary at the per-minute pay.',
  COUNT_RULE: 'Example: 3 allowed → the 4th, 8th, 12th late day in a pay period is deducted.',
};
function freeHint(n: string, pen: string) {
  const k = Number(n); const what = pen === 'FULL_DAY' ? 'a full day' : 'a half day';
  if (!Number.isInteger(k) || k < 0) return 'Late days in a pay period before one is deducted.';
  if (k === 0) return `Every late day counts as ${what}.`;
  const nth = (x: number) => `${x}${x % 10 === 1 && x !== 11 ? 'st' : x % 10 === 2 && x !== 12 ? 'nd' : x % 10 === 3 && x !== 13 ? 'rd' : 'th'}`;
  return `Every ${nth(k + 1)} late day in a pay period counts as ${what}.`;
}

function rulesErrors(f: F): FieldErrors {
  const e: FieldErrors = {};
  const n = (k: string) => Number(f[k]);
  if (!Number.isInteger(n('cycle_start_day')) || n('cycle_start_day') < 1 || n('cycle_start_day') > 28) e.cycle_start_day = 'Enter a day from 1 to 28.';
  if (!Number.isInteger(n('default_pay_day')) || n('default_pay_day') < 1 || n('default_pay_day') > 31) e.default_pay_day = 'Enter a day from 1 to 31.';
  ['absent_deduction_multiplier', 'half_day_deduction_multiplier', 'unpaid_leave_multiplier', 'overtime_rate_multiplier', 'late_deduction_multiplier'].forEach((k) => {
    if (String(f[k]).trim() === '' || !(n(k) >= 0)) e[k] = 'Enter 0 or more.';
  });
  if (f.off_day_extra_pay_enabled === true) ['off_day_weekly_off_multiplier', 'off_day_holiday_multiplier'].forEach((k) => {
    if (!(n(k) >= 0.5 && n(k) <= 5)) e[k] = 'Enter a number from 0.5 to 5.';
  });
  if (f.late_penalty_mode === 'COUNT_RULE' && !(Number.isInteger(n('late_free_count')) && n('late_free_count') >= 0 && n('late_free_count') <= 31)) e.late_free_count = 'Enter 0 to 31 days.';
  if (!(n('standard_work_hours_per_day') > 0)) e.standard_work_hours_per_day = 'Enter more than 0 hours.';
  return e;
}

/** Payroll → Settings. Two tabs: Pay rules (settings/) and Statutory (statutory-settings/). */
export default function PayrollSettings() {
  const { canAny } = useAuth();
  const acct = canAny(['payroll.finalize', 'settings.manage']);
  const { mode: cachedMode } = usePayslipMode();
  const [payslipMode, setPayslipMode] = useState<PayslipMode | null>(cachedMode);
  useEffect(() => { if (cachedMode && !payslipMode) setPayslipMode(cachedMode); }, [cachedMode, payslipMode]);
  const [tab, setTab] = useState('rules');
  // Both tabs stay mounted once opened, so switching tabs never throws away unsaved changes.
  const [seen, setSeen] = useState<string[]>(['rules']);
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const open = (id: string) => { setTab(id); setSeen((x) => (x.includes(id) ? x : [...x, id])); };
  const mark = (id: string) => (v: boolean) => setDirty((x) => (x[id] === v ? x : { ...x, [id]: v }));
  const label = (id: string, text: string) => (dirty[id] ? `${text} •` : text);
  return (
    <div className="page payroll-page">
      <PageHeader title="Payroll settings" subtitle="Set these once. They decide how every payslip is calculated." />
      <Tabs tabs={[{ id: 'rules', label: label('rules', 'Pay rules') }, { id: 'statutory', label: label('statutory', 'PF, ESI, PT & other deductions') }, ...(acct ? [{ id: 'accounting', label: label('accounting', 'Accounting ledgers') }] : [])]} active={tab} onChange={open} />
      <div style={{ marginTop: 16 }}>
        <div hidden={tab !== 'rules'}><Rules onDirty={mark('rules')} onModeChange={setPayslipMode} /></div>
        {acct && seen.includes('accounting') && <div hidden={tab !== 'accounting'}><Accounting onDirty={mark('accounting')} /></div>}
        {seen.includes('statutory') && <div hidden={tab !== 'statutory'}><Statutory onDirty={mark('statutory')} isSimple={payslipMode === 'SIMPLE'} /></div>}
      </div>
    </div>
  );
}

function Rules({ onDirty, onModeChange }: { onDirty: (dirty: boolean) => void; onModeChange: (mode: PayslipMode) => void }) {
  const { org } = useAuth();
  const toast = useToast();
  const d = useApi(() => svc.settingsGet(), []);
  const [f, setF] = useState<F>({});
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const saved = useUnsaved(f);
  useEffect(() => { onDirty(saved.dirty); }, [saved.dirty, onDirty]);
  useEffect(() => {
    if (!d.data) return;
    const next: F = Object.fromEntries(Object.entries(d.data).map(([k, v]) => [k, typeof v === 'boolean' ? v : String(v ?? '')]));
    setF(next); saved.reset(next);
    setCachedPayslipMode(org?.id, d.data.payslip_mode);
    onModeChange(d.data.payslip_mode);
  }, [d.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: string) => (v: string | boolean) => {
    setF((x) => ({ ...x, [k]: v }));
    if (k === 'payslip_mode' && (v === 'SIMPLE' || v === 'FULL')) onModeChange(v);
  };
  const s = (k: string) => String(f[k] ?? '');

  async function save() {
    const e = rulesErrors(f); setErrs(e);
    if (Object.keys(e).length) { toast.err('Please correct the highlighted fields.'); return; }
    setBusy(true);
    const body: Record<string, unknown> = {};
    Object.entries(f).forEach(([k, v]) => { if (['currency', 'comp_off_enabled', 'updated_at', 'late_deduction_enabled', 'adjust_late_with_overtime'].includes(k)) return; if (k === 'late_free_count') { body[k] = Number(v); return; } body[k] = NUM.includes(k) && k.endsWith('_day') ? Number(v) : v; });
    const r = await svc.settingsSave(body);
    setBusy(false); toast.result(r);
    if (r.ok) {
      if (f.payslip_mode === 'SIMPLE' || f.payslip_mode === 'FULL') {
        setCachedPayslipMode(org?.id, f.payslip_mode);
        onModeChange(f.payslip_mode);
      }
      d.reload();
    } else setErrs(fieldErrors(r));
  }

  return (
    <Async loading={d.loading} error={d.error} hasData={!!d.data} onRetry={d.retry}>
      <div className="stack">
        <Guide title="What these settings do">
          <ul>
            <li><b>Pay cycle</b> decides the start and end of each payroll month. Change it only before your first payroll run.</li>
            <li><b>Salary calculation</b> decides how a day of absence is priced. The defaults suit most companies.</li>
            <li><b>Payslip style</b>: Simple shows one gross amount; Full shows every component and adds PF, ESI, PT and LWF.</li>
          </ul>
        </Guide>
        {f.payroll_enabled === false && <Banner kind="warn">Payroll is switched off for this organization. Runs cannot be generated until you turn it on below.</Banner>}
        <Card>
          <h3>Pay cycle</h3>
          <div className="form-3">
            <TextField label="Cycle starts on day" kind="digits" maxLength={2} value={s('cycle_start_day')} onChange={set('cycle_start_day')} error={errs.cycle_start_day} required
              info="The day of the month a payroll period begins. 1 means 1st to the last day of the month. 26 means 26th to the 25th of next month. Salary assignments must start on this day." />
            <TextField label="Usual pay day" kind="digits" maxLength={2} value={s('default_pay_day')} onChange={set('default_pay_day')} error={errs.default_pay_day} required
              info="The day of the month salary is normally paid. Used as a reference; you still choose the actual date when you record a payment." />
            <TextField label="Currency" value="INR (₹)" onChange={() => undefined} disabled hint="Fixed to Indian rupees." />
          </div>
        </Card>
        <Card>
          <h3>Salary calculation</h3>
          <div className="form-2">
            <SelectField label="Per-day pay is based on" allowEmpty={false} value={s('salary_basis')} onChange={set('salary_basis')} error={errs.salary_basis}
              options={[{ value: 'CALENDAR_DAYS', label: 'Calendar days (every day of the month)' }, { value: 'FIXED_30', label: 'Fixed 30 days' }, { value: 'WORKING_DAYS', label: 'Working days only' }]}
              info={<>How one day's pay is worked out from the monthly salary.<br /><b>Calendar days</b>: salary ÷ days in the month.<br /><b>Fixed 30</b>: salary ÷ 30 always.<br /><b>Working days</b>: salary ÷ scheduled working days (excludes weekly offs and holidays).</>} />
            <SelectField label="If an attendance day is missing" allowEmpty={false} value={s('missing_attendance_action')} onChange={set('missing_attendance_action')} error={errs.missing_attendance_action}
              options={[{ value: 'REVIEW', label: 'Hold it for my review' }, { value: 'ABSENT', label: 'Treat as absent' }, { value: 'SKIP', label: 'Ignore (no deduction)' }]}
              info="What payroll does when a working day has no attendance record at all. Whatever you choose, the payslip is flagged for review so nothing is paid unchecked." />
            <SelectField label="Payslip style" allowEmpty={false} value={s('payslip_mode')} onChange={set('payslip_mode')} error={errs.payslip_mode}
              options={[{ value: 'FULL', label: 'Full (every component, with PF / ESI / PT / LWF)' }, { value: 'SIMPLE', label: 'Simple (one gross amount)' }]}
              info="SIMPLE = gross, loss of pay, overtime and adjustments only; PF / ESI / PT / LWF / VPF are NOT deducted. FULL = every component + PF / ESI / PT / LWF / VPF as set in statutory settings. Income tax (TDS) still works in both styles." />
          </div>
          {f.payslip_mode === 'SIMPLE' && <Banner kind="warn">With the Simple style, PF, ESI, Professional Tax and LWF are not calculated even if they are enabled under the statutory tab.</Banner>}
          <div className="form-3" style={{ marginTop: 12 }}>
            <TextField label="Absent day deducts" kind="decimal" value={s('absent_deduction_multiplier')} onChange={set('absent_deduction_multiplier')} error={errs.absent_deduction_multiplier} required hint="× one day's pay"
              info="1.00 means one full day's pay is cut for each absent day. 0 means absence is not deducted." />
            <TextField label="Half day deducts" kind="decimal" value={s('half_day_deduction_multiplier')} onChange={set('half_day_deduction_multiplier')} error={errs.half_day_deduction_multiplier} required hint="× one day's pay"
              info="0.50 means half a day's pay is cut for each half day." />
            <TextField label="Unpaid leave deducts" kind="decimal" value={s('unpaid_leave_multiplier')} onChange={set('unpaid_leave_multiplier')} error={errs.unpaid_leave_multiplier} required hint="× one day's pay" />
            <TextField label="Normal hours in a day" kind="decimal" value={s('standard_work_hours_per_day')} onChange={set('standard_work_hours_per_day')} error={errs.standard_work_hours_per_day} required
              info="Turns a day's pay into an hourly and per-minute rate. Used for overtime and for late deductions." />
          </div>
        </Card>
        <Card>
          <h3>Overtime</h3>
          <Toggle label="Pay overtime" checked={f.overtime_enabled === true} onChange={set('overtime_enabled')} hint="Overtime hours from attendance are added to the salary."
            info="When off, overtime hours are still recorded in attendance but are not paid." />
          {f.overtime_enabled === true && (
            <div className="form-2" style={{ marginTop: 12 }}>
              <TextField label="Overtime rate" kind="decimal" value={s('overtime_rate_multiplier')} onChange={set('overtime_rate_multiplier')} error={errs.overtime_rate_multiplier} hint="× the normal hourly rate"
                info="1.50 means each overtime hour is paid at one and a half times a normal hour." />
            </div>
          )}
        </Card>
        <Card>
          <h3>Late marks</h3>
          <div className="stack-sm">
            <SelectField label="Late rule" value={s('late_penalty_mode') || 'NONE'} onChange={set('late_penalty_mode')} error={errs.late_penalty_mode}
              options={[
                { value: 'NONE', label: 'Record only (no deduction)' },
                { value: 'PER_MINUTE', label: 'Deduct pay for every late minute' },
                { value: 'COUNT_RULE', label: 'Allow some late days, then count one as a half / full day' },
              ]}
              hint={LATE_HINT[s('late_penalty_mode') || 'NONE']}
              info="Late minutes come from attendance (after the grace time). Only days marked Present count: a day that is already a half day or absent is not charged twice. Attendance records never change." />
            {s('late_penalty_mode') === 'PER_MINUTE' && (
              <>
                <div className="form-2">
                  <TextField label="Late deduction rate" kind="decimal" value={s('late_deduction_multiplier')} onChange={set('late_deduction_multiplier')} error={errs.late_deduction_multiplier} required hint="× the normal per-minute pay"
                    placeholder="e.g. 1.00" info="1.00 cuts exactly the pay of the minutes missed. 2.00 cuts double. 0 cuts nothing." />
                </div>
                <div className="small muted">
                  Example: with a one-day pay of ₹1,000, an {s('standard_work_hours_per_day') || '8'}-hour day and rate {s('late_deduction_multiplier') || '1'}, being 30 minutes late costs about ₹{(((1000 / ((Number(s('standard_work_hours_per_day')) || 8) * 60)) * 30) * (Number(s('late_deduction_multiplier')) || 0)).toFixed(2)}. It never takes net pay below zero.
                </div>
              </>
            )}
            {s('late_penalty_mode') === 'COUNT_RULE' && (
              <>
                <div className="form-2">
                  <TextField label="Late days allowed before a penalty" kind="digits" maxLength={2} value={s('late_free_count')} onChange={set('late_free_count')} error={errs.late_free_count} required
                    placeholder="e.g. 3" hint={freeHint(s('late_free_count'), s('late_penalty'))}
                    info="Counted per pay period, in date order. The count starts again each pay period: left-over late days do not carry over. 0 means every late day counts." />
                  <SelectField label="That late day counts as" value={s('late_penalty') || 'HALF_DAY'} onChange={set('late_penalty')} error={errs.late_penalty}
                    options={[{ value: 'HALF_DAY', label: 'Half day' }, { value: 'FULL_DAY', label: 'Full day (absent)' }]}
                    info="The day is deducted like a half day or an absent day, using the rates in Salary calculation above." />
                </div>
              </>
            )}
            <Toggle label={s('late_penalty_mode') === 'COUNT_RULE' ? 'Overtime cancels a late day' : 'Overtime cancels late minutes'}
              checked={f.overtime_covers_late === true} onChange={set('overtime_covers_late')}
              hint={s('late_penalty_mode') === 'COUNT_RULE' ? 'A late day covered by enough overtime is not counted.' : 'Late minutes are reduced by overtime minutes before any deduction.'}
              info="Works whether overtime pay is on or off. Overtime used to cancel late is not paid as overtime." />
            {errs.overtime_covers_late && <span className="err" role="alert">{errs.overtime_covers_late}</span>}
            {f.overtime_covers_late === true && (
              <div className="form-2">
                <SelectField label="Which overtime counts" value={s('late_ot_basis') || 'PERIOD'} onChange={set('late_ot_basis')} error={errs.late_ot_basis}
                  options={[{ value: 'PERIOD', label: 'Whole pay period' }, { value: 'SAME_DAY', label: 'Same day only' }]}
                  hint={s('late_ot_basis') === 'SAME_DAY' ? "Only that day's overtime can cancel that day's late." : 'All overtime in the pay period is pooled and used on the earliest late days first.'}
                  info="Overtime used to cancel late is not paid as overtime." />
              </div>
            )}
          </div>
        </Card>
        <Card>
          <h3>Attendance adjustments</h3>
          <div className="stack-sm">
            <Toggle label="Offset absent days with weekly-off work" checked={f.weekly_off_work_adjustment_enabled === true}
              onChange={set('weekly_off_work_adjustment_enabled')}
              disabled={f.off_day_extra_pay_enabled === true || f.comp_off_enabled === true}
              hint={f.off_day_extra_pay_enabled === true || f.comp_off_enabled === true ? 'Turn off extra pay / comp-off first.' : 'A weekly off worked as Present credits one day. A Half Day credits 0.5. The credit applies only to days marked Absent.'}
              info="This and the two options below are three ways to treat work on an off day. Offset can only be used on its own: it cannot be on together with extra pay or comp-off." />
            {errs.weekly_off_work_adjustment_enabled && <span className="err" role="alert">{errs.weekly_off_work_adjustment_enabled}</span>}
            <Toggle label="Extra pay for work on weekly offs and holidays" checked={f.off_day_extra_pay_enabled === true}
              onChange={set('off_day_extra_pay_enabled')}
              disabled={f.weekly_off_work_adjustment_enabled === true}
              hint={f.weekly_off_work_adjustment_enabled === true ? 'Turn off "Offset absent days" first.' : 'Pays every day worked on a weekly off or paid holiday, worked out from attendance. No request or approval needed.'}
              info="Appears on the payslip as the line OFF_DAY_PAY (taxable, not part of the PF / ESI wage base). A day with a pending or approved comp-off request is not paid. Can be on together with comp-off." />
            {errs.off_day_extra_pay_enabled && <span className="err" role="alert">{errs.off_day_extra_pay_enabled}</span>}
            {f.off_day_extra_pay_enabled === true && (
              <div className="form-2">
                <TextField label="Weekly off rate" kind="decimal" value={s('off_day_weekly_off_multiplier')} onChange={set('off_day_weekly_off_multiplier')} error={errs.off_day_weekly_off_multiplier} hint="× one day's pay (0.5 to 5)"
                  info="1 = one extra day's pay on top of the salary. 2 = double." />
                <TextField label="Paid holiday rate" kind="decimal" value={s('off_day_holiday_multiplier')} onChange={set('off_day_holiday_multiplier')} error={errs.off_day_holiday_multiplier} hint="× one day's pay (0.5 to 5)"
                  info="Applies to days worked on a paid holiday. An unpaid holiday counts as a normal working day." />
              </div>
            )}
            <div className="small muted">Comp-off (a day off in return) is {f.comp_off_enabled === true ? 'on' : 'off'}. Change it in <Link to="/attendance-settings" className="link">Attendance settings</Link>.</div>
            <p className="small muted">Finalized runs keep their saved calculation. Reopen and regenerate a run to apply the current settings.</p>
          </div>
        </Card>
        <Card>
          <h3>Income tax (TDS)</h3>
          <SelectField label="TDS mode" allowEmpty={false} value={s('tds_mode') || 'MANUAL'} onChange={set('tds_mode')} error={errs.tds_mode}
            options={[{ value: 'MANUAL', label: 'Manual: type TDS on each payslip' }, { value: 'AUTO', label: 'Automatic: worked out every month' }]}
            info="Automatic works out each employee’s yearly tax from salary, regime and approved investment proofs, and spreads it over the months left. A TDS amount typed on a payslip still wins. Windows and declarations are under Income tax." />
          <p className="small muted">Also needs TDS switched on, with TAN, under Statutory settings.</p>
        </Card>
        <Card>
          <h3>Package (CTC)</h3>
          <Toggle label="CTC includes employer PF / ESI" checked={f.ctc_includes_employer_contributions === true} onChange={set('ctc_includes_employer_contributions')}
            hint="Used when you enter a yearly CTC (LPA) for an employee."
            info="On: yearly CTC = gross × 12 + the employer's PF, ESI and similar contributions, so the gross is worked back from it. Off: yearly CTC is simply gross × 12." />
        </Card>
        <Card>
          <Toggle label="Payroll is turned on" checked={f.payroll_enabled === true} onChange={set('payroll_enabled')} />
        </Card>
        <SaveBar dirty={saved.dirty} busy={busy} onSave={() => void save()} onDiscard={() => { if (saved.original) setF(saved.original); setErrs({}); }} />
      </div>
    </Async>
  );
}

function Statutory({ onDirty, isSimple }: { onDirty: (dirty: boolean) => void; isSimple: boolean }) {
  const toast = useToast();
  const d = useApi(() => svc.statutoryGet(), []);
  const states = useApi(() => loc.states(), []);
  const [f, setF] = useState<Record<string, string | boolean>>({});
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const saved = useUnsaved(f);
  useEffect(() => { onDirty(saved.dirty); }, [saved.dirty, onDirty]);
  useEffect(() => {
    if (!d.data) return;
    const next: Record<string, string | boolean> = Object.fromEntries(Object.entries(d.data).filter(([k]) => k !== 'pf_rate_info').filter(([k]) => !k.endsWith('_name') || k.startsWith('pf_org') || k.startsWith('esi_org')).map(([k, v]) => [k, typeof v === 'boolean' ? v : v == null ? '' : String(v)]));
    setF(next); saved.reset(next);
  }, [d.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: string) => (v: string | boolean) => setF((x) => ({ ...x, [k]: v }));
  const s = (k: string) => String(f[k] ?? '');
  const stateOptions = (states.data ?? []).map((x) => ({ value: String(x.id), label: x.state_name }));

  async function save() {
    const e: FieldErrors = {};
    if (f.is_pt_applicable && !s('pt_state')) e.pt_state = 'Choose the state for Professional Tax.';
    if (f.is_lwf_applicable && !s('lwf_state')) e.lwf_state = 'Choose the state for LWF.';
    setErrs(e); if (Object.keys(e).length) { toast.err('Please correct the highlighted fields.'); return; }
    setBusy(true);
    const body: Record<string, unknown> = {};
    Object.entries(f).filter(([k]) => k !== 'pf_rate_info').forEach(([k, v]) => { body[k] = (k === 'pt_state' || k === 'lwf_state') ? (v === '' ? null : Number(v)) : v === '' ? null : v; });
    const r = await svc.statutorySave(body);
    setBusy(false); toast.result(r);
    if (r.ok) d.reload(); else setErrs(fieldErrors(r));
  }

  return (
    <Async loading={d.loading} error={d.error} hasData={!!d.data} onRetry={d.retry}>
      <div className="stack">
        <Guide title="What this page is for">
          Switch on only the deductions your company is registered for. The percentages and slabs themselves are maintained centrally, so you only tell payroll <i>which</i> deductions apply and add your registration details. These deductions appear on payslips only when the payslip style is <b>Full</b>.
        </Guide>
        {isSimple && <Banner kind="warn">PF, ESI, Professional Tax and LWF settings are disabled in <b>Simple</b> payslip mode because they are not calculated. Switch Payslip style to <b>Full</b> under Pay rules to edit them. Income tax (TDS) still works in both modes.</Banner>}
        <Card>
          <Toggle label="Provident Fund (PF)" checked={f.is_pf_applicable === true} onChange={set('is_pf_applicable')} disabled={isSimple} hint="Employee and employer PF contributions."
            info="Deducts the employee's PF share and tracks the employer's share, based on components marked PF-eligible." />
          {f.is_pf_applicable === true && (<>
            <div className="form-3" style={{ marginTop: 12 }}>
              <TextField label="PF establishment code" value={s('pf_establishment_code')} onChange={set('pf_establishment_code')} error={errs.pf_establishment_code} disabled={isSimple} />
              <TextField label="Name on PF records" value={s('pf_org_name')} onChange={set('pf_org_name')} error={errs.pf_org_name} disabled={isSimple} />
              <SelectField label="Contribution type" allowEmpty={false} value={s('pf_contribution_type')} onChange={set('pf_contribution_type')} error={errs.pf_contribution_type} disabled={isSimple}
                options={[{ value: 'STATUTORY', label: 'Statutory (standard rate)' }, { value: 'VPF', label: 'Voluntary PF (VPF)' }, { value: 'COMPANY_SPECIFIC', label: 'Company specific' }]}
                info="Statutory uses the government rate. VPF lets employees contribute more voluntarily (set each employee's Voluntary PF % on their profile). Company specific uses PF rates made just for your company." />
            </div>
            {!isSimple && s('pf_contribution_type') === 'COMPANY_SPECIFIC' && d.data?.pf_rate_info?.company_rate_configs === 0 && <Banner kind="warn">Your company's own PF rates are not set yet, so the standard rates are used. Ask your super admin to set them.</Banner>}
            {!isSimple && s('pf_contribution_type') === 'VPF' && <Banner kind="info">Set each employee's “Voluntary PF %” on the employee's Edit page (Statutory &amp; bank tab). Employees with 0% get no extra deduction.</Banner>}
            {d.data?.pf_rate_info?.note && <div className="hint small muted" style={{ marginTop: 6 }}>Right now: {d.data.pf_rate_info.note}</div>}
          </>)}
        </Card>
        <Card>
          <Toggle label="Employee State Insurance (ESI)" checked={f.is_esi_applicable === true} onChange={set('is_esi_applicable')} disabled={isSimple} hint="Applies to employees below the ESI salary limit."
            info="ESI is calculated only for employees whose gross is within the statutory limit. Others are skipped automatically." />
          {f.is_esi_applicable === true && (
            <div className="form-2" style={{ marginTop: 12 }}>
              <TextField label="ESI employer code" value={s('esi_employer_code')} onChange={set('esi_employer_code')} error={errs.esi_employer_code} disabled={isSimple} />
              <TextField label="Name on ESI records" value={s('esi_org_name')} onChange={set('esi_org_name')} error={errs.esi_org_name} disabled={isSimple} />
            </div>
          )}
        </Card>
        <Card>
          <Toggle label="Professional Tax (PT)" checked={f.is_pt_applicable === true} onChange={set('is_pt_applicable')} disabled={isSimple} hint="A state tax taken from salary."
            info="The amount depends on the state's slabs and the employee's salary. You must choose the state." />
          {f.is_pt_applicable === true && (
            <div className="form-2" style={{ marginTop: 12 }}>
              <SelectField label="PT state" value={s('pt_state')} onChange={set('pt_state')} options={stateOptions} required error={errs.pt_state} disabled={isSimple} />
              <TextField label="PT registration number" value={s('pt_registration_number')} onChange={set('pt_registration_number')} error={errs.pt_registration_number} disabled={isSimple} />
            </div>
          )}
        </Card>
        <Card>
          <Toggle label="Tax deducted at source (TDS)" checked={f.is_tds_applicable === true} onChange={set('is_tds_applicable')} hint="Income tax on salary."
            info="With TDS mode Manual (Rules tab) you enter TDS per employee on the pay run review screen. With Automatic it is worked out from each employee’s income tax declaration." />
          {f.is_tds_applicable === true && (
            <div className="form-3" style={{ marginTop: 12 }}>
              <TextField label="TAN" value={s('tan_number')} onChange={set('tan_number')} uppercase error={errs.tan_number} />
              <TextField label="Deductor name" value={s('tds_deductor_name')} onChange={set('tds_deductor_name')} error={errs.tds_deductor_name} />
              <TextField label="Deductor address" value={s('tds_deductor_address')} onChange={set('tds_deductor_address')} error={errs.tds_deductor_address} />
            </div>
          )}
        </Card>
        <Card>
          <Toggle label="Labour Welfare Fund (LWF)" checked={f.is_lwf_applicable === true} onChange={set('is_lwf_applicable')} disabled={isSimple} hint="Maharashtra: employee ₹25 + employer ₹75, deducted in June and December." />
          {f.is_lwf_applicable === true && (
            <div className="form-2" style={{ marginTop: 12 }}>
              <SelectField label="LWF state" value={s('lwf_state')} onChange={set('lwf_state')} options={stateOptions} required error={errs.lwf_state} disabled={isSimple} />
              <TextField label="LWF registration number" value={s('lwf_registration_number')} onChange={set('lwf_registration_number')} error={errs.lwf_registration_number} disabled={isSimple} />
            </div>
          )}
        </Card>
        <SaveBar dirty={saved.dirty} busy={busy} onSave={() => void save()} onDiscard={() => { if (saved.original) setF(saved.original); setErrs({}); }} />
      </div>
    </Async>
  );
}

/** Batch 49: ledger names used by the accounting export (Payroll -> a run -> Accounting export). */
function Accounting({ onDirty }: { onDirty: (dirty: boolean) => void }) {
  const toast = useToast();
  const d = useApi(() => svc.accountingSettingsGet(), []);
  const [prefix, setPrefix] = useState('');
  const [ledgers, setLedgers] = useState<Record<string, string>>({});
  const [comps, setComps] = useState<{ code: string; ledger: string }[]>([]);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const form = { prefix, ledgers, comps };
  const saved = useUnsaved(d.data ? form : null);
  useEffect(() => { onDirty(saved.dirty); }, [saved.dirty, onDirty]);
  useEffect(() => {
    if (!d.data) return;
    const l = Object.fromEntries(d.data.ledgers.map((x) => [x.head, x.ledger === x.default ? '' : x.ledger]));
    const c = Object.entries(d.data.component_ledgers ?? {}).map(([code, ledger]) => ({ code, ledger }));
    setPrefix(d.data.voucher_prefix ?? ''); setLedgers(l); setComps(c); saved.reset({ prefix: d.data.voucher_prefix ?? '', ledgers: l, comps: c });
  }, [d.data]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    if (!d.data) return;
    const e: FieldErrors = {};
    const codes = comps.map((c) => c.code.trim()).filter(Boolean);
    if (new Set(codes).size !== codes.length) e.component_ledgers = 'Each component can be listed once.';
    comps.forEach((c, i) => { if (c.code.trim() && !c.ledger.trim()) e[`c${i}`] = 'Enter a ledger name, or remove the row.'; });
    setErrs(e); if (Object.keys(e).length) return;
    // empty name = back to default / remove; so send every head, and every code that was there before as empty when removed
    const compBody: Record<string, string> = {};
    Object.keys(d.data.component_ledgers ?? {}).forEach((k) => { compBody[k] = ''; });
    comps.forEach((c) => { if (c.code.trim()) compBody[c.code.trim()] = c.ledger.trim(); });
    setBusy(true);
    const r = await svc.accountingSettingsSave({ voucher_prefix: prefix.trim(), ledgers: Object.fromEntries(Object.entries(ledgers).map(([k, v]) => [k, v.trim()])), component_ledgers: compBody });
    setBusy(false); toast.result(r);
    if (r.ok) d.reload(); else setErrs(fieldErrors(r));
  }
  const known = (d.data?.known_component_codes ?? []).filter((k) => !comps.some((c) => c.code === k));

  return (
    <Async loading={d.loading} error={d.error} hasData={!!d.data} onRetry={d.retry}>
      <div className="stack">
        <Guide title="What these names do">
          <ul>
            <li>They are the ledger names written into the accounting journal of each pay run (Excel, CSV and Tally file).</li>
            <li>Leave a name empty to use the default shown in grey. For Tally, the ledgers must exist there with exactly these names.</li>
          </ul>
        </Guide>
        <Card>
          <h3>Voucher</h3>
          <div className="form-3"><TextField label="Voucher number prefix" value={prefix} onChange={setPrefix} error={errs.voucher_prefix} maxLength={12} hint="Vouchers look like PREFIX/2026-01/12." /></div>
        </Card>
        <Card>
          <h3>Ledgers</h3>
          <div className="form-2" style={{ marginTop: 12 }}>
            {d.data?.ledgers.map((x) => <TextField key={x.head} label={x.label} placeholder={x.default} value={ledgers[x.head] ?? ''} onChange={(v) => setLedgers((p) => ({ ...p, [x.head]: v }))} error={errs[`ledgers.${x.head}`] ?? errs[x.head]} />)}
          </div>
        </Card>
        <Card>
          <h3>Component ledgers <InfoTip>Give a salary component its own ledger, for example Overtime or Staff Loans. Components not listed here go to the general ledger above.</InfoTip></h3>
          {errs.component_ledgers && <span className="err" role="alert">{errs.component_ledgers}</span>}
          <div className="stack-sm" style={{ marginTop: 12 }}>
            {comps.length === 0 && <div className="muted small">No component has its own ledger.</div>}
            {comps.map((c, i) => (
              <div key={i} className="form-2" style={{ alignItems: 'end', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.4fr) auto' }}>
                <TextField label="Component code" value={c.code} onChange={(v) => setComps((p) => p.map((x, j) => (j === i ? { ...x, code: v.toUpperCase() } : x)))} />
                <TextField label="Ledger name" value={c.ledger} onChange={(v) => setComps((p) => p.map((x, j) => (j === i ? { ...x, ledger: v } : x)))} error={errs[`c${i}`]} />
                <button type="button" className="btn btn-sm" aria-label="Remove row" onClick={() => setComps((p) => p.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
              </div>
            ))}
            <div className="row-actions">
              <button type="button" className="btn btn-sm" onClick={() => setComps((p) => [...p, { code: '', ledger: '' }])}><Plus size={14} /> Add component</button>
              {known.slice(0, 8).map((k) => <button key={k} type="button" className="btn btn-sm" onClick={() => setComps((p) => [...p, { code: k, ledger: '' }])}>+ {k}</button>)}
            </div>
          </div>
        </Card>
        <SaveBar dirty={saved.dirty} busy={busy} onSave={() => void save()} onDiscard={() => { if (saved.original) { setPrefix(saved.original.prefix); setLedgers(saved.original.ledgers); setComps(saved.original.comps); } setErrs({}); }} />
      </div>
    </Async>
  );
}
