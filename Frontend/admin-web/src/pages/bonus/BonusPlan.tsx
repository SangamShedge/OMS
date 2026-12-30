import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Building2, Calculator, Gift, Globe, History, MapPin, Pencil, PiggyBank, Send, Sparkles, UserMinus, UserPlus, Users, Wallet } from 'lucide-react';
import { StatusBadge } from '../../components/Badge';
import { useConfirm } from '../../components/ConfirmDialog';
import { DataTable } from '../../components/DataTable';
import { DetailHero, Glance, GlanceRow } from '../../components/Detail';
import { Async } from '../../components/EmptyState';
import { EmployeeChecklist, EmployeeSelect } from '../../components/EmployeePicker';
import { SelectField, TextField } from '../../components/Field';
import { SearchBox } from '../../components/FilterBar';
import { Modal } from '../../components/Modal';
import { BackLink, Banner, Card } from '../../components/Page';
import { ServerPager } from '../../components/ServerPager';
import { Tabs } from '../../components/Tabs';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { fmtDate, fmtInr } from '../../core/format';
import { explain, fieldErrors } from '../../core/helpers';
import { decodeId, encodeId } from '../../core/idcode';
import { useApi } from '../../core/useApi';
import * as accounts from '../../services/accounts';
import { departmentList } from '../../services/employees';
import { MONTHS } from '../../models/bonus';
import type { Balance, PlanDetail, StatPreview } from '../../models/bonus';
import type { ApiResult, FieldErrors } from '../../models/common';
import type { Pagination } from '../../models/gatepass';
import * as svc from '../../services/bonus';
import { PayoutDialog, PlanDialog, TYPE_HELP } from './BonusDialogs';
import { planFact } from './Bonus';
import './bonus.css';

const NONE = { ok: true, status: 200, message: '', data: [], errors: {}, raw: {} };

/** One bonus plan: members, balances (monthly set-aside), statutory check and its payouts. */
export default function BonusPlan() {
  const { id: raw } = useParams();
  const id = decodeId(raw);
  const nav = useNavigate();
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const manage = can('bonus.manage');
  const d = useApi(() => (id ? svc.planDetail(id) : Promise.resolve({ ok: false, status: 404, message: 'Plan not found.', data: null, errors: {}, raw: {} } as ApiResult<PlanDetail>)), [id]);
  const p = d.data;
  const accrual = p?.bonus_type === 'ACCRUAL';
  const [tab, setTab] = useState('members');
  const [mPage, setMPage] = useState(1);
  const [bPage, setBPage] = useState(1);
  const [search, setSearch] = useState('');
  const members = useApi(() => (p && tab === 'members' ? svc.members(p.id, mPage) : Promise.resolve(NONE)), [p?.id, tab, mPage]);
  const bal = useApi(() => (p && accrual && tab === 'balances' ? svc.balances(p.id, search, bPage) : Promise.resolve(NONE)), [p?.id, tab, search, bPage]);
  const [dlg, setDlg] = useState<null | 'edit' | 'assign' | 'payout' | 'check'>(null);
  const [ledgerOf, setLedgerOf] = useState<Balance | null>(null);
  const [adjustOf, setAdjustOf] = useState<Balance | null>(null);

  async function removeMember(empId: number, name: string) {
    if (!p || !await confirm({ title: 'Remove from plan', message: `${name} stops getting the monthly set-aside. What is already set aside stays.`, confirmText: 'Remove', danger: true })) return;
    const r = await svc.remove(p.id, [empId]); toast.result(r); if (r.ok) { void members.reload(); void d.reload(); }
  }

  const tabs = p ? [{ id: 'members', label: p.bonus_type === 'STATUTORY' ? 'Members (optional)' : 'Members' }, ...(accrual ? [{ id: 'balances', label: 'Balances' }] : []), { id: 'payouts', label: 'Payouts' }] : [];

  return <div className="page stack">
    <BackLink to="/payroll/bonus">Bonus</BackLink>
    <Async loading={d.loading} error={d.error} hasData={!!p} onRetry={d.retry}>
      {p && <>
        <DetailHero icon={p.bonus_type === 'ACCRUAL' ? <PiggyBank size={22} /> : p.bonus_type === 'STATUTORY' ? <Sparkles size={22} /> : <Gift size={22} />}
          tone={p.bonus_type === 'ACCRUAL' ? 'teal' : p.bonus_type === 'STATUTORY' ? 'violet' : 'amber'}
          title={p.name} subtitle={TYPE_HELP[p.bonus_type]}
          tags={<><span className="badge info">{p.bonus_type === 'ACCRUAL' ? 'Accrued bonus' : p.bonus_type_label}</span>{!p.is_active && <StatusBadge status="CANCELLED" label="Inactive" />}</>}
          actions={manage && <div className="row-actions">
            {p.bonus_type === 'STATUTORY' && <button className="btn" onClick={() => setDlg('check')}><Calculator size={16} /> Check an employee</button>}
            <button className="btn" onClick={() => setDlg('edit')}><Pencil size={16} /> Edit</button>
            {p.is_active && <button className="btn btn-primary" onClick={() => setDlg('payout')}><Send size={16} /> New payout</button>}
          </div>}
          facts={[['Rule', planFact(p)], ['Usual month', p.payout_month ? MONTHS[p.payout_month - 1] : '—'], ['Members', p.bonus_type === 'STATUTORY' && !p.member_count ? 'All employees' : String(p.member_count ?? 0)],
            ['Eligible after', p.min_service_months ? `${p.min_service_months} months` : 'Joining'], ...(accrual ? [['On exit', p.on_exit === 'PAY' ? 'Paid in F&F' : 'Forfeited'] as [string, string]] : [])]} />
        {accrual && p.totals && <GlanceRow>
          <Glance icon={<PiggyBank size={18} />} tone="teal" label="Set aside so far" value={fmtInr(p.totals.accrued)} />
          <Glance icon={<Wallet size={18} />} tone="green" label="Paid out" value={fmtInr(p.totals.paid)} />
          <Glance icon={<Users size={18} />} tone="violet" label="Balance to pay" value={fmtInr(p.totals.balance)} hint={Number(p.totals.reserved) ? `${fmtInr(p.totals.reserved)} in pending payouts` : undefined} />
        </GlanceRow>}
        {accrual && <Banner kind="info">Money is set aside when a payroll run is finalised (and removed if it is reopened). Add opening balances with Adjust on the Balances tab.</Banner>}

        <Tabs tabs={tabs} active={tab} onChange={setTab} />

        {tab === 'members' && <Card flush>
          <div className="card-head"><h3>{p.bonus_type === 'STATUTORY' ? 'Who is checked' : 'Who is in this plan'}</h3>
            {manage && <button className="btn btn-sm btn-primary" onClick={() => setDlg('assign')}><UserPlus size={14} /> Add people</button>}</div>
          {p.bonus_type === 'STATUTORY' && <div className="small muted" style={{ padding: '0 16px 10px' }}>With no members, every active employee is checked for eligibility.</div>}
          <Async loading={members.loading} error={members.error} hasData={!!members.data} onRetry={members.retry}>
            <DataTable rows={members.data ?? []} rowKey={(r) => r.id} pageSize={1000} emptyTitle="Nobody yet" emptyHint="Add employees one by one, or a whole department, branch or everyone."
              columns={[
                { header: 'Employee', render: (r) => <div><b>{r.employee.name}</b><div className="small muted">{r.employee.employee_code}</div></div> },
                ...(accrual ? [{ header: 'Own amount', render: (r: (typeof members.data & object)[number]) => (r.accrual_value ? fmtInr(r.accrual_value) : 'Plan default') }] : []),
                { header: 'Joined plan', hideOnMobile: true, render: (r) => fmtDate(r.joined_on) },
                { header: 'Status', render: (r) => r.left_on ? <StatusBadge status="CANCELLED" label={`Left ${fmtDate(r.left_on)}`} /> : <StatusBadge status="ACTIVE" /> },
              ]}
              actions={manage ? [{ label: 'Remove', icon: <UserMinus size={16} />, danger: true, hidden: (r) => !!r.left_on, onClick: (r) => void removeMember(r.employee.id, r.employee.name) }] : []} />
            <ServerPager pagination={members.raw.pagination as Pagination | undefined} page={mPage} onPage={setMPage} noun="members" />
          </Async>
        </Card>}

        {tab === 'balances' && accrual && <Card flush>
          <div className="card-head"><h3>Balances</h3><SearchBox onSearch={(v) => { setSearch(v); setBPage(1); }} placeholder="Search employee" /></div>
          <Async loading={bal.loading} error={bal.error} hasData={!!bal.data} onRetry={bal.retry}>
            <DataTable rows={bal.data ?? []} rowKey={(r) => r.employee.id} pageSize={1000} emptyTitle="No balances yet" emptyHint="Balances build up as payroll runs are finalised."
              onRowClick={(r) => setLedgerOf(r)}
              columns={[
                { header: 'Employee', render: (r) => <div><b>{r.employee.name}</b><div className="small muted">{r.employee.employee_code}</div></div> },
                { header: 'Set aside', hideOnMobile: true, render: (r) => fmtInr(r.accrued) },
                { header: 'Paid', hideOnMobile: true, render: (r) => fmtInr(r.paid) },
                { header: 'Adjusted', hideOnMobile: true, render: (r) => fmtInr(r.adjusted) },
                { header: 'Balance', render: (r) => <b>{fmtInr(r.balance)}</b> },
                { header: 'Available', render: (r) => <div>{fmtInr(r.available)}{Number(r.reserved) > 0 && <div className="small muted">{fmtInr(r.reserved)} reserved</div>}</div> },
              ]}
              actions={[{ label: 'History', icon: <History size={16} />, inline: true, onClick: (r) => setLedgerOf(r) },
                ...(manage ? [{ label: 'Adjust', icon: <Pencil size={16} />, onClick: (r: Balance) => setAdjustOf(r) }] : [])]} />
            <ServerPager pagination={bal.raw.pagination as Pagination | undefined} page={bPage} onPage={setBPage} noun="employees" />
          </Async>
        </Card>}

        {tab === 'payouts' && <Card flush>
          <DataTable rows={p.payouts ?? []} rowKey={(r) => r.id} pageSize={20} onRowClick={(r) => nav(`/payroll/bonus/payouts/${encodeId(r.id)}`)}
            emptyTitle="No payouts from this plan yet"
            columns={[
              { header: 'Number', render: (r) => <span className="tag-code">{r.number ?? `#${r.id}`}</span> },
              { header: 'Title', render: (r) => <b>{r.title}</b> },
              { header: 'People', hideOnMobile: true, render: (r) => r.employees },
              { header: 'Total', render: (r) => fmtInr(r.total) },
              { header: 'Pay run', hideOnMobile: true, render: (r) => fmtDate(r.due_on) },
              { header: 'Status', render: (r) => <StatusBadge status={r.status} label={r.status_label} /> },
            ]} />
        </Card>}

        {dlg === 'edit' && <PlanDialog plan={p} onClose={() => setDlg(null)} onSaved={() => { setDlg(null); void d.reload(); }} />}
        {dlg === 'payout' && <PayoutDialog plans={[p]} planId={p.id} onClose={() => setDlg(null)} onDone={(x) => { setDlg(null); nav(`/payroll/bonus/payouts/${encodeId(x.id)}`); }} />}
        {dlg === 'assign' && <AssignDialog planId={p.id} accrual={accrual} onClose={() => setDlg(null)} onDone={() => { setDlg(null); void members.reload(); void d.reload(); }} />}
        {dlg === 'check' && <CheckDialog planId={p.id} onClose={() => setDlg(null)} />}
        {ledgerOf && <LedgerDialog planId={p.id} row={ledgerOf} onClose={() => setLedgerOf(null)} />}
        {adjustOf && <AdjustDialog planId={p.id} row={adjustOf} onClose={() => setAdjustOf(null)} onDone={() => { setAdjustOf(null); void bal.reload(); void d.reload(); }} />}
      </>}
    </Async>
  </div>;
}

function AssignDialog({ planId, accrual, onClose, onDone }: { planId: number; accrual: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [how, setHow] = useState('people');
  const [people, setPeople] = useState<number[]>([]);
  const [dept, setDept] = useState('');
  const [branch, setBranch] = useState('');
  const [amount, setAmount] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const depts = useApi(() => departmentList(), []);
  const branches = useApi(() => accounts.branchList(), []);
  async function go() {
    const body: Record<string, unknown> = { plan_id: planId, accrual_value: accrual && amount ? amount : undefined };
    if (how === 'people') { if (!people.length) { setErr('Choose at least one person.'); return; } body.employee_ids = people; }
    if (how === 'dept') { if (!dept) { setErr('Choose a department.'); return; } body.department_id = Number(dept); }
    if (how === 'branch') { if (!branch) { setErr('Choose a branch.'); return; } body.branch_id = Number(branch); }
    if (how === 'all') body.all_active = true;
    setBusy(true); setErr('');
    const r = await svc.assign(body);
    setBusy(false);
    if (!r.ok) { setErr(explain(r)); return; }
    toast.result(r); onDone();
  }
  return <Modal guard open title="Add people to the plan" width={620} onClose={() => { if (!busy) onClose(); }}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void go()}>{busy ? 'Adding…' : 'Add'}</button></>}>
    <div className="stack">
      <div className="bn-how" role="radiogroup" aria-label="Add by">
        {([['people', 'Choose people', 'Tick names from the list', <Users size={18} key="i" />], ['dept', 'A department', 'Everyone in one department', <Building2 size={18} key="i" />],
          ['branch', 'A branch', 'Everyone at one branch', <MapPin size={18} key="i" />], ['all', 'Everyone', 'All active employees', <Globe size={18} key="i" />]] as const).map(([k, l, sub, icon]) =>
          <button key={k} type="button" role="radio" aria-checked={how === k} className={how === k ? 'on' : ''} onClick={() => setHow(k)}>
            <span className="bn-how-ico">{icon}</span><b>{l}</b><small>{sub}</small>
          </button>)}
      </div>
      {how === 'people' && <EmployeeChecklist value={people} onChange={setPeople} />}
      {how === 'dept' && <SelectField label="Department" value={dept} onChange={setDept} options={((depts.data ?? []) as unknown as { id: number; name: string }[]).map((x: { id: number; name: string }) => ({ value: String(x.id), label: x.name }))} />}
      {how === 'branch' && <SelectField label="Branch" value={branch} onChange={setBranch} options={((branches.data ?? []) as unknown as { id: number; name: string }[]).map((x: { id: number; name: string }) => ({ value: String(x.id), label: x.name }))} />}
      {how === 'all' && <span className="small muted">Every active employee is added. People who join later must be added again.</span>}
      {accrual && <TextField label="Their own monthly amount (optional)" kind="decimal" value={amount} onChange={setAmount} hint="Empty = the plan's amount." />}
      {err && <Banner kind="error">{err}</Banner>}
    </div>
  </Modal>;
}

function LedgerDialog({ planId, row, onClose }: { planId: number; row: Balance; onClose: () => void }) {
  const l = useApi(() => svc.ledger(planId, row.employee.id), [planId, row.employee.id]);
  const LABEL: Record<string, string> = { ACCRUAL: 'Set aside', PAYOUT: 'Paid out', FORFEIT: 'Forfeited', ADJUST: 'Adjustment' };
  return <Modal open title={`${row.employee.name}: bonus history`} width={640} onClose={onClose}>
    <Async loading={l.loading} error={l.error} hasData={!!l.data} onRetry={l.retry}>
      <div className="stack">
        <Banner kind="info">Balance now: <b>{fmtInr(l.data?.balance ?? row.balance)}</b></Banner>
        <div className="table-wrap"><table className="table"><thead><tr><th>Date</th><th>Entry</th><th>Period</th><th className="right">Amount</th></tr></thead>
          <tbody>{(l.data?.entries ?? []).map((e, i) => <tr key={i}><td>{fmtDate(e.entry_date)}</td><td>{LABEL[e.entry_type] ?? e.entry_type}{e.note && <div className="small muted">{e.note}</div>}</td>
            <td className="small muted">{e.period_start ? `${fmtDate(e.period_start)} – ${fmtDate(e.period_end)}` : '—'}</td>
            <td className={`right bn-ledger-amt ${Number(e.amount) >= 0 ? 'plus' : 'minus'}`}>{Number(e.amount) >= 0 ? '+' : ''}{fmtInr(e.amount)}</td></tr>)}
            {(l.data?.entries ?? []).length === 0 && <tr><td colSpan={4} className="muted small">No entries yet.</td></tr>}</tbody></table></div>
      </div>
    </Async>
  </Modal>;
}

function AdjustDialog({ planId, row, onClose, onDone }: { planId: number; row: Balance; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  async function go() {
    if (!Number(amount)) { setErrs({ amount: 'Enter an amount, with a minus sign to reduce.' }); return; }
    if (!note.trim()) { setErrs({ note: 'Say why, for example "Opening balance from the old system".' }); return; }
    setBusy(true);
    const r = await svc.adjust(planId, row.employee.id, amount, note.trim());
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.err(explain(r)); return; }
    toast.result(r); onDone();
  }
  return <Modal guard open title={`Adjust ${row.employee.name}'s balance`} width={480} onClose={() => { if (!busy) onClose(); }}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void go()}>{busy ? 'Saving…' : 'Save adjustment'}</button></>}>
    <div className="stack">
      <span className="small muted">Balance now {fmtInr(row.balance)}. Use this for an opening balance or a correction. The balance can't go below zero.</span>
      <TextField label="Amount (+ adds, − reduces)" info="Use for an opening balance when you start using the system, or to correct a mistake. A minus amount reduces the balance, which can never go below 0." kind="signed-decimal" value={amount} onChange={setAmount} error={errs.amount} />
      <TextField label="Reason" required value={note} onChange={setNote} error={errs.note} />
    </div>
  </Modal>;
}

function CheckDialog({ planId, onClose }: { planId: number; onClose: () => void }) {
  const [emp, setEmp] = useState('');
  const fy0 = (() => { const d = new Date(); return d.getMonth() >= 3 ? d.getFullYear() - 1 : d.getFullYear() - 2; })();
  const [fy, setFy] = useState(String(fy0));
  const [res, setRes] = useState<StatPreview | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function go() {
    if (!emp) { setErr('Choose an employee.'); return; }
    setBusy(true); setErr('');
    const r = await svc.statPreview(planId, Number(emp), Number(fy));
    setBusy(false);
    if (!r.ok || !r.data) { setErr(explain(r)); setRes(null); return; }
    setRes(r.data);
  }
  return <Modal open title="Check one employee's statutory bonus" width={720} onClose={onClose}
    footer={<><button className="btn" onClick={onClose}>Close</button><button className="btn btn-primary" disabled={busy} onClick={() => void go()}>{busy ? 'Working out…' : 'Work it out'}</button></>}>
    <div className="stack">
      <div className="two-col">
        <EmployeeSelect value={emp} onChange={(v) => { setEmp(v); setRes(null); }} allowEmpty={false} activeOnly={false} />
        <SelectField label="Financial year" info="The April to March year the statutory bonus is calculated for." value={fy} onChange={(v) => { setFy(v); setRes(null); }} allowEmpty={false}
          options={[fy0 + 1, fy0, fy0 - 1].map((y) => ({ value: String(y), label: `April ${y} to March ${y + 1}` }))} />
      </div>
      {res && <>
        <Banner kind={res.eligible ? 'success' : 'warn'}>{res.eligible ? <>Eligible: <b>{fmtInr(res.amount)}</b> ({res.rate_percent}% of {fmtInr(res.salary_counted)}, {res.paid_days} days paid).</> : <>Not eligible. {res.reasons.join(' ')}</>}</Banner>
        <div className="table-wrap"><table className="table"><thead><tr><th>Month</th><th>Basic + DA</th><th>Earned</th><th>Counted</th><th>Days paid</th></tr></thead>
          <tbody>{res.months.map((m) => <tr key={m.month} className={m.eligible ? '' : 'muted'}><td>{m.month}</td><td>{fmtInr(m.basic_da)}</td><td>{fmtInr(m.earned)}</td><td>{m.eligible ? fmtInr(m.counted) : 'Above ceiling'}</td><td>{m.paid_days}</td></tr>)}</tbody></table></div>
      </>}
      {err && <Banner kind="error">{err}</Banner>}
    </div>
  </Modal>;
}
