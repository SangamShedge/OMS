import { useState } from 'react';
import { HandCoins, Landmark, Pencil, Plus } from 'lucide-react';
import { ActiveBadge } from '../../components/Badge';
import { Async, EmptyState } from '../../components/EmptyState';
import { SelectField, TextField, Toggle } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { BackLink, Banner, Card, PageHeader } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { fmtInr } from '../../core/format';
import { explain, fieldErrors } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import type { FieldErrors } from '../../models/common';
import type { LoanPolicy, LoanType } from '../../models/loans';
import * as svc from '../../services/loans';
import './loans.css';

type Draft = { id: number | null; name: string; loan_type: LoanType; description: string; max_amount: string; max_salary_multiple: string;
  max_installments: string; interest_rate: string; min_service_months: string; max_active: string; allow_employee_request: boolean; is_active: boolean };
const NEW = (t: LoanType): Draft => ({ id: null, name: '', loan_type: t, description: '', max_amount: '', max_salary_multiple: t === 'ADVANCE' ? '1' : '',
  max_installments: t === 'ADVANCE' ? '3' : '12', interest_rate: '0', min_service_months: t === 'ADVANCE' ? '3' : '12', max_active: '1', allow_employee_request: true, is_active: true });

/** Loan / advance policies: limits, instalments, interest and who may ask (batch 39). */
export default function LoanPolicies() {
  const list = useApi(() => svc.policies(), []);
  const [draft, setDraft] = useState<Draft | null>(null);
  const edit = (p: LoanPolicy): Draft => ({ id: p.id, name: p.name, loan_type: p.loan_type, description: p.description ?? '', max_amount: p.max_amount ?? '',
    max_salary_multiple: p.max_salary_multiple ?? '', max_installments: String(p.max_installments), interest_rate: p.interest_rate, min_service_months: String(p.min_service_months),
    max_active: String(p.max_active), allow_employee_request: p.allow_employee_request, is_active: p.is_active });

  return <div className="page stack">
    <BackLink to="/payroll/loans">Loans and advances</BackLink>
    <PageHeader title="Loan and advance policies" subtitle="Each policy sets how much people can ask for, over how many months, and at what interest."
      actions={<button className="btn btn-primary" onClick={() => setDraft(NEW('ADVANCE'))}><Plus size={16} /> New policy</button>} />
    <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
      {(list.data ?? []).length === 0 ? <Card><EmptyState title="No policies yet" hint="Start with a salary advance policy, for example up to one month’s salary recovered in 3 months."
        action={{ label: 'New policy', onClick: () => setDraft(NEW('ADVANCE')) }} /></Card>
        : <div className="policy-grid">{(list.data ?? []).map((p) => <Card key={p.id} className={`policy-card ${p.is_active ? '' : 'inactive'}`}>
          <div className="policy-head">
            <span className={`policy-ico ${p.loan_type === 'ADVANCE' ? 'adv' : ''}`}>{p.loan_type === 'ADVANCE' ? <HandCoins size={18} /> : <Landmark size={18} />}</span>
            <div><b>{p.name}</b><span className="small muted">{p.loan_type_label}{p.description ? ` · ${p.description}` : ''}</span></div>
            <ActiveBadge active={p.is_active} />
          </div>
          <div className="policy-facts">
            <div><span>Limit</span>{[p.max_amount && fmtInr(p.max_amount), p.max_salary_multiple && `${p.max_salary_multiple}× monthly gross`].filter(Boolean).join(' or ') || 'No limit'}</div>
            <div><span>Instalments</span>Up to {p.max_installments}</div>
            <div><span>Interest</span>{Number(p.interest_rate) > 0 ? `${p.interest_rate}% a year` : 'None'}</div>
            <div><span>Eligible after</span>{p.min_service_months ? `${p.min_service_months} months` : 'Joining'}</div>
          </div>
          <div className="policy-foot">
            <span className="small muted">{p.allow_employee_request ? 'Employees can ask from the app' : 'HR raises requests only'}{p.open_count ? ` · ${p.open_count} open` : ''}</span>
            <button className="btn btn-sm" onClick={() => setDraft(edit(p))}><Pencil size={14} /> Edit</button>
          </div>
        </Card>)}</div>}
    </Async>
    {draft && <PolicyDialog draft={draft} onClose={() => setDraft(null)} onSaved={() => { setDraft(null); void list.reload(); }} />}
  </div>;
}

function PolicyDialog({ draft, onClose, onSaved }: { draft: Draft; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState(draft);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Draft>(k: K) => (v: Draft[K]) => setF((p) => ({ ...p, [k]: v }));
  const adv = f.loan_type === 'ADVANCE';

  async function save() {
    if (!f.name.trim()) { setErrs({ name: 'Give the policy a name.' }); return; }
    setBusy(true);
    const body = {
      name: f.name.trim(), loan_type: f.loan_type, description: f.description.trim(),
      max_amount: f.max_amount || null, max_salary_multiple: f.max_salary_multiple || null,
      max_installments: Number(f.max_installments) || 1, interest_rate: adv ? '0' : (f.interest_rate || '0'),
      min_service_months: Number(f.min_service_months) || 0, max_active: Number(f.max_active) || 1,
      allow_employee_request: f.allow_employee_request, is_active: f.is_active,
    };
    const r = f.id === null ? await svc.policyCreate(body) : await svc.policyUpdate(f.id, body);
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.err(explain(r)); return; }
    toast.result(r); onSaved();
  }

  return <Modal guard open title={f.id === null ? 'New policy' : `Edit ${draft.name}`} width={620} onClose={() => { if (!busy) onClose(); }}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save policy'}</button></>}>
    <div className="stack">
      <div className="two-col">
        <TextField label="Name" required value={f.name} onChange={set('name')} error={errs.name} placeholder={adv ? 'e.g. Salary advance' : 'e.g. Personal loan'} />
        <SelectField label="Type" value={f.loan_type} onChange={(v) => setF({ ...NEW(v as LoanType), id: f.id, name: f.name, description: f.description })} allowEmpty={false} disabled={f.id !== null}
          options={[{ value: 'ADVANCE', label: 'Salary advance (no interest)' }, { value: 'LOAN', label: 'Loan (EMIs, optional interest)' }]}
          info="A salary advance is part of salary paid early and recovered in a few runs. A loan is larger, paid back in EMIs and may carry interest." />
      </div>
      <TextField label="Description" value={f.description} onChange={set('description')} error={errs.description} />
      <div className="two-col">
        <TextField label="Maximum amount (₹)" info="The most one person can borrow under this policy. If you also set a salary multiple, the lower of the two limits applies." kind="decimal" value={f.max_amount} onChange={set('max_amount')} error={errs.max_amount} hint="Empty = no fixed limit." />
        <TextField label="Or up to … × monthly gross" info="Limit based on salary. 1 = up to one month of gross salary, 0.5 = half a month. The lower of this and the maximum amount applies." kind="decimal" value={f.max_salary_multiple} onChange={set('max_salary_multiple')} error={errs.max_salary_multiple} hint="The lower of the two limits applies." />
      </div>
      <div className="three-col">
        <TextField label="Most instalments" info="The most months the amount can be repaid over. Example: 3 means ₹9,000 is recovered as ₹3,000 a month for 3 months. The employee or HR can choose fewer." kind="digits" maxLength={3} value={f.max_installments} onChange={set('max_installments')} error={errs.max_installments} />
        {!adv && <TextField label="Interest (% a year)" info="Yearly interest on the reducing balance, added into each monthly instalment. 0 = interest-free." kind="decimal" value={f.interest_rate} onChange={set('interest_rate')} error={errs.interest_rate} hint="0 for interest-free." />}
        <TextField label="Eligible after (months)" info="How long someone must have worked here, counted from their joining date, before they can ask. 0 = from the first day." kind="digits" maxLength={3} value={f.min_service_months} onChange={set('min_service_months')} error={errs.min_service_months} />
        <TextField label="Open at a time" info="How many requests or loans one person can have running under this policy at the same time, pending ones included. 1 = they must finish the current one before asking again." kind="digits" maxLength={2} value={f.max_active} onChange={set('max_active')} error={errs.max_active} />
      </div>
      <Toggle label="Employees can ask from the mobile app" checked={f.allow_employee_request} onChange={set('allow_employee_request')} hint="Off = only HR can raise requests under this policy." />
      <Toggle label="Active" checked={f.is_active} onChange={set('is_active')} hint="Inactive policies take no new requests. Open loans carry on." />
      {errs.non_field_errors && <Banner kind="error">{errs.non_field_errors}</Banner>}
    </div>
  </Modal>;
}
