import { PageHeader, Card } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { ToneBadge } from '../../components/Badge';
import { useApi } from '../../core/useApi';
import { fmtDateTime } from '../../core/format';
import { PURPOSE_TEXT } from '../../models/visitors';
import * as svc from '../../services/visitors';

/** /my-visitors: people who came to meet me in the last 30 days. */
export default function MyVisitors() {
  const q = useApi(() => svc.myVisitors(), []);
  return (
    <div className="page">
      <PageHeader title="My visitors" subtitle="People who came to meet you in the last 30 days." />
      <Card flush>
        <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
          <DataTable rows={q.data ?? []} rowKey={(v) => v.id} emptyTitle="No visitors" emptyHint="When the front desk logs someone as meeting you, they appear here."
            columns={[
              { header: 'Visitor', render: (v) => <div><b>{v.visitor_name}</b>{v.visitor_count > 1 && <span className="muted"> +{v.visitor_count - 1}</span>}<div className="small muted">{v.visitor_mobile}{v.visitor_company ? ` · ${v.visitor_company}` : ''}</div></div> },
              { header: 'Purpose', render: (v) => <div>{PURPOSE_TEXT[v.purpose] ?? v.purpose}{v.purpose_note && <div className="small muted">{v.purpose_note}</div>}</div>, hideOnMobile: true },
              { header: 'Came', render: (v) => fmtDateTime(v.check_in_at) },
              { header: 'Left', render: (v) => v.check_out_at ? fmtDateTime(v.check_out_at) : <ToneBadge tone="good">Still inside</ToneBadge>, hideOnMobile: true },
            ]} />
        </Async>
      </Card>
    </div>
  );
}
