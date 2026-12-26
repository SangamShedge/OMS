import { useEffect, useState } from 'react';
import { Bell, CircleAlert, Download, Eye, Plus, Receipt, RotateCcw, Settings2, TrendingUp, XCircle } from 'lucide-react';
import { fmtDate } from '../core/format';
import { saveBlob } from '../core/http';
import { checkEmail, checkGst, checkMobile, checkPan, checkReminderDays, compact, sanitize } from '../core/validate';
import type { InputKind } from '../core/validate';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Empty, Field, Loading, Modal, PageHead, Spinner, Stat, Pager, usePaged } from '../components/ui';
import * as api from '../services/api';
import { UnsavedBar, isChanged } from '../core/unsaved';

type AnyObj = Record<string, any>;

const money = (v: unknown) => (v == null || v === '' ? '₹0' : `₹${Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`);
const invTone = (s?: string) => (s === 'PAID' ? 'green' : s === 'DUE' ? 'amber' : s === 'REFUNDED' ? 'blue' : 'grey');

export default function Billing() {
  const [tab, setTab] = useState<'revenue' | 'invoices' | 'profile'>('revenue');
  return (
    <>
      <PageHead icon={<Receipt />} title="Billing & Revenue" sub="Revenue metrics, GST invoices, manual payments, refunds, and Razorpay settings." />
      <div className="chips mb">
        <button className={`chip ${tab === 'revenue' ? 'on' : ''}`} onClick={() => setTab('revenue')}>Revenue</button>
        <button className={`chip ${tab === 'invoices' ? 'on' : ''}`} onClick={() => setTab('invoices')}>Invoices</button>
        <button className={`chip ${tab === 'profile' ? 'on' : ''}`} onClick={() => setTab('profile')}>Billing Profile</button>
      </div>
      {tab === 'revenue' ? <RevenueTab /> : tab === 'invoices' ? <InvoicesTab /> : <ProfileTab />}
    </>
  );
}

function RevenueTab() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const rev = useLoad(() => api.billRevenue({ ...(from ? { from } : {}), ...(to ? { to } : {}) }), [from, to]);
  const d = (rev.data ?? {}) as AnyObj;
  const byPlan = Array.isArray(d.by_plan) ? d.by_plan : [];

  return (
    <div className="stack" style={{ gap: 16 }}>
      <Card>
        <div className="row wrap">
          <Field label="From"><input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="To"><input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        </div>
      </Card>
      {rev.loading && !rev.data ? <Loading /> : rev.error ? <div className="alert bad">{rev.error}</div> : (
        <>
          <div className="grid g4">
            <Stat icon={<TrendingUp />} tone="green" value={money(d.collected)} label="Collected" />
            <Stat icon={<RotateCcw />} tone="amber" value={money(d.refunded)} label="Refunded" />
            <Stat icon={<Receipt />} tone="blue" value={money(d.net)} label="Net Revenue" />
            <Stat icon={<TrendingUp />} tone="violet" value={money(d.mrr_estimate)} label="MRR Estimate (excl. GST)" />
          </div>
          <div className="grid g2">
            <Stat icon={<CircleAlert />} tone="amber" value={money(d.outstanding)} label="Outstanding" />
            <Stat icon={<CircleAlert />} tone={Number(d.overdue_invoices) > 0 ? 'red' : 'green'} value={String(d.overdue_invoices ?? 0)} label="Overdue Invoices" />
          </div>
          {byPlan.length > 0 && (
            <Card title="Revenue by Plan" icon={<TrendingUp />} body={false}>
              <div className="table-wrap"><table className="table">
                <thead><tr><th>Plan</th><th>Companies / Count</th><th>Amount</th></tr></thead>
                <tbody>{byPlan.map((r: AnyObj, i: number) => (
                  <tr key={r.plan_id ?? r.plan ?? i}>
                    <td>{r.plan_name || r.plan || r.name || '–'}</td>
                    <td>{r.count ?? r.companies ?? '–'}</td>
                    <td className="nowrap">{money(r.total ?? r.amount ?? r.collected ?? r.mrr)}</td>
                  </tr>
                ))}</tbody>
              </table></div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function InvoicesTab() {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [kind, setKind] = useState('');
  const [overdue, setOverdue] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const list = useLoad(() => api.billInvList({
    ...(status ? { status } : {}),
    ...(kind ? { kind } : {}),
    ...(overdue ? { overdue: true } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  }), [status, kind, overdue, from, to]);
  const orgs = useLoad(() => api.orgList('ALL'));
  const [detailId, setDetailId] = useState<number | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [voidInv, setVoidInv] = useState<AnyObj | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [payInv, setPayInv] = useState<AnyObj | null>(null);
  const [payRef, setPayRef] = useState('');
  const [payDate, setPayDate] = useState('');
  const [payNote, setPayNote] = useState('');
  const [busy, setBusy] = useState(false);

  const rows = Array.isArray(list.data) ? list.data : [];
  const pr = usePaged(rows, 20);

  const downloadPdf = async (inv: AnyObj) => {
    const r = await api.billInvPdf(inv.id, `${inv.invoice_number || `invoice_${inv.id}`}.pdf`);
    if (!r.ok || !r.data) { toast(false, r.message || 'Could not download PDF.'); return; }
    saveBlob(r.data.blob, r.data.filename);
  };

  const remind = async (inv: AnyObj) => {
    setBusy(true);
    const r = await api.billInvReminder(inv.id);
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Reminder sent.' : 'Failed.'));
  };

  const submitVoid = async () => {
    if (!voidInv || !voidReason.trim()) return;
    setBusy(true);
    const r = await api.billInvVoid(voidInv.id, voidReason.trim());
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Invoice voided.' : 'Failed.'));
    if (r.ok) { setVoidInv(null); setVoidReason(''); list.reload(); }
  };

  const submitPay = async () => {
    if (!payInv || !payRef.trim()) return;
    setBusy(true);
    const r = await api.billInvRecordPay({
      invoice_id: payInv.id,
      reference: payRef.trim(),
      ...(payDate ? { paid_on: payDate } : {}),
      ...(payNote.trim() ? { note: payNote.trim() } : {}),
    });
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Payment recorded.' : 'Failed.'));
    if (r.ok) { setPayInv(null); setPayRef(''); setPayDate(''); setPayNote(''); list.reload(); }
  };

  return (
    <Card body={false}>
      <div className="toolbar">
        <select className="select" style={{ width: 'auto' }} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All Statuses</option>
          {['DUE', 'PAID', 'VOID', 'REFUNDED'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="select" style={{ width: 'auto' }} value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">All Kinds</option>
          {['NEW', 'RENEW', 'UPGRADE', 'MANUAL'].map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
        <input className="input" type="date" style={{ width: 'auto' }} value={from} onChange={(e) => setFrom(e.target.value)} />
        <input className="input" type="date" style={{ width: 'auto' }} value={to} onChange={(e) => setTo(e.target.value)} />
        <button className={`chip ${overdue ? 'on' : ''}`} onClick={() => setOverdue((v) => !v)}>Overdue Only</button>
        <span style={{ flex: 1 }} />
        <button className="btn primary" onClick={() => setCreateOpen(true)}><Plus />Create Invoice</button>
      </div>
      {list.loading && !list.data ? <Loading /> : list.error ? <div className="card-body"><div className="alert bad">{list.error}</div></div> : rows.length === 0 ? (
        <Empty icon={<Receipt />} title="No Invoices Found" />
      ) : (
        <><div className="table-wrap"><table className="table">
          <thead><tr><th>Invoice</th><th>Company</th><th>Kind</th><th>Total</th><th>Status</th><th>Due</th><th /></tr></thead>
          <tbody>{pr.slice.map((inv: AnyObj) => (
            <tr key={inv.id}>
              <td><div className="cell-main mono">{inv.invoice_number || `Draft #${inv.id}`}</div><div className="cell-sub">{fmtDate(inv.created_at)}</div></td>
              <td>{inv.organization_name || inv.organization?.name || `Org #${inv.organization_id ?? inv.organization}`}</td>
              <td><Badge tone="blue">{inv.kind || '–'}</Badge></td>
              <td className="nowrap"><b>{money(inv.total)}</b></td>
              <td><Badge tone={invTone(inv.status)}>{inv.status}</Badge></td>
              <td className="nowrap cell-sub">{inv.due_on ? fmtDate(inv.due_on) : '–'}</td>
              <td className="act">
                <button className="icon-btn" title="View & Payments" onClick={() => setDetailId(inv.id)}><Eye /></button>
                <button className="icon-btn" title="Download PDF" onClick={() => void downloadPdf(inv)}><Download /></button>
                {inv.status === 'DUE' && (
                  <>
                    <button className="btn sm" onClick={() => { setPayRef(''); setPayDate(''); setPayNote(''); setPayInv(inv); }}>Mark Paid</button>
                    <button className="icon-btn" title="Send Reminder" disabled={busy} onClick={() => void remind(inv)}><Bell /></button>
                    <button className="icon-btn danger" title="Void" onClick={() => { setVoidReason(''); setVoidInv(inv); }}><XCircle /></button>
                  </>
                )}
              </td>
            </tr>
          ))}</tbody>
        </table></div>
          <Pager {...pr} noun="invoices" /></>
      )}

      <InvoiceDetailModal invoiceId={detailId} onClose={() => setDetailId(null)} onChanged={() => list.reload()} />
      <CreateInvoiceModal open={createOpen} orgs={orgs.data ?? []} onClose={() => setCreateOpen(false)} onDone={() => list.reload()} />

      <Modal open={!!payInv} onClose={() => setPayInv(null)} title="Record Manual Payment"
        footer={<><button className="btn" onClick={() => setPayInv(null)}>Cancel</button><button className="btn primary" disabled={busy || !payRef.trim()} onClick={() => void submitPay()}>{busy && <Spinner />}Record Payment</button></>}>
        <div className="stack" style={{ gap: 12 }}>
          <div className="cell-sub">Recording payment marks the invoice PAID and lifts any suspension for non-payment.</div>
          <Field label="Reference (UTR / Cheque)" required><input className="input" value={payRef} onChange={(e) => setPayRef(e.target.value)} /></Field>
          <Field label="Paid On"><input className="input" type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} /></Field>
          <Field label="Note"><input className="input" value={payNote} onChange={(e) => setPayNote(e.target.value)} /></Field>
        </div>
      </Modal>

      <Modal open={!!voidInv} onClose={() => setVoidInv(null)} title="Void Invoice"
        footer={<><button className="btn" onClick={() => setVoidInv(null)}>Cancel</button><button className="btn danger" disabled={busy || !voidReason.trim()} onClick={() => void submitVoid()}>{busy && <Spinner />}Void</button></>}>
        <Field label="Reason" required><textarea className="textarea" rows={3} value={voidReason} onChange={(e) => setVoidReason(e.target.value)} /></Field>
      </Modal>
    </Card>
  );
}

function InvoiceDetailModal({ invoiceId, onClose, onChanged }: { invoiceId: number | null; onClose: () => void; onChanged: () => void }) {
  const toast = useToast();
  const detail = useLoad(() => (invoiceId ? api.billInvDetail(invoiceId) : Promise.resolve({ ok: true, status: 200, message: '', data: null as AnyObj | null, errors: {}, raw: {} })), [invoiceId]);
  const [refundPay, setRefundPay] = useState<AnyObj | null>(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const d = detail.data as AnyObj | null;
  const payments = Array.isArray(d?.payments) ? d!.payments : [];

  const submitRefund = async () => {
    if (!refundPay || !reason.trim()) return;
    setBusy(true);
    const r = await api.billPayRefund({ payment_id: refundPay.id, ...(amount.trim() ? { amount: amount.trim() } : {}), reason: reason.trim() });
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Refund recorded.' : 'Failed.'));
    if (r.ok) { setRefundPay(null); setAmount(''); setReason(''); detail.reload(); onChanged(); }
  };

  return (
    <Modal open={!!invoiceId} onClose={onClose} wide title={d?.invoice_number || `Invoice #${invoiceId}`} icon={<Receipt />}
      footer={<button className="btn" onClick={onClose}>Close</button>}>
      {detail.loading && !d ? <Loading /> : detail.error ? <div className="alert bad">{detail.error}</div> : d && (
        <div className="stack" style={{ gap: 14 }}>
          <dl className="dl">
            <div><dt>Status</dt><dd><Badge tone={invTone(d.status)}>{d.status}</Badge></dd></div>
            <div><dt>Subtotal</dt><dd>{money(d.subtotal)}</dd></div>
            <div><dt>CGST / SGST / IGST</dt><dd>{money(d.cgst)} / {money(d.sgst)} / {money(d.igst)}</dd></div>
            <div><dt>Total</dt><dd><b>{money(d.total)}</b></dd></div>
          </dl>
          <div>
            <div className="section-title mb">Payments ({payments.length})</div>
            {payments.length === 0 ? <div className="cell-sub">No payments yet.</div> : (
              <div className="table-wrap"><table className="table">
                <thead><tr><th>ID</th><th>Method / Status</th><th>Amount</th><th>Reference</th><th /></tr></thead>
                <tbody>{payments.map((p: AnyObj) => (
                  <tr key={p.id}>
                    <td className="mono">{p.id}</td>
                    <td>{p.method || p.gateway || '–'} · <Badge tone={p.status === 'CAPTURED' || p.status === 'PAID' || p.status === 'RECORDED' ? 'green' : p.status === 'FAILED' ? 'red' : 'grey'}>{p.status}</Badge></td>
                    <td className="nowrap">{money(p.amount)}</td>
                    <td className="mono cell-sub">{p.razorpay_payment_id || p.reference || '–'}</td>
                    <td className="act">
                      {p.status !== 'FAILED' && p.status !== 'REFUNDED' && (
                        <button className="btn sm" onClick={() => { setAmount(''); setReason(''); setRefundPay(p); }}>Refund</button>
                      )}
                    </td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
          </div>
          {refundPay && (
            <Card title={`Refund Payment #${refundPay.id}`}>
              <div className="form-grid">
                <Field label="Amount (leave blank for full)"><input className="input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
                <Field label="Reason" required><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
              </div>
              <div className="row" style={{ marginTop: 10 }}>
                <button className="btn danger" disabled={busy || !reason.trim()} onClick={() => void submitRefund()}>{busy && <Spinner />}Confirm Refund</button>
                <button className="btn" onClick={() => setRefundPay(null)}>Cancel</button>
              </div>
            </Card>
          )}
        </div>
      )}
    </Modal>
  );
}

function CreateInvoiceModal({ open, orgs, onClose, onDone }: { open: boolean; orgs: { id: number; organization_name: string }[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [orgId, setOrgId] = useState('');
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [dueOn, setDueOn] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!orgId || !desc.trim() || !amount.trim()) return;
    setBusy(true);
    const r = await api.billInvCreate({
      organization_id: Number(orgId),
      description: desc.trim(),
      amount: Number(amount),
      ...(dueOn ? { due_on: dueOn } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    });
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Invoice created.' : 'Failed.'));
    if (r.ok) { setOrgId(''); setDesc(''); setAmount(''); setDueOn(''); setNotes(''); onDone(); onClose(); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Create One-Off Invoice" icon={<Plus />}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || !orgId || !desc.trim() || !amount.trim()} onClick={() => void save()}>{busy && <Spinner />}Create</button></>}>
      <div className="form-grid">
        <div className="full"><Field label="Company" required>
          <select className="select" value={orgId} onChange={(e) => setOrgId(e.target.value)}>
            <option value="">Choose company…</option>
            {orgs.map((o) => <option key={o.id} value={o.id}>{o.organization_name}</option>)}
          </select>
        </Field></div>
        <Field label="Description" required><input className="input" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="e.g. Custom onboarding fee" /></Field>
        <Field label="Amount (excl. GST)" required><input className="input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="Due Date"><input className="input" type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} /></Field>
        <div className="full"><Field label="Notes"><textarea className="textarea" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field></div>
      </div>
    </Modal>
  );
}

const PROFILE_FIELDS: { key: string; label: string; hint: string; kind?: InputKind; maxLength?: number; placeholder?: string }[] = [
  { key: 'legal_name', label: 'Legal Name', hint: 'Registered company name printed as the seller on every GST invoice.' },
  { key: 'trade_name', label: 'Trade Name', hint: 'Brand name shown alongside the legal name (optional).' },
  { key: 'gstin', label: 'GSTIN', hint: '15-character GST number. Leave empty to issue invoices without GST.', kind: 'upper-alnum', maxLength: 15, placeholder: '27ABCDE1234F1Z5' },
  { key: 'pan', label: 'PAN', hint: '10-character seller PAN printed on tax invoices.', kind: 'upper-alnum', maxLength: 10, placeholder: 'ABCDE1234F' },
  { key: 'sac_code', label: 'SAC Code', hint: 'Service Accounting Code for SaaS/software (typically 998314).', kind: 'digits', maxLength: 8, placeholder: '998314' },
  { key: 'invoice_prefix', label: 'Invoice Prefix', hint: 'Prefix used to number paid invoices, e.g. INV/2026-27/0001.', kind: 'upper-alnum', maxLength: 12, placeholder: 'INV' },
  { key: 'gst_rate', label: 'GST %', hint: 'Total GST rate applied when seller GSTIN is set (usually 18%).', kind: 'decimal', maxLength: 5, placeholder: '18' },
  { key: 'email', label: 'Support / Billing Email', hint: 'Shown on invoices for customer billing questions.', kind: 'no-space' },
  { key: 'phone', label: 'Phone', hint: '10-digit billing contact number printed on invoices.', kind: 'digits', maxLength: 10 },
  { key: 'invoice_days_before', label: 'Renewal Invoice Days Before', hint: 'Days before renewal date to auto-create the next DUE invoice.', kind: 'digits', maxLength: 3, placeholder: '3' },
  { key: 'reminder_days', label: 'Reminder Days', hint: 'Days after due date to send overdue reminders (e.g. 0,1,3,5).', kind: 'no-space', placeholder: '0,1,3,5' },
  { key: 'suspend_after_days', label: 'Suspend After Days', hint: 'Days past due before an unpaid company is suspended.', kind: 'digits', maxLength: 3, placeholder: '30' },
];

function ProfileTab() {
  const toast = useToast();
  const prof = useLoad(() => api.billProfile({}));
  const states = useLoad(() => api.stateList());
  const [f, setF] = useState<Record<string, string>>({});
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const fromData = (d: AnyObj) => {
    const next: Record<string, string> = {};
    [...PROFILE_FIELDS.map((x) => x.key), 'state_name', 'address', 'bank_details', 'footer_note'].forEach((k) => {
      next[k] = d[k] == null ? '' : String(d[k]);
    });
    return next;
  };
  useEffect(() => { if (prof.data) setF(fromData(prof.data as AnyObj)); }, [prof.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = !!prof.data && isChanged(f, fromData(prof.data as AnyObj));

  const gw = ((prof.data as AnyObj | null)?.gateway ?? {}) as AnyObj;
  const setVal = (k: string, v: string, kind?: InputKind) => {
    setF((p) => ({ ...p, [k]: kind ? sanitize(kind, v) : v }));
    setErrs((e) => (e[k] ? { ...e, [k]: '' } : e));
  };

  const save = async () => {
    const e = compact({
      gstin: checkGst(f.gstin ?? ''),
      pan: checkPan(f.pan ?? ''),
      email: checkEmail(f.email ?? '', 'Billing Email'),
      phone: checkMobile(f.phone ?? '', 'Phone'),
      reminder_days: checkReminderDays(f.reminder_days ?? ''),
      gst_rate: f.gst_rate && (Number(f.gst_rate) < 0 || Number(f.gst_rate) > 100) ? 'Enter a GST rate from 0 to 100.' : '',
    });
    setErrs(e);
    if (Object.keys(e).length) { toast(false, 'Please correct the highlighted fields.'); return; }
    setBusy(true);
    const body: Record<string, unknown> = { ...f };
    ['gst_rate', 'invoice_days_before', 'suspend_after_days'].forEach((k) => {
      if (f[k] !== '') body[k] = Number(f[k]);
    });
    const r = await api.billProfile(body);
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Billing profile saved.' : 'Failed.'));
    if (r.ok) prof.reload();
  };

  if (prof.loading && !prof.data) return <Loading />;
  return (
    <div className="stack" style={{ gap: 16 }}>
      <Card title="Razorpay Gateway Status" icon={<Settings2 />}>
        <div className="cell-sub mb">Read-only status from the backend server <code>.env</code> keys (<code>RAZORPAY_KEY_ID</code>, <code>RAZORPAY_KEY_SECRET</code>, <code>RAZORPAY_WEBHOOK_SECRET</code>).</div>
        <dl className="dl">
          <div><dt>Configured</dt><dd><Badge tone={gw.configured ? 'green' : 'amber'}>{gw.configured ? 'Yes' : 'No'}</Badge></dd></div>
          <div><dt>Mode</dt><dd><Badge tone={gw.mode === 'LIVE' ? 'green' : gw.mode === 'TEST' ? 'blue' : 'grey'}>{gw.mode || 'NOT_SET'}</Badge></dd></div>
          <div><dt>Webhook Secret</dt><dd>{gw.webhook_secret_set ? 'Set' : 'Not set'}</dd></div>
          <div className="full"><dt>Webhook Path</dt><dd className="mono">{gw.webhook_path || '/subscriptions/billing/webhook/'}</dd></div>
        </dl>
      </Card>
      <Card title="Seller & Invoice Settings" icon={<Receipt />}>
        <div className="cell-sub mb">These details appear on every GST tax invoice issued to companies and control automatic renewal invoicing and overdue reminders.</div>
        <div className="form-grid">
          {PROFILE_FIELDS.map((pf) => (
            <Field key={pf.key} label={pf.label} hint={pf.hint} error={errs[pf.key]}>
              <input
                className={`input ${errs[pf.key] ? 'err' : ''}`}
                inputMode={pf.kind === 'digits' ? 'numeric' : pf.kind === 'decimal' ? 'decimal' : undefined}
                maxLength={pf.maxLength}
                placeholder={pf.placeholder}
                value={f[pf.key] ?? ''}
                onChange={(e) => setVal(pf.key, e.target.value, pf.kind)}
              />
            </Field>
          ))}
          <Field label="State" hint="Used to decide CGST + SGST (same state) vs IGST (inter-state) when no GSTIN matches.">
            <select className="select" value={f.state_name ?? ''} onChange={(e) => setVal('state_name', e.target.value)}>
              <option value="">Select state…</option>
              {(states.data ?? []).map((st) => <option key={st.id} value={st.state_name}>{st.state_name}</option>)}
            </select>
          </Field>
          <div className="full"><Field label="Address" hint="Full registered office address printed on invoices."><textarea className="textarea" rows={2} value={f.address ?? ''} onChange={(e) => setVal('address', e.target.value)} /></Field></div>
          <div className="full"><Field label="Bank Details" hint="Shown on proforma/DUE invoices for offline bank transfers (NEFT/RTGS/UPI)."><textarea className="textarea" rows={2} value={f.bank_details ?? ''} onChange={(e) => setVal('bank_details', e.target.value)} /></Field></div>
          <div className="full"><Field label="Footer Note" hint="Optional legal or thank-you message at the bottom of every invoice PDF."><textarea className="textarea" rows={2} value={f.footer_note ?? ''} onChange={(e) => setVal('footer_note', e.target.value)} /></Field></div>
        </div>
        <div style={{ marginTop: 14 }}><button className="btn primary" disabled={busy} onClick={() => void save()}>{busy && <Spinner />}Save Billing Profile</button></div>
      </Card>
      <UnsavedBar dirty={dirty} busy={busy} onSave={() => void save()} onDiscard={() => { if (prof.data) setF(fromData(prof.data as AnyObj)); setErrs({}); }} />
    </div>
  );
}
