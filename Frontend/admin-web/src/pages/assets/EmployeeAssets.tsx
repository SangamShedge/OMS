import { useNavigate } from 'react-router-dom';
import { Card } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { ToneBadge } from '../../components/Badge';
import { useApi } from '../../core/useApi';
import { encodeId } from '../../core/idcode';
import { fmtDate } from '../../core/format';
import * as svc from '../../services/assets';
import { ASSET_STATUS_TEXT, ASSET_TONE } from './labels';

/** The "Assets" tab on an employee: what this person holds now (asset/list with holder_id). */
export function EmployeeAssets({ employeeId }: { employeeId: number }) {
  const nav = useNavigate();
  const q = useApi(() => svc.assetList({ holder_id: employeeId }), [employeeId]);
  return (
    <Card flush>
      <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
        <DataTable rows={q.data?.items ?? []} rowKey={(a) => a.id} onRowClick={(a) => nav(`/assets/${encodeId(a.id)}`)}
          emptyTitle="No company assets with this person" emptyHint="Equipment you give them from the Assets page will show here."
          columns={[
            { header: 'Asset', render: (a) => <div><b>{a.name}</b><div className="small muted">{a.asset_code}</div></div> },
            { header: 'Category', render: (a) => a.category?.name ?? '—', hideOnMobile: true },
            { header: 'Serial', render: (a) => a.serial_number || '—', hideOnMobile: true },
            { header: 'Warranty', render: (a) => fmtDate(a.warranty_until), hideOnMobile: true },
            { header: 'Status', render: (a) => <ToneBadge tone={ASSET_TONE[a.status]}>{ASSET_STATUS_TEXT[a.status]}</ToneBadge> },
          ]} />
      </Async>
    </Card>
  );
}
