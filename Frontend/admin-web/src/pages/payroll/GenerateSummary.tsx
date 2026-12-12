import { Link } from 'react-router-dom';
import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { fmtInr } from '../../core/format';
import type { GenerateResult } from '../../services/payroll';
import { hintFor } from './payrollLabels';
import './payroll.css';

/**
 * Plain-language result of "Generate payroll": four numbers, what went wrong for whom, and what to do next.
 * Replaces the one-line "9 generated, 1 skipped, 2 errors." message, which was easy to misread.
 */
/** `names` maps employee id -> name (the generate answer only carries ids and codes). */
export function GenerateSummary({ result, names, onClose }: { result: GenerateResult | null; names?: Record<number, string>; onClose: () => void }) {
  const r = result;
  const bad = (r?.error_count ?? 0) > 0;
  return (
    <Modal open={!!r} title="Payroll generated" onClose={onClose} width={620}
      footer={<button className="btn btn-primary" onClick={onClose}>{bad ? 'Review the problems' : 'Review payslips'}</button>}>
      {r && <div className="stack-sm">
        <div className="calc-cards">
          <div><span className="muted small">Payslips created</span><b className="ok">{r.generated_count}</b></div>
          <div><span className="muted small">Skipped</span><b>{r.skipped_count}</b></div>
          <div><span className="muted small">Errors</span><b className={bad ? 'neg-text' : ''}>{r.error_count}</b></div>
          {r.totals && <div><span className="muted small">Total net pay</span><b>{fmtInr(r.totals.total_net)}</b></div>}
        </div>

        {bad ? <div className="gen-line bad"><XCircle size={18} /><div><b>{r.error_count} employee(s) could not be calculated.</b> Finalizing stays blocked until each one is fixed and the run is regenerated.</div></div>
          : <div className="gen-line ok"><CheckCircle2 size={18} /><div><b>No errors.</b> Open the payslips marked “Needs review”, if any, then finalize.</div></div>}
        {r.skipped_count > 0 && <div className="gen-line warn"><AlertTriangle size={18} /><div><b>{r.skipped_count} employee(s) were skipped</b>, usually because they have no salary assigned for this period. They are not paid in this run.</div></div>}

        {r.errors.length > 0 && <div>
          <b>What went wrong</b>
          <ul className="issue-list" style={{ marginTop: 6 }}>
            {r.errors.slice(0, 10).map((e) => { const h = hintFor(e.message); return (
              <li key={`${e.employee_id}-${e.message}`}>
                <b>{e.employee_name ?? names?.[e.employee_id] ?? (e.employee_code ? `Employee ${e.employee_code}` : `Employee #${e.employee_id}`)}</b>{e.employee_code && (e.employee_name || names?.[e.employee_id]) && <span className="muted small"> {e.employee_code}</span>}
                <div className="err-text">{e.message}</div>
                {h && <div className="small">→ {h.text} {h.to && <Link to={h.to} onClick={onClose}>{h.toLabel}</Link>}</div>}
              </li>); })}
          </ul>
          {r.errors.length > 10 && <div className="small muted">…and {r.errors.length - 10} more. They are all listed on the run page.</div>}
        </div>}
      </div>}
    </Modal>
  );
}
