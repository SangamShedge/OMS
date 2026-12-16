import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Gift, Hourglass, PiggyBank, Plus, Send, Sparkles, Users, Wallet } from 'lucide-react';
import { StatusBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Glance, GlanceRow } from '../../components/Detail';
import { Async, EmptyState } from '../../components/EmptyState';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { Card, PageHeader } from '../../components/Page';
import { ServerPager } from '../../components/ServerPager';
import { Tabs } from '../../components/Tabs';
import { useAuth } from '../../core/auth';
import { fmtDate, fmtInr } from '../../core/format';
import { encodeId } from '../../core/idcode';
import { useApi } from '../../core/useApi';
import { MONTHS } from '../../models/bonus';
import type { BonusPlan } from '../../models/bonus';
import type { Pagination } from '../../models/gatepass';
import * as svc from '../../services/bonus';
import { PayoutDialog, PlanDialog } from './BonusDialogs';
import './bonus.css';

const PAYOUT_STATUS = [{ value: 'PENDING', label: 'Waiting for approval' }, { value: 'APPROVED', label: 'In payroll' }, { value: 'PAID', label: 'Paid' }, { value: 'REJECTED', label: 'Rejected' }, { value: 'CANCELLED', label: 'Cancelled' }];

export const planFact = (p: BonusPlan) =>
  p.bonus_type === 'ACCRUAL' ? (p.accrual_mode === 'FIXED' ? `${fmtInr(p.accrual_value)} a month` : `${p.accrual_value}% of basic + DA a month`)
    : p.bonus_type === 'STATUTORY' ? `${p.rate_percent}% · up to ${fmtInr(p.wage_ceiling)} basic + DA` : 'Amount set per payout';

/** Bonus (batch 40): plans (monthly set-aside, statutory, one-time) and payouts paid through payroll. */
export default function Bonus() {
  const nav = useNavigate();
  const { can } = useAuth();
  const manage = can('bonus.manage');
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'payouts' ? 'payouts' : 'plans';
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [newPlan, setNewPlan] = useState(false);
  const [newPayout, setNewPayout] = useState(false);
  const sum = useApi(() => svc.summary(), []);
  const plans = useApi(() => svc.plans(), []);
  const payouts = useApi(() => (tab === 'payouts' ? svc.payouts({ status, page, page_size: 20 }) : Promise.resolve({ ok: true, status: 200, message: '', data: [], errors: {}, raw: {} })), [tab, status, page]);
  const s = sum.data;
  const fy = s?.financial_year;

  return <div className="page stack">
    <PageHeader title="Bonus" subtitle="Accrue a bonus through payroll, pay the statutory bonus, or give a one-time bonus. Every payout is approved, then paid in payroll and counted for TDS."
      actions={manage && <div className="row-actions">
        <button className="btn" onClick={() => setNewPlan(true)}><Plus size={16} /> New plan</button>
        <button className="btn btn-primary" onClick={() => setNewPayout(true)} disabled={!(plans.data ?? []).some((p) => p.is_active)}><Send size={16} /> New payout</button>
      </div>} />
    {s && <GlanceRow>
      <Glance icon={<Gift size={18} />} tone="violet" label="Active plans" value={typeof s.plans === 'number' ? s.plans : (plans.data ?? []).filter((p) => p.is_active).length} />
      <Glance icon={<PiggyBank size={18} />} tone="teal" label="Set aside, not paid" value={fmtInr(s.accrued_balance ?? 0)} />
      <Glance icon={<Hourglass size={18} />} tone="amber" label="Payouts waiting" value={s.pending_payouts ?? 0} />
      <Glance icon={<Wallet size={18} />} tone="green" label={fy ? `Paid in FY ${fy}-${String(fy + 1).slice(2)}` : 'Paid this year'} value={fmtInr(s.paid_this_year ?? 0)} />
    </GlanceRow>}
    <Tabs tabs={[{ id: 'plans', label: 'Plans' }, { id: 'payouts', label: 'Payouts' }]} active={tab} onChange={(v) => setParams(v === 'payouts' ? { tab: 'payouts' } : {}, { replace: true })} />

    {tab === 'plans' && <Async loading={plans.loading} error={plans.error} hasData={!!plans.data} onRetry={plans.retry}>
      {(plans.data ?? []).length === 0 ? <Card><EmptyState title="No bonus plans yet" hint="Create a plan first: an accrued bonus (e.g. Diwali bonus), the statutory bonus, or a one-time bonus."
        action={manage ? { label: 'New plan', onClick: () => setNewPlan(true) } : undefined} /></Card>
        : <div className="bn-grid">{(plans.data ?? []).map((p) => (
          <button key={p.id} className={`card bn-card tone-${p.bonus_type.toLowerCase()} ${p.is_active ? '' : 'inactive'}`} onClick={() => nav(`/payroll/bonus/plans/${encodeId(p.id)}`)}>
            <span className="bn-card-top">
              <span className="bn-ico">{p.bonus_type === 'ACCRUAL' ? <PiggyBank size={18} /> : p.bonus_type === 'STATUTORY' ? <Sparkles size={18} /> : <Gift size={18} />}</span>
              <span className="bn-card-title"><b>{p.name}</b><span className="small muted">{p.bonus_type === 'ACCRUAL' ? 'Accrued bonus' : p.bonus_type_label}</span></span>
              {!p.is_active && <StatusBadge status="CANCELLED" label="Inactive" />}
            </span>
            <span className="bn-fact">{planFact(p)}</span>
            <span className="bn-meta">
              <span><Users size={13} /> {p.bonus_type === 'STATUTORY' && !p.member_count ? 'Everyone' : `${p.member_count ?? 0} members`}</span>
              {p.payout_month && <span>Paid in {MONTHS[p.payout_month - 1]}</span>}
            </span>
          </button>
        ))}</div>}
    </Async>}

    {tab === 'payouts' && <>
      <Card><FilterBar><FilterSelect value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={PAYOUT_STATUS} placeholder="All payouts" /></FilterBar></Card>
      <Card flush><Async loading={payouts.loading} error={payouts.error} hasData={!!payouts.data} onRetry={payouts.retry}>
        <DataTable rows={payouts.data ?? []} rowKey={(r) => r.id} pageSize={1000} onRowClick={(r) => nav(`/payroll/bonus/payouts/${encodeId(r.id)}`)}
          emptyTitle="No payouts yet" emptyHint="Use New payout to pay a plan. It goes for approval, then into the chosen month's payroll."
          columns={[
            { header: 'Number', render: (r) => <span className="tag-code">{r.number ?? `#${r.id}`}</span> },
            { header: 'Payout', render: (r) => <div><b>{r.title}</b><div className="small muted">{r.plan.name}</div></div> },
            { header: 'People', hideOnMobile: true, render: (r) => r.employees },
            { header: 'Total', render: (r) => <b>{fmtInr(r.total)}</b> },
            { header: 'Pay run', hideOnMobile: true, render: (r) => fmtDate(r.due_on) },
            { header: 'Status', render: (r) => <StatusBadge status={r.status} label={r.status_label} /> },
          ]} />
        <ServerPager pagination={payouts.raw.pagination as Pagination | undefined} page={page} onPage={setPage} noun="payouts" />
      </Async></Card>
    </>}

    {newPlan && <PlanDialog plan={null} onClose={() => setNewPlan(false)} onSaved={(p) => { setNewPlan(false); nav(`/payroll/bonus/plans/${encodeId(p.id)}`); }} />}
    {newPayout && <PayoutDialog plans={plans.data ?? []} onClose={() => setNewPayout(false)} onDone={(p) => { setNewPayout(false); nav(`/payroll/bonus/payouts/${encodeId(p.id)}`); }} />}
  </div>;
}
