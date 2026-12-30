import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, HandCoins, Hourglass, Plus, Settings, Wallet } from 'lucide-react';
import { StatusBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Glance, GlanceRow } from '../../components/Detail';
import { Async } from '../../components/EmptyState';
import { EmployeeFilter, EmployeeSelect } from '../../components/EmployeePicker';
import { SelectField, TextField } from '../../components/Field';
import { FilterBar, FilterSelect, SearchBox } from '../../components/FilterBar';
import { Modal } from '../../components/Modal';
import { Banner, Card, PageHeader } from '../../components/Page';
import { ServerPager } from '../../components/ServerPager';
import { Tabs } from '../../components/Tabs';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { fmtDate, fmtInr } from '../../core/format';
import { explain, fieldErrors } from '../../core/helpers';
import { encodeId } from '../../core/idcode';
import { useApi } from '../../core/useApi';
import type { FieldErrors } from '../../models/common';
import type { Pagination } from '../../models/gatepass';
import { LOAN_STATUS } from '../../models/loans';
import type { LoanPolicy } from '../../models/loans';
import * as svc from '../../services/loans';
import './loans.css';

const TABS = [
  { id: 'PENDING', label: 'Waiting for approval' }, { id: 'APPROVED', label: 'To pay out' }, { id: 'ACTIVE', label: 'Being recovered' },
  { id: 'CLOSED', label: 'Closed' }, { id: '', label: 'All' },
];
const TYPES = [{ value: 'ADVANCE', label: 'Salary advances' }, { value: 'LOAN', label: 'Loans' }];

/** Loans and salary advances (batch 39): requests, approval, payout, recovery through payroll. */
export default function Loans() {
  const nav = useNavigate();
  const { can } = useAuth();
  const manage = can('loan.manage');
  const [tab, setTab] = useState('PENDING');
  const [type, setType] = useState('');
  const [employee, setEmployee] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [create, setCreate] = useState(false);
  const sum = useApi(() => svc.summary(), []);
  const list = useApi(() => svc.list({ status: tab, loan_type: type, employee_id: employee ? Number(employee) : undefined, search, page, page_size: 20 }), [tab, type, employee, search, page]);
  const reset = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };
  const s = sum.data;

  return <div className="page stack">
    <PageHeader title="Loans and salary advances" subtitle="Requests from employees or HR, approval, payout, and monthly recovery through payroll."
      actions={<div className="row-actions">
        {manage && <button className="btn" onClick={() => nav('/payroll/loans/policies')}><Settings size={16} /> Policies</button>}
        {manage && <button className="btn btn-primary" onClick={() => setCreate(true)}><Plus size={16} /> New request</button>}
      </div>} />
    {s && <GlanceRow>
      <Glance icon={<Hourglass size={18} />} tone="amber" label="Waiting for approval" value={s.pending_requests} />
      <Glance icon={<HandCoins size={18} />} tone="blue" label="Approved, to pay out" value={s.to_pay_out} />
      <Glance icon={<Wallet size={18} />} tone="violet" label="Outstanding" value={fmtInr(s.outstanding)} hint={`${s.active} being recovered`} />
      <Glance icon={<CalendarClock size={18} />} tone="green" label="Due this month" value={fmtInr(s.due_this_month?.amount ?? 0)} hint={`${s.due_this_month?.count ?? 0} instalments`} />
    </GlanceRow>}
    <Tabs tabs={TABS} active={tab} onChange={reset(setTab)} />
    <Card><FilterBar>
      <SearchBox onSearch={reset(setSearch)} placeholder="Search number or name" />
      <FilterSelect value={type} onChange={reset(setType)} options={TYPES} placeholder="Loans and advances" />
      <EmployeeFilter value={employee} onChange={reset(setEmployee)} />
    </FilterBar></Card>
    <Card flush>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        <DataTable rows={list.data ?? []} rowKey={(r) => r.id} pageSize={1000} onRowClick={(r) => nav(`/payroll/loans/${encodeId(r.id)}`)}
          emptyTitle={tab === 'PENDING' ? 'No requests waiting' : 'Nothing here'}
          emptyHint="Employees ask from the mobile app. HR can also raise a request for someone with New request."
          columns={[
            { header: 'Number', render: (r) => <span className="tag-code">{r.number ?? `#${r.id}`}</span> },
            { header: 'Employee', render: (r) => <div><b>{r.employee.name}</b><div className="small muted">{r.employee.employee_code}</div></div> },
            { header: 'Type', hideOnMobile: true, render: (r) => <div>{r.loan_type_label}<div className="small muted">{r.policy.name}</div></div> },
            { header: 'Amount', render: (r) => <b>{fmtInr(r.amount)}</b> },
            { header: 'Monthly', hideOnMobile: true, render: (r) => <div>{fmtInr(r.emi)}<div className="small muted">{r.installments} instalments</div></div> },
            { header: 'Outstanding', hideOnMobile: true, render: (r) => r.status === 'ACTIVE' ? fmtInr(r.outstanding) : '—' },
            { header: 'Status', render: (r) => <StatusBadge status={r.status} label={LOAN_STATUS[r.status]?.label ?? r.status_label} /> },
            { header: 'Requested', hideOnMobile: true, render: (r) => fmtDate(r.created_at) },
          ]} />
        <ServerPager pagination={list.raw.pagination as Pagination | undefined} page={page} onPage={setPage} noun="requests" />
      </Async>
    </Card>
    {create && <NewLoanDialog onClose={() => setCreate(false)} onDone={(id) => { setCreate(false); nav(`/payroll/loans/${encodeId(id)}`); }} />}
  </div>;
}

/** HR raises a request on behalf of an employee. It then goes through the same approval. */
function NewLoanDialog({ onClose, onDone }: { onClose: () => void; onDone: (id: number) => void }) {
  const toast = useToast();
  const pol = useApi(() => svc.policies(), []);
  const [employee, setEmployee] = useState('');
  const [policyId, setPolicyId] = useState('');
  const [amount, setAmount] = useState('');
  const [inst, setInst] = useState('1');
  const [reason, setReason] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const active = (pol.data ?? []).filter((p) => p.is_active);
  const policy: LoanPolicy | undefined = active.find((p) => String(p.id) === policyId);

  async function save() {
    const e: FieldErrors = {};
    if (!employee) e.employee_id = 'Choose the employee.';
    if (!policy) e.policy_id = 'Choose a policy.';
    if (!(Number(amount) > 0)) e.amount = 'Enter the amount.';
    if (!(Number(inst) >= 1)) e.installments = 'At least 1.';
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    const r = await svc.create({ employee_id: Number(employee), policy_id: Number(policyId), amount, installments: Number(inst), reason: reason.trim() });
    setBusy(false);
    if (!r.ok || !r.data) { setErrs(fieldErrors(r)); toast.err(explain(r)); return; }
    toast.result(r); onDone(r.data.id);
  }

  return <Modal guard open title="New loan or advance request" width={560} onClose={() => { if (!busy) onClose(); }}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Create request'}</button></>}>
    <div className="stack">
      <EmployeeSelect value={employee} onChange={setEmployee} required allowEmpty={false} error={errs.employee_id} />
      <SelectField label="Policy" required value={policyId} onChange={(v) => { setPolicyId(v); const p = active.find((x) => String(x.id) === v); if (p) setInst((c) => String(Math.min(Number(c) || 1, p.max_installments))); }} error={errs.policy_id}
        options={active.map((p) => ({ value: String(p.id), label: `${p.name} (${p.loan_type_label})` }))}
        hint={pol.data && active.length === 0 ? 'No active policy yet. Create one under Policies first.' : undefined} />
      {policy && <Banner kind="info">
        Up to {policy.max_amount ? fmtInr(policy.max_amount) : 'no fixed limit'}{policy.max_salary_multiple ? ` or ${policy.max_salary_multiple}× monthly gross` : ''}, in at most {policy.max_installments} instalments{Number(policy.interest_rate) > 0 ? `, ${policy.interest_rate}% interest a year` : ', no interest'}.
      </Banner>}
      <div className="two-col">
        <TextField label="Amount" required kind="decimal" value={amount} onChange={setAmount} error={errs.amount} left={<span>₹</span>} />
        <TextField label="Instalments" required kind="digits" maxLength={3} value={inst} onChange={setInst} error={errs.installments} hint={amount && Number(inst) > 0 ? `About ${fmtInr(Number(amount) / Number(inst))} a month before interest` : undefined} />
      </div>
      <TextField label="Reason" multiline rows={2} value={reason} onChange={setReason} error={errs.reason} placeholder="e.g. Medical emergency" />
      {errs.non_field_errors && <Banner kind="error">{errs.non_field_errors}</Banner>}
    </div>
  </Modal>;
}

