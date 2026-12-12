import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { StatusBadge, ToneBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { EmployeeFilter } from '../../components/EmployeePicker';
import { FilterBar, FilterSelect, SearchBox } from '../../components/FilterBar';
import { Card, PageHeader } from '../../components/Page';
import { ServerPager } from '../../components/ServerPager';
import { fmtDateTime } from '../../core/format';
import { encodeId } from '../../core/idcode';
import { useApi } from '../../core/useApi';
import type { Pagination } from '../../models/gatepass';
import * as svc from '../../services/tax';
import { regimeLabel } from '../../services/tax';

const STATUSES = [{ value: 'DRAFT', label: 'Draft (not submitted)' }, { value: 'SUBMITTED', label: 'Submitted' }];
const REGIMES = [{ value: 'NEW', label: 'New regime' }, { value: 'OLD', label: 'Old regime' }];
const PROOFS = [{ value: 'PENDING', label: 'Proofs waiting for review' }];


/** Income tax declarations (batch 30): every employee's regime and investment declaration for a tax year. */
export default function TaxDeclarations() {
  const nav = useNavigate();
  const [year, setYear] = useState(String(svc.currentTaxYear()));
  const [status, setStatus] = useState('');
  const [regime, setRegime] = useState('');
  const [proof, setProof] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const list = useApi(() => svc.declarationList({ tax_year: Number(year), status, regime, proof_status: proof, search }, page), [year, status, regime, proof, search, page]);
  const pagination = list.raw.pagination as Pagination | undefined;
  const open = (employeeId: number) => nav(`/tax/employees/${encodeId(employeeId)}?year=${year}`);
  const reset = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };

  return <div className="page stack">
    <PageHeader title="Income tax declarations" subtitle="Employees’ tax regime and planned investments for the year. Review proofs here; approved amounts lower their TDS." />
    <Card><FilterBar>
      <FilterSelect value={year} onChange={reset(setYear)} options={svc.taxYearOptions()} placeholder="Tax year" />
      <FilterSelect value={status} onChange={reset(setStatus)} options={STATUSES} placeholder="Any status" />
      <FilterSelect value={regime} onChange={reset(setRegime)} options={REGIMES} placeholder="Any regime" />
      <FilterSelect value={proof} onChange={reset(setProof)} options={PROOFS} placeholder="All proofs" />
      <SearchBox onSearch={reset(setSearch)} placeholder="Search name or code" />
    </FilterBar></Card>
    <Card><div className="row-between"><span className="small muted">Employee not listed? They have not started a declaration yet. You can still open their tax page.</span>
      <EmployeeFilter value="" onChange={(v) => { if (v) open(Number(v)); }} /></div></Card>
    <Card flush>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        <DataTable rows={list.data ?? []} rowKey={(r) => r.id} onRowClick={(r) => open(r.employee.id)} pageSize={1000}
          emptyTitle="No declarations for these filters"
          columns={[
            { header: 'Employee', render: (r) => <div><b>{r.employee.name}</b><div className="small muted">{r.employee.employee_code}</div></div> },
            { header: 'Regime', render: (r) => regimeLabel(r.regime) },
            { header: 'Declaration', render: (r) => <StatusBadge status={r.status === 'SUBMITTED' ? 'APPLIED' : 'DRAFT'} label={r.status === 'SUBMITTED' ? 'Submitted' : 'Draft'} /> },
            { header: 'Items', hideOnMobile: true, render: (r) => r.items },
            { header: 'Proofs to review', render: (r) => (r.pending_proofs ? <ToneBadge tone="pending">{r.pending_proofs} waiting</ToneBadge> : <span className="muted">None</span>) },
            { header: 'Updated', hideOnMobile: true, render: (r) => fmtDateTime(r.updated_at) },
          ]}
          actions={[{ label: 'Open', icon: <Eye size={16} />, inline: true, onClick: (r) => open(r.employee.id) }]} />
        <ServerPager pagination={pagination} page={page} onPage={setPage} noun="declarations" />
      </Async>
    </Card>
  </div>;
}
