import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Settings2, Trash2 } from 'lucide-react';
import { ago, fmtDateTime } from '../core/format';
import { useToast } from '../components/toast';
import { Badge, Card, Empty, Loading, PageHead } from '../components/ui';
import * as api from '../services/api';

export default function Notifications() {
  const nav = useNavigate();
  const toast = useToast();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [items, setItems] = useState<api.PlatformNotif[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [unread, setUnread] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (onlyUnread: boolean, beforeId?: number) => {
    if (beforeId) setLoadingMore(true); else { setItems(null); setError(''); }
    const r = await api.notifList({
      limit: 30,
      ...(onlyUnread ? { unread_only: true } : {}),
      ...(beforeId ? { before_id: beforeId } : {}),
    });
    setLoadingMore(false);
    if (!r.ok || !r.data) { setError(r.message || 'Could not load notifications.'); return; }
    const list = Array.isArray(r.data) ? r.data : (r.data.notifications ?? []);
    setItems((prev) => (beforeId ? [...(prev ?? []), ...list] : list));
    setHasMore(!!r.data.has_more);
    if (typeof r.data.unread_count === 'number') setUnread(r.data.unread_count);
  }, []);

  useEffect(() => { void load(unreadOnly); }, [unreadOnly, load]);

  const markRead = async (n: api.PlatformNotif) => {
    if (n.is_read) return;
    const r = await api.notifMarkRead(n.id);
    if (r.ok) {
      setItems((prev) => (prev ?? []).map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      setUnread((c) => Math.max(0, c - 1));
    } else toast(false, r.message);
  };

  const markAllRead = async () => {
    const r = await api.notifMarkAllRead();
    if (r.ok) {
      setItems((prev) => (unreadOnly ? [] : (prev ?? []).map((x) => ({ ...x, is_read: true }))));
      setUnread(0);
      toast(true, 'All notifications marked as read.');
    } else toast(false, r.message);
  };

  const remove = async (n: api.PlatformNotif) => {
    const r = await api.notifDelete([n.id]);
    if (r.ok) {
      setItems((prev) => (prev ?? []).filter((x) => x.id !== n.id));
      if (!n.is_read) setUnread((c) => Math.max(0, c - 1));
      toast(true, 'Notification deleted.');
    } else toast(false, r.message);
  };

  return (
    <>
      <PageHead
        icon={<Bell />}
        title="Notifications"
        sub={unread > 0 ? `${unread} unread` : 'All caught up'}
        actions={
          <div className="row gap-s">
            {unread > 0 && <button className="btn" onClick={() => void markAllRead()}><CheckCheck size={16} />Mark all read</button>}
            <button className="btn ghost" onClick={() => nav('/support?tab=settings')}><Settings2 size={16} />Alert settings</button>
          </div>
        }
      />
      <Card body={false}>
        <div className="toolbar">
          <div className="chips">
            <button className={`chip ${!unreadOnly ? 'on' : ''}`} onClick={() => setUnreadOnly(false)}>All</button>
            <button className={`chip ${unreadOnly ? 'on' : ''}`} onClick={() => setUnreadOnly(true)}>Unread{unread > 0 ? ` (${unread})` : ''}</button>
          </div>
        </div>
        {error ? (
          <div className="card-body"><div className="alert bad">{error}</div></div>
        ) : !items ? (
          <Loading />
        ) : items.length === 0 ? (
          <Empty icon={<Bell />} title={unreadOnly ? 'No Unread Notifications' : 'No Notifications'} />
        ) : (
          <div>
            {items.map((n) => (
              <div
                key={n.id}
                onClick={() => void markRead(n)}
                style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12,
                  padding: '14px 18px', borderTop: '1px solid var(--border)', cursor: n.is_read ? 'default' : 'pointer',
                  background: n.is_read ? 'transparent' : 'color-mix(in srgb, var(--accent, #2563eb) 6%, transparent)',
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="row gap-s wrap" style={{ alignItems: 'center' }}>
                    <b style={{ fontSize: 14 }}>{n.title}</b>
                    {!n.is_read && <Badge tone="blue">New</Badge>}
                  </div>
                  {(n.message || n.body) && <div className="cell-sub" style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{n.message || n.body}</div>}
                  <div className="cell-sub" style={{ marginTop: 6 }} title={fmtDateTime(n.created_at)}>{ago(n.created_at)}</div>
                </div>
                <button
                  type="button"
                  className="btn ghost icon sm"
                  title="Delete notification"
                  onClick={(e) => { e.stopPropagation(); void remove(n); }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
            {hasMore && (
              <div className="card-body" style={{ textAlign: 'center', borderTop: '1px solid var(--border)' }}>
                <button className="btn" disabled={loadingMore} onClick={() => void load(unreadOnly, items[items.length - 1]?.id)}>
                  {loadingMore ? 'Loading…' : 'Load more'}
                </button>
              </div>
            )}
          </div>
        )}
      </Card>
    </>
  );
}
