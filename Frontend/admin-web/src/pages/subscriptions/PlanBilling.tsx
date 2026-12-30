import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, CheckCircle2, CreditCard, Download, Eye, HardDrive, History, Layers, Lock, Receipt, Trash2, Upload, Users } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { ToneBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { Tabs } from '../../components/Tabs';
import { TextField, SelectField } from '../../components/Field';
import { SaveBar, useUnsaved } from '../../components/SaveBar';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { fmtDate } from '../../core/format';
import { fieldErrors } from '../../core/helpers';
import { checkEmail, checkGst, checkMobile, compact } from '../../core/validate';
import { downloadBlob } from '../../core/xlsx';
import type { FieldErrors } from '../../models/common';
import * as svc from '../../services/subscriptions';
import * as loc from '../../services/location';
import type { ComparePlan, RazorpayOrder } from '../../services/subscriptions';
import './subscriptions.css';

type AnyObj = Record<string, any>;
const money = (v: unknown) => (v == null || v === '' ? '₹0' : `₹${Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`);

function sourceTone(source?: string): 'good' | 'info' | 'bad' | 'neutral' {
  if (source === 'PLAN') return 'good';
  if (source === 'ADDED') return 'info';
  if (source === 'REMOVED') return 'bad';
  return 'neutral';
}

export default function PlanBilling() {
  const { profile } = useAuth();
  const [tab, setTab] = useState('plan');
  const tabs = [
    { id: 'plan', label: 'Plan & compare' },
    { id: 'invoices', label: 'Invoices' },
    { id: 'payments', label: 'Payments' },
    { id: 'details', label: 'Billing details' },
    ...(profile?.is_org_owner ? [{ id: 'data', label: 'Data' }] : []),
  ];
  return (
    <div className="page stack">
      <PageHeader title="Plan & billing" subtitle="Manage your subscription plan, GST invoices, payments, and billing details." />
      <Tabs tabs={tabs} active={tab} onChange={setTab} />
      {tab === 'plan' && <OverviewTab />}
      {tab === 'invoices' && <InvoicesTab />}
      {tab === 'payments' && <PaymentsTab />}
      {tab === 'details' && <DetailsTab />}
      {tab === 'data' && profile?.is_org_owner && <DataTab />}
    </div>
  );
}

function OverviewTab() {
  const toast = useToast();
  const confirm = useConfirm();
  const { profile, refresh } = useAuth();
  const plan = useApi(() => svc.myPlan(), []);
  const compare = useApi(() => svc.plansCompare(), []);
  const history = useApi(() => svc.subHistory(), []);
  const [reqOpen, setReqOpen] = useState(false);
  const [reqPlan, setReqPlan] = useState('');
  const [reqLimit, setReqLimit] = useState('');
  const [reqNote, setReqNote] = useState('');
  const [quotePlan, setQuotePlan] = useState<ComparePlan | null>(null);
  const [quote, setQuote] = useState<AnyObj | null>(null);
  const [myModsOpen, setMyModsOpen] = useState(false);
  const [planModsOpen, setPlanModsOpen] = useState<{ name: string; codes: string[] } | null>(null);
  const [busy, setBusy] = useState(false);

  const d = plan.data;
  const compareList: ComparePlan[] = Array.isArray(compare.data)
    ? compare.data
    : Array.isArray(compare.data?.plans) ? compare.data!.plans : [];

  const reloadAll = () => { plan.reload(); compare.reload(); history.reload(); void refresh(); };

  async function runCheckout(order: RazorpayOrder) {
    const ok = await svc.openRazorpayCheckout(
      order,
      async (resp) => {
        const vr = await svc.billingVerify(resp);
        toast.result(vr);
        if (vr.ok) reloadAll();
      },
      async (reason) => {
        toast.err(reason);
        await svc.billingFailed({ razorpay_order_id: order.order_id, reason });
        reloadAll();
      },
    );
    if (!ok) toast.err('Could not load Razorpay Checkout.');
  }

  async function openQuote(p: ComparePlan) {
    setBusy(true);
    const r = await svc.billingQuote(p.id);
    setBusy(false);
    if (!r.ok || !r.data) { toast.err(r.message || 'Could not calculate quote.'); return; }
    setQuotePlan(p);
    setQuote(r.data as AnyObj);
  }

  async function proceedCheckout() {
    if (!quotePlan) return;
    setBusy(true);
    const r = await svc.billingCheckout(quotePlan.id);
    setBusy(false);
    if (!r.ok || !r.data) { toast.err(r.message || 'Checkout unavailable.'); return; }
    const data = r.data as AnyObj;
    setQuotePlan(null); setQuote(null);
    if (data.checkout) {
      await runCheckout(data.checkout as RazorpayOrder);
      return;
    }
    toast.ok(r.message || (data.applied ? 'Plan updated.' : 'Plan change scheduled.'));
    reloadAll();
  }

  async function payDue(invoiceId: number) {
    setBusy(true);
    const r = await svc.billingPayInvoice(invoiceId);
    setBusy(false);
    if (!r.ok || !r.data) { toast.err(r.message || 'Online payment unavailable.'); return; }
    const checkout = (r.data as AnyObj).checkout as RazorpayOrder | undefined;
    if (checkout) await runCheckout(checkout);
  }

  async function cancelScheduled() {
    setBusy(true);
    const r = await svc.billingDowngradeCancel();
    setBusy(false); toast.result(r);
    if (r.ok) reloadAll();
  }

  async function cancelSub() {
    if (!(await confirm({ title: 'Cancel subscription', message: 'Your plan will end at the current period end.', confirmText: 'Cancel subscription', danger: true }))) return;
    setBusy(true);
    const r = await svc.billingCancel('Requested by owner');
    setBusy(false); toast.result(r);
    if (r.ok) reloadAll();
  }

  async function resumeSub() {
    setBusy(true);
    const r = await svc.billingResume();
    setBusy(false); toast.result(r);
    if (r.ok) reloadAll();
  }

  async function submitRequest() {
    setBusy(true);
    const r = await svc.requestChange({
      ...(reqPlan ? { plan_id: Number(reqPlan) } : {}),
      ...(reqLimit ? { employee_limit: Number(reqLimit) } : {}),
      ...(reqNote.trim() ? { note: reqNote.trim() } : {}),
    });
    setBusy(false); toast.result(r);
    if (r.ok) { setReqOpen(false); setReqNote(''); setReqLimit(''); setReqPlan(''); history.reload(); }
  }

  const eff = d?.effective_status || d?.status;
  const scheduled = d?.scheduled_plan;
  const payDueObj = d?.payment_due;

  return (
    <div className="stack">
      <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
        <button className="btn" onClick={() => setReqOpen(true)}><ArrowUpRight size={16} /> Request custom change</button>
      </div>
      <Async loading={plan.loading} error={plan.error} hasData={!!d} onRetry={plan.retry}>
        {d && (
          <>
            {payDueObj && (
              <Banner kind="warn">
                <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <span>Payment due: <b>{money(payDueObj.total)}</b>{payDueObj.due_on ? ` · due ${fmtDate(payDueObj.due_on)}` : ''}</span>
                  <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => void payDue(payDueObj.invoice_id)}>Pay now</button>
                </div>
              </Banner>
            )}
            {eff === 'TRIAL' && <Banner kind="info">Trial plan{d.trial_days_left != null ? ` · ${d.trial_days_left} day(s) left` : ''}{d.trial_ends_on ? ` (ends ${fmtDate(d.trial_ends_on)})` : ''}.</Banner>}
            {eff === 'PAST_DUE' && <Banner kind="warn">Renewal date passed{d.grace_ends_on ? ` — company becomes read-only on ${fmtDate(d.grace_ends_on)}` : ''}.</Banner>}
            {d.read_only && <Banner kind="error">Company is read-only. Choose a plan or pay the due invoice to restore editing.</Banner>}

            <Card>
              <div className="row-between" style={{ flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                    <CreditCard size={18} /> {d.plan?.name || 'No plan assigned'}
                    {eff && <ToneBadge tone={eff === 'ACTIVE' ? 'good' : eff === 'TRIAL' ? 'info' : eff === 'PAST_DUE' ? 'pending' : 'bad'}>{eff}</ToneBadge>}
                  </h3>
                  <div className="small muted" style={{ marginTop: 4 }}>
                    {d.current_period_end || d.period_end ? `Renews ${fmtDate(d.current_period_end || d.period_end)}` : d.trial_ends_on ? `Trial ends ${fmtDate(d.trial_ends_on)}` : 'Standard access'}
                  </div>
                  {scheduled && (
                    <div className="row-actions" style={{ marginTop: 8 }}>
                      <ToneBadge tone="info">Moves to {scheduled.name}{scheduled.takes_effect_on ? ` on ${fmtDate(scheduled.takes_effect_on)}` : ''}</ToneBadge>
                      <button className="btn btn-sm" disabled={busy} onClick={() => void cancelScheduled()}>Cancel change</button>
                    </div>
                  )}
                </div>
                <div className="row" style={{ gap: 24, flexWrap: 'wrap', alignItems: 'center' }}>
                  <div><div className="small muted">Employees</div><b>{d.employees?.active ?? d.active_employees ?? 0} / {d.employees?.limit ?? d.employee_limit ?? '∞'}</b></div>
                  <div><div className="small muted">Storage</div><b>{d.storage?.mb ?? 0} MB{(d.storage?.quota_mb ?? d.storage_quota_mb) != null ? ` / ${d.storage?.quota_mb ?? d.storage_quota_mb} MB` : ''}</b></div>
                  {(d.modules?.length ?? 0) > 0 && (
                    <button className="btn btn-sm" onClick={() => setMyModsOpen(true)}>
                      <Layers size={14} /> View my modules ({d.modules!.filter((m) => m.enabled !== false && m.source !== 'NOT_IN_PLAN' && m.source !== 'REMOVED').length}/{d.modules!.length})
                    </button>
                  )}
                  {profile?.is_org_owner && d.has_plan && (
                    d.cancel_at_period_end
                      ? <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => void resumeSub()}>Resume subscription</button>
                      : <button className="btn btn-sm" disabled={busy} onClick={() => void cancelSub()}>Cancel subscription</button>
                  )}
                </div>
              </div>
            </Card>

            {compareList.length > 0 && (() => {
              const catalogue = !Array.isArray(compare.data) && Array.isArray(compare.data?.modules) ? compare.data!.modules : [];
              const labelOf = (code: string) => catalogue.find((m) => m.code === code)?.label || code;
              const codesOf = (p: ComparePlan): string[] => {
                if (Array.isArray(p.module_codes)) return p.module_codes;
                if (Array.isArray(p.modules)) return p.modules.map((m) => (typeof m === 'string' ? m : m.code));
                return [];
              };
              return (
                <>
                  <div className="row-between" style={{ alignItems: 'center' }}>
                    <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}><CheckCircle2 size={16} /> Available plans</h3>
                  </div>
                  <div className="plan-grid">
                    {compareList.map((p) => {
                      const mods = codesOf(p);
                      const preview = mods.slice(0, 6);
                      const extra = mods.length - preview.length;
                      return (
                        <div key={p.id} className={`plan-card ${p.is_current ? 'current' : ''}`}>
                          <div className="plan-card-head">
                            <h4 className="plan-card-title">{p.name}</h4>
                            {p.is_current && <ToneBadge tone="good">Current plan</ToneBadge>}
                          </div>
                          <div className="plan-card-desc">{p.description || 'Complete workspace access for your team.'}</div>
                          <div className="plan-price">
                            <strong>{p.base_price != null ? money(p.base_price) : 'Custom'}</strong>
                            {p.base_price != null && <span className="small muted">/ {(p.billing_cycle || 'month').toLowerCase()}</span>}
                          </div>
                          {p.price_per_employee != null && Number(p.price_per_employee) > 0 && (
                            <div className="small muted">+ {money(p.price_per_employee)} per employee</div>
                          )}
                          <ul className="plan-specs">
                            <li><Users size={14} className="muted" /> {p.employee_limit != null ? `Up to ${p.employee_limit} employees` : 'Unlimited employees'}</li>
                            <li><HardDrive size={14} className="muted" /> {p.storage_quota_mb != null ? `${p.storage_quota_mb} MB storage` : 'Unlimited storage'}</li>
                          </ul>
                          <div className="plan-mod-preview">
                            {mods.length === 0 ? (
                              <div className="small muted">Core features only</div>
                            ) : preview.map((code) => (
                              <div key={code} className="plan-mod-row">
                                <Check size={14} style={{ color: 'var(--good, #16a34a)', flexShrink: 0 }} />
                                <span>{labelOf(code)}</span>
                              </div>
                            ))}
                            {extra > 0 && (
                              <button type="button" className="plan-more-btn" onClick={() => setPlanModsOpen({ name: p.name, codes: mods })}>
                                <Layers size={13} /> +{extra} more module{extra === 1 ? '' : 's'}
                              </button>
                            )}
                          </div>
                          <div className="plan-card-foot">
                            <button className={`btn ${p.is_current ? '' : 'btn-primary'}`} disabled={busy} onClick={() => void openQuote(p)}>
                              {p.is_current ? 'Renew plan' : 'Choose plan'}
                            </button>
                            <button type="button" className="btn btn-sm" onClick={() => setPlanModsOpen({ name: p.name, codes: mods })}>
                              <Layers size={14} /> View included modules ({mods.length})
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <Modal open={!!planModsOpen} title={`${planModsOpen?.name ?? ''} — Included modules`} onClose={() => setPlanModsOpen(null)} width={600}
                    footer={<button className="btn btn-primary" onClick={() => setPlanModsOpen(null)}>Close</button>}>
                    {planModsOpen && (() => {
                      const included = new Set(planModsOpen.codes);
                      const allItems = catalogue.length > 0
                        ? catalogue.map((m) => ({ code: m.code, label: m.label || m.code }))
                        : planModsOpen.codes.map((c) => ({ code: c, label: labelOf(c) }));
                      const activeNow = new Set((d.modules ?? []).filter((m) => m.enabled !== false && m.source !== 'NOT_IN_PLAN' && m.source !== 'REMOVED').map((m) => m.code));
                      const onList = allItems.filter((m) => included.has(m.code));
                      const offList = allItems.filter((m) => !included.has(m.code));
                      return (
                        <div>
                          <div className="mod-summary">
                            <ToneBadge tone="good">{onList.length} included in plan</ToneBadge>
                            {offList.length > 0 && <ToneBadge tone="neutral">{offList.length} not included</ToneBadge>}
                          </div>
                          <div className="mod-group-title" style={{ marginTop: 0 }}>Included in {planModsOpen.name}</div>
                          {onList.length === 0 ? <div className="small muted">Core features only.</div> : (
                            <div className="mod-grid">
                              {onList.map((m) => (
                                <div key={m.code} className="mod-item on">
                                  <div className="mod-item-left">
                                    <Check size={14} style={{ color: 'var(--good, #16a34a)', flexShrink: 0 }} />
                                    <span title={m.label}><b>{m.label}</b></span>
                                  </div>
                                  {activeNow.has(m.code) && <ToneBadge tone="info">You have</ToneBadge>}
                                </div>
                              ))}
                            </div>
                          )}
                          {offList.length > 0 && (
                            <>
                              <div className="mod-group-title">Not in this plan</div>
                              <div className="mod-grid">
                                {offList.map((m) => (
                                  <div key={m.code} className="mod-item off">
                                    <div className="mod-item-left">
                                      <Lock size={13} className="muted" style={{ flexShrink: 0 }} />
                                      <span title={m.label}>{m.label}</span>
                                    </div>
                                    {activeNow.has(m.code) && <ToneBadge tone="info">You have</ToneBadge>}
                                  </div>
                                ))}
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })()}
                  </Modal>
                </>
              );
            })()}

            <Modal open={myModsOpen} title="My company's active modules" onClose={() => setMyModsOpen(false)} width={620}
              footer={<button className="btn btn-primary" onClick={() => setMyModsOpen(false)}>Close</button>}>
              {(() => {
                const all = d.modules ?? [];
                const isOn = (m: (typeof all)[number]) => m.enabled !== false && m.source !== 'NOT_IN_PLAN' && m.source !== 'REMOVED';
                const onList = all.filter(isOn);
                const offList = all.filter((m) => !isOn(m));
                return (
                  <div>
                    <div className="mod-summary">
                      <ToneBadge tone="good">{onList.length} enabled</ToneBadge>
                      <ToneBadge tone="neutral">{offList.length} locked</ToneBadge>
                    </div>
                    <div className="mod-group-title" style={{ marginTop: 0 }}>Enabled for your company</div>
                    {onList.length === 0 ? <div className="small muted">Core features only.</div> : (
                      <div className="mod-grid">
                        {onList.map((m) => (
                          <div key={m.code} className="mod-item on">
                            <div className="mod-item-left">
                              <Check size={14} style={{ color: 'var(--good, #16a34a)', flexShrink: 0 }} />
                              <span title={m.label || m.name || m.code}><b>{m.label || m.name || m.code}</b></span>
                            </div>
                            {m.source && <ToneBadge tone={sourceTone(m.source)}>{m.source === 'ADDED' ? 'Extra' : m.source === 'PLAN' ? 'Plan' : m.source.replace(/_/g, ' ')}</ToneBadge>}
                          </div>
                        ))}
                      </div>
                    )}
                    {offList.length > 0 && (
                      <>
                        <div className="mod-group-title">Locked / not in your plan</div>
                        <div className="mod-grid">
                          {offList.map((m) => (
                            <div key={m.code} className="mod-item off">
                              <div className="mod-item-left">
                                <Lock size={13} className="muted" style={{ flexShrink: 0 }} />
                                <span title={m.label || m.name || m.code}>{m.label || m.name || m.code}</span>
                              </div>
                              {m.source && <ToneBadge tone={sourceTone(m.source)}>{m.source === 'REMOVED' ? 'Removed' : 'Upgrade'}</ToneBadge>}
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                );
              })()}
            </Modal>

            {(history.data?.length ?? 0) > 0 && (
              <Card>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><History size={16} /> History</h3>
                <div className="table-wrap"><table className="table">
                  <thead><tr><th>Event</th><th>Message</th><th>Date</th></tr></thead>
                  <tbody>{history.data!.map((h, i) => (
                    <tr key={h.id ?? i}>
                      <td><b>{h.event_label || h.event_type || 'Update'}</b></td>
                      <td className="small">{h.message || '—'}</td>
                      <td className="small muted">{fmtDate(h.created_at)}</td>
                    </tr>
                  ))}</tbody>
                </table></div>
              </Card>
            )}
          </>
        )}
      </Async>

      <Modal open={!!quotePlan && !!quote} title={`Confirm: ${quotePlan?.name ?? ''}`} onClose={() => { setQuotePlan(null); setQuote(null); }} width={480}
        footer={<><button className="btn" onClick={() => { setQuotePlan(null); setQuote(null); }}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void proceedCheckout()}>{busy ? 'Processing…' : quote?.type === 'DOWNGRADE' ? 'Schedule downgrade' : 'Continue to payment'}</button></>}>
        {quote && (
          <div className="stack-sm">
            {quote.message && <Banner kind="info">{quote.message}</Banner>}
            <div className="row-between"><span>Subtotal</span><b>{money(quote.subtotal)}</b></div>
            {(Number(quote.cgst) > 0 || Number(quote.sgst) > 0) && <div className="row-between small muted"><span>CGST + SGST</span><span>{money(quote.cgst)} + {money(quote.sgst)}</span></div>}
            {Number(quote.igst) > 0 && <div className="row-between small muted"><span>IGST</span><span>{money(quote.igst)}</span></div>}
            <div className="row-between"><b>Total</b><b>{money(quote.total)}</b></div>
          </div>
        )}
      </Modal>

      <Modal guard open={reqOpen} title="Request plan change" onClose={() => setReqOpen(false)} width={480}
        footer={<><button className="btn" onClick={() => setReqOpen(false)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void submitRequest()}>{busy ? 'Sending…' : 'Send request'}</button></>}>
        <div className="stack-sm">
          <SelectField label="Target plan (optional)" value={reqPlan} onChange={setReqPlan} options={compareList.map((p) => ({ value: String(p.id), label: p.name }))} />
          <TextField label="Requested employee limit (optional)" kind="digits" value={reqLimit} onChange={setReqLimit} />
          <TextField label="Note" multiline rows={3} value={reqNote} onChange={setReqNote} />
        </div>
      </Modal>
    </div>
  );
}

function InvoicesTab() {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const list = useApi(() => svc.billingInvoicesList(status || undefined), [status]);
  const [detail, setDetail] = useState<AnyObj | null>(null);
  const rows = Array.isArray(list.data) ? list.data : [];

  async function openDetail(id: number) {
    const r = await svc.billingInvoiceDetail(id);
    if (r.ok && r.data) setDetail(r.data as AnyObj); else toast.err(r.message || 'Could not load invoice.');
  }
  async function download(inv: AnyObj) {
    const r = await svc.billingInvoicePdf(inv.id, `${inv.invoice_number || `invoice_${inv.id}`}.pdf`);
    if (!r.ok || !r.data) { toast.err(r.message || 'Could not download PDF.'); return; }
    downloadBlob(r.data.blob, r.data.filename);
  }
  async function pay(id: number) {
    const r = await svc.billingPayInvoice(id);
    if (!r.ok || !r.data) { toast.err(r.message || 'Online payment unavailable.'); return; }
    const checkout = (r.data as AnyObj).checkout as RazorpayOrder | undefined;
    if (checkout) {
      await svc.openRazorpayCheckout(
        checkout,
        async (resp) => { const vr = await svc.billingVerify(resp); toast.result(vr); if (vr.ok) list.reload(); },
        async (reason) => { toast.err(reason); await svc.billingFailed({ razorpay_order_id: checkout.order_id, reason }); },
      );
    }
  }

  return (
    <Card>
      <div className="row-between" style={{ marginBottom: 12 }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}><Receipt size={16} /> Invoices</h3>
        <div style={{ width: 180 }}>
          <SelectField label="" value={status} onChange={setStatus} options={['DUE', 'PAID', 'VOID', 'REFUNDED'].map((s) => ({ value: s, label: s }))} placeholder="All statuses" />
        </div>
      </div>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        {rows.length === 0 ? <div className="muted small">No invoices yet.</div> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Invoice</th><th>Kind</th><th>Total</th><th>Status</th><th>Due</th><th /></tr></thead>
            <tbody>{rows.map((inv: AnyObj) => (
              <tr key={inv.id}>
                <td><b>{inv.invoice_number || `Draft #${inv.id}`}</b><div className="small muted">{fmtDate(inv.created_at)}</div></td>
                <td>{inv.kind || '—'}</td>
                <td><b>{money(inv.total)}</b></td>
                <td><ToneBadge tone={inv.status === 'PAID' ? 'good' : inv.status === 'DUE' ? 'pending' : 'neutral'}>{inv.status}</ToneBadge></td>
                <td className="small muted">{inv.due_on ? fmtDate(inv.due_on) : '—'}</td>
                <td><div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                  <button className="btn btn-sm" onClick={() => void openDetail(inv.id)}><Eye size={14} /> View</button>
                  <button className="btn btn-sm" onClick={() => void download(inv)}><Download size={14} /> PDF</button>
                  {inv.status === 'DUE' && <button className="btn btn-sm btn-primary" onClick={() => void pay(inv.id)}>Pay now</button>}
                </div></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Async>
      {detail && (
        <Modal open title={detail.invoice_number || `Invoice #${detail.id}`} onClose={() => setDetail(null)} width={560}>
          <div className="stack-sm">
            <div className="row-between"><span>Status</span><ToneBadge tone={detail.status === 'PAID' ? 'good' : 'pending'}>{detail.status}</ToneBadge></div>
            <div className="row-between"><span>Subtotal</span><span>{money(detail.subtotal)}</span></div>
            <div className="row-between"><span>CGST / SGST / IGST</span><span>{money(detail.cgst)} / {money(detail.sgst)} / {money(detail.igst)}</span></div>
            <div className="row-between"><b>Total</b><b>{money(detail.total)}</b></div>
          </div>
        </Modal>
      )}
    </Card>
  );
}

function PaymentsTab() {
  const list = useApi(() => svc.billingPaymentsList(), []);
  const rows = Array.isArray(list.data) ? list.data : [];
  return (
    <Card>
      <h3>Payments</h3>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        {rows.length === 0 ? <div className="muted small">No payment attempts yet.</div> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Date</th><th>Amount</th><th>Status</th><th>Reference</th><th>Reason / Note</th></tr></thead>
            <tbody>{rows.map((p: AnyObj, i: number) => (
              <tr key={p.id ?? i}>
                <td className="small muted">{fmtDate(p.paid_on || p.created_at)}</td>
                <td><b>{money(p.amount)}</b></td>
                <td><ToneBadge tone={p.status === 'FAILED' ? 'bad' : p.status === 'REFUNDED' ? 'info' : 'good'}>{p.status}</ToneBadge></td>
                <td className="small">{p.razorpay_payment_id || p.reference || '—'}</td>
                <td className="small muted">{p.failure_reason || p.note || '—'}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Async>
    </Card>
  );
}

function DetailsTab() {
  const toast = useToast();
  const d = useApi(() => svc.billingDetails({}), []);
  const states = useApi(() => loc.states(), []);
  const [f, setF] = useState<Record<string, string>>({});
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const saved = useUnsaved(d.data ? f : null);

  const stateOptions = (states.data ?? []).map((x) => ({ value: x.state_name, label: x.state_name }));

  useEffect(() => {
    if (!d.data) return;
    const raw = ((d.data as AnyObj).saved ?? d.data) as AnyObj;
    const next = {
      billing_name: String(raw.billing_name ?? ''),
      gstin: String(raw.gstin ?? ''),
      address: String(raw.address ?? ''),
      state_name: String(raw.state_name ?? ''),
      email: String(raw.email ?? ''),
      phone: String(raw.phone ?? ''),
    };
    setF(next);
    saved.reset(next);
  }, [d.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: string) => (v: string) => {
    setF((p) => ({ ...p, [k]: v }));
    setErrs((e) => (e[k] ? { ...e, [k]: '' } : e));
  };
  async function save() {
    const e: FieldErrors = compact({
      gstin: checkGst(f.gstin ?? ''),
      email: checkEmail(f.email ?? '', 'Email'),
      phone: checkMobile(f.phone ?? '', 'Phone'),
    });
    setErrs(e);
    if (Object.keys(e).length) { toast.err('Please correct the highlighted fields.'); return; }
    setBusy(true);
    const r = await svc.billingDetails(f);
    setBusy(false); toast.result(r);
    if (r.ok) d.reload(); else setErrs(fieldErrors(r));
  }

  return (
    <Card>
      <h3>Billing details</h3>
      <p className="small muted">Shown on GST invoices. Leave blank to fall back to your company profile.</p>
      <Async loading={d.loading} error={d.error} hasData={!!d.data} onRetry={d.retry}>
        <div className="form-2">
          <TextField label="Billing name" value={f.billing_name ?? ''} onChange={set('billing_name')} error={errs.billing_name} />
          <TextField label="GSTIN" kind="upper-alnum" maxLength={15} uppercase value={f.gstin ?? ''} onChange={set('gstin')} error={errs.gstin}
            info="15-character GST number printed on tax invoices. Used to determine CGST/SGST vs IGST when billing state matches the seller." />
          <SelectField label="State" value={f.state_name ?? ''} onChange={set('state_name')} options={stateOptions} placeholder="Select state" error={errs.state_name}
            info="Used to decide whether CGST + SGST (same state) or IGST (inter-state) applies when no GSTIN is entered." />
          <TextField label="Email" type="email" kind="no-space" value={f.email ?? ''} onChange={set('email')} error={errs.email} />
          <TextField label="Phone" kind="digits" maxLength={10} value={f.phone ?? ''} onChange={set('phone')} error={errs.phone} />
          <TextField label="Address" value={f.address ?? ''} onChange={set('address')} multiline rows={2} error={errs.address} />
        </div>
        <SaveBar
          dirty={saved.dirty}
          busy={busy}
          onSave={() => void save()}
          onDiscard={() => { if (saved.original) setF(saved.original); setErrs({}); }}
        />
      </Async>
    </Card>
  );
}

function DataTab() {
  const toast = useToast();
  const list = useApi(() => svc.dataExportList(), []);
  const [busy, setBusy] = useState(false);
  const rows = Array.isArray(list.data) ? list.data : [];

  async function requestExport() {
    setBusy(true);
    const r = await svc.dataExportRequest();
    setBusy(false); toast.result(r);
    if (r.ok) list.reload();
  }
  async function dl(id: number) {
    const r = await svc.dataExportDownload(id);
    if (!r.ok || !r.data) { toast.err(r.message || 'Could not download export.'); return; }
    downloadBlob(r.data.blob, r.data.filename);
  }
  async function del(id: number) {
    setBusy(true);
    const r = await svc.dataExportDelete(id);
    setBusy(false); toast.result(r);
    if (r.ok) list.reload();
  }

  return (
    <Card>
      <div className="row-between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h3 style={{ margin: 0 }}>Company data export</h3>
          <div className="small muted">Download all company records as a ZIP file. Ready exports stay available until expiry.</div>
        </div>
        <button className="btn btn-primary" disabled={busy} onClick={() => void requestExport()}>
          <Upload size={16} /> {busy ? 'Requesting…' : 'Download all company data'}
        </button>
      </div>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        {rows.length === 0 ? <div className="muted small">No exports requested yet.</div> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>ID</th><th>Status</th><th>Size</th><th>Expires</th><th /></tr></thead>
            <tbody>{rows.map((e: AnyObj) => (
              <tr key={e.id}>
                <td>#{e.id}</td>
                <td><ToneBadge tone={e.status === 'DONE' || e.status === 'READY' ? 'good' : e.status === 'FAILED' ? 'bad' : e.status === 'DELETED' ? 'neutral' : 'info'}>{e.status_label || (e.status === 'DONE' ? 'Ready' : e.status)}</ToneBadge></td>
                <td className="small muted">{e.size_display || (e.size_bytes ? `${Math.round(e.size_bytes / 1024)} KB` : '—')}</td>
                <td className="small muted">{e.expires_at ? fmtDate(e.expires_at) : '—'}</td>
                <td><div className="row-actions">{(e.status === 'DONE' || e.status === 'READY') && <button className="btn btn-sm" onClick={() => void dl(e.id)}><Upload size={14} /> Download ZIP</button>}{e.status !== 'DELETED' && <button className="icon-btn" disabled={busy} title="Delete export" onClick={() => void del(e.id)}><Trash2 size={14} /></button>}</div></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Async>
    </Card>
  );
}
