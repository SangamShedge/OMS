import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { StatusBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { Card, PageHeader } from '../../components/Page';
import { ServerPager } from '../../components/ServerPager';
import { useApi } from '../../core/useApi';
import { encodeId } from '../../core/idcode';
import { fmtDate } from '../../core/format';
import { REVIEW_STATUS } from '../../models/performance';
import type { Review } from '../../models/performance';
import * as svc from '../../services/performance';
import { Stars } from './Stars';

const TONE = { PENDING_SELF: 'PENDING', PENDING_MANAGER: 'PENDING', PENDING_HR: 'INFO', FINAL: 'APPROVED' } as const;
const columns = (team: boolean) => [
  { header: 'Employee', render: (r: Review) => <><b>{r.employee.name}</b><div className="small muted">{r.employee.employee_code}{r.employee.department ? ` · ${r.employee.department}` : ''}</div></> },
  { header: 'Cycle', render: (r: Review) => r.cycle.name, hideOnMobile: true },
  { header: 'Manager', render: (r: Review) => r.manager?.name ?? '—', hideOnMobile: true },
  ...(team ? [] : [{ header: 'Self', render: (r: Review) => (r.self_rating ? <Stars value={r.self_rating} /> : <span className="muted">—</span>), hideOnMobile: true }]),
  { header: team ? 'Status' : 'Manager rating', render: (r: Review) => (team ? <StatusBadge status={TONE[r.status]} label={REVIEW_STATUS[r.status]} /> : r.manager_rating ? <Stars value={r.manager_rating} /> : <span className="muted">—</span>), hideOnMobile: !team },
  ...(team ? [] : [{ header: 'Final', render: (r: Review) => (r.final_rating ? <Stars value={r.final_rating} /> : <StatusBadge status={TONE[r.status]} label={REVIEW_STATUS[r.status]} />) }]),
];

/** Performance reviews: every review (HR / view all) or my team's (managers). `team` = only the ones waiting for my manager review. */
export default function Reviews({ team = false }: { team?: boolean }) {
  const nav = useNavigate();
  const [cycle, setCycle] = useState(''); const [status, setStatus] = useState(''); const [page, setPage] = useState(1);
  const cycles = useApi(() => svc.cycleList(), []);
  const q = useApi(() => (team ? svc.reviewTeam(cycle ? Number(cycle) : undefined).then((r) => ({ ...r, data: r.ok ? { items: r.data ?? [], pagination: undefined } : null })) : svc.reviewList({ cycle_id: cycle ? Number(cycle) : undefined, status: status || undefined, page })), [team, cycle, status, page]);
  const open = (r: Review) => nav(`/performance/reviews/${encodeId(r.id)}`);
  return (
    <div className="perf-page">
      <PageHeader title={team ? 'Team reviews' : 'Performance reviews'} subtitle={team ? 'Reviews waiting for your rating as manager.' : 'Every review: the employee’s own, the manager’s and the final rating.'} />
      <Card flush>
        <FilterBar>
          <FilterSelect value={cycle} onChange={(v) => { setCycle(v); setPage(1); }} placeholder="All cycles" options={(cycles.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))} />
          {!team && <FilterSelect value={status} onChange={(v) => { setStatus(v); setPage(1); }} placeholder="Any step" options={Object.entries(REVIEW_STATUS).map(([value, label]) => ({ value, label }))} />}
        </FilterBar>
        <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
          <DataTable rows={q.data?.items ?? []} rowKey={(r) => r.id} onRowClick={open} columns={columns(team)}
            emptyTitle={team ? 'Nothing is waiting for you' : 'No reviews yet'} emptyHint={team ? 'When your team finishes their self review, it appears here.' : 'Start a review cycle on the Cycles tab to create reviews.'}
            actions={[{ label: 'Open', icon: <Eye size={16} />, inline: true, onClick: open }]} />
          <ServerPager pagination={q.data?.pagination} page={page} onPage={setPage} noun="reviews" />
        </Async>
      </Card>
      {!team && cycles.data && cycles.data.length > 0 && <div className="small muted" style={{ marginTop: 8 }}>Latest cycle: {cycles.data[0].name} ({fmtDate(cycles.data[0].period_start)} – {fmtDate(cycles.data[0].period_end)}).</div>}
    </div>
  );
}
