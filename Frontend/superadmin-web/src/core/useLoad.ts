import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApiResult } from './types';

/** Runs a loader on mount (and when deps change). Returns data, loading, error and reload(). */
export function useLoad<T>(fn: () => Promise<ApiResult<T>>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const seq = useRef(0);
  const run = useCallback(async () => {
    const n = ++seq.current;
    setLoading(true);
    const r = await fn();
    if (n !== seq.current) return;
    setLoading(false);
    if (r.ok) { setData(r.data); setError(''); } else setError(r.message || 'Could not load.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { run(); }, [run]);
  return { data, setData, loading, error, reload: run };
}
