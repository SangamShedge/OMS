import { PageHeader, Card } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { useApi } from '../../core/useApi';
import { fmtDate } from '../../core/format';
import * as svc from '../../services/assets';

/** /my-assets: equipment issued to me (any employee). */
export default function MyAssets() {
  const q = useApi(() => svc.myAssets(), []);
  return (
    <div className="page">
      <PageHeader title="My assets" subtitle="Company equipment given to you. Return it to HR when you leave or no longer need it." />
      <Card flush>
        <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
          <DataTable rows={q.data ?? []} rowKey={(a) => a.id} emptyTitle="Nothing is issued to you" emptyHint="When HR or IT gives you equipment it will be listed here."
            columns={[
              { header: 'Asset', render: (a) => <div><b>{a.name}</b><div className="small muted">{a.asset_code}</div></div> },
              { header: 'Category', render: (a) => a.category?.name ?? '—', hideOnMobile: true },
              { header: 'Brand / model', render: (a) => [a.brand, a.model_number].filter(Boolean).join(' ') || '—', hideOnMobile: true },
              { header: 'Serial', render: (a) => a.serial_number || '—', hideOnMobile: true },
              { header: 'Warranty until', render: (a) => fmtDate(a.warranty_until), hideOnMobile: true },
              { header: 'With me since', render: (a) => fmtDate(a.assigned_on) },
            ]} />
        </Async>
      </Card>
    </div>
  );
}
