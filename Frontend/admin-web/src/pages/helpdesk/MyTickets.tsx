import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { PageHeader, Card } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { StatusBadge, ToneBadge } from '../../components/Badge';
import { Tabs } from '../../components/Tabs';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { encodeId } from '../../core/idcode';
import { fmtDateTime } from '../../core/format';
import { TICKET_STATUSES } from '../../models/helpdesk';
import * as svc from '../../services/helpdesk';
import { PRIORITY_TEXT, PRIORITY_TONE, STATUS_TEXT } from './labels';
import { RaiseTicketDialog } from './RaiseTicketDialog';

/** /helpdesk/my: tickets I raised, and (if any) tickets assigned to me to work on. */
export default function MyTickets() {
  const nav = useNavigate(); const { can } = useAuth();
  const [view, setView] = useState<'raised' | 'assigned'>('raised'); const [status, setStatus] = useState('');
  const [raise, setRaise] = useState(false);
  const assigned = useApi(() => svc.myTickets('assigned'), []); // only to know whether to show the second tab
  const list = useApi(() => svc.myTickets(view, status), [view, status]);
  const hasAssigned = (assigned.data?.length ?? 0) > 0;

  return (
    <div className="page">
      <PageHeader title="My tickets" subtitle="Ask IT, HR or another team for help, and follow your requests here."
        actions={<button className="btn btn-primary" onClick={() => setRaise(true)}><Plus size={16} /> Raise ticket</button>} />
      {hasAssigned && <Tabs tabs={[{ id: 'raised', label: 'Raised by me' }, { id: 'assigned', label: `Assigned to me (${assigned.data?.length})` }]} active={view} onChange={(v) => setView(v as 'raised' | 'assigned')} />}
      <Card flush>
        <FilterBar><FilterSelect value={status} onChange={setStatus} placeholder="Any status" options={TICKET_STATUSES.map((s) => ({ value: s, label: STATUS_TEXT[s] }))} /></FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          <DataTable rows={list.data ?? []} rowKey={(t) => t.id} onRowClick={(t) => nav(`/helpdesk/tickets/${encodeId(t.id)}`)}
            emptyTitle={view === 'raised' ? 'You have not raised any ticket' : 'Nothing is assigned to you'} emptyHint={view === 'raised' ? 'Something not working? Raise a ticket and the right team will pick it up.' : undefined}
            emptyAction={view === 'raised' ? { label: 'Raise ticket', onClick: () => setRaise(true) } : undefined}
            columns={[
              { header: 'Ticket', render: (t) => <div><b>{t.subject}</b><div className="small muted">{t.ticket_code} · {t.category?.name ?? '—'}</div></div> },
              ...(view === 'assigned' ? [{ header: 'Raised by', render: (t: typeof list.data extends (infer U)[] | null ? U : never) => t.raised_by?.full_name ?? '—', hideOnMobile: true }] : [{ header: 'Handled by', render: (t: typeof list.data extends (infer U)[] | null ? U : never) => t.assigned_to?.full_name ?? <span className="muted">Not picked up yet</span>, hideOnMobile: true }]),
              { header: 'Priority', render: (t) => <ToneBadge tone={PRIORITY_TONE[t.priority]}>{PRIORITY_TEXT[t.priority]}</ToneBadge>, hideOnMobile: true },
              { header: 'Updated', render: (t) => fmtDateTime(t.updated_at), hideOnMobile: true },
              { header: 'Status', render: (t) => <StatusBadge status={t.status} label={STATUS_TEXT[t.status]} /> },
            ]} />
        </Async>
      </Card>
      <RaiseTicketDialog open={raise} forOthers={can('ticket.manage')} onClose={() => setRaise(false)} onCreated={(id) => { setRaise(false); nav(`/helpdesk/tickets/${encodeId(id)}`); }} />
    </div>
  );
}
