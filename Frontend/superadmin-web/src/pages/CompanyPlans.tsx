import { useEffect, useState } from 'react';
import { Building2, CircleAlert, HardDrive, Plus, Search, Trash2 } from 'lucide-react';
import { fmtDate } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Empty, Field, Loading, Modal, PageHead, Spinner, Switch, Pager, usePaged } from '../components/ui';
import * as api from '../services/api';
import type { PlanModule, SubCompanyDetail, SubCompanyRow, SubCompanyStorage } from '../services/models';

const STATUSES = ['ALL', 'TRIAL', 'ACTIVE', 'UNPAID', 'PAST_DUE', 'EXPIRED', 'CANCELLED', 'NO_PLAN'] as const;

const OVERRIDE_KINDS = [
  { value: 'MODULE_GRANT', label: 'Add a module (grant extra access)' },
  { value: 'MODULE_REMOVE', label: 'Remove a module (disable access)' },
  { value: 'EMPLOYEE_LIMIT', label: 'Custom employee limit' },
  { value: 'STORAGE_QUOTA', label: 'Custom storage quota (MB)' },
  { value: 'PRICE', label: 'Custom price (hidden from company)' },
] as const;

export default function CompanyPlans() {
  const [tab, setTab] = useState<'all' | 'no-plan'>('all');
  const [status, setStatus] = useState('ALL');
  const [planId, setPlanId] = useState('');
  const [search, setSearch] = useState('');
  const [trialDays, setTrialDays] = useState('');
  const plans = useLoad(api.subPlansList);
  const mods = useLoad(api.subModules);
  const list = useLoad(
    () => api.subCompaniesList({
      ...(status !== 'ALL' ? { status } : {}),
      ...(planId ? { plan_id: Number(planId) } : {}),
      ...(search.trim() ? { search: search.trim() } : {}),
      ...(trialDays ? { trial_ending_days: Number(trialDays) } : {}),
    }),
    [status, planId, search, trialDays],
  );
  const [openOrg, setOpenOrg] = useState<{ id: number; name: string } | null>(null);
  const rows = Array.isArray(list.data) ? list.data : [];
  const pr = usePaged(rows, 20);
  const planRows = Array.isArray(plans.data) ? plans.data : [];
  const moduleList = Array.isArray(mods.data?.modules) ? mods.data!.modules : [];

  return (
    <>
      <PageHead icon={<Building2 />} title="Company Plans" sub="Assign plans, extend trials, mark paid, and manage overrides." />
      <div className="chips mb">
        <button className={`chip ${tab === 'all' ? 'on' : ''}`} onClick={() => setTab('all')}>All Companies</button>
        <button className={`chip ${tab === 'no-plan' ? 'on' : ''}`} onClick={() => setTab('no-plan')}>Without a Plan</button>
      </div>
      {tab === 'no-plan' ? (
        <NoPlanTab plans={planRows} onAssigned={() => list.reload()} />
      ) : (
        <Card body={false}>
        <div className="toolbar">
          <div className="input-wrap"><Search /><input className="input" placeholder="Search company" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <select className="select" style={{ width: 'auto' }} value={planId} onChange={(e) => setPlanId(e.target.value)}>
            <option value="">All Plans</option>
            {planRows.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <input className="input" style={{ width: 150 }} type="number" placeholder="Trial ≤ days" value={trialDays} onChange={(e) => setTrialDays(e.target.value)} />
          <div className="chips">
            {STATUSES.map((s) => <button key={s} className={`chip ${status === s ? 'on' : ''}`} onClick={() => setStatus(s)}>{s === 'ALL' ? 'All' : s.replace('_', ' ')}</button>)}
          </div>
        </div>
        {list.loading && !list.data ? <Loading /> : list.error ? <div className="card-body"><div className="alert bad">{list.error}</div></div> : rows.length === 0 ? (
          <Empty icon={<Building2 />} title="No Companies Match" />
        ) : (
          <><div className="table-wrap"><table className="table">
            <thead><tr><th>Company</th><th>Plan</th><th>Status</th><th>Employees</th><th>Storage</th><th>Ends / Renewal</th><th /></tr></thead>
            <tbody>{pr.slice.map((r: SubCompanyRow) => (
              <tr key={r.organization_id}>
                <td><div className="cell-main">{r.organization_name}</div>{r.organization_code && <div className="cell-sub mono">{r.organization_code}</div>}</td>
                <td>{r.plan?.name || <span className="muted">No plan</span>}</td>
                <td>
                  <Badge tone={statusTone(r.status)}>{r.status || 'NO_PLAN'}</Badge>
                  {(r.over_employee_limit || r.over_storage) && <> <Badge tone="red">Over Limit</Badge></>}
                </td>
                <td className="nowrap">{r.employees?.active ?? 0} / {r.employees?.limit ?? '∞'}</td>
                <td className="nowrap">{r.storage_mb ?? 0} MB{r.storage_quota_mb != null ? ` / ${r.storage_quota_mb} MB` : ''}</td>
                <td className="nowrap cell-sub">{r.trial_ends_on ? `Trial ${fmtDate(r.trial_ends_on)}` : r.current_period_end ? fmtDate(r.current_period_end) : '–'}</td>
                <td className="act"><button className="btn sm" onClick={() => setOpenOrg({ id: r.organization_id, name: r.organization_name })}>Manage</button></td>
              </tr>
            ))}</tbody>
          </table></div>
          <Pager {...pr} noun="companies" /></>
        )}
      </Card>
      )}
      <CompanyPlanModal org={openOrg} plans={planRows} modules={moduleList} onClose={() => setOpenOrg(null)} onChanged={() => list.reload()} />
    </>
  );
}

function NoPlanTab({ plans, onAssigned }: { plans: { id: number; name: string }[]; onAssigned: () => void }) {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const list = useLoad(() => api.suNoPlanList(search.trim() ? { search: search.trim() } : {}), [search]);
  const [selected, setSelected] = useState<number[]>([]);
  const [planId, setPlanId] = useState('');
  const [start, setStart] = useState<'TRIAL' | 'ACTIVE' | 'UNPAID'>('TRIAL');
  const [trialDays, setTrialDays] = useState('14');
  const [busy, setBusy] = useState(false);

  const rows = Array.isArray(list.data) ? list.data : [];
  const toggle = (id: number) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const bulkAssign = async () => {
    if (!selected.length || !planId) return;
    setBusy(true);
    const r = await api.suNoPlanAssign({
      organization_ids: selected,
      plan_id: Number(planId),
      start,
      ...(start === 'TRIAL' ? { trial_days: Number(trialDays) || 14 } : {}),
    });
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Plans assigned.' : 'Failed.'));
    if (r.ok) { setSelected([]); list.reload(); onAssigned(); }
  };

  return (
    <Card body={false}>
      <div className="toolbar">
        <div className="input-wrap"><Search /><input className="input" placeholder="Search company" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <select className="select" style={{ width: 'auto' }} value={planId} onChange={(e) => setPlanId(e.target.value)}>
          <option value="">Choose plan…</option>
          {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className="select" style={{ width: 'auto' }} value={start} onChange={(e) => setStart(e.target.value as 'TRIAL' | 'ACTIVE' | 'UNPAID')}>
          <option value="TRIAL">Start Trial</option>
          <option value="ACTIVE">Start Active</option>
          <option value="UNPAID">Start Unpaid</option>
        </select>
        {start === 'TRIAL' && <input className="input" style={{ width: 90 }} type="number" value={trialDays} onChange={(e) => setTrialDays(e.target.value)} placeholder="Days" />}
        <button className="btn primary" disabled={busy || !selected.length || !planId} onClick={() => void bulkAssign()}>
          {busy && <Spinner />}Assign ({selected.length})
        </button>
      </div>
      {list.loading && !list.data ? <Loading /> : rows.length === 0 ? (
        <Empty icon={<Building2 />} title="All Companies Have a Plan" />
      ) : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th /><th >Company</th><th>Code</th></tr></thead>
          <tbody>{rows.map((r: Record<string, any>) => {
            const id = r.organization_id ?? r.id;
            return (
              <tr key={id}>
                <td><input type="checkbox" checked={selected.includes(id)} onChange={() => toggle(id)} /></td>
                <td><b>{r.organization_name || r.name}</b></td>
                <td className="mono cell-sub">{r.organization_code || '–'}</td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
    </Card>
  );
}

function statusTone(s?: string | null) {
  if (s === 'ACTIVE') return 'green';
  if (s === 'TRIAL') return 'blue';
  if (s === 'PAST_DUE') return 'amber';
  if (s === 'EXPIRED' || s === 'CANCELLED') return 'red';
  return 'grey';
}

function CompanyPlanModal({ org, plans, modules, onClose, onChanged }: {
  org: { id: number; name: string } | null;
  plans: { id: number; name: string }[];
  modules: PlanModule[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const orgId = org?.id ?? null;
  const detail = useLoad(() => (orgId ? api.subCompanyDetail(orgId) : Promise.resolve({ ok: true, status: 200, message: '', data: null as SubCompanyDetail | null, errors: {}, raw: {} })), [orgId]);
  const storage = useLoad(() => (orgId ? api.subCompanyStorage(orgId) : Promise.resolve({ ok: true, status: 200, message: '', data: null as SubCompanyStorage | null, errors: {}, raw: {} })), [orgId]);

  const [assignPlan, setAssignPlan] = useState('');
  const [assignPeriodEnd, setAssignPeriodEnd] = useState('');
  const [trialDays, setTrialDays] = useState('7');
  const [newStatus, setNewStatus] = useState('ACTIVE');
  const [statusPeriodEnd, setStatusPeriodEnd] = useState('');

  // Override form — only fields relevant to the selected kind are shown
  const [ovKind, setOvKind] = useState<string>('MODULE_GRANT');
  const [ovModule, setOvModule] = useState('');
  const [ovValue, setOvValue] = useState('');
  const [ovUnlimited, setOvUnlimited] = useState(false);
  const [ovEnds, setOvEnds] = useState('');
  const [ovReason, setOvReason] = useState('');
  const [busy, setBusy] = useState(false);

  // Clear stale inputs when switching override kind
  useEffect(() => {
    setOvModule('');
    setOvValue('');
    setOvUnlimited(false);
  }, [ovKind]);

  // Reset modal form state when opening a different company
  useEffect(() => {
    if (!orgId) return;
    setAssignPlan('');
    setAssignPeriodEnd('');
    setStatusPeriodEnd('');
    setOvKind('MODULE_GRANT');
    setOvModule('');
    setOvValue('');
    setOvUnlimited(false);
    setOvEnds('');
    setOvReason('');
  }, [orgId]);

  const d = detail.data;
  const run = async (fn: () => Promise<{ ok: boolean; message: string }>, after?: () => void) => {
    setBusy(true);
    const r = await fn();
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Updated.' : 'Failed.'));
    if (r.ok) { after?.(); detail.reload(); storage.reload(); onChanged(); }
  };

  const isModuleKind = ovKind === 'MODULE_GRANT' || ovKind === 'MODULE_REMOVE';
  const isLimitKind = ovKind === 'EMPLOYEE_LIMIT' || ovKind === 'STORAGE_QUOTA';
  const isPriceKind = ovKind === 'PRICE';

  const canAddOverride = (() => {
    if (!ovReason.trim()) return false;
    if (isModuleKind) return !!ovModule;
    if (isLimitKind) return ovUnlimited || (ovValue.trim() !== '' && Number(ovValue) >= 0);
    if (isPriceKind) return ovValue.trim() !== '' && Number(ovValue) >= 0;
    return false;
  })();

  const submitOverride = () => {
    if (!orgId || !canAddOverride) return;
    const payload: { organization_id: number; kind: string; module?: string; value?: string | number; ends_on?: string; reason: string } = {
      organization_id: orgId,
      kind: ovKind,
      reason: ovReason.trim(),
      ...(ovEnds ? { ends_on: ovEnds } : {}),
    };
    if (isModuleKind) payload.module = ovModule;
    if (isLimitKind) payload.value = ovUnlimited ? 'UNLIMITED' : Number(ovValue);
    if (isPriceKind) payload.value = ovValue.trim();

    void run(() => api.subOverrideAdd(payload), () => {
      setOvModule('');
      setOvValue('');
      setOvUnlimited(false);
      setOvEnds('');
      setOvReason('');
    });
  };

  const moduleOptions = d?.modules?.length
    ? d.modules.filter((m) => (ovKind === 'MODULE_GRANT' ? !m.enabled : m.enabled)).map((m) => ({ code: m.code, label: m.label }))
    : modules.map((m) => ({ code: m.code, label: m.label }));

  return (
    <Modal open={!!org} onClose={onClose} wide title={org?.name || 'Company Plan'} icon={<Building2 />}
      footer={<button className="btn" onClick={onClose}>Close</button>}>
      {detail.loading && !d ? <Loading /> : detail.error ? <div className="alert bad"><CircleAlert />{detail.error}</div> : d && orgId && (
        <div className="stack" style={{ gap: 16 }}>
          <dl className="dl">
            <div><dt>Plan</dt><dd>{d.plan?.name || 'No plan'}</dd></div>
            <div><dt>Status</dt><dd><Badge tone={statusTone(d.effective_status || d.status)}>{d.effective_status || d.status || 'NO_PLAN'}</Badge></dd></div>
            <div><dt>Employees</dt><dd>{d.employees?.active ?? 0} / {d.employees?.limit ?? '∞'}</dd></div>
            <div><dt>Storage Quota</dt><dd>{d.storage_quota_mb != null ? `${d.storage_quota_mb} MB` : 'Unlimited'}</dd></div>
          </dl>

          <Card title="Assign Plan" icon={<Building2 />}>
            <div className="form-grid">
              <Field label="Plan" required>
                <select className="select" value={assignPlan} onChange={(e) => setAssignPlan(e.target.value)}>
                  <option value="">Choose a plan…</option>
                  {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </Field>
              <Field label="Renewal date (optional)" hint="Leave empty for a full billing cycle from today.">
                <input className="input" type="date" value={assignPeriodEnd} onChange={(e) => setAssignPeriodEnd(e.target.value)} />
              </Field>
            </div>
            <div style={{ marginTop: 10 }}>
              <button className="btn primary" disabled={busy || !assignPlan} onClick={() => void run(() => api.subCompanyAssignPlan({ organization_id: orgId, plan_id: Number(assignPlan), ...(assignPeriodEnd ? { period_end: assignPeriodEnd } : {}) }))}>Assign Plan</button>
            </div>
          </Card>

          <div className="form-grid">
            <Card title="Extend Trial">
              <Field label="Add days" hint="Added from today or the current trial end, whichever is later.">
                <div className="row">
                  <input className="input" type="number" min={1} max={365} style={{ width: 90 }} value={trialDays} onChange={(e) => setTrialDays(e.target.value)} />
                  <button className="btn" disabled={busy || !(Number(trialDays) >= 1)} onClick={() => void run(() => api.subCompanyExtendTrial({ organization_id: orgId, days: Number(trialDays) || 7 }))}>Extend</button>
                </div>
              </Field>
            </Card>
            <Card title="Change Status">
              <div className="stack" style={{ gap: 10 }}>
                <Field label="New status">
                  <select className="select" value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
                    <option value="ACTIVE">Active (mark paid)</option>
                    <option value="UNPAID">Unpaid (waiting for first payment)</option>
                    <option value="PAST_DUE">Past due (grace period)</option>
                    <option value="EXPIRED">Expired (read-only)</option>
                    <option value="CANCELLED">Cancelled (read-only)</option>
                  </select>
                </Field>
                {newStatus === 'ACTIVE' && (
                  <Field label="Paid until (optional)">
                    <input className="input" type="date" value={statusPeriodEnd} onChange={(e) => setStatusPeriodEnd(e.target.value)} />
                  </Field>
                )}
                <div>
                  <button className="btn" disabled={busy} onClick={() => void run(() => api.subCompanySetStatus({ organization_id: orgId, status: newStatus, ...(newStatus === 'ACTIVE' && statusPeriodEnd ? { period_end: statusPeriodEnd } : {}) }))}>Apply Status</button>
                </div>
              </div>
            </Card>
          </div>

          <Card title="Plan Overrides" icon={<Plus />}>
            <div className="stack" style={{ gap: 14 }}>
              {(d.overrides ?? []).length > 0 && (
                <div className="table-wrap"><table className="table">
                  <thead><tr><th>Override</th><th>Details</th><th>Ends</th><th>Reason</th><th /></tr></thead>
                  <tbody>{d.overrides!.map((ov) => (
                    <tr key={ov.id}>
                      <td><Badge tone="blue">{ov.kind_label || ov.kind}</Badge></td>
                      <td className="mono">{ov.module_label || ov.module || String(ov.value ?? '–')}</td>
                      <td className="nowrap cell-sub">{ov.ends_on ? fmtDate(ov.ends_on) : 'No end'}</td>
                      <td className="cell-sub">{ov.reason || '–'}</td>
                      <td className="act">
                        <button className="icon-btn danger" disabled={busy} title="Remove override" onClick={() => void run(() => api.subOverrideRemove({ override_id: ov.id, organization_id: orgId, reason: 'Removed by super admin' }))}><Trash2 /></button>
                      </td>
                    </tr>
                  ))}</tbody>
                </table></div>
              )}

              <div className="form-grid">
                <div className="full">
                  <Field label="What do you want to change?">
                    <select className="select" value={ovKind} onChange={(e) => setOvKind(e.target.value)}>
                      {OVERRIDE_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
                    </select>
                  </Field>
                </div>

                {isModuleKind && (
                  <Field label={ovKind === 'MODULE_GRANT' ? 'Module to add' : 'Module to remove'} required>
                    <select className="select" value={ovModule} onChange={(e) => setOvModule(e.target.value)}>
                      <option value="">Choose a module…</option>
                      {moduleOptions.map((m) => <option key={m.code} value={m.code}>{m.label}</option>)}
                    </select>
                  </Field>
                )}

                {isLimitKind && (
                  <Field label={ovKind === 'EMPLOYEE_LIMIT' ? 'Max active employees' : 'Storage quota (MB)'} required={!ovUnlimited}>
                    <div className="stack" style={{ gap: 8 }}>
                      <Switch checked={ovUnlimited} onChange={(v) => { setOvUnlimited(v); if (v) setOvValue(''); }} label="Unlimited" />
                      {!ovUnlimited && (
                        <input className="input" type="number" min={0} value={ovValue} onChange={(e) => setOvValue(e.target.value)}
                          placeholder={ovKind === 'EMPLOYEE_LIMIT' ? 'e.g. 100' : 'e.g. 5120'} />
                      )}
                    </div>
                  </Field>
                )}

                {isPriceKind && (
                  <Field label="Custom price per billing cycle (₹)" required hint="Never shown to the company.">
                    <input className="input" type="number" min={0} value={ovValue} onChange={(e) => setOvValue(e.target.value)} placeholder="e.g. 4999" />
                  </Field>
                )}

                <Field label="Expires on (optional)" hint="Leave empty to keep it until removed.">
                  <input className="input" type="date" value={ovEnds} onChange={(e) => setOvEnds(e.target.value)} />
                </Field>

                <div className="full">
                  <Field label="Reason" required hint="Saved in the override history.">
                    <input className="input" value={ovReason} onChange={(e) => setOvReason(e.target.value)} placeholder="e.g. Approved 30-day pilot for Payroll module" />
                  </Field>
                </div>
              </div>

              <div>
                <button className="btn primary" disabled={busy || !canAddOverride} onClick={submitOverride}>
                  {busy && <Spinner />}Add Override
                </button>
              </div>
            </div>
          </Card>

          {(storage.data?.by_category?.length ?? 0) > 0 && (
            <Card title="Storage Breakdown" icon={<HardDrive />}>
              <div className="table-wrap"><table className="table">
                <thead><tr><th>Category</th><th>Files</th><th>Size</th></tr></thead>
                <tbody>{storage.data!.by_category!.map((c) => (
                  <tr key={c.category}><td>{c.label || c.category}</td><td>{c.files}</td><td className="nowrap">{c.size || `${c.bytes} B`}</td></tr>
                ))}</tbody>
              </table></div>
            </Card>
          )}
        </div>
      )}
    </Modal>
  );
}
