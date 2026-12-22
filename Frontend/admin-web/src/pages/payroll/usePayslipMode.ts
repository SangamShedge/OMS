import { useEffect, useState } from 'react';
import { useAuth } from '../../core/auth';
import type { PayslipMode } from '../../models/payroll';
import * as svc from '../../services/payroll';

const PAYROLL_READ_CODES = ['settings.manage', 'payroll.view_all', 'payroll.generate', 'payroll.finalize', 'salary.assign'];

const cache = new Map<number, PayslipMode | null>();
const inflight = new Map<number, Promise<PayslipMode | null>>();

export const SIMPLE_MODE_HINT = 'Only used in Full payslip mode.';

export function setCachedPayslipMode(orgId: number | null | undefined, mode: PayslipMode | null) {
  if (!orgId) return;
  cache.set(orgId, mode);
}

/**
 * Returns the active organization's payslip_mode ('SIMPLE' | 'FULL' | null).
 * Fails open (isSimple = false) while loading, when unknown, or when the user lacks payroll read access.
 */
export function usePayslipMode(): { mode: PayslipMode | null; isSimple: boolean; loading: boolean } {
  const { org, canAny } = useAuth();
  const orgId = org?.id ?? 0;
  const allowed = canAny(PAYROLL_READ_CODES);
  const [mode, setMode] = useState<PayslipMode | null>(() => (orgId && cache.has(orgId) ? (cache.get(orgId) ?? null) : null));
  const [loading, setLoading] = useState<boolean>(() => Boolean(orgId && allowed && !cache.has(orgId)));

  useEffect(() => {
    if (!orgId || !allowed) { setMode(null); setLoading(false); return; }
    if (cache.has(orgId)) { setMode(cache.get(orgId) ?? null); setLoading(false); return; }
    let active = true;
    setLoading(true);
    let p = inflight.get(orgId);
    if (!p) {
      p = svc.settingsGet().then((r) => {
        const next: PayslipMode | null = r.ok && r.data?.payslip_mode ? r.data.payslip_mode : null;
        cache.set(orgId, next);
        inflight.delete(orgId);
        return next;
      });
      inflight.set(orgId, p);
    }
    void p.then((next) => {
      if (!active) return;
      setMode(next);
      setLoading(false);
    });
    return () => { active = false; };
  }, [orgId, allowed]);

  return { mode, isSimple: mode === 'SIMPLE', loading };
}
