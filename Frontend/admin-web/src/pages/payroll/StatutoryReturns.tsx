import { useState } from 'react';
import { Download, Eye, FileText } from 'lucide-react';
import { InfoTip } from '../../components/InfoTip';
import { Modal } from '../../components/Modal';
import { Banner, Card } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { fmtInr } from '../../core/format';
import { explain } from '../../core/helpers';
import { downloadBlob } from '../../core/xlsx';
import * as svc from '../../services/payroll';
import type { StatutoryReport, StatutoryReturn } from '../../services/payroll';

const RETURNS: { kind: StatutoryReturn; title: string; help: string; txt?: boolean }[] = [
  { kind: 'pf-ecr', title: 'PF ECR', txt: true, help: 'Electronic Challan cum Return for EPFO. Download the .txt file and upload it on the EPFO employer portal. One line per member by UAN.' },
  { kind: 'esi', title: 'ESI monthly contribution', help: 'Excel in the ESIC upload format: IP number, days paid, wages and reason codes for members with no wages.' },
  { kind: 'pt', title: 'Professional tax', help: 'PT deducted per employee, with totals by state, for the state PT return.' },
  { kind: 'lwf', title: 'Labour welfare fund', help: 'Employee and employer LWF contributions for the period.' },
];

/** Batch 31: monthly statutory returns (PF ECR, ESI, PT, LWF) from a generated or finalised pay run. */
export function StatutoryReturns({ runId, isSimple = false }: { runId: number; isSimple?: boolean }) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [view, setView] = useState<StatutoryReport | null>(null);
  const off = isSimple || !!busy;

  async function file(kind: StatutoryReturn, format: 'xlsx' | 'txt') {
    setBusy(`${kind}-${format}`);
    const r = await svc.statutoryReturnFile(kind, runId, format);
    setBusy(null);
    if (!r.ok || !r.data) { toast.err(explain(r)); return; }
    downloadBlob(r.data.blob, r.data.filename);
  }
  async function preview(kind: StatutoryReturn) {
    setBusy(`${kind}-view`);
    const r = await svc.statutoryReturn(kind, runId);
    setBusy(null);
    if (!r.ok || !r.data) { toast.err(explain(r)); return; }
    setView(r.data);
  }
  const cell = (v: unknown, type: string) => (type === 'money' ? fmtInr(v as string) : v == null ? '' : String(v));

  return <Card>
    <h3>Statutory returns <InfoTip>Files for the monthly PF, ESI, PT and LWF filings, made from this run. Check the warnings before you upload. Generate the run again if you change salaries.</InfoTip></h3>
    {isSimple && <Banner kind="warn">Statutory returns (PF ECR, ESI, PT and LWF) are not available in <b>Simple</b> payslip mode. Switch to <b>Full</b> in Payroll settings to generate them.</Banner>}
    <div className="table-wrap"><table className="table">
      <tbody>{RETURNS.map((x) => <tr key={x.kind} style={isSimple ? { opacity: 0.6 } : undefined}>
        <td><b>{x.title}</b> <InfoTip label={`About ${x.title}`}>{x.help}</InfoTip></td>
        <td><div className="row-actions" style={{ justifyContent: 'flex-end' }}>
          <button className="btn btn-sm" disabled={off} onClick={() => void preview(x.kind)}><Eye size={14} /> View</button>
          {x.txt && <button className="btn btn-sm" disabled={off} onClick={() => void file(x.kind, 'txt')}><FileText size={14} /> .txt for EPFO</button>}
          <button className="btn btn-sm" disabled={off} onClick={() => void file(x.kind, 'xlsx')}><Download size={14} /> Excel</button>
        </div></td>
      </tr>)}</tbody>
    </table></div>
    {view && <Modal open title={view.title} onClose={() => setView(null)} width={980}>
      <div className="stack">
        {view.warnings?.map((w) => <Banner key={w} kind="warn">{w}</Banner>)}
        {view.rows.length === 0 ? <div className="muted">No employees in this return.</div> : <div className="table-wrap"><table className="table small">
          <thead><tr>{view.columns.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
          <tbody>
            {view.rows.map((r, i) => <tr key={i}>{view.columns.map((c) => <td key={c.key}>{cell(r[c.key], c.type)}</td>)}</tr>)}
            {view.totals && <tr><th>Total</th>{view.columns.slice(1).map((c) => <th key={c.key}>{c.key in view.totals! ? cell(view.totals![c.key], c.type) : ''}</th>)}</tr>}
          </tbody>
        </table></div>}
      </div>
    </Modal>}
  </Card>;
}
