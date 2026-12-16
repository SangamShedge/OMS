import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ToneBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { FileLink } from '../../components/FileLink';
import { Card, PageHeader } from '../../components/Page';
import { ServerPager } from '../../components/ServerPager';
import { fmtDate } from '../../core/format';
import { encodeId } from '../../core/idcode';
import { useApi } from '../../core/useApi';
import * as svc from '../../services/employees';

const WITHIN = [{ value: '7', label: 'Within 7 days' }, { value: '30', label: 'Within 30 days' }, { value: '60', label: 'Within 60 days' }, { value: '90', label: 'Within 90 days' }, { value: '365', label: 'Within a year' }];

/** Documents that expire soon or already have (batch 45): visa, licences, contracts. */
export default function ExpiringDocuments() {
  const nav = useNavigate();
  const [within, setWithin] = useState(''); const [type, setType] = useState(''); const [expired, setExpired] = useState(''); const [page, setPage] = useState(1);
  const types = useApi(() => svc.docTypes(), []);
  const q = useApi(() => svc.docExpiring({ within_days: Number(within || 30), document_type: type || undefined, include_expired: expired !== '0', page }), [within, type, expired, page]);
  const label = (c?: string | null) => types.data?.find((t) => t.code === c)?.label ?? c ?? '—';
  return (
    <div className="emp-page">
      <PageHeader title="Expiring documents" subtitle="Employee documents that expire soon, or already have. HR also gets a reminder before each date." />
      <Card flush>
        <FilterBar>
          <FilterSelect value={within} onChange={(v) => { setWithin(v); setPage(1); }} placeholder="Within 30 days" options={WITHIN.filter((w) => w.value !== '30')} />
          <FilterSelect value={type} onChange={(v) => { setType(v); setPage(1); }} placeholder="All types" options={(types.data ?? []).map((t) => ({ value: t.code, label: t.label }))} />
          <FilterSelect value={expired} onChange={(v) => { setExpired(v); setPage(1); }} placeholder="Include expired" options={[{ value: '0', label: 'Not expired yet' }]} />
        </FilterBar>
        <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
          <DataTable rows={q.data?.items ?? []} rowKey={(r) => r.id} onRowClick={(r) => nav(`/employees/${encodeId(r.employee.id)}`)} emptyTitle="Nothing is expiring" emptyHint="Add an expiry date when you upload a document on the employee's Documents tab."
            columns={[
              { header: 'Employee', render: (r) => <><b>{r.employee.name}</b><div className="small muted">{r.employee.employee_code}</div></> },
              { header: 'Document', render: (r) => <FileLink file={r.file}>{r.title}</FileLink> },
              { header: 'Type', render: (r) => label(r.document_type), hideOnMobile: true },
              { header: 'Expires', render: (r) => fmtDate(r.expiry_date) },
              { header: 'Days left', render: (r) => (r.days_left < 0 ? <ToneBadge tone="bad">{-r.days_left} days ago</ToneBadge> : r.days_left <= 7 ? <ToneBadge tone="pending">{r.days_left} days</ToneBadge> : <span>{r.days_left} days</span>) },
            ]} />
          <ServerPager pagination={q.data?.pagination} page={page} onPage={setPage} noun="documents" />
        </Async>
      </Card>
    </div>
  );
}
