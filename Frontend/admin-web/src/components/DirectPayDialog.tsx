import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Landmark, Smartphone } from 'lucide-react';
import { Modal } from './Modal';
import { Banner } from './Page';
import { useAuth } from '../core/auth';
import { fmtInr } from '../core/format';
import { explain } from '../core/helpers';
import { vendorDetail } from '../services/business';
import type { VendorPayoutBeneficiary } from '../models/business';
import { bulkInitiate, initiate, payoutStatus } from '../services/disbursements';
import type { BulkResult, PaymentRail, PaymentSource, Payout, PayoutRequest } from '../services/disbursements';
import './direct-pay.css';

export interface DirectPayTarget {
  id: number;
  name: string;
  amount: string;
  vendorId?: number;
  upiAvailable?: boolean;
}

interface Attempt {
  key: string;
  request: PayoutRequest;
  balanceAtSubmission: string;
  payout?: Payout;
}

const rails: { value: PaymentRail; label: string; icon: typeof Landmark }[] = [
  { value: 'BANK_TRANSFER', label: 'Bank transfer', icon: Landmark },
  { value: 'UPI', label: 'UPI', icon: Smartphone },
];

const processing = (payout: Payout) => ['RESERVED', 'PENDING', 'UNKNOWN'].includes(payout.status);
function statusLabel(payout: Payout) {
  switch (payout.status) {
    case 'SUCCEEDED': return payout.sandbox ? 'Sandbox succeeded' : 'Paid';
    case 'FAILED': return 'Failed';
    case 'REVIEW_REQUIRED': return 'Finance review required';
    case 'AWAITING_APPROVAL': return 'Waiting for a second person to approve';
    case 'CANCELLED': return 'Cancelled';
    case 'UNKNOWN': return 'Processing · outcome unconfirmed';
    default: return 'Processing';
  }
}

function readAttempt(key: string): Attempt | undefined {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? undefined; }
  catch { return undefined; }
}

function errorText(error: unknown): string {
  if (typeof error === 'string') return error;
  if (Array.isArray(error)) return error.map(errorText).join(' ');
  if (error && typeof error === 'object') return Object.values(error).map(errorText).join(' ');
  return 'The payout could not be accepted.';
}

export function DirectPayDialog({ source, targets, bulk = false, onClose, onPaid }: {
  source: PaymentSource;
  targets: DirectPayTarget[];
  bulk?: boolean;
  onClose: () => void;
  onPaid: () => void;
}) {
  const { profile } = useAuth();
  const organizationId = profile?.organization?.id;
  const prefix = `om_payout:${organizationId}:${source}:`;
  const [attempts, setAttempts] = useState<Record<number, Attempt | undefined>>(() =>
    Object.fromEntries(targets.map((target) => [target.id, readAttempt(prefix + target.id)])));
  const [chosen, setChosen] = useState(() => new Set(bulk ? [] : targets.map((target) => target.id)));
  const [rail, setRail] = useState<PaymentRail>('BANK_TRANSFER');
  const [amount, setAmount] = useState(targets[0]?.amount ?? '');
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [beneficiary, setBeneficiary] = useState<VendorPayoutBeneficiary>();
  const lock = useRef(false);
  const refresh = useRef(onPaid);
  refresh.current = onPaid;
  const vendorId = targets[0]?.vendorId;

  useEffect(() => {
    if (!vendorId) return;
    let active = true;
    void vendorDetail(vendorId).then((response) => {
      if (active) setBeneficiary(response.data?.payout_beneficiary);
    });
    return () => { active = false; };
  }, [vendorId]);

  function saveAttempt(id: number, attempt?: Attempt) {
    if (attempt) localStorage.setItem(prefix + id, JSON.stringify(attempt));
    else localStorage.removeItem(prefix + id);
    setAttempts((previous) => ({ ...previous, [id]: attempt }));
  }

  useEffect(() => {
    const pending = Object.values(attempts).filter((attempt) => attempt?.payout && (processing(attempt.payout) || attempt.payout.status === 'REVIEW_REQUIRED'));
    if (!pending.length) return;
    let active = true;
    let timeout: number;
    async function poll() {
      const results = await Promise.all(pending.map(async (attempt) =>
        [attempt!, await payoutStatus(attempt!.payout!.payout_id)] as const));
      if (!active) return;
      let changed = false;
      let paid = false;
      for (const [attempt, response] of results) {
        const payout = response.data;
        if (!response.ok || !payout) {
          setErrors((previous) => ({ ...previous, [attempt.request.source_id]: explain(response) }));
          continue;
        }
        setErrors((previous) => ({ ...previous, [payout.source_id]: '' }));
        if (payout.status !== attempt.payout?.status || payout.provider_reference !== attempt.payout.provider_reference) {
          changed = true;
          try { localStorage.setItem(prefix + payout.source_id, JSON.stringify({ ...attempt, payout })); } catch { /* Keep the status in memory. */ }
          setAttempts((previous) => ({ ...previous, [payout.source_id]: { ...attempt, payout } }));
          paid ||= payout.status === 'SUCCEEDED' && !payout.sandbox;
        }
      }
      if (paid) refresh.current();
      if (!changed) timeout = window.setTimeout(poll, 5000);
    }
    timeout = window.setTimeout(poll, 3000);
    return () => { active = false; window.clearTimeout(timeout); };
  }, [attempts, prefix]);

  const payable = targets.filter((target) => chosen.has(target.id) && !attempts[target.id]?.payout);
  const railUnavailable = rail === 'UPI'
    ? source === 'SALARY' || (source === 'REIMBURSEMENT' && targets[0]?.upiAvailable === false) || beneficiary?.upi_configured === false
    : beneficiary?.bank_transfer_configured === false;
  const hasRetry = payable.some((target) => attempts[target.id] && !attempts[target.id]?.payout);
  const amountValid = bulk || (/^\d+(?:\.\d{1,2})?$/.test(amount) && Number(amount) >= 1 && Number(amount) <= Number(targets[0]?.amount));
  const sendable = Boolean(organizationId) && payable.length > 0 && payable.length <= 100 && payable.every((target) =>
    attempts[target.id] || (Number(target.amount) >= 1 && amountValid && !railUnavailable));

  async function submit() {
    if (!sendable || lock.current) return;
    lock.current = true;
    setBusy(true);
    setNotice('');
    async function sendRequest() {
      const entries = payable.map((target) => {
        const cached = readAttempt(prefix + target.id);
        const attempt = cached ?? attempts[target.id] ?? {
          key: crypto.randomUUID(),
          balanceAtSubmission: target.amount,
          request: {
            source_type: source, source_id: target.id, payment_mode: rail,
            amount: source === 'SALARY' && !bulk ? amount : target.amount,
          },
        };
        if (attempt.payout) {
          setAttempts((previous) => ({ ...previous, [target.id]: attempt }));
          throw new Error('A payout already exists for this record. Check its status below.');
        }
        saveAttempt(target.id, attempt);
        return [target.id, attempt, Boolean(cached ?? attempts[target.id])] as const;
      });
      const handle = (id: number, attempt: Attempt, item: BulkResult, retry: boolean) => {
        if ('payout_id' in item) {
          saveAttempt(id, { ...attempt, payout: item });
          setErrors((previous) => ({ ...previous, [id]: '' }));
          if (item.status === 'SUCCEEDED' && !item.sandbox) refresh.current();
        } else {
          if (!retry && item.status_code >= 400 && item.status_code < 500) saveAttempt(id);
          setErrors((previous) => ({ ...previous, [id]: errorText(item.error) }));
        }
      };
      if (bulk) {
        const response = await bulkInitiate(entries.map(([, attempt]) => ({ ...attempt.request, idempotency_key: attempt.key })));
        if (!response.ok || !response.data) {
          if (response.status >= 400 && response.status < 500) entries.forEach(([id, , retry]) => { if (!retry) saveAttempt(id); });
          setNotice(explain(response));
          return;
        }
        for (const [id, attempt, retry] of entries) {
          const item = response.data.items.find((entry) => entry.source_id === id);
          if (item) handle(id, attempt, item, retry);
          else setErrors((previous) => ({ ...previous, [id]: 'No result received. Retry the same request to recover the status.' }));
        }
      } else {
        const [id, attempt, retry] = entries[0];
        const response = await initiate(attempt.request, attempt.key);
        handle(id, attempt, response.ok && response.data
          ? response.data : { source_id: id, status_code: response.status, error: explain(response) }, retry);
      }
    }
    try {
      if (navigator.locks) await navigator.locks.request(prefix, sendRequest);
      else await sendRequest();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Unable to track the payout safely.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal open title={bulk ? 'Bulk Direct Pay' : 'Direct Pay'} onClose={() => { if (!lock.current) onClose(); }} closeOnOverlay={false} width={bulk ? 690 : 520}
      footer={<>
        <button type="button" className="btn" disabled={busy} onClick={onClose}>Close</button>
        {payable.length > 0 && <button type="button" className="btn btn-primary" disabled={!sendable || busy} onClick={() => void submit()}>
          <ArrowUpRight size={16} />{busy ? 'Submitting…' : hasRetry ? 'Resume submission' : bulk ? `Confirm ${payable.length} payouts` : 'Confirm direct payout'}
        </button>}
      </>}>
      <div className="stack-sm direct-pay">
        <Banner kind="info">Confirming sends the payout request to your configured provider. Payment is recorded after confirmed live success.</Banner>
        {notice && <Banner kind="error">{notice}</Banner>}
        {hasRetry && <Banner kind="warn">A previous submission has no confirmed response. Resuming uses the original amount, payment method, and request key.</Banner>}
        {bulk && payable.length > 0 && <p className="small muted">
          {payable.length} selected · {fmtInr(payable.reduce((total, target) => total + Number(attempts[target.id]?.request.amount ?? target.amount), 0))}
        </p>}
        {bulk && payable.length > 100 && <Banner kind="warn">Select up to 100 employees per submission.</Banner>}
        <div className="direct-pay-rows">
          {targets.map((target) => {
            const attempt = attempts[target.id];
            const payout = attempt?.payout;
            const partialSettled = source === 'SALARY' && !!attempt && !!payout &&
              Number(target.amount) > 0 &&
              Math.round(Number(target.amount) * 100) <= Math.round(Number(attempt.balanceAtSubmission) * 100) - Math.round(Number(payout.amount) * 100);
            return <div className="direct-pay-recipient" key={target.id}>
              <div className="row-between">
                <label className="check-inline">
                  {bulk && <input type="checkbox" checked={chosen.has(target.id)} disabled={busy || !!payout}
                    onChange={(event) => { const checked = event.target.checked; setChosen((previous) => {
                      const next = new Set(previous); if (checked) next.add(target.id); else next.delete(target.id); return next;
                    }); }} />}
                  <strong>{target.name}</strong>
                </label>
                <b>{fmtInr(payout?.amount ?? attempt?.request.amount ?? (bulk ? target.amount : amount))}</b>
              </div>
              {payout && <div className="small">
                <b>{statusLabel(payout)}</b> · {payout.provider === 'RAZORPAYX' ? 'RazorpayX' : 'Cashfree'} · {payout.payment_mode === 'UPI' ? 'UPI' : 'Bank transfer'}
                {payout.sandbox && <span className="direct-pay-sandbox">Sandbox</span>}
                {payout.provider_reference && <div className="muted">Reference {payout.provider_reference}</div>}
                {payout.status === 'REVIEW_REQUIRED' && <div>Wait for finance reconciliation before paying this record again.</div>}
                {(payout.status === 'FAILED' || (payout.status === 'SUCCEEDED' && (payout.sandbox || partialSettled))) &&
                  <button type="button" className="btn btn-sm" disabled={busy}
                    onClick={() => { saveAttempt(target.id); if (!bulk) setAmount(target.amount); }}>
                    {payout.status === 'FAILED' ? 'Prepare a new attempt' : payout.sandbox ? 'Prepare another payout' : 'Pay remaining balance'}
                  </button>}
              </div>}
              {errors[target.id] && <div className="err" role="alert">{errors[target.id]}</div>}
            </div>;
          })}
        </div>
        {!bulk && source === 'SALARY' && !attempts[targets[0]?.id] &&
          <label className="field">Amount (INR)<input className="input" inputMode="decimal" value={amount} disabled={busy}
            onChange={(event) => setAmount(event.target.value)} /><span className="hint">Available balance {fmtInr(targets[0]?.amount)}</span></label>}
        {(bulk || !attempts[targets[0]?.id]?.payout) && <div className="direct-pay-rails" role="group" aria-label="Payment method">
          {rails.filter((option) => source !== 'SALARY' || option.value === 'BANK_TRANSFER').map(({ value, label, icon: Icon }) => (
            <button type="button" key={value} className="btn" aria-pressed={rail === value} disabled={busy || (!bulk && hasRetry)} onClick={() => setRail(value)}>
              <Icon size={18} />{label}
            </button>
          ))}
        </div>}
        {beneficiary?.bank_account_last_four && rail === 'BANK_TRANSFER' && <span className="small muted">Saved account ending in {beneficiary.bank_account_last_four}</span>}
        {railUnavailable && <Banner kind="warn">The beneficiary’s selected payment method is missing. Update the saved beneficiary details or choose another method.</Banner>}
      </div>
    </Modal>
  );
}
