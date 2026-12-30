import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Download, Eye, FileSpreadsheet } from 'lucide-react';
import { Card, PageHeader } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { ServerPager } from '../../components/ServerPager';
import { ToneBadge } from '../../components/Badge';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { fmtDateTime } from '../../core/format';
import { IMPORT_KINDS } from '../../models/imports';
import type { ImportKind } from '../../models/imports';
import * as svc from '../../services/imports';
import { IMPORT_TONE, ImportDialog } from './ImportDialog';

/** Import history (batch 51): every import of this company, newest first. ?job=<id> opens one (from the bell). */
export default function ImportHistory() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  /** attendance file imports have their own page (column matching, undo) */
  const openRow = (j: { id: number; kind: string }) => (j.kind === 'ATTENDANCE' ? nav(`/attendance/import?job=${j.id}`) : setOpen({ jobId: j.id }));
  const [kind, setKind] = useState(''); const [status, setStatus] = useState(''); const [page, setPage] = useState(1);
  const [open, setOpen] = useState<{ kind?: ImportKind; jobId?: number } | null>(null);
  const q = useApi(() => svc.importList({ kind, status, page }), [kind, status, page]);
  useEffect(() => { const j = Number(params.get('job')); if (j) setOpen({ jobId: j }); }, [params]);
  const kinds = (Object.keys(IMPORT_KINDS) as ImportKind[]).filter((k) => can(IMPORT_KINDS[k].perm));
  const close = () => { setOpen(null); if (params.get('job')) { params.delete('job'); setParams(params, { replace: true }); } q.reload(); };
  return (
    <div>
      <PageHeader title="Import history" subtitle="Employees, leave balances, salaries and device attendance brought in from files."
        actions={kinds.length > 0 ? <div className="row-actions">{kinds.map((k) => <button key={k} className="btn" onClick={() => setOpen({ kind: k })}><Download size={15} /> {IMPORT_KINDS[k].title}</button>)}</div> : undefined} />
      <Card flush>
        <FilterBar>
          <FilterSelect value={kind} onChange={(v) => { setKind(v); setPage(1); }} placeholder="Every kind" options={[...(Object.keys(IMPORT_KINDS) as ImportKind[]).map((k) => ({ value: k, label: IMPORT_KINDS[k].what.replace(/^./, (c) => c.toUpperCase()) })), { value: 'ATTENDANCE', label: 'Attendance from devices' }]} />
          <FilterSelect value={status} onChange={(v) => { setStatus(v); setPage(1); }} placeholder="Any status" options={[
            { value: 'PREVIEW', label: 'Checked, not imported' }, { value: 'QUEUED', label: 'Waiting' }, { value: 'RUNNING', label: 'Running' },
            { value: 'DONE', label: 'Done' }, { value: 'FAILED', label: 'Failed' }, { value: 'CANCELLED', label: 'Cancelled' }, { value: 'UNDONE', label: 'Undone' }]} />
        </FilterBar>
        <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
          <DataTable rows={q.data?.items ?? []} rowKey={(j) => j.id} onRowClick={openRow}
            emptyTitle="No imports yet" emptyHint="Imports you start from Employees, Leave balances or Salary assignments appear here."
            columns={[
              { header: 'File', render: (j) => <><b style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><FileSpreadsheet size={14} /> {j.file_name}</b><div className="small muted">{j.kind_label}{j.create_logins ? ' · logins emailed' : ''}</div></> },
              { header: 'Rows', render: (j) => j.status === 'PREVIEW' || j.status === 'CANCELLED' ? `${j.valid_rows} ready · ${j.error_rows} with errors` : `${j.done_rows} imported${j.failed_rows + j.error_rows ? ` · ${j.failed_rows + j.error_rows} not` : ''}` },
              { header: 'Status', render: (j) => <ToneBadge tone={IMPORT_TONE[j.status]}>{j.status_label}</ToneBadge> },
              { header: 'Started', hideOnMobile: true, render: (j) => <>{fmtDateTime(j.created_at)}<div className="small muted">{j.created_by_name ?? ''}</div></> },
            ]}
            actions={[{ label: 'Open', icon: <Eye size={16} />, inline: true, onClick: openRow }]} />
          <ServerPager pagination={q.data?.pagination} page={page} onPage={setPage} noun="imports" />
        </Async>
      </Card>
      {open && <ImportDialog kind={open.kind} jobId={open.jobId} onClose={close} onFinished={() => q.reload()} />}
    </div>
  );
}
