import { useState } from 'react';
import { Download } from 'lucide-react';
import { Card, PageHeader } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { downloadBlob } from '../../core/xlsx';
import { explain } from '../../core/helpers';
import { fmtDate, fmtInr, num } from '../../core/format';
import * as svc from '../../services/self';

/** My payslips: finalized months only, newest first, with PDF download. */
export default function MyPayslips() {
  const toast = useToast();
  const q = useApi(() => svc.myPayslips(), []);
  const [busy, setBusy] = useState<number | null>(null);
  async function get(id: number) {
    setBusy(id); const r = await svc.myPayslipDownload(id); setBusy(null);
    if (!r.ok || !r.data) { toast.err(r.ok ? 'The payslip could not be downloaded.' : explain(r)); return; }
    downloadBlob(r.data.blob, r.data.filename);
  }
  const rows = [...(q.data ?? [])].sort((a, b) => b.period_start.localeCompare(a.period_start));
  return (
    <div>
      <PageHeader title="My payslips" subtitle="Your salary slip for every month once payroll is finalized." />
      <Card flush>
        <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
          <DataTable rows={rows} rowKey={(r) => r.id} emptyTitle="No payslips yet" emptyHint="A payslip appears here after HR finalizes that month’s payroll."
            columns={[
              { header: 'Month', render: (r) => <><b>{r.payroll_month}</b><div className="small muted">{fmtDate(r.period_start)} – {fmtDate(r.period_end)}</div></> },
              { header: 'Gross', render: (r) => fmtInr(r.gross_earnings), hideOnMobile: true },
              { header: 'Deductions', render: (r) => fmtInr(r.total_deductions), hideOnMobile: true },
              { header: 'Net pay', render: (r) => <b>{fmtInr(r.net)}</b> },
              { header: 'Paid days', render: (r) => num(r.present_days) + num(r.paid_leave_days) + num(r.holiday_days) + num(r.weekly_off_days) + num(r.half_days) / 2, hideOnMobile: true },
            ]}
            actions={[{ label: busy ? 'Downloading…' : 'Download PDF', icon: <Download size={16} />, inline: true, onClick: (r) => void get(r.id) }]} />
        </Async>
      </Card>
    </div>
  );
}
