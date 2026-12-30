import { useEffect, useMemo, useState } from 'react';
import { Eye, Pencil, Plus, Power, RotateCcw, Trash2 } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { Tabs } from '../../components/Tabs';
import { Guide } from '../../components/Guide';
import { ToneBadge, ActiveBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { SelectField, TextField, CheckField, Toggle } from '../../components/Field';
import { InfoTip } from '../../components/InfoTip';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import { fmtInr, num } from '../../core/format';
import { suggestCode } from '../../core/validate';
import type { FieldErrors } from '../../models/common';
import type { SalaryComponent, SalaryComponentDetail, SalaryStructure } from '../../models/payroll';
import { STATUTORY_ROLES } from '../../models/payroll';
import * as svc from '../../services/payroll';
import { DEDUCTION_ROLES, EARNING_ROLES, ROLE_LABEL, calcText, isTemplate } from './payrollLabels';
import { SIMPLE_MODE_HINT, usePayslipMode } from './usePayslipMode';
import './payroll.css';

/** Payroll → Salary structures. Tab 1: structures (templates of a salary). Tab 2: the components they are made of. */
export default function SalaryStructures() {
  const [tab, setTab] = useState('structures');
  const comps = useApi(() => svc.componentList(), []);
  return (
    <div className="page payroll-page">
      <PageHeader title="Salary structures" subtitle="Build the salary template first, then assign it to employees." />
      <Tabs tabs={[{ id: 'structures', label: 'Structures' }, { id: 'components', label: 'Components' }]} active={tab} onChange={setTab} />
      <div style={{ marginTop: 16 }}>
        {tab === 'structures' ? <Structures comps={comps.data ?? []} compsLoading={comps.loading} goComponents={() => setTab('components')} /> : <Components comps={comps} />}
      </div>
    </div>
  );
}

// ================================================================== structures
function Structures({ comps, compsLoading, goComponents }: { comps: SalaryComponent[]; compsLoading: boolean; goComponents: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const { can } = useAuth();
  const canEdit = can('salary.assign') || can('payroll.generate');
  const list = useApi(() => svc.structureList(), []);
  const [show, setShow] = useState('active');
  const [editing, setEditing] = useState<SalaryStructure | 'new' | null>(null);
  const rows = useMemo(() => (list.data ?? []).filter((s) => (show === 'all' ? true : show === 'active' ? s.is_active : !s.is_active)), [list.data, show]);

  async function deactivate(s: SalaryStructure) {
    if (!(await confirm({ title: 'Deactivate structure', message: `Deactivate "${s.name}"? It can no longer be given to employees. Employees who already have it keep it, and a deactivated structure cannot be turned back on.`, confirmText: 'Deactivate', danger: true }))) return;
    const r = await svc.structureDeactivate(s.id); toast.result(r); if (r.ok) list.reload();
  }

  return (
    <div className="stack">
      <Guide title="What is a salary structure?">
        A structure lists what a salary is made of: <b>Basic</b>, <b>HRA</b>, <b>allowances</b> and so on. There are two ways to set it up:
        <ul>
          <li><b>Fixed amounts</b>: type an amount for each component. Every employee on it gets the same package.</li>
          <li><b>Package template</b>: use percentages and mark one earning as <b>Balancing</b> (usually Special Allowance). When you assign it, you enter the employee's CTC or monthly gross and the balancing earning takes whatever is left, so the total always matches.</li>
        </ul>
      </Guide>
      {!compsLoading && comps.length === 0 && <Banner kind="warn">There are no salary components yet. Create components first (for example Basic, HRA), then come back to build a structure. <button className="link" onClick={goComponents}>Go to Components</button></Banner>}
      <Card flush>
        <FilterBar>
          <FilterSelect value={show} onChange={setShow} placeholder="" options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }, { value: 'all', label: 'All' }]} />
          <span style={{ flex: 1 }} />
          {canEdit && <button className="btn btn-primary" onClick={() => setEditing('new')}><Plus size={16} /> Add structure</button>}
        </FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          <DataTable rows={rows} rowKey={(s) => s.id} emptyTitle="No salary structures" emptyHint={canEdit ? 'Add your first structure.' : undefined}
            emptyAction={canEdit ? { label: 'Add structure', onClick: () => setEditing('new') } : undefined}
            columns={[
              { header: 'Structure', render: (s) => <div><b>{s.name}</b><div className="small muted">{s.code}</div></div> },
              { header: 'Made of', render: (s) => <span className="small">{s.components.map((c) => c.component_name).join(', ') || '—'}</span>, hideOnMobile: true },
              { header: 'Type', render: (s) => isTemplate(s) ? <ToneBadge tone="info">Package template</ToneBadge> : <ToneBadge tone="neutral">Fixed amounts</ToneBadge> },
              { header: 'Fixed total / month', render: (s) => isTemplate(s) ? <span className="muted small">Set when assigned</span> : fmtInr(s.total_gross), hideOnMobile: true },
              { header: 'Status', render: (s) => <ActiveBadge active={s.is_active} /> },
            ]}
            actions={canEdit ? [
              { label: 'Edit', icon: <Pencil size={16} />, inline: true, onClick: (s) => { void svc.structureDetail(s.id).then((r) => setEditing(r.ok && r.data ? r.data : s)); } }, // batch 29: open the latest copy
              { label: 'Deactivate', icon: <Power size={16} />, danger: true, hidden: (s) => !s.is_active, onClick: deactivate },
            ] : []} />
        </Async>
      </Card>
      <StructureDialog value={editing} comps={comps} onClose={() => setEditing(null)} onDone={() => { setEditing(null); list.reload(); }} />
    </div>
  );
}

interface Row { key: number; component: string; amount: string; percentage: string; balancing: boolean }
let rowSeq = 0;
const blankRow = (): Row => ({ key: ++rowSeq, component: '', amount: '', percentage: '', balancing: false });

function StructureDialog({ value, comps, onClose, onDone }: { value: SalaryStructure | 'new' | null; comps: SalaryComponent[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { isSimple } = usePayslipMode();
  const open = value !== null;
  const edit = value && value !== 'new' ? value : null;
  const [name, setName] = useState(''); const [customCode, setCustomCode] = useState<string | null>(null); const [desc, setDesc] = useState(''); const [active, setActive] = useState(true);
  const code = customCode ?? suggestCode(name);
  const [rows, setRows] = useState<Row[]>([]);
  const [errs, setErrs] = useState<FieldErrors>({}); const [rowErr, setRowErr] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [seen, setSeen] = useState<unknown>(null);
  const [apply, setApply] = useState({ apply_pf: true, apply_esi: true, apply_pt: true, apply_lwf: true });
  if (value !== seen) {
    setSeen(value);
    setApply({ apply_pf: edit?.apply_pf ?? true, apply_esi: edit?.apply_esi ?? true, apply_pt: edit?.apply_pt ?? true, apply_lwf: edit?.apply_lwf ?? true });
    setErrs({}); setRowErr({});
    setName(edit?.name ?? ''); setCustomCode(edit?.code ?? null); setDesc(edit?.description ?? ''); setActive(edit?.is_active ?? true);
    setRows(edit ? edit.components.map((c) => ({ key: ++rowSeq, component: String(c.salary_component), amount: c.amount ?? '', percentage: c.percentage ?? '', balancing: c.is_balancing })) : [blankRow()]);
  }
  const active_ = comps.filter((c) => c.is_active);
  const byId = (id: string) => comps.find((c) => String(c.id) === id);
  const setRow = (k: number, p: Partial<Row>) => setRows((l) => l.map((r) => (r.key === k ? { ...r, ...p } : r)));
  const setBalancing = (k: number) => setRows((l) => l.map((r) => ({ ...r, balancing: r.key === k ? !r.balancing : false })));

  async function save() {
    const e: FieldErrors = {}; const re: Record<number, string> = {};
    if (!name.trim()) e.name = 'Enter a name.';
    if (!code.trim()) e.code = 'Enter a short code.';
    const used = new Set<string>();
    rows.forEach((r) => {
      const c = byId(r.component);
      if (!c) { re[r.key] = 'Choose a component.'; return; }
      if (used.has(r.component)) re[r.key] = 'This component is already in the list.';
      used.add(r.component);
      if (r.balancing) return;
      if (c.calculation_type === 'FIXED' && (r.amount.trim() === '' || !(num(r.amount) >= 0))) re[r.key] = 'Enter the monthly amount.';
      if (c.calculation_type === 'PERCENTAGE' && (r.percentage.trim() === '' || !(num(r.percentage) >= 0))) re[r.key] = 'Enter the percentage.';
    });
    if (rows.length === 0) e.components = 'Add at least one component.';
    setErrs(e); setRowErr(re);
    if (Object.keys(e).length || Object.keys(re).length) { toast.err('Please correct the highlighted fields.'); return; }
    const body: Record<string, unknown> = {
      name: name.trim(), code: code.trim(), description: desc.trim() || null, ...apply,
      components: rows.map((r) => {
        const c = byId(r.component)!;
        return {
          salary_component: c.id, is_balancing: r.balancing,
          ...(r.balancing ? {} : c.calculation_type === 'FIXED' ? { amount: r.amount } : { percentage: r.percentage }),
        };
      }),
    };
    setBusy(true);
    const r = edit ? await svc.structureUpdate(edit.id, { ...body, is_active: active }) : await svc.structureCreate({ ...body, is_active: active });
    setBusy(false); toast.result(r);
    if (r.ok) onDone(); else setErrs(fieldErrors(r));
  }

  return (
    <Modal guard open={open} title={edit ? 'Edit salary structure' : 'Add salary structure'} onClose={onClose} width={780}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save structure'}</button></>}>
      <div className="stack-sm">
        {edit && <Banner kind="info">Saving replaces the whole component list. Employees already assigned keep using the updated structure for future pay runs; finalized pay runs are never changed.</Banner>}
        <div className="two-col">
          <TextField label="Structure name" value={name} onChange={setName} error={errs.name} required placeholder="e.g. Software Developer" />
          <TextField label="Code" value={code} onChange={setCustomCode} uppercase kind="no-space" maxLength={30} error={errs.code} required placeholder="e.g. JR_DEV" info="A short unique code for this structure." hint={edit ? undefined : 'Suggested from the name. You can edit it.'} />
        </div>
        <TextField label="Description" value={desc} onChange={setDesc} multiline rows={2} error={errs.description} />
        <div>
          <div className="row-between" style={{ marginBottom: 8 }}>
            <b>Components <InfoTip>Pick what the salary is made of. Fixed components take an amount per month; percentage components take a percent of their base (Basic, or the whole gross). Mark one earning as Balancing to let it absorb the rest of the gross.</InfoTip></b>
            <button className="btn btn-sm" onClick={() => setRows((l) => [...l, blankRow()])}><Plus size={14} /> Add component</button>
          </div>
          {errs.components && <div className="err" role="alert">{errs.components}</div>}
          <div className="comp-rows">
            {rows.map((r) => {
              const c = byId(r.component);
              const canBalance = !!c && c.component_type === 'EARNING' && !STATUTORY_ROLES.includes(c.component_role);
              return (
                <div key={r.key} className={`comp-row ${rowErr[r.key] ? 'bad' : ''}`}>
                  <select className="select" aria-label="Component" value={r.component} onChange={(e) => setRow(r.key, { component: e.target.value, amount: '', percentage: '', balancing: false })}>
                    <option value="">Choose component…</option>
                    {active_.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.component_type === 'EARNING' ? 'earning' : 'deduction'})</option>)}
                  </select>
                  {r.balancing ? <span className="muted small grow">Takes the rest of the gross</span>
                    : c?.calculation_type === 'PERCENTAGE'
                      ? <div className="val-wrap"><input className="input" inputMode="decimal" aria-label="Percentage" placeholder="0" value={r.percentage} onChange={(e) => setRow(r.key, { percentage: e.target.value.replace(/[^\d.]/g, '') })} /><span className="unit">% {c.percentage_of_component ? `of ${comps.find((x) => x.id === c.percentage_of_component)?.name ?? 'base'}` : 'of gross'}</span></div>
                      : c ? <div className="val-wrap"><span className="unit">₹</span><input className="input" inputMode="decimal" aria-label="Amount per month" placeholder="0" value={r.amount} onChange={(e) => setRow(r.key, { amount: e.target.value.replace(/[^\d.]/g, '') })} /><span className="unit">/ month</span></div>
                        : <span className="grow" />}
                  {canBalance ? <label className="bal"><input type="checkbox" checked={r.balancing} onChange={() => setBalancing(r.key)} /> Balancing <InfoTip>Only one earning can be Balancing. It receives the monthly gross minus every other earning, so the structure always adds up to the agreed gross.</InfoTip></label> : <span className="bal" />}
                  <button className="icon-btn" aria-label="Remove component" onClick={() => setRows((l) => l.filter((x) => x.key !== r.key))}><Trash2 size={16} /></button>
                  {rowErr[r.key] && <div className="err row-err" role="alert">{rowErr[r.key]}</div>}
                </div>
              );
            })}
          </div>
        </div>
        <div className="edit-box">
          <b>Deductions for people on this structure <InfoTip>Switch a deduction off, for example for an intern stipend. It is then not calculated (nor the employer share), and the UAN, ESI number or work state is not required. Confirm the treatment with your CA.</InfoTip></b>
          {isSimple && <div className="small muted" style={{ marginTop: 4 }}>{SIMPLE_MODE_HINT}</div>}
          <div className="two-col">
            <Toggle label="Apply PF" checked={apply.apply_pf} onChange={(v) => setApply((p) => ({ ...p, apply_pf: v }))} disabled={isSimple} />
            <Toggle label="Apply ESI" checked={apply.apply_esi} onChange={(v) => setApply((p) => ({ ...p, apply_esi: v }))} disabled={isSimple} />
            <Toggle label="Apply professional tax" checked={apply.apply_pt} onChange={(v) => setApply((p) => ({ ...p, apply_pt: v }))} disabled={isSimple} />
            <Toggle label="Apply labour welfare fund" checked={apply.apply_lwf} onChange={(v) => setApply((p) => ({ ...p, apply_lwf: v }))} disabled={isSimple} />
          </div>
        </div>
        {edit && <Toggle label="Structure is active" checked={active} onChange={setActive} />}
      </div>
    </Modal>
  );
}

// ================================================================== components
type CompTarget = 'new' | { id: number; view: boolean } | null;

function Components({ comps }: { comps: ReturnType<typeof useApi<SalaryComponent[]>> }) {
  const { can } = useAuth();
  const toast = useToast(); const confirm = useConfirm();
  const canEdit = can('salary.assign') || can('payroll.generate');
  const [type, setType] = useState(''); const [status, setStatus] = useState('');
  const [target, setTarget] = useState<CompTarget>(null);
  const all = comps.data ?? [];
  const rows = all.filter((c) => (!type || c.component_type === type) && (!status || (status === '1') === c.is_active));
  const own = (c: SalaryComponent) => c.organization != null;

  async function deactivate(c: SalaryComponent) {
    if (!(await confirm({ title: 'Deactivate component', message: `Deactivate "${c.name}"? It cannot be added to new salary structures. Past payslips are not affected.`, confirmText: 'Deactivate', danger: true }))) return;
    const r = await svc.componentDeactivate(c.id); toast.result(r); if (r.ok) comps.reload();
  }
  async function reactivate(c: SalaryComponent) {
    const r = await svc.componentUpdate(c.id, { is_active: true }); toast.result(r); if (r.ok) comps.reload();
  }

  return (
    <div className="stack">
      <Guide title="What is a component?">
        A component is one line of a salary: an <b>earning</b> (Basic, HRA, allowances, bonus) or a <b>deduction</b>. System components are shared by everyone and can only be viewed. You can add your own and edit them. Once a component is used in a salary structure, its code, type and calculation are locked, but its name, description, order and tax, PF and ESI flags can still be changed.
      </Guide>
      <Card flush>
        <FilterBar>
          <FilterSelect value={type} onChange={setType} placeholder="All types" options={[{ value: 'EARNING', label: 'Earnings' }, { value: 'DEDUCTION', label: 'Deductions' }]} />
          <FilterSelect value={status} onChange={setStatus} placeholder="Any status" options={[{ value: '1', label: 'Active' }, { value: '0', label: 'Inactive' }]} />
          <span style={{ flex: 1 }} />
          {canEdit && <button className="btn btn-primary" onClick={() => setTarget('new')}><Plus size={16} /> Add component</button>}
        </FilterBar>
        <Async loading={comps.loading} error={comps.error} hasData={!!comps.data} onRetry={comps.retry}>
          <DataTable rows={rows} rowKey={(c) => c.id} emptyTitle="No components" emptyHint={canEdit ? 'Add components like Basic and HRA.' : undefined}
            emptyAction={canEdit ? { label: 'Add component', onClick: () => setTarget('new') } : undefined}
            columns={[
              { header: 'Component', render: (c) => <div><b>{c.name}</b><div className="small muted">{c.code}</div></div> },
              { header: 'Type', render: (c) => <ToneBadge tone={c.component_type === 'EARNING' ? 'good' : 'bad'}>{c.component_type === 'EARNING' ? 'Earning' : 'Deduction'}</ToneBadge> },
              { header: 'Calculated', render: (c) => calcText(c, all) },
              { header: 'Role', render: (c) => ROLE_LABEL[c.component_role] ?? c.component_role, hideOnMobile: true },
              { header: 'Counts towards', render: (c) => <span className="small">{[c.is_taxable && 'Tax', c.is_pf_eligible && 'PF', c.is_esi_eligible && 'ESI'].filter(Boolean).join(' · ') || '—'}</span>, hideOnMobile: true },
              { header: 'Source', render: (c) => (c.organization == null ? <ToneBadge tone="neutral">System</ToneBadge> : <ToneBadge tone="info">Yours</ToneBadge>), hideOnMobile: true },
              { header: 'Status', render: (c) => <ActiveBadge active={c.is_active} /> },
            ]}
            actions={canEdit ? [
              { label: 'Edit', icon: <Pencil size={16} />, inline: true, hidden: (c) => !own(c), onClick: (c) => setTarget({ id: c.id, view: false }) },
              { label: 'View details', icon: <Eye size={16} />, hidden: (c) => own(c), onClick: (c) => setTarget({ id: c.id, view: true }) },
              { label: 'Reactivate', icon: <RotateCcw size={16} />, hidden: (c) => !own(c) || c.is_active, onClick: reactivate },
              { label: 'Deactivate', icon: <Power size={16} />, danger: true, hidden: (c) => !own(c) || !c.is_active, onClick: deactivate },
            ] : []} />
        </Async>
      </Card>
      <ComponentDialog target={target} all={all} onClose={() => setTarget(null)} onDone={() => { setTarget(null); comps.reload(); }} />
    </div>
  );
}

const blankComp = { name: '', code: '', description: '', type: 'EARNING', calc: 'FIXED', role: 'ALLOWANCE', parent: '', taxable: true, pf: false, esi: false, order: '0' };
type CompForm = typeof blankComp;
const formOf = (c: SalaryComponent): CompForm => ({
  name: c.name, code: c.code, description: c.description ?? '', type: c.component_type, calc: c.calculation_type, role: c.component_role,
  parent: c.percentage_of_component == null ? '' : String(c.percentage_of_component), taxable: c.is_taxable, pf: c.is_pf_eligible, esi: c.is_esi_eligible, order: String(c.display_order ?? 0),
});

/** Add, edit or view one component. Edit reads components/detail/ first so locked fields can be shown as locked. */
function ComponentDialog({ target, all, onClose, onDone }: { target: CompTarget; all: SalaryComponent[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const open = target !== null;
  const isNew = target === 'new';
  const view = !!target && target !== 'new' && target.view;
  const id = target && target !== 'new' ? target.id : null;
  const [f, setF] = useState(blankComp);
  const [orig, setOrig] = useState<CompForm | null>(null);
  const [detail, setDetail] = useState<SalaryComponentDetail | null>(null);
  const [loading, setLoading] = useState(false); const [loadErr, setLoadErr] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [seen, setSeen] = useState<CompTarget>(null);
  if (target !== seen) { setSeen(target); setErrs({}); setDetail(null); setOrig(null); setLoadErr(''); if (isNew || !target) setF(blankComp); }

  useEffect(() => {
    if (id == null) return;
    let live = true; setLoading(true);
    void svc.componentDetail(id).then((r) => {
      if (!live) return; setLoading(false);
      if (r.ok && r.data) { setDetail(r.data); const v = formOf(r.data); setF(v); setOrig(v); } else setLoadErr(r.message || 'Could not load this component.');
    });
    return () => { live = false; };
  }, [id]);

  const set = <K extends keyof CompForm>(k: K) => (v: CompForm[K]) => setF((x) => ({ ...x, [k]: v }));
  const roles = f.type === 'EARNING' ? EARNING_ROLES : DEDUCTION_ROLES;
  const locked = (field: string) => !!detail?.is_locked && detail.locked_fields.includes(field);
  const ro = view; // read-only
  const lockHint = detail?.is_locked ? 'Locked: used in a salary structure.' : undefined;

  async function save() {
    const e: FieldErrors = {};
    if (!f.name.trim()) e.name = 'Enter a name.';
    if (!f.code.trim()) e.code = 'Enter a code.';
    if (f.calc === 'PERCENTAGE' && !f.parent) e.percentage_of_component = 'Choose what the percentage is taken of.';
    setErrs(e); if (Object.keys(e).length) { toast.err('Please correct the highlighted fields.'); return; }
    const full = {
      name: f.name.trim(), code: f.code.trim(), description: f.description.trim() || null, component_type: f.type, calculation_type: f.calc, component_role: f.role,
      percentage_of_component: f.calc === 'PERCENTAGE' ? Number(f.parent) : null,
      is_taxable: f.taxable, is_pf_eligible: f.pf, is_esi_eligible: f.esi, display_order: Number(f.order) || 0,
    };
    setBusy(true);
    let r;
    if (isNew) r = await svc.componentCreate({ ...full, is_active: true });
    else {
      // send only what changed, so locked fields are never sent by accident
      const o = orig ? { ...full, ...(() => { const ov = { name: orig.name.trim(), code: orig.code.trim(), description: orig.description.trim() || null, component_type: orig.type, calculation_type: orig.calc, component_role: orig.role, percentage_of_component: orig.calc === 'PERCENTAGE' ? Number(orig.parent) : null, is_taxable: orig.taxable, is_pf_eligible: orig.pf, is_esi_eligible: orig.esi, display_order: Number(orig.order) || 0 }; return ov; })() } : null;
      const changes: Record<string, unknown> = {};
      if (o) (Object.keys(full) as (keyof typeof full)[]).forEach((k) => { if (JSON.stringify(full[k]) !== JSON.stringify((o as typeof full)[k])) changes[k] = full[k]; });
      if (Object.keys(changes).length === 0) { setBusy(false); toast.err('You have not changed anything.'); return; }
      r = await svc.componentUpdate(id as number, changes);
    }
    setBusy(false); toast.result(r);
    if (r.ok) onDone(); else setErrs(fieldErrors(r));
  }

  const title = isNew ? 'Add salary component' : view ? 'Component details' : 'Edit salary component';
  return (
    <Modal guard open={open} title={title} onClose={onClose} width={640}
      footer={ro ? <button className="btn" onClick={onClose}>Close</button> : <><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy || loading || !!loadErr} onClick={save}>{busy ? 'Saving…' : isNew ? 'Add component' : 'Save changes'}</button></>}>
      {loading ? <div className="muted" style={{ padding: 24 }}>Loading…</div> : loadErr ? <Banner kind="error">{loadErr}</Banner> : (
        <div className="stack-sm">
          {isNew && <Banner kind="warn">After this component is used in a salary structure, its code, type and calculation cannot be changed.</Banner>}
          {view && <Banner>This is a system component. It is shared by all organizations and cannot be changed here.</Banner>}
          {detail?.is_locked && !view && (
            <Banner>
              Used in {detail.used_in_structures.map((x) => x.name).join(', ')}. Code, type, calculation and role are locked. You can still change the name, description, order and the tax, PF and ESI flags.
            </Banner>
          )}
          {detail && detail.percentage_dependents.length > 0 && (
            <div className="small muted">Other components calculated as a percentage of this one: {detail.percentage_dependents.map((x) => x.name).join(', ')}.</div>
          )}
          <div className="two-col">
            <TextField label="Name" value={f.name} onChange={set('name')} error={errs.name} required disabled={ro} placeholder="e.g. Special Allowance" />
            <TextField label="Code" value={f.code} onChange={set('code')} uppercase kind="no-space" error={errs.code} required disabled={ro || locked('code')} hint={locked('code') ? lockHint : undefined} placeholder="e.g. SPL_ALW" info="Short unique code. Letters, numbers and underscore. Used on payslips and reports." />
          </div>
          <div className="three-col">
            <SelectField label="Type" allowEmpty={false} value={f.type} disabled={ro || locked('component_type')} onChange={(v) => setF((x) => ({ ...x, type: v, role: v === 'EARNING' ? 'ALLOWANCE' : 'OTHER' }))} error={errs.component_type} hint={locked('component_type') ? lockHint : undefined}
              options={[{ value: 'EARNING', label: 'Earning (adds to pay)' }, { value: 'DEDUCTION', label: 'Deduction (reduces pay)' }]} />
            <SelectField label="How it is calculated" allowEmpty={false} value={f.calc} disabled={ro || locked('calculation_type')} onChange={set('calc')} error={errs.calculation_type} hint={locked('calculation_type') ? lockHint : undefined}
              options={[{ value: 'FIXED', label: 'Fixed amount' }, { value: 'PERCENTAGE', label: 'Percentage of another' }]}
              info="Fixed: you enter an amount per employee/structure. Percentage: a percent of Basic (or another component) or of gross." />
            <SelectField label="Role" allowEmpty={false} value={f.role} disabled={ro || locked('component_role')} onChange={set('role')} error={errs.component_role} hint={locked('component_role') ? lockHint : undefined}
              options={(roles.includes(f.role) ? roles : [...roles, f.role]).map((r) => ({ value: r, label: ROLE_LABEL[r] ?? r }))}
              info="What kind of pay this is, so payroll treats it correctly. Basic pay drives PF. Use Allowance for most extras and Other when nothing fits." />
          </div>
          {f.calc === 'PERCENTAGE' && (
            <SelectField label="Percentage of" value={f.parent} onChange={set('parent')} required error={errs.percentage_of_component} disabled={ro || locked('percentage_of_component')}
              options={all.filter((c) => c.is_active && c.id !== id).map((c) => ({ value: String(c.id), label: c.name }))} hint={locked('percentage_of_component') ? lockHint : 'The component this percentage is calculated on.'}
              info="Pick Basic for something like HRA = 40% of Basic." />
          )}
          <TextField label="Description" value={f.description} onChange={set('description')} multiline rows={2} error={errs.description} disabled={ro} />
          <div className="checks">
            <CheckField label="Taxable" checked={f.taxable} onChange={set('taxable')} disabled={ro} />
            <CheckField label="Counts for PF" checked={f.pf} onChange={set('pf')} disabled={ro} hint="Included when PF is worked out." />
            <CheckField label="Counts for ESI" checked={f.esi} onChange={set('esi')} disabled={ro} hint="Included when ESI is worked out." />
          </div>
          {!isNew && !view && <Banner kind="info">Changes to tax, PF and ESI flags apply to future payroll runs and the calculator. Finalized payslips keep their saved lines.</Banner>}
          <TextField label="Display order" kind="digits" value={f.order} onChange={set('order')} error={errs.display_order} disabled={ro} hint="Lower numbers appear first on payslips." />
        </div>
      )}
    </Modal>
  );
}
