import { useEffect, useState } from 'react';
import { Download, FileArchive, FileText } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { SelectField } from '../../components/Field';
import { Async } from '../../components/EmptyState';
import { Banner } from '../../components/Page';
import { StatusBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { explain } from '../../core/helpers';
import { fmtInr, num } from '../../core/format';
import { downloadBlob } from '../../core/xlsx';
import * as st from '../../services/statement65';

/** Employee › Salary: one financial year at a glance (12 months, totals) with the PDF statement and a ZIP of payslips. */
export function YearlyStatementDialog({ employee, open, onClose }: { employee: { id: number; full_name: string }; open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [fy, setFy] = useState(String(st.currentFy()));
  const [busy, setBusy] = useState<'' | 'pdf' | 'zip'>('');
  useEffect(() => { if (open) setFy(String(st.currentFy())); }, [open]);
  const q = useApi(() => (open ? st.statement(employee.id, Number(fy)) : Promise.resolve({ ok: true as const, status: 200, message: '', data: null, errors: {}, raw: {} })), [open, employee.id, fy]);
  const d = q.data;
  async function file(format: 'pdf' | 'zip') {
    setBusy(format); const r = await st.statementFile(employee.id, Number(fy), format); setBusy('');
    if (!r.ok || !r.data) { toast.err(explain(r)); return; }
    downloadBlob(r.data.blob, r.data.filename); toast.ok(format === 'pdf' ? 'Yearly statement downloaded.' : 'Payslips downloaded.');
  }
  const none = !!d && d.payslips === 0;
  return (
    <Modal open={open} title={`Yearly statement · ${employee.full_name}`} onClose={onClose} width={760}
      footer={<>
        <button className="btn" onClick={onClose}>Close</button>
        <button className="btn" disabled={!!busy || none || !d} onClick={() => void file('zip')}><FileArchive size={16} /> {busy === 'zip' ? 'Preparing…' : 'All payslips (ZIP)'}</button>
        <button className="btn btn-primary" disabled={!!busy || none || !d} onClick={() => void file('pdf')}><FileText size={16} /> {busy === 'pdf' ? 'Preparing…' : 'Download statement (PDF)'}</button>
      </>}>
      <div className="stack-sm">
        <div className="form-2"><SelectField label="Financial year" allowEmpty={false} value={fy} onChange={setFy} options={st.fyOptions()} /></div>
        <Async loading={q.loading} error={q.error} hasData={!!d} onRetry={q.retry}>
          {d && (none ? <Banner kind="info">No finalized payslip in {d.label}. Statements cover pay runs that are finalized.</Banner> : <>
            <div className="stats-row"><span>Gross <b>{fmtInr(d.totals.gross)}</b></span><span>Deductions <b>{fmtInr(d.totals.deductions)}</b></span><span>Net pay <b>{fmtInr(d.totals.net)}</b></span><span>Paid <b className="text-good">{fmtInr(d.totals.paid)}</b></span>{num(d.totals.lop_days) > 0 && <span>Unpaid days <b>{d.totals.lop_days}</b></span>}</div>
            <table className="mini-table ys-table"><thead><tr><th>Month</th><th className="num">Gross</th><th className="num">Deductions</th><th className="num">Net pay</th><th>Payment</th></tr></thead>
              <tbody>{d.months.map((m) => m.payroll_record_id
                ? <tr key={m.month}><td><b>{m.month}</b></td><td className="num">{fmtInr(m.gross ?? 0)}</td><td className="num">{fmtInr(m.deductions ?? 0)}</td><td className="num"><b>{fmtInr(m.net ?? 0)}</b></td><td>{m.payment_status ? <StatusBadge status={m.payment_status} /> : '—'}</td></tr>
                : <tr key={m.month} className="muted"><td>{m.month}</td><td colSpan={4} className="small">No payslip</td></tr>)}</tbody>
              <tfoot><tr><th>Total</th><th className="num">{fmtInr(d.totals.gross)}</th><th className="num">{fmtInr(d.totals.deductions)}</th><th className="num">{fmtInr(d.totals.net)}</th><th /></tr></tfoot>
            </table>
            <div className="small muted">{d.payslips} payslip{d.payslips === 1 ? '' : 's'} in {d.label}. The PDF also lists every earning and deduction month by month.</div>
          </>)}
        </Async>
      </div>
    </Modal>
  );
}

/** Pay runs: every employee's yearly statement for one financial year, as a ZIP (up to 500 people). */
export function BulkStatementsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [fy, setFy] = useState(String(st.currentFy()));
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true); const r = await st.statementBulk(Number(fy)); setBusy(false);
    if (!r.ok || !r.data) { toast.err(explain(r)); return; }
    downloadBlob(r.data.blob, r.data.filename); toast.ok('Yearly statements downloaded.'); onClose();
  }
  return (
    <Modal open={open} title="Yearly salary statements" onClose={onClose} width={520}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void run()}><Download size={16} /> {busy ? 'Preparing… this can take a minute' : 'Download ZIP'}</button></>}>
      <div className="stack-sm">
        <div className="small muted">One PDF per employee who has a finalized payslip in the year, with every month's earnings, deductions and net pay. Useful for income tax and loans.</div>
        <SelectField label="Financial year" allowEmpty={false} value={fy} onChange={setFy} options={st.fyOptions()} />
        <div className="small muted">Up to 500 employees in one file.</div>
      </div>
    </Modal>
  );
}
