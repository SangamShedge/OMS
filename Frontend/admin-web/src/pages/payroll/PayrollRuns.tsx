import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { FileArchive, Plus } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { Guide } from '../../components/Guide';
import { StatusBadge } from '../../components/Badge';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { encodeId } from '../../core/idcode';
import { fmtDate, fmtDateTime, fmtInr } from '../../core/format';
import * as svc from '../../services/payroll';
import { RUN_STATUS_TEXT } from './payrollLabels';
import './payroll.css';
import { CapNote } from '../../components/CapNote';

/** Payroll → Pay runs: every month's run with its state. Open one to review, finalize and pay. */
import { BulkStatementsDialog } from './YearlyStatement';
export default function PayrollRuns() {
  const nav = useNavigate();
  const { can } = useAuth();
  const [bulk, setBulk] = useState(false); // batch 65
  const [status, setStatus] = useState('');
  const list = useApi(() => svc.runList(status || undefined), [status]);
  const settings = useApi(() => svc.settingsGet(), []);
  return (
    <div className="page payroll-page">
      <PageHeader title="Pay runs" subtitle="One run per pay period."
        actions={<>
          <button className="btn" onClick={() => setBulk(true)}><FileArchive size={16} /> Yearly statements</button>
          {can('payroll.generate') && <button className="btn btn-primary" onClick={() => nav('/payroll/runs/new')}><Plus size={16} /> Start a pay run</button>}
        </>} />
      <BulkStatementsDialog open={bulk} onClose={() => setBulk(false)} />
      <div className="stack">
        <Guide title="What happens in a pay run">
          <ol>
            <li><b>Preview</b>: check what would be paid. Nothing is saved.</li>
            <li><b>Generate</b>: payslips are calculated from attendance, leave and salary.</li>
            <li><b>Review</b>: fix anything flagged, adjust TDS or other deductions.</li>
            <li><b>Finalize</b>: locks the run and tells each employee their payslip is ready. It can be reopened later only if no payment has been recorded.</li>
            <li><b>Pay</b>: record the salary payments you made.</li>
          </ol>
        </Guide>
        {settings.data && !settings.data.payroll_enabled && <Banner kind="warn">Payroll is turned off in Payroll settings, so new runs cannot be generated.</Banner>}
        <Card flush>
          <FilterBar>
            <FilterSelect value={status} onChange={setStatus} placeholder="Any status" options={[{ value: 'DRAFT', label: 'Draft' }, { value: 'GENERATED', label: 'Generated' }, { value: 'FINALIZED', label: 'Finalized' }]} />
          </FilterBar>
          <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}><CapNote raw={list.raw} what="payroll runs" hint="Filter by status to see the rest." />
            <DataTable rows={list.data ?? []} rowKey={(r) => r.id} onRowClick={(r) => nav(`/payroll/runs/${encodeId(r.id)}`)}
              emptyTitle="No pay runs yet" emptyHint={can('payroll.generate') ? 'Start your first pay run.' : undefined}
              emptyAction={can('payroll.generate') ? { label: 'Start a pay run', onClick: () => nav('/payroll/runs/new') } : undefined}
              columns={[
                { header: 'Period', render: (r) => <div><b>{fmtDate(r.period_start)} – {fmtDate(r.period_end)}</b></div> },
                { header: 'Status', render: (r) => <span title={RUN_STATUS_TEXT[r.status]}><StatusBadge status={r.status} /></span> },
                { header: 'Employees', render: (r) => r.total_employees, hideOnMobile: true },
                { header: 'Gross', render: (r) => fmtInr(r.total_gross), hideOnMobile: true },
                { header: 'Deductions', render: (r) => fmtInr(r.total_deductions), hideOnMobile: true },
                { header: 'Net pay', render: (r) => <b>{fmtInr(r.total_net)}</b> },
                { header: 'Finalized', render: (r) => (r.finalized_at ? fmtDateTime(r.finalized_at) : '—'), hideOnMobile: true },
              ]} />
          </Async>
        </Card>
      </div>
    </div>
  );
}
