import { useEffect, useState } from 'react';
import { approvalInbox } from '../../services/approvals';

let count = 0;
const subs = new Set<(n: number) => void>();
let timer: number | null = null;

export async function refreshInboxCount() {
  if (document.visibilityState !== 'visible') return;
  const r = await approvalInbox();
  if (r.ok && r.data) { count = r.data.length; subs.forEach((f) => f(count)); }
}

export function useInboxCount(enabled: boolean) {
  const [n, setN] = useState(count);
  useEffect(() => {
    if (!enabled) return;
    subs.add(setN);
    if (subs.size === 1) {
      void refreshInboxCount();
      timer = window.setInterval(() => void refreshInboxCount(), 120000);
    }
    return () => {
      subs.delete(setN);
      if (!subs.size && timer) { window.clearInterval(timer); timer = null; }
    };
  }, [enabled]);
  return enabled ? n : 0;
}
