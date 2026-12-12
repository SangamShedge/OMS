import { useNavigate } from 'react-router-dom';
import { Pin } from 'lucide-react';
import { ToneBadge } from '../../../components/Badge';
import { fmtDate } from '../../../core/format';
import type { AnnouncementRow, Holiday } from '../../../models/dashboard';
import { Panel, nice } from './charts';
import { formatDistanceToNow } from 'date-fns';

export function HolidaysCard({ rows, failed }: { rows?: Holiday[]; failed?: boolean }) {
  const nav = useNavigate();
  return (
    <Panel title="Upcoming holidays" failed={failed} right={<button className="link" onClick={() => nav('/holidays')}>All</button>}>
      {rows && (rows.length === 0 ? <div className="muted small">No holidays coming up.</div> : (
        <div className="mini-list">{rows.map((h) => (
          <div className="mini-row static" key={h.date + h.name}>
            <span className="mini-main"><b>{h.name}</b><small>{fmtDate(h.date)}</small></span>
            {h.is_optional ? <ToneBadge tone="info">Optional</ToneBadge> : <span className="small muted">{nice(h.holiday_type)}</span>}
          </div>
        ))}</div>
      ))}
    </Panel>
  );
}

export function AnnouncementsCard({ rows, failed }: { rows?: AnnouncementRow[]; failed?: boolean }) {
  const nav = useNavigate();
  return (
    <Panel title="Announcements" failed={failed} right={<button className="link" onClick={() => nav('/announcements')}>All</button>}>
      {rows && (rows.length === 0 ? <div className="muted small">Nothing new.</div> : (
        <div className="mini-list">{rows.map((a) => (
          <button type="button" className="mini-row" key={a.id} onClick={() => nav('/announcements')}>
            <span className="mini-main"><b>{a.is_pinned && <Pin size={12} />} {a.title}</b><small>{formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}</small></span>
            {a.priority && a.priority !== 'NORMAL' && <ToneBadge tone={a.priority === 'HIGH' || a.priority === 'URGENT' ? 'bad' : 'info'}>{nice(a.priority)}</ToneBadge>}
          </button>
        ))}</div>
      ))}
    </Panel>
  );
}
