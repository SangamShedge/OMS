import { useState } from 'react';
import { Download } from 'lucide-react';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { Guide } from '../../components/Guide';
import { Card, KeyValues, PageHeader } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { fmtInr } from '../../core/format';
import { explain } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import { downloadBlob } from '../../core/xlsx';
import * as svc from '../../services/tax';
import { regimeLabel } from '../../services/tax';

const QUARTERS = [
  { value: '1', label: 'Q1 (April – June)' }, { value: '2', label: 'Q2 (July – September)' },
  { value: '3', label: 'Q3 (October – December)' }, { value: '4', label: 'Q4 (January – March)' },
];

/** Form 138 (earlier 24Q) quarterly salary TDS data (batch 30), from finalised payroll. */
export default function Form138() {
  const toast = useToast();
  const [year, setYear] = useState(String(svc.currentTaxYear()));
  const [quarter, setQuarter] = useState('1');
  const r = useApi(() => svc.form138(Number(year), Number(quarter)), [year, quarter]);
  const [busy, setBusy] = useState(false);

  async function excel() {
    setBusy(true);
    const x = await svc.form138Excel(Number(year), Number(quarter));
    setBusy(false);
    if (!x.ok || !x.data) { toast.err(explain(x)); return; }
    downloadBlob(x.data.blob, x.data.filename);
  }

  return <div className="page stack">
    <PageHeader title="Form 138 (TDS return data)" subtitle="Quarterly salary and TDS figures from finalised pay runs, ready to copy into the government return utility."
      actions={<button className="btn" disabled={busy} onClick={() => void excel()}><Download size={16} /> Download Excel</button>} />
    <Guide title="About Form 138 and Form 130">
      <p>Form 138 is the quarterly TDS return on salary (it was called 24Q before the Income-tax Act, 2025). This page lists one row per employee per month from finalised payroll. Challan details are not tracked here; add them in the utility.</p>
      <p>Form 130 (earlier Form 16) must now be downloaded from TRACES after the returns are filed. The PDF on each employee’s tax page has the same figures but is not Form 130.</p>
    </Guide>
    <Card><FilterBar>
      <FilterSelect value={year} onChange={setYear} options={svc.taxYearOptions()} placeholder="Tax year" />
      <FilterSelect value={quarter} onChange={setQuarter} options={QUARTERS} placeholder="Quarter" />
    </FilterBar></Card>
    <Async loading={r.loading} error={r.error} hasData={!!r.data} onRetry={r.retry}>
      {r.data && <>
        <Card><KeyValues rows={[
          ...Object.entries(r.data.filters).map(([k, v]) => [k === 'tax_year' ? 'Tax year' : k === 'quarter' ? 'Quarter' : k === 'deductor' ? 'Deductor' : k, v] as [string, string]),
          ['Total paid', fmtInr(r.data.totals.amount_paid)], ['Total TDS', fmtInr(r.data.totals.tds)],
        ]} /></Card>
        <Card flush>
          <DataTable rows={r.data.rows} rowKey={(x) => `${x.employee_code}-${x.month}`} emptyTitle="No finalised payroll in this quarter"
            columns={[
              { header: 'Employee', render: (x) => <div><b>{x.name}</b><div className="small muted">{x.employee_code}</div></div> },
              { header: 'PAN', render: (x) => <span className={x.pan === 'PANNOTAVBL' ? 'text-danger' : ''}>{x.pan}</span> },
              { header: 'Regime', hideOnMobile: true, render: (x) => regimeLabel(x.regime) },
              { header: 'Month', render: (x) => x.month },
              { header: 'Amount paid', render: (x) => fmtInr(x.amount_paid) },
              { header: 'TDS', render: (x) => fmtInr(x.tds) },
              { header: 'Note', hideOnMobile: true, render: (x) => x.note || '' },
            ]} />
        </Card>
        {quarter === '4' && <Card flush>
          <div className="card-pad"><b>Annual salary details</b><div className="small muted">Needed with the Q4 return: the whole year per employee.</div></div>
          <DataTable rows={r.data.annual_salary_details} rowKey={(x) => x.employee_code} emptyTitle="No employees"
            columns={[
              { header: 'Employee', render: (x) => <div><b>{x.name ?? x.employee_code}</b><div className="small muted">{x.employee_code}{x.pan ? ` · ${x.pan}` : ''}</div>{x.error && <div className="small text-danger">{x.error}</div>}</div> },
              { header: 'Gross salary', render: (x) => fmtInr(x.gross_salary) },
              { header: 'Taxable income', render: (x) => fmtInr(x.taxable_income) },
              { header: 'Tax', render: (x) => fmtInr(x.tax) },
              { header: 'TDS deducted', render: (x) => fmtInr(x.tds_this_employer) },
              { header: 'Short', render: (x) => (Number(x.shortfall) > 0 ? <b className="text-danger">{fmtInr(x.shortfall)}</b> : '—') },
              { header: 'Excess', hideOnMobile: true, render: (x) => (Number(x.excess) > 0 ? fmtInr(x.excess) : '—') },
            ]} />
        </Card>}
      </>}
    </Async>
  </div>;
}
