import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ClipboardCheck } from 'lucide-react';
import { approvalInbox } from '../services/approvals';
import { useCanOpen } from '../core/canOpen';

/** Top-bar shortcut to the approvals inbox (batch 28): shown only while something waits for this person's final decision. */
export function ApprovalsBadge() {
  const [count, setCount] = useState(0);
  const { pathname } = useLocation();
  const allowed = useCanOpen()('/approvals');
  useEffect(() => {
    let alive = true;
    if (!allowed) { setCount(0); return undefined; }
    const load = async () => {
      if (document.visibilityState !== 'visible') return;
      const r = await approvalInbox();
      if (alive && r.ok) setCount((r.data ?? []).length);
    };
    void load();
    const t = window.setInterval(() => void load(), 120000);
    return () => { alive = false; window.clearInterval(t); };
  }, [pathname === '/approvals', allowed]);
  if (!count) return null;
  return <NavLink to="/approvals" className="icon-btn" title={`${count} approval${count === 1 ? '' : 's'} waiting for you`} aria-label="Approvals inbox" style={{ position: 'relative' }}>
    <ClipboardCheck size={19} aria-hidden="true" />
    <span className="badge pending" style={{ position: 'absolute', top: -4, right: -6, padding: '0 5px', fontSize: 11, lineHeight: '16px' }}>{count > 99 ? '99+' : count}</span>
  </NavLink>;
}
