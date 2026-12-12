import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Palmtree, UserX, Users } from 'lucide-react';
import { Async, EmptyState } from '../../components/EmptyState';
import { Avatar } from '../../components/Avatar';
import { Card, PageHeader } from '../../components/Page';
import { Glance, GlanceRow } from '../../components/Detail';
import { StatusBadge, ToneBadge } from '../../components/Badge';
import { SearchBox } from '../../components/FilterBar';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { encodeId } from '../../core/idcode';
import * as svc from '../../services/approvals';
import './team.css';

/** My team (batch 32): the people who report to me, with today's attendance and leave. */
export default function MyTeam() {
  const { can } = useAuth();
  const q = useApi(() => svc.myTeam(), []);
  const [s, setS] = useState('');
  const rows = q.data ?? [];
  const shown = rows.filter((r) => !s || `${r.name} ${r.employee_code} ${r.designation ?? ''}`.toLowerCase().includes(s.toLowerCase()));
  const present = rows.filter((r) => r.today.attendance_status && ['PRESENT', 'HALF_DAY', 'INCOMPLETE'].includes(r.today.attendance_status)).length;
  const leave = rows.filter((r) => r.today.on_leave).length;
  const openable = can('employee.view_all') || can('employee.view_team');
  return <div className="page stack">
    <PageHeader title="My team" subtitle="People who report to you, and where they are today." />
    <Async loading={q.loading && !q.data} error={q.error} hasData={!!q.data} onRetry={q.retry}>
      <GlanceRow>
        <Glance icon={<Users size={18} />} tone="blue" label="Team" value={rows.length} hint={`${rows.filter((r) => r.is_direct).length} direct`} />
        <Glance icon={<CalendarCheck size={18} />} tone="green" label="Checked in today" value={present} />
        <Glance icon={<Palmtree size={18} />} tone="teal" label="On leave today" value={leave} />
        <Glance icon={<UserX size={18} />} tone="rose" label="Not in yet" value={Math.max(rows.length - present - leave, 0)} />
      </GlanceRow>
      {rows.length === 0 ? <Card><EmptyState title="No one reports to you" hint="People appear here when “Reports to” on their profile is set to you." /></Card> : <>
        <SearchBox onSearch={setS} placeholder="Search your team" />
        <div className="team-grid">
          {shown.map((r) => {
            const body = <>
              <Avatar name={r.name} src={r.profile_photo} size={48} />
              <div className="team-card-id"><b>{r.name}</b><span className="small muted">{[r.designation, r.department].filter(Boolean).join(' · ') || r.employee_code}</span></div>
              <div className="team-card-tags">
                {r.today.on_leave ? <ToneBadge tone="info">On leave</ToneBadge> : r.today.attendance_status ? <StatusBadge status={r.today.attendance_status} /> : <ToneBadge tone="neutral">Not in yet</ToneBadge>}
                {!r.is_direct && <ToneBadge tone="neutral">Indirect</ToneBadge>}
              </div>
            </>;
            return openable ? <Link key={r.id} to={`/employees/${encodeId(r.id)}`} className="card hover team-card">{body}</Link> : <div key={r.id} className="card team-card">{body}</div>;
          })}
        </div>
      </>}
    </Async>
  </div>;
}
