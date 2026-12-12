import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, X } from 'lucide-react';
import { useAuth } from '../core/auth';
import { useNotificationPush } from '../core/useNotificationPush';
import { fmtDateTime } from '../core/format';
import * as svc from '../services/communications';
import type { Notification } from '../models/communications';
import { targetOf } from '../pages/notifications/deepLink';
import { useOpenNotification } from '../pages/notifications/useOpenNotification';

const POLL_MS = 30_000;

/**
 * Push informs the bell when to refresh. Poll only when this browser has not registered for push.
 */
export function NotificationBell() {
  const nav = useNavigate();
  const { status, profile } = useAuth();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[] | null>(null);
  const [err, setErr] = useState('');
  const [preview, setPreview] = useState<Notification | null>(null);
  const previewedIds = useRef(new Set<number>());
  const box = useRef<HTMLDivElement>(null);
  const openOne = useOpenNotification();
  const accountId = status === 'ready' ? profile?.id : undefined;

  useEffect(() => {
    previewedIds.current = new Set();
    setPreview(null);
  }, [accountId]);

  const refreshCount = useCallback(async () => {
    const r = await svc.notifCount();
    if (r.ok && r.data) setCount(r.data.unread_count);
  }, []);
  const onPush = useCallback(async (notificationId: number | undefined, signal: AbortSignal) => {
    void refreshCount();
    const ids = previewedIds.current;
    if (notificationId === undefined || document.hidden || ids.has(notificationId)) return;
    ids.add(notificationId);
    // IDs are sorted descending and before_id is exclusive.
    const r = await svc.notifList({ unread_only: true, before_id: notificationId + 1, limit: 1 });
    const row = r.ok ? r.data?.notifications[0] : undefined;
    if (signal.aborted || document.hidden || row?.id !== notificationId || row.is_read) {
      ids.delete(notificationId);
      return;
    }
    setPreview(row);
  }, [refreshCount]);
  const push = useNotificationPush(accountId, onPush);

  async function openPreview(notification: Notification) {
    setPreview(null);
    const navigated = await openOne(notification);
    if (!navigated && !targetOf(notification)) nav('/notifications');
  }

  useEffect(() => {
    if (status !== 'ready') return;
    void refreshCount();
    const vis = () => { if (!document.hidden) void refreshCount(); };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [status, profile?.organization?.id, refreshCount]);

  useEffect(() => {
    if (status !== 'ready' || push.active) return;
    const t = setInterval(() => { if (!document.hidden) void refreshCount(); }, POLL_MS);
    return () => clearInterval(t);
  }, [push.active, status, refreshCount]);

  useEffect(() => {
    if (status !== 'ready') return;
    window.addEventListener('hrms-notifications-read', refreshCount);
    return () => window.removeEventListener('hrms-notifications-read', refreshCount);
  }, [status, refreshCount]);

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);

  async function toggle() {
    const next = !open; setOpen(next);
    if (!next) return;
    setErr('');
    const r = await svc.notifList({ limit: 8 });
    if (r.ok && r.data) { setItems(r.data.notifications); setCount(r.data.unread_count); } else setErr(r.message || 'Could not load notifications.');
  }
  async function markAll() {
    const r = await svc.notifReadAll();
    if (r.ok) { setItems((x) => x?.map((n) => ({ ...n, is_read: true })) ?? x); setCount(0); }
  }

  return (
    <div className="menu-anchor notification-anchor" ref={box}>
      <button className="icon-btn bell-btn" aria-label={count ? `Notifications, ${count} unread` : 'Notifications'} aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
        <Bell size={20} />{count > 0 && <span className="bell-badge">{count > 99 ? '99+' : count}</span>}
      </button>
      {accountId !== undefined && createPortal(
        <div className="toasts" aria-live="polite">
          {preview && (
            <div className="toast">
              <span className="toast-icon" aria-hidden="true"><Bell size={20} /></span>
              <div className="toast-body">
                <b>{preview.title}</b>
                <span>{preview.body.length > 160 ? preview.body.slice(0, 159).trimEnd() + '?' : preview.body}</span>
                <button type="button" className="link-btn" onClick={() => void openPreview(preview)}>Open notification</button>
              </div>
              <button type="button" className="toast-x" aria-label="Dismiss notification" onClick={() => setPreview(null)}><X size={16} /></button>
            </div>
          )}
        </div>,
        document.body,
      )}
      {open && (
        <div className="bell-pop" role="menu">
          <div className="bell-head"><b>Notifications</b><button className="link-btn" disabled={count === 0} onClick={markAll}><CheckCheck size={14} /> Mark all read</button></div>
          {push.canEnable && <button className="bell-foot" onClick={() => void push.enable()}>Enable desktop notifications</button>}
          <div className="bell-list">
            {err && <div className="bell-empty err-text">{err}</div>}
            {!err && items === null && <div className="bell-empty muted">Loading…</div>}
            {!err && items?.length === 0 && <div className="bell-empty muted">You are all caught up.</div>}
            {items?.map((n) => (
              <button key={n.id} className={`bell-item ${n.is_read ? '' : 'unread'}`} role="menuitem"
                onClick={() => { setOpen(false); void openOne(n); }}
                title={targetOf(n) ? 'Open' : undefined}>
                <span className={`dot ${n.priority === 'HIGH' ? 'high' : ''}`} aria-hidden />
                <span className="txt"><b>{n.title}</b><span>{n.body}</span><em>{fmtDateTime(n.created_at)}</em></span>
              </button>
            ))}
          </div>
          <button className="bell-foot" onClick={() => { setOpen(false); nav('/notifications'); }}>See all notifications</button>
        </div>
      )}
    </div>
  );
}
