import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ToneBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { Card, PageHeader } from '../../components/Page';
import { fmtDate } from '../../core/format';
import { encodeId } from '../../core/idcode';
import { useApi } from '../../core/useApi';
import { EMPLOYMENT_TYPES, employmentLabel } from '../../models/employees';
import * as svc from '../../services/employees';

const WITHIN = [{ value: '7', label: 'Within 7 days' }, { value: '30', label: 'Within 30 days' }, { value: '60', label: 'Within 60 days' }, { value: '90', label: 'Within 90 days' }];

/** Interns and contract staff whose end date is near or past (batch 46). Open the person to extend, convert or end. */
export default function EndingSoon() {
  const nav = useNavigate();
  const [within, setWithin] = useState(''); const [type, setType] = useState('');
  const q = useApi(() => svc.endingSoon({ within_days: Number(within || 30), employment_type: type || undefined }), [within, type]);
  return (
    <div className="emp-page">
      <PageHeader title="Ending soon" subtitle="Interns, contract staff and consultants whose period is ending. Open a person to extend, convert to full time, or start an exit." />
      <Card flush>
        <FilterBar>
          <FilterSelect value={within} onChange={setWithin} placeholder="Within 30 days" options={WITHIN.filter((w) => w.value !== '30')} />
          <FilterSelect value={type} onChange={setType} placeholder="All types" options={EMPLOYMENT_TYPES.filter((t) => ['INTERN', 'CONTRACT', 'CONSULTANT'].includes(t.value))} />
        </FilterBar>
        <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
          <DataTable rows={q.data ?? []} rowKey={(r) => r.id} onRowClick={(r) => nav(`/employees/${encodeId(r.id)}`)} emptyTitle="Nobody is ending soon" emptyHint="Set an end date on the employee record to see people here."
            columns={[
              { header: 'Employee', render: (r) => <><b>{r.name}</b><div className="small muted">{r.employee_code}</div></> },
              { header: 'Type', render: (r) => employmentLabel(r.employment_type), hideOnMobile: true },
              { header: 'Ends on', render: (r) => fmtDate(r.employment_end_date) },
              { header: 'Days left', render: (r) => (r.days_left < 0 ? <ToneBadge tone="bad">{-r.days_left} days past</ToneBadge> : r.days_left <= 7 ? <ToneBadge tone="pending">{r.days_left} days</ToneBadge> : <span>{r.days_left} days</span>) },
            ]} />
        </Async>
      </Card>
    </div>
  );
}
