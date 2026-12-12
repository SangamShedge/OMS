import { useEffect, useState } from 'react';
import { teamSummary } from '../../services/approvals';

/** Shared count of team approvals waiting for me (sidebar badge). Refreshed every 2 minutes and after each decision. */
let count = 0;
const subs = new Set<(n: number) => void>();
let timer: number | null = null;

export async function refreshTeamCount() {
  if (document.visibilityState !== 'visible') return;
  const r = await teamSummary();
  if (r.ok && r.data) { count = r.data.total; subs.forEach((f) => f(count)); }
}

export function useTeamCount(enabled: boolean, initial = 0) {
  const [n, setN] = useState(initial || count);
  useEffect(() => {
    if (!enabled) return;
    subs.add(setN);
    if (subs.size === 1) { void refreshTeamCount(); timer = window.setInterval(() => void refreshTeamCount(), 120000); }
    return () => { subs.delete(setN); if (!subs.size && timer) { window.clearInterval(timer); timer = null; } };
  }, [enabled]);
  return enabled ? n : 0;
}
