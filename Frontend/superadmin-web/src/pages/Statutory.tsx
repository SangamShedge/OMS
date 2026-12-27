import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CircleAlert, Landmark, Layers, Pencil, Percent, Plus } from 'lucide-react';
import { fmtDate, fmtMoney, fmtNum } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Empty, Field, Loading, Modal, PageHead, Pager, Spinner, Switch, Tabs, usePaged } from '../components/ui';
import { CALC_BASES, COMPONENTS, FREQUENCIES, GENDERS, SLAB_TYPES, labelOf } from '../config/labels';
import * as api from '../services/api';
import { checkAll, rules as R } from '../core/validate';
import type { Organization, RateConfig, Slab, State } from '../services/models';

type Tab = 'rates' | 'slabs';

export default function Statutory() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'rates';
  const orgs = useLoad(api.orgList);
  const states = useLoad(() => api.stateList());
  return (
    <>
      <PageHead icon={<Landmark />} title="Statutory Rates" sub="PF, ESI, PT, LWF and TDS used by payroll" />
      <Tabs value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} items={[
        { id: 'rates', label: 'Rate Configs', icon: <Percent /> },
        { id: 'slabs', label: 'Slabs', icon: <Layers /> },
      ]} />
      {tab === 'rates' ? <Rates orgs={orgs.data ?? []} /> : <Slabs states={states.data ?? []} initialType={params.get('type') || 'PT'} />}
    </>
  );
}

const active = (from: string, to: string | null) => {
  const today = new Date().toISOString().slice(0, 10);
  if (from > today) return { label: 'Upcoming', tone: 'blue' as const };
  if (to && to < today) return { label: 'Ended', tone: 'grey' as const };
  return { label: 'Current', tone: 'green' as const };
};

// ---------------------------------------------------------------- rate configs
function Rates({ orgs }: { orgs: Organization[] }) {
  const [component, setComponent] = useState('');
  const [scope, setScope] = useState<string>('platform');
  const filters = useMemo(() => {
    const f: { component_code?: string; organization_id?: number; include_federal?: boolean } = {};
    if (component) f.component_code = component;
    if (scope === 'overrides') f.include_federal = false;
    else if (scope !== 'platform' && scope !== 'all') f.organization_id = Number(scope);
    return f;
  }, [component, scope]);
  const rates = useLoad(() => api.rateList(filters), [filters]);
  const [edit, setEdit] = useState<RateConfig | 'new' | null>(null);
  const rows = (rates.data ?? []).filter((r) => (scope === 'platform' ? r.organization == null : true));
  const pr = usePaged(rows, 20);
  const orgName = (id: number | null) => (id == null ? null : orgs.find((o) => o.id === id)?.organization_name ?? `#${id}`);

  return (
    <Card body={false}>
      <div className="toolbar">
        <select className="select" value={component} onChange={(e) => setComponent(e.target.value)}>
          <option value="">All Components</option>
          {COMPONENTS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <select className="select" value={scope} onChange={(e) => setScope(e.target.value)}>
          <option value="platform">Platform Defaults</option>
          <option value="overrides">All Organization Overrides</option>
          <option value="all">Everything</option>
          {orgs.map((o) => <option key={o.id} value={o.id}>{o.organization_name}</option>)}
        </select>
        <span className="grow" />
        <button className="btn primary" onClick={() => setEdit('new')}><Plus />New Rate</button>
      </div>
      {rates.loading && !rates.data ? <Loading /> : rates.error ? <div className="card-body"><div className="alert bad">{rates.error}</div></div> : rows.length === 0 ? (
        <Empty icon={<Percent />} title="No Rates" />
      ) : (
        <><div className="table-wrap">
          <table className="table">
            <thead><tr><th>Component</th><th className="num">Rate</th><th className="num">Wage Ceiling</th><th>Calculated On</th><th>Effective</th><th>Applies To</th><th /></tr></thead>
            <tbody>
              {pr.slice.map((r) => {
                const a = active(r.effective_from, r.effective_to);
                return (
                  <tr key={r.id}>
                    <td><div className="cell-main">{labelOf(COMPONENTS, r.component_code)}</div>{r.notification_reference && <div className="cell-sub">{r.notification_reference}</div>}</td>
                    <td className="num"><b>{fmtNum(r.rate_percentage)}%</b></td>
                    <td className="num">{r.wage_ceiling ? fmtMoney(r.wage_ceiling) : '–'}</td>
                    <td>{labelOf(CALC_BASES, r.calculation_base)}</td>
                    <td className="nowrap"><Badge tone={a.tone}>{a.label}</Badge> <span className="cell-sub">{fmtDate(r.effective_from)} – {r.effective_to ? fmtDate(r.effective_to) : 'Open'}</span></td>
                    <td>{orgName(r.organization) ?? <Badge tone="violet">Platform</Badge>}</td>
                    <td className="act"><button className="icon-btn" title="Edit" onClick={() => setEdit(r)}><Pencil /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div><Pager {...pr} noun="rates" /></>
      )}
      <RateForm open={edit !== null} rate={edit === 'new' ? null : edit} orgs={orgs} onClose={() => setEdit(null)} onSaved={() => rates.reload()} />
    </Card>
  );
}

function RateForm({ open, rate, orgs, onClose, onSaved }: { open: boolean; rate: RateConfig | null; orgs: Organization[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const blank = { organization: '', component_code: 'PF_EMPLOYEE', rate_percentage: '', wage_ceiling: '', calculation_base: 'PF_ELIGIBLE', effective_from: '', effective_to: '', notification_reference: '', notes: '' };
  const [f, setF] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadedFor, setLoadedFor] = useState<number | 'new' | null>(null);
  const key = open ? (rate?.id ?? 'new') : null;
  if (key !== loadedFor) {
    setLoadedFor(key);
    if (open) {
      setErrors({}); setMsg('');
      setF(rate ? {
        organization: rate.organization ? String(rate.organization) : '', component_code: rate.component_code, rate_percentage: rate.rate_percentage,
        wage_ceiling: rate.wage_ceiling ?? '', calculation_base: rate.calculation_base, effective_from: rate.effective_from, effective_to: rate.effective_to ?? '',
        notification_reference: rate.notification_reference ?? '', notes: rate.notes ?? '',
      } : blank);
    }
  }
  const set = (k: keyof typeof blank, v: string) => setF((s) => ({ ...s, [k]: v }));
  const e = (k: string) => errors[k]?.[0];
  const save = async () => {
    const bad = checkAll({ component_code: [f.component_code, R.required], rate_percentage: [f.rate_percentage, R.required, R.num(0, 100)], wage_ceiling: [f.wage_ceiling, R.num(0)], effective_from: [f.effective_from, R.required] });
    if (f.effective_to && f.effective_from && f.effective_to < f.effective_from) bad.effective_to = ['Must be on or after Effective From.'];
    if (Object.keys(bad).length) { setErrors(bad); return; }
    setBusy(true); setErrors({}); setMsg('');
    const body: Record<string, unknown> = {
      organization: f.organization ? Number(f.organization) : null, component_code: f.component_code, rate_percentage: f.rate_percentage,
      wage_ceiling: f.wage_ceiling || null, calculation_base: f.calculation_base, effective_from: f.effective_from, effective_to: f.effective_to || null,
      notification_reference: f.notification_reference || null, notes: f.notes || null,
    };
    const r = rate ? await api.rateUpdate(rate.id, body) : await api.rateCreate(body);
    setBusy(false);
    if (!r.ok) { setMsg(r.errors.non_field_errors?.[0] || r.message); setErrors(r.errors); return; }
    toast(true, r.message || 'Saved.');
    onSaved(); onClose();
  };
  return (
    <Modal open={open} onClose={onClose} wide title={rate ? 'Edit Rate' : 'New Rate'} icon={<Percent />}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy} onClick={save}>{busy && <Spinner />}Save</button></>}>
      {msg && <div className="alert bad mb"><CircleAlert />{msg}</div>}
      <div className="form-grid">
        <Field label="Component" required error={e('component_code')}>
          <select className="select" value={f.component_code} onChange={(ev) => set('component_code', ev.target.value)}>
            {COMPONENTS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </Field>
        <Field label="Applies To" error={e('organization')}>
          <select className="select" value={f.organization} onChange={(ev) => set('organization', ev.target.value)}>
            <option value="">Platform Default</option>
            {orgs.map((o) => <option key={o.id} value={o.id}>{o.organization_name}</option>)}
          </select>
        </Field>
        <Field label="Rate" required error={e('rate_percentage')}>
          <div className="input-group"><input className="input" type="number" step="0.0001" min={0} value={f.rate_percentage} onChange={(ev) => set('rate_percentage', ev.target.value)} /><span className="addon">%</span></div>
        </Field>
        <Field label="Wage Ceiling" error={e('wage_ceiling')}>
          <div className="input-group"><input className="input" type="number" step="0.01" min={0} placeholder="No Ceiling" value={f.wage_ceiling} onChange={(ev) => set('wage_ceiling', ev.target.value)} /><span className="addon">₹</span></div>
        </Field>
        <Field label="Calculated On" required error={e('calculation_base')}>
          <select className="select" value={f.calculation_base} onChange={(ev) => set('calculation_base', ev.target.value)}>
            {CALC_BASES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </Field>
        <Field label="Notification Reference" error={e('notification_reference')}>
          <input className="input" value={f.notification_reference} onChange={(ev) => set('notification_reference', ev.target.value)} />
        </Field>
        <Field label="Effective From" required error={e('effective_from')}><input className="input" type="date" value={f.effective_from} onChange={(ev) => set('effective_from', ev.target.value)} /></Field>
        <Field label="Effective To" error={e('effective_to')} hint="Empty means open-ended."><input className="input" type="date" value={f.effective_to} onChange={(ev) => set('effective_to', ev.target.value)} /></Field>
        <Field label="Notes" full error={e('notes')}><textarea className="textarea" rows={2} value={f.notes} onChange={(ev) => set('notes', ev.target.value)} /></Field>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- slabs
function Slabs({ states, initialType }: { states: State[]; initialType: string }) {
  const [type, setType] = useState(SLAB_TYPES.some((t) => t.id === initialType) ? initialType : 'PT');
  const [stateId, setStateId] = useState<number | 0>(0);
  const meta = SLAB_TYPES.find((t) => t.id === type)!;
  const slabs = useLoad(() => api.slabList({ slab_type: type, ...(meta.stateWise && stateId ? { state_id: stateId } : {}) }), [type, stateId]);
  const ps = usePaged(slabs.data ?? [], 20);
  const [edit, setEdit] = useState<Slab | 'new' | null>(null);

  return (
    <Card body={false}>
      <div className="toolbar">
        <div className="chips">
          {SLAB_TYPES.map((t) => <button key={t.id} className={`chip ${type === t.id ? 'on' : ''}`} onClick={() => setType(t.id)}>{t.label}</button>)}
        </div>
        {meta.stateWise && (
          <select className="select" value={stateId} onChange={(e) => setStateId(Number(e.target.value))}>
            <option value={0}>All States</option>
            {states.map((s) => <option key={s.id} value={s.id}>{s.state_name}</option>)}
          </select>
        )}
        <span className="grow" />
        <button className="btn primary" onClick={() => setEdit('new')}><Plus />New Slab</button>
      </div>
      {slabs.loading && !slabs.data ? <Loading /> : slabs.error ? <div className="card-body"><div className="alert bad">{slabs.error}</div></div> : !slabs.data?.length ? (
        <Empty icon={<Layers />} title="No Slabs" />
      ) : (
        <><div className="table-wrap">
          <table className="table">
            <thead><tr>{meta.stateWise && <th>State</th>}{type === 'PT' && <th>Applies To</th>}<th className="num">Income From</th><th className="num">Income To</th><th className="num">{type.startsWith('TDS') ? 'Tax Rate' : 'Amount'}</th><th>Frequency</th><th>Effective</th><th /></tr></thead>
            <tbody>
              {ps.slice.map((s) => {
                const a = active(s.effective_from, s.effective_to);
                return (
                  <tr key={s.id}>
                    {meta.stateWise && <td>{s.state_name || <span className="muted">All</span>}</td>}
                    {type === 'PT' && <td>{s.gender ? <Badge tone={s.gender === 'FEMALE' ? 'violet' : 'blue'}>{labelOf(GENDERS, s.gender)}</Badge> : <span className="muted">Everyone</span>}</td>}
                    <td className="num">{fmtMoney(s.income_from)}</td>
                    <td className="num">{s.income_to ? fmtMoney(s.income_to) : <span className="muted">And Above</span>}</td>
                    <td className="num">
                      <b>{s.rate_percentage != null ? `${fmtNum(s.rate_percentage)}%` : fmtMoney(s.fixed_amount)}</b>
                      {s.is_february_override && <div className="cell-sub">Feb +{fmtMoney(s.additional_amount)}</div>}
                    </td>
                    <td>{labelOf(FREQUENCIES, s.frequency)}</td>
                    <td className="nowrap"><Badge tone={a.tone}>{a.label}</Badge> <span className="cell-sub">{fmtDate(s.effective_from)} – {s.effective_to ? fmtDate(s.effective_to) : 'Open'}</span></td>
                    <td className="act"><button className="icon-btn" title="Edit" onClick={() => setEdit(s)}><Pencil /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div><Pager {...ps} noun="slabs" /></>
      )}
      <SlabForm open={edit !== null} slab={edit === 'new' ? null : edit} type={type} states={states} defaultState={stateId || null}
        onClose={() => setEdit(null)} onSaved={() => slabs.reload()} />
    </Card>
  );
}

function SlabForm({ open, slab, type, states, defaultState, onClose, onSaved }: {
  open: boolean; slab: Slab | null; type: string; states: State[]; defaultState: number | null; onClose: () => void; onSaved: () => void;
}) {
  const toast = useToast();
  const blank = { slab_type: type, state: '', income_from: '', income_to: '', mode: 'amount', fixed_amount: '', rate_percentage: '', employer_amount: '', deduct_in_months: '', is_february_override: false, additional_amount: '0', frequency: 'MONTHLY', effective_from: '', effective_to: '', notes: '', gender: '' };
  const [f, setF] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadedFor, setLoadedFor] = useState<number | 'new' | null>(null);
  const key = open ? (slab?.id ?? 'new') : null;
  if (key !== loadedFor) {
    setLoadedFor(key);
    if (open) {
      setErrors({}); setMsg('');
      setF(slab ? {
        slab_type: slab.slab_type, state: slab.state ? String(slab.state) : '', income_from: slab.income_from, income_to: slab.income_to ?? '',
        mode: slab.rate_percentage != null ? 'rate' : 'amount', fixed_amount: slab.fixed_amount ?? '', rate_percentage: slab.rate_percentage ?? '',
        employer_amount: String((slab as unknown as Record<string, unknown>).employer_amount ?? ''),
        deduct_in_months: String((slab as unknown as Record<string, unknown>).deduct_in_months ?? ''),
        is_february_override: slab.is_february_override, additional_amount: slab.additional_amount ?? '0', frequency: slab.frequency,
        effective_from: slab.effective_from, effective_to: slab.effective_to ?? '', notes: slab.notes ?? '', gender: slab.gender ?? '',
      } : { ...blank, slab_type: type, state: defaultState ? String(defaultState) : '', mode: type.startsWith('TDS') ? 'rate' : 'amount', frequency: type.startsWith('TDS') ? 'ANNUAL' : 'MONTHLY' });
    }
  }
  const set = (k: keyof typeof blank, v: string | boolean) => setF((s) => ({ ...s, [k]: v }));
  const e = (k: string) => errors[k]?.[0];
  const meta = SLAB_TYPES.find((t) => t.id === f.slab_type);
  const save = async () => {
    const bad = checkAll({
      income_from: [f.income_from, R.required, R.num(0)], income_to: [f.income_to, R.num(0)], effective_from: [f.effective_from, R.required],
      ...(f.mode === 'amount' ? { fixed_amount: [f.fixed_amount, R.required, R.num(0)] } : { rate_percentage: [f.rate_percentage, R.required, R.num(0, 100)] }),
      ...(f.slab_type === 'LWF' ? { employer_amount: [f.employer_amount, R.num(0)] } : {}),
      ...(f.is_february_override ? { additional_amount: [f.additional_amount, R.num(0)] } : {}),
      ...(meta?.stateWise && f.slab_type === 'PT' ? { state: [f.state, R.required] } : {}),
    } as Record<string, [unknown, ...((v: string) => string)[]]>);
    if (f.income_to && f.income_from && Number(f.income_to) < Number(f.income_from)) bad.income_to = ['Must be at least Income From.'];
    if (f.deduct_in_months.trim() && !/^(1[0-2]|[1-9])(\s*,\s*(1[0-2]|[1-9]))*$/.test(f.deduct_in_months.trim())) bad.deduct_in_months = ['Month numbers 1 to 12, comma-separated (e.g. 6,12).'];
    if (f.effective_to && f.effective_from && f.effective_to < f.effective_from) bad.effective_to = ['Must be on or after Effective From.'];
    if (Object.keys(bad).length) { setErrors(bad); return; }
    setBusy(true); setErrors({}); setMsg('');
    const body: Record<string, unknown> = {
      slab_type: f.slab_type, state: meta?.stateWise && f.state ? Number(f.state) : null, income_from: f.income_from, income_to: f.income_to || null,
      fixed_amount: f.mode === 'amount' ? f.fixed_amount || null : null, rate_percentage: f.mode === 'rate' ? f.rate_percentage || null : null,
      is_february_override: f.is_february_override, additional_amount: f.is_february_override ? f.additional_amount || '0' : '0',
      frequency: f.frequency, effective_from: f.effective_from, effective_to: f.effective_to || null, notes: f.notes || null,
      ...(f.slab_type === 'PT' ? { gender: f.gender } : {}),
      ...(f.slab_type === 'LWF' || f.slab_type === 'PT' ? { deduct_in_months: f.deduct_in_months.trim() || null } : {}),
      ...(f.slab_type === 'LWF' ? { employer_amount: f.employer_amount.trim() || null } : {}),
    };
    const r = slab ? await api.slabUpdate(slab.id, body) : await api.slabCreate(body);
    setBusy(false);
    if (!r.ok) { setMsg(r.message); setErrors(r.errors); return; }
    toast(true, r.message || 'Saved.');
    onSaved(); onClose();
  };
  return (
    <Modal open={open} onClose={onClose} wide title={slab ? 'Edit Slab' : 'New Slab'} icon={<Layers />}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy} onClick={save}>{busy && <Spinner />}Save</button></>}>
      {msg && <div className="alert bad mb"><CircleAlert />{msg}</div>}
      <div className="form-grid">
        <Field label="Slab Type" required error={e('slab_type')}>
          <select className="select" value={f.slab_type} onChange={(ev) => set('slab_type', ev.target.value)}>
            {SLAB_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </Field>
        {meta?.stateWise ? (
          <Field label="State" required={f.slab_type === 'PT'} error={e('state')}>
            <select className="select" value={f.state} onChange={(ev) => set('state', ev.target.value)}>
              <option value="">{f.slab_type === 'PT' ? 'Select State' : 'All States'}</option>
              {states.map((s) => <option key={s.id} value={s.id}>{s.state_name}</option>)}
            </select>
          </Field>
        ) : <div />}
        {f.slab_type === 'PT' && (
          <Field label="Applies To" error={e('gender')}>
            <div className="seg">{GENDERS.map((g) => <button type="button" key={g.id} className={f.gender === g.id ? 'on' : ''} onClick={() => set('gender', g.id)}>{g.label}</button>)}</div>
          </Field>
        )}
        {f.slab_type === 'PT' && <div />}
        <Field label="Income From" required error={e('income_from')}>
          <div className="input-group"><input className="input" type="number" min={0} step="0.01" value={f.income_from} onChange={(ev) => set('income_from', ev.target.value)} /><span className="addon">₹</span></div>
        </Field>
        <Field label="Income To" error={e('income_to')} hint="Empty means and above.">
          <div className="input-group"><input className="input" type="number" min={0} step="0.01" value={f.income_to} onChange={(ev) => set('income_to', ev.target.value)} /><span className="addon">₹</span></div>
        </Field>
        <Field label="Charge As">
          <div className="seg">
            <button type="button" className={f.mode === 'amount' ? 'on' : ''} onClick={() => set('mode', 'amount')}>Fixed Amount</button>
            <button type="button" className={f.mode === 'rate' ? 'on' : ''} onClick={() => set('mode', 'rate')}>Percentage</button>
          </div>
        </Field>
        {f.mode === 'amount' ? (
          <Field label="Fixed Amount" required error={e('fixed_amount')}>
            <div className="input-group"><input className="input" type="number" min={0} step="0.01" value={f.fixed_amount} onChange={(ev) => set('fixed_amount', ev.target.value)} /><span className="addon">₹</span></div>
          </Field>
        ) : (
          <Field label="Rate" required error={e('rate_percentage') || e('fixed_amount')}>
            <div className="input-group"><input className="input" type="number" min={0} step="0.0001" value={f.rate_percentage} onChange={(ev) => set('rate_percentage', ev.target.value)} /><span className="addon">%</span></div>
          </Field>
        )}
        <Field label="Frequency" error={e('frequency')}>
          <select className="select" value={f.frequency} onChange={(ev) => set('frequency', ev.target.value)}>
            {FREQUENCIES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </Field>
        {(f.slab_type === 'LWF' || f.slab_type === 'PT') && (
          <Field label="Deduct In Months" error={e('deduct_in_months')} hint="Comma-separated month numbers, e.g. 6,12">
            <input className="input" value={f.deduct_in_months} onChange={(ev) => set('deduct_in_months', ev.target.value)} placeholder="6,12" />
          </Field>
        )}
        {f.slab_type === 'LWF' && (
          <Field label="Employer Amount (LWF)" error={e('employer_amount')}>
            <div className="input-group"><input className="input" type="number" min={0} step="0.01" value={f.employer_amount} onChange={(ev) => set('employer_amount', ev.target.value)} /><span className="addon">₹</span></div>
          </Field>
        )}
        <div className="field">
          <label>February</label>
          <div className="row" style={{ height: 38 }}>
            <Switch checked={f.is_february_override} onChange={(v) => set('is_february_override', v)} label="Extra In February" />
          </div>
        </div>
        {f.is_february_override && (
          <Field label="February Extra Amount" error={e('additional_amount')}>
            <div className="input-group"><input className="input" type="number" min={0} step="0.01" value={f.additional_amount} onChange={(ev) => set('additional_amount', ev.target.value)} /><span className="addon">₹</span></div>
          </Field>
        )}
        <Field label="Effective From" required error={e('effective_from')}><input className="input" type="date" value={f.effective_from} onChange={(ev) => set('effective_from', ev.target.value)} /></Field>
        <Field label="Effective To" error={e('effective_to')}><input className="input" type="date" value={f.effective_to} onChange={(ev) => set('effective_to', ev.target.value)} /></Field>
        <Field label="Notes" full error={e('notes')}><textarea className="textarea" rows={2} value={f.notes} onChange={(ev) => set('notes', ev.target.value)} /></Field>
      </div>
    </Modal>
  );
}
