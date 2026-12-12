import { useCallback, useEffect, useState } from 'react';
import { CheckCheck, ChevronRight, Trash2 } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async, EmptyState } from '../../components/EmptyState';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { fmtDateTime } from '../../core/format';
import * as svc from '../../services/communications';
import type { Notification } from '../../models/communications';
import { targetOf } from './deepLink';
import { useOpenNotification } from './useOpenNotification';
import './notifications.css';

/**
 * Notifications. Click a row to go to what it is about (it is marked read on the way).
 * Delete exists only for notifications you have already read: an unread one has no delete button,
 * so nothing is thrown away unseen. "Delete all read" clears every read one that is loaded.
 */
export default function Notifications() {
  const toast = useToast();
  const confirm = useConfirm();
  const openOne = useOpenNotification();
  const [view, setView] = useState<'all' | 'unread' | 'read'>('all');
  const unreadOnly = view === 'unread';
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (append: boolean, beforeId?: number) => {
    if (!append) setLoading(true);
    const r = await svc.notifList({ unread_only: unreadOnly || undefined, limit: view === 'read' ? 100 : 30, before_id: beforeId });
    if (!r.ok || !r.data) { setError(r.message || 'Could not load notifications.'); setLoading(false); return; }
    setError(null); setUnread(r.data.unread_count); setMore(r.data.has_more);
    setItems((x) => (append ? [...x, ...r.data!.notifications] : r.data!.notifications));
    setLoading(false);
  }, [unreadOnly, view]);
  useEffect(() => { void load(false); }, [load]);

  async function markAll() {
    setBusy(true);
    const r = await svc.notifReadAll();
    setBusy(false); toast.result(r);
    if (r.ok) { setItems((x) => x.map((n) => ({ ...n, is_read: true }))); setUnread(0); if (unreadOnly) setItems([]); }
  }
  async function remove(n: Notification) {
    if (!n.is_read) return; // never delete an unread one
    const r = await svc.notifDelete([n.id]);
    if (r.ok) setItems((x) => x.filter((i) => i.id !== n.id)); else toast.result(r);
  }
  async function removeRead() {
    const ids = items.filter((n) => n.is_read).map((n) => n.id);
    if (!ids.length) return;
    if (!(await confirm({ title: 'Delete read notifications', message: `${ids.length} notification(s) you have already read will be deleted for good. Unread ones are kept.`, confirmText: 'Delete', danger: true }))) return;
    setBusy(true);
    const r = await svc.notifDelete(ids);
    setBusy(false); toast.result(r);
    if (r.ok) setItems((x) => x.filter((n) => !n.is_read));
  }

  const shown = view === 'read' ? items.filter((n) => n.is_read) : items;
  const readCount = items.filter((n) => n.is_read).length;
  return (
    <div className="notif-page">
      <PageHeader title="Notifications" subtitle={unread ? `${unread} unread` : 'You are all caught up.'}
        actions={<div className="row-actions">
          <button className="btn" disabled={busy || unread === 0} title={unread === 0 ? 'Nothing unread' : undefined} onClick={markAll}><CheckCheck size={16} /> Mark all read</button>
          {readCount > 0 && <button className="btn" disabled={busy} onClick={removeRead}><Trash2 size={16} /> Delete all read</button>}
        </div>} />
      <div className="seg" role="group" aria-label="Show" style={{ marginBottom: 12 }}>
        <button type="button" className={view === 'all' ? 'active' : ''} onClick={() => setView('all')}>All</button>
        <button type="button" className={view === 'unread' ? 'active' : ''} onClick={() => setView('unread')}>Unread</button>
        <button type="button" className={view === 'read' ? 'active' : ''} onClick={() => setView('read')}>Read</button>
      </div>
      <Banner kind="info">Click a notification to open the page it is about. You can delete a notification only after it has been read.</Banner>
      <Card flush>
        <Async loading={loading} error={error} hasData={!error} onRetry={() => load(false)}>
          {shown.length === 0 ? <EmptyState title={unreadOnly ? 'No unread notifications' : view === 'read' ? 'No read notifications' : 'No notifications yet'} hint="New ones appear here and on the bell." /> : (
            <ul className="notif-list">
              {shown.map((n) => {
                const go = !!targetOf(n);
                return (
                  <li key={n.id} className={`notif-row ${n.is_read ? '' : 'unread'}`}>
                    <button className="notif-main" onClick={() => void openOne(n).then(() => setItems((x) => x.map((i) => (i.id === n.id ? { ...i, is_read: true } : i))))}>
                      <span className={`dot ${n.priority === 'HIGH' ? 'high' : ''}`} aria-hidden />
                      <span className="txt"><b>{n.title}</b><span>{n.body}</span><em>{fmtDateTime(n.created_at)}{!n.is_read ? ' · unread' : ''}</em></span>
                      {go && <ChevronRight size={16} className="muted" />}
                    </button>
                    {n.is_read
                      ? <button className="icon-btn" aria-label="Delete notification" title="Delete" onClick={() => remove(n)}><Trash2 size={16} /></button>
                      : <span className="icon-btn disabled" title="Read it first, then you can delete it" aria-hidden><Trash2 size={16} /></span>}
                  </li>
                );
              })}
            </ul>
          )}
          {more && <div style={{ padding: 12, textAlign: 'center' }}><button className="btn" onClick={() => load(true, items[items.length - 1]?.id)}>Load older</button></div>}
        </Async>
      </Card>
    </div>
  );
}
