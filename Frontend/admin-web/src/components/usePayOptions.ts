import { useEffect, useState } from 'react';
import { payOptions } from '../services/disbursements';
import type { PayOptions, PaySourceOption, PaymentSource } from '../services/disbursements';
import { useAuth } from '../core/auth';

/**
 * Batch 33: which payment types may be paid directly (provider payout) right now.
 * One request per page load, shared by every screen; call resetPayOptions() after the settings change.
 * "Pay directly" shows only where the server says direct_pay; manual pay is always there.
 */
let cache: Promise<PayOptions | null> | null = null;
export function resetPayOptions() { cache = null; }

export function usePayOptions() {
  const { can } = useAuth();
  const allowed = ['payroll.finalize', 'reimbursement.pay', 'expense.manage', 'fnf.approve', 'loan.manage', 'disbursement.initiate', 'disbursement.configure'].some(can);
  const [opts, setOpts] = useState<PayOptions | null>(null);
  useEffect(() => {
    if (!allowed) return;
    let alive = true;
    if (!cache) cache = payOptions().then((r) => (r.ok ? r.data : null));
    void cache.then((o) => { if (alive) setOpts(o); });
    return () => { alive = false; };
  }, [allowed]);
  const source = (s: PaymentSource): PaySourceOption | undefined => opts?.sources?.find((x) => x.source_type === s);
  return { opts, source, direct: (s: PaymentSource) => !!source(s)?.direct_pay };
}
