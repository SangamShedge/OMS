/**
 * useApi.ts: LOAD DATA FOR A PAGE.
 *   const list = useApi(() => svc.branchList(), [deps]);
 * gives list.data, list.loading, list.error, list.reload() (refresh quietly after a save) and list.retry().
 * It re-runs when `deps` change (search text, filters) and ignores answers from outdated calls.
 * Pair it with <Async> to show skeleton / error / content without repeating that code in every page.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApiResult } from '../models/common';

/** { data, loading, error, reload } around a service call. Re-runs when `deps` change. */
export function useApi<T>(call: () => Promise<ApiResult<T>>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [raw, setRaw] = useState<Record<string, unknown>>({});
  const seq = useRef(0);
  const callRef = useRef(call);
  callRef.current = call;

  const load = useCallback(async (silent: boolean) => {
    const id = ++seq.current;
    if (!silent) setLoading(true);
    const r = await callRef.current();
    if (id !== seq.current) return; // a newer call replaced this one
    if (r.ok) { setData(r.data); setError(null); setRaw(r.raw); }
    else { setError(r.message || 'Could not load data.'); }
    setLoading(false);
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(false); }, deps);

  return { data, loading, error, raw, reload: () => load(true), retry: () => load(false) };
}
