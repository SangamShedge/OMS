import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { PageHeader, Card } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect, SearchBox } from '../../components/FilterBar';
import { StatusBadge, ToneBadge } from '../../components/Badge';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { encodeId } from '../../core/idcode';
import { fmtDateTime } from '../../core/format';
import { TICKET_PRIORITIES, TICKET_STATUSES } from '../../models/helpdesk';
import type { TicketStatus } from '../../models/helpdesk';
import * as svc from '../../services/helpdesk';
import { PRIORITY_TEXT, PRIORITY_TONE, STATUS_TEXT } from './labels';
import { RaiseTicketDialog } from './RaiseTicketDialog';

/** /helpdesk/queue: the team's tickets (managers see all, handlers see their department's and the ones assigned to them). */
export default function Queue() {
  const nav = useNavigate(); const { can } = useAuth();
  const [search, setSearch] = useState(''); const [status, setStatus] = useState(''); const [prio, setPrio] = useState(''); const [cat, setCat] = useState('');
  const [mine, setMine] = useState(false); const [unassigned, setUnassigned] = useState(false); const [raise, setRaise] = useState(false);
  const cats = useApi(() => svc.categoryList(), []);
  const list = useApi(() => svc.ticketList({ search, status, priority: prio, category_id: cat ? Number(cat) : undefined, assigned_to_me: mine || undefined, unassigned: unassigned || undefined }), [search, status, prio, cat, mine, unassigned]);
  const s = list.data?.summary;
  const rows = useMemo(() => list.data?.items ?? [], [list.data]);
  const tile = (label: string, n: number | undefined, on: () => void, active: boolean, tone = '') => (
    <button type="button" className={`stat-tile ${active ? 'active' : ''}`} onClick={on}><span className="muted small">{label}</span><b className={tone}>{n ?? 0}</b></button>
  );
  const byStatus = (k: TicketStatus) => s?.by_status[k];
  const pick = (k: TicketStatus) => { setStatus(status === k ? '' : k); setUnassigned(false); };

  return (
    <div className="page">
      <PageHeader title="Helpdesk queue" subtitle="Pick up tickets, answer them and move them forward."
        actions={can('ticket.manage') ? <button className="btn btn-primary" onClick={() => setRaise(true)}><Plus size={16} /> Raise ticket</button> : undefined} />
      <div className="tiles-row">
        {tile('Open', byStatus('OPEN'), () => pick('OPEN'), status === 'OPEN')}
        {tile('In progress', byStatus('IN_PROGRESS'), () => pick('IN_PROGRESS'), status === 'IN_PROGRESS')}
        {tile('On hold', byStatus('ON_HOLD'), () => pick('ON_HOLD'), status === 'ON_HOLD')}
        {tile('Resolved', byStatus('RESOLVED'), () => pick('RESOLVED'), status === 'RESOLVED')}
        {tile('Unassigned', s?.unassigned_open, () => { setUnassigned(!unassigned); setStatus(''); }, unassigned, (s?.unassigned_open ?? 0) > 0 ? 'text-bad' : '')}
      </div>
      <Card flush>
        <FilterBar>
          <SearchBox onSearch={setSearch} placeholder="Search code, title or person" />
          <FilterSelect value={status} onChange={setStatus} placeholder="Any status" options={TICKET_STATUSES.map((x) => ({ value: x, label: STATUS_TEXT[x] }))} />
          <FilterSelect value={prio} onChange={setPrio} placeholder="Any priority" options={TICKET_PRIORITIES.map((x) => ({ value: x, label: PRIORITY_TEXT[x] }))} />
          <FilterSelect value={cat} onChange={setCat} placeholder="All categories" options={(cats.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))} />
          <label className="check-inline"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Assigned to me</label>
        </FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          <DataTable rows={rows} rowKey={(t) => t.id} onRowClick={(t) => nav(`/helpdesk/tickets/${encodeId(t.id)}`)}
            emptyTitle="No tickets found" emptyHint="Try different filters. New tickets appear here when somebody raises one."
            columns={[
              { header: 'Ticket', render: (t) => <div><b>{t.subject}</b><div className="small muted">{t.ticket_code} · {t.category?.name ?? '—'}</div></div> },
              { header: 'Raised by', render: (t) => t.raised_by?.full_name ?? '—', hideOnMobile: true },
              { header: 'Priority', render: (t) => <ToneBadge tone={PRIORITY_TONE[t.priority]}>{PRIORITY_TEXT[t.priority]}</ToneBadge>, hideOnMobile: true },
              { header: 'Assigned to', render: (t) => t.assigned_to?.full_name ?? <span className="text-bad">Unassigned</span>, hideOnMobile: true },
              { header: 'Updated', render: (t) => fmtDateTime(t.updated_at), hideOnMobile: true },
              { header: 'Status', render: (t) => <StatusBadge status={t.status} label={STATUS_TEXT[t.status]} /> },
            ]} />
        </Async>
      </Card>
      <RaiseTicketDialog open={raise} forOthers onClose={() => setRaise(false)} onCreated={(id) => { setRaise(false); nav(`/helpdesk/tickets/${encodeId(id)}`); }} />
    </div>
  );
}
