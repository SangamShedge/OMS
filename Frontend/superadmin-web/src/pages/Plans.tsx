import { useEffect, useState } from 'react';
import { CircleAlert, CreditCard, Pencil, Plus, Power, Settings2 } from 'lucide-react';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Empty, Field, InfoTip, Loading, Modal, PageHead, Seg, Spinner, Switch } from '../components/ui';

const CYCLES = [{ id: 'MONTHLY', label: 'Monthly', per: 'month' }, { id: 'QUARTERLY', label: 'Quarterly', per: 'quarter' }, { id: 'HALF_YEARLY', label: 'Half-Yearly', per: 'half-year' }, { id: 'YEARLY', label: 'Yearly', per: 'year' }] as const;
const per = (cycle?: string | null) => CYCLES.find((c) => c.id === cycle)?.per ?? 'month';
const cycleLabel = (cycle?: string | null) => CYCLES.find((c) => c.id === cycle)?.label ?? 'Monthly';
const fmtMoney = (v: string | number) => Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
import * as api from '../services/api';
import { UnsavedBar, isChanged } from '../core/unsaved';
import { checkAll, rules as R } from '../core/validate';
import type { PlanModule, SubPlan } from '../services/models';

export default function Plans() {
  const [tab, setTab] = useState<'plans' | 'defaults'>('plans');
  return (
    <>
      <PageHead icon={<CreditCard />} title="Plans & Pricing" sub="Subscription plans, included modules, prices and trial rules." />
      <div className="chips mb">
        <button className={`chip ${tab === 'plans' ? 'on' : ''}`} onClick={() => setTab('plans')}>Plans</button>
        <button className={`chip ${tab === 'defaults' ? 'on' : ''}`} onClick={() => setTab('defaults')}>Plan Defaults</button>
      </div>
      {tab === 'plans' ? <PlansTab /> : <DefaultsTab />}
    </>
  );
}

function PlansTab() {
  const toast = useToast();
  const plans = useLoad(api.subPlansList);
  const mods = useLoad(api.subModules);
  const [edit, setEdit] = useState<SubPlan | 'new' | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const toggle = async (p: SubPlan) => {
    setBusyId(p.id);
    const r = await api.subPlansSetActive(p.id, !p.is_active);
    setBusyId(null);
    toast(r.ok, r.message || (r.ok ? 'Updated.' : 'Failed.'));
    if (r.ok) plans.reload();
  };

  const rows = Array.isArray(plans.data) ? plans.data : [];
  const moduleList = Array.isArray(mods.data?.modules) ? mods.data!.modules : [];

  return (
    <Card body={false}>
      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <div className="cell-sub">{rows.length} plan(s)</div>
        <button className="btn primary" onClick={() => setEdit('new')}><Plus />New Plan</button>
      </div>
      {plans.loading && !plans.data ? <Loading /> : plans.error ? <div className="card-body"><div className="alert bad">{plans.error}</div></div> : rows.length === 0 ? (
        <Empty icon={<CreditCard />} title="No Plans Yet" text="Create your first plan or run Platform Setup." />
      ) : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Plan</th><th>Price</th><th>Limits</th><th>Modules</th><th>Companies</th><th>Status</th><th /></tr></thead>
          <tbody>{rows.map((p) => (
            <tr key={p.id}>
              <td><div className="cell-main">{p.name}</div><div className="cell-sub mono">{p.code}</div></td>
              <td className="nowrap">
                <div className="cell-main">{p.base_price != null ? `₹${fmtMoney(p.base_price)}` : '–'} <span className="cell-sub">/ {per(p.billing_cycle)}</span></div>
                {p.price_per_employee != null && Number(p.price_per_employee) > 0 && <div className="cell-sub">+ ₹{fmtMoney(p.price_per_employee)} per employee / {per(p.billing_cycle)}</div>}
                <div className="cell-sub">Billed {cycleLabel(p.billing_cycle).toLowerCase()}</div>
              </td>
              <td className="cell-sub">{p.employee_limit ?? '∞'} employees · {p.storage_quota_mb != null ? `${p.storage_quota_mb} MB` : 'Unlimited'}</td>
              <td className="cell-sub">{Array.isArray(p.modules) ? p.modules.length : 0} modules</td>
              <td className="cell-sub">{p.companies ?? 0}</td>
              <td>{p.is_active ? <Badge tone="green">Active</Badge> : <Badge tone="grey">Inactive</Badge>}</td>
              <td className="act">
                <button className="icon-btn" title="Edit" onClick={() => setEdit(p)}><Pencil /></button>
                <button className="icon-btn" title={p.is_active ? 'Deactivate' : 'Activate'} disabled={busyId === p.id} onClick={() => void toggle(p)}><Power /></button>
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <PlanModal open={edit !== null} plan={edit === 'new' ? null : edit} modules={moduleList} onClose={() => setEdit(null)} onSaved={() => plans.reload()} />
    </Card>
  );
}

function PlanModal({ open, plan, modules, onClose, onSaved }: { open: boolean; plan: SubPlan | null; modules: PlanModule[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [desc, setDesc] = useState('');
  const [basePrice, setBasePrice] = useState('');
  const [perEmp, setPerEmp] = useState('');
  const [cycle, setCycle] = useState('MONTHLY');
  const [empLimit, setEmpLimit] = useState('');
  const [storageMb, setStorageMb] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [pErr, setPErr] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (!open) return;
    setPErr({});
    setName(plan?.name ?? '');
    setCode(plan?.code ?? '');
    setDesc(plan?.description ?? '');
    setBasePrice(plan?.base_price != null ? String(plan.base_price) : '');
    setPerEmp(plan?.price_per_employee != null ? String(plan.price_per_employee) : '');
    setCycle(plan?.billing_cycle || 'MONTHLY');
    setEmpLimit(plan?.employee_limit != null ? String(plan.employee_limit) : '');
    setStorageMb(plan?.storage_quota_mb != null ? String(plan.storage_quota_mb) : '');
    setIsPublic(plan?.is_public ?? true);
    const existing = Array.isArray(plan?.modules)
      ? plan!.modules.map((m) => (typeof m === 'string' ? m : m.code))
      : [];
    setPicked(existing);
    setMsg('');
  }, [open, plan]);

  const toggleMod = (c: string) => setPicked((l) => (l.includes(c) ? l.filter((x) => x !== c) : [...l, c]));

  const save = async () => {
    const bad = checkAll({
      name: [name, R.required, R.maxLen(60)], code: [code, R.required, R.planCode],
      base_price: [basePrice, R.num(0, 10000000)], price_per_employee: [perEmp, R.num(0, 1000000)],
      employee_limit: [empLimit, R.num(1, 1000000, true)], storage_quota_mb: [storageMb, R.num(1, 100000000, true)],
    });
    if (Object.keys(bad).length) { setPErr(bad); setMsg('Please fix the highlighted fields.'); return; }
    setPErr({});
    setBusy(true); setMsg('');
    const body: Record<string, unknown> = {
      ...(plan ? { plan_id: plan.id } : {}),
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: desc.trim(),
      modules: picked,
      billing_cycle: cycle,
      is_public: isPublic,
      ...(basePrice !== '' ? { base_price: basePrice } : {}),
      ...(perEmp !== '' ? { price_per_employee: perEmp } : {}),
      employee_limit: empLimit.trim() === '' ? 'UNLIMITED' : Number(empLimit),
      storage_quota_mb: storageMb.trim() === '' ? 'UNLIMITED' : Number(storageMb),
    };
    const r = await api.subPlansSave(body);
    setBusy(false);
    if (!r.ok) { setMsg(r.message || 'Could not save plan.'); return; }
    toast(true, r.message || 'Plan saved.');
    onSaved(); onClose();
  };

  return (
    <Modal open={open} onClose={onClose} wide title={plan ? 'Edit Plan' : 'New Plan'} icon={<CreditCard />}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy} onClick={save}>{busy && <Spinner />}Save Plan</button></>}>
      <div className="stack" style={{ gap: 14 }}>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        <div className="form-grid">
          <Field label="Name" required error={pErr.name?.[0]}><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Code" required error={pErr.code?.[0]}><input className="input mono" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} /></Field>
          <Field label="Billing Cycle" full>
            <Seg value={cycle} onChange={setCycle} items={CYCLES.map((c) => ({ id: c.id as string, label: c.label }))} />
          </Field>
          <Field error={pErr.base_price?.[0]} label={<>Base Price (₹ per {per(cycle)}) <InfoTip>A fixed amount charged once every {per(cycle)}, whatever the number of employees.</InfoTip></>}>
            <input className="input" type="number" min={0} value={basePrice} onChange={(e) => setBasePrice(e.target.value)} />
          </Field>
          <Field error={pErr.price_per_employee?.[0]} label={<>Per Employee (₹ per {per(cycle)}) <InfoTip>Multiplied by the company's active employees (at least 1) and charged every {per(cycle)}.</InfoTip></>}>
            <input className="input" type="number" min={0} value={perEmp} onChange={(e) => setPerEmp(e.target.value)} />
          </Field>
          <div className="full price-example">
            <b>Example:</b> a company with 10 active employees pays ₹{fmtMoney(Number(basePrice || 0) + 10 * Number(perEmp || 0))} per {per(cycle)}
            <span className="cell-sub"> (₹{fmtMoney(basePrice || 0)} base + 10 × ₹{fmtMoney(perEmp || 0)})</span>
          </div>
          <Field label="Employee Limit" hint="Leave empty for unlimited" error={pErr.employee_limit?.[0]}><input className="input" type="number" value={empLimit} onChange={(e) => setEmpLimit(e.target.value)} /></Field>
          <Field label="Storage Quota (MB)" hint="Leave empty for unlimited" error={pErr.storage_quota_mb?.[0]}><input className="input" type="number" value={storageMb} onChange={(e) => setStorageMb(e.target.value)} /></Field>
          <div className="full"><Switch checked={isPublic} onChange={setIsPublic} label="Show in plan comparison for companies" /></div>
          <div className="full"><Field label="Description"><textarea className="textarea" rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} /></Field></div>
        </div>
        <div>
          <div className="section-title mb">Included Modules ({picked.length})</div>
          <div className="chips">
            {modules.map((m) => {
              const avail = (m as unknown as { available?: boolean }).available !== false;
              return (
                <button
                  key={m.code}
                  type="button"
                  className={`chip ${picked.includes(m.code) ? 'on' : ''}`}
                  style={!avail ? { opacity: 0.45 } : undefined}
                  title={!avail ? 'Switched off for the platform' : undefined}
                  onClick={() => toggleMod(m.code)}
                >
                  {m.label || m.code}{!avail ? ' (off)' : ''}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function DefaultsTab() {
  const toast = useToast();
  const plans = useLoad(api.subPlansList);
  const s = useLoad(() => api.subSettings({}));
  const [planId, setPlanId] = useState('');
  const [trialOn, setTrialOn] = useState(true);
  const [trialDays, setTrialDays] = useState('14');
  const [graceDays, setGraceDays] = useState('7');
  const [reminderDays, setReminderDays] = useState('3');
  const [signupMode, setSignupMode] = useState('CLOSED');
  const [retentionDays, setRetentionDays] = useState('90');
  const [delWarnDays, setDelWarnDays] = useState('30,7');
  const [exportExpDays, setExportExpDays] = useState('7');
  const [disabledMods, setDisabledMods] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const snap = (d: Record<string, any>) => ({
    planId: d.default_plan?.id ? String(d.default_plan.id) : '', trialOn: Boolean(d.new_company_trial ?? true),
    trialDays: String(d.trial_days ?? 14), graceDays: String(d.grace_days ?? 7), reminderDays: String(d.trial_reminder_days ?? 3),
    signupMode: String(d.signup_mode ?? (d.public_signup_enabled ? 'OPEN' : 'CLOSED')), retentionDays: String(d.data_retention_days ?? 90),
    delWarnDays: String(d.deletion_warning_days ?? '30,7'), exportExpDays: String(d.export_expiry_days ?? 7),
    disabledMods: (Array.isArray(d.modules) ? d.modules.filter((m: { available?: boolean }) => m.available === false).map((m: { code: string }) => m.code)
      : Array.isArray(d.disabled_modules) ? d.disabled_modules : []).slice().sort() as string[],
  });
  const current = { planId, trialOn, trialDays, graceDays, reminderDays, signupMode, retentionDays, delWarnDays, exportExpDays, disabledMods: disabledMods.slice().sort() };
  const dirty = !!s.data && isChanged(current, snap(s.data as Record<string, any>));
  const apply = (d: Record<string, any>) => {
    setPlanId(d.default_plan?.id ? String(d.default_plan.id) : '');
    setTrialOn(Boolean(d.new_company_trial ?? true));
    setTrialDays(String(d.trial_days ?? 14));
    setGraceDays(String(d.grace_days ?? 7));
    setReminderDays(String(d.trial_reminder_days ?? 3));
    setSignupMode(String(d.signup_mode ?? (d.public_signup_enabled ? 'OPEN' : 'CLOSED')));
    setRetentionDays(String(d.data_retention_days ?? 90));
    setDelWarnDays(String(d.deletion_warning_days ?? '30,7'));
    setExportExpDays(String(d.export_expiry_days ?? 7));
    if (Array.isArray(d.modules)) {
      setDisabledMods(d.modules.filter((m: { available?: boolean }) => m.available === false).map((m: { code: string }) => m.code));
    } else if (Array.isArray(d.disabled_modules)) {
      setDisabledMods(d.disabled_modules);
    }
  };
  useEffect(() => { if (s.data) apply(s.data as Record<string, any>); }, [s.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    setBusy(true);
    const r = await api.subSettings({
      default_plan_id: planId ? Number(planId) : null,
      new_company_trial: trialOn,
      trial_days: Number(trialDays) || 14,
      grace_days: Number(graceDays) || 0,
      trial_reminder_days: Number(reminderDays) || 0,
      signup_mode: signupMode,
      data_retention_days: Number(retentionDays) || 90,
      deletion_warning_days: delWarnDays.trim() || '30,7',
      export_expiry_days: Number(exportExpDays) || 7,
      disabled_modules: disabledMods,
    });
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Defaults saved.' : 'Failed.'));
    if (r.ok) s.reload();
  };

  if (s.loading && !s.data) return <Loading />;
  const planRows = Array.isArray(plans.data) ? plans.data : [];
  const modRows = Array.isArray((s.data as Record<string, any> | null)?.modules) ? (s.data as Record<string, any>).modules as { code: string; label: string; available: boolean }[] : [];
  const toggleDisabled = (code: string) => setDisabledMods((l) => (l.includes(code) ? l.filter((x) => x !== code) : [...l, code]));
  return (
    <Card title="Default Trial, Sign-up & Data Rules" icon={<Settings2 />}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="form-grid">
          <Field label="Default Trial Plan">
            <select className="select" value={planId} onChange={(e) => setPlanId(e.target.value)}>
              <option value="">None</option>
              {planRows.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="Public Sign-up Mode">
            <select className="select" value={signupMode} onChange={(e) => setSignupMode(e.target.value)}>
              <option value="CLOSED">Closed (no public form)</option>
              <option value="REQUEST">Request (demo / trial lead)</option>
              <option value="OPEN">Open (self-service sign-up)</option>
            </select>
          </Field>
          <Field label="Trial Days"><input className="input" type="number" value={trialDays} onChange={(e) => setTrialDays(e.target.value)} /></Field>
          <Field label="Grace Days (after due date)"><input className="input" type="number" value={graceDays} onChange={(e) => setGraceDays(e.target.value)} /></Field>
          <Field label="Reminder Days (before expiry)"><input className="input" type="number" value={reminderDays} onChange={(e) => setReminderDays(e.target.value)} /></Field>
          <Field label="Data Retention Days (closed companies)"><input className="input" type="number" value={retentionDays} onChange={(e) => setRetentionDays(e.target.value)} /></Field>
          <Field label="Deletion Warning Days"><input className="input" value={delWarnDays} onChange={(e) => setDelWarnDays(e.target.value)} placeholder="30,7" /></Field>
          <Field label="Export Expiry Days"><input className="input" type="number" value={exportExpDays} onChange={(e) => setExportExpDays(e.target.value)} /></Field>
          <div className="full"><Switch checked={trialOn} onChange={setTrialOn} label="Start new companies on trial automatically" /></div>
        </div>
        {modRows.length > 0 && (
          <div>
            <div className="section-title">Modules offered on the platform</div>
            <div className="cell-sub mb">Switched off = hidden for every company, whatever their plan: its menus, its permissions in role lists and its Storage policy all disappear. Switching it on brings them back with nothing lost.</div>
            <div className="chips">
              {modRows.map((m) => {
                const on = !disabledMods.includes(m.code);
                return (
                  <button key={m.code} type="button" className={`chip ${on ? 'on' : ''}`} onClick={() => toggleDisabled(m.code)}>
                    {m.label}{!on ? ' (off)' : ''}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <div><button className="btn primary" disabled={busy} onClick={save}>{busy && <Spinner />}Save Defaults</button></div>
        <UnsavedBar dirty={dirty} busy={busy} onSave={() => void save()} onDiscard={() => s.data && apply(s.data as Record<string, any>)} />
      </div>
    </Card>
  );
}
