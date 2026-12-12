import { ChevronLeft, ChevronRight } from 'lucide-react';
import { fmtDate, fmtTime } from '../../core/format';
import type { ReportColumn, ReportData } from '../../models/reports';

const money = (v: unknown) => (v == null || v === '' ? '—' : Number(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const numberText = (v: unknown) => (v == null || v === '' ? '—' : Number.isFinite(Number(v)) ? Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 }) : String(v));

/** One cell, formatted by the column type the server sent (money, number, date, time, bool, text). */
export function cellText(c: ReportColumn, v: unknown): string {
  if (v == null || v === '') return c.type === 'bool' ? 'No' : '—';
  switch (c.type) {
    case 'money': return money(v);
    case 'number': return numberText(v);
    case 'date': return fmtDate(String(v));
    case 'time': return /^\d{1,2}:\d{2}/.test(String(v)) ? String(v).slice(0, 5) : fmtTime(String(v));
    case 'bool': return v === true || v === 'true' || v === 1 ? 'Yes' : 'No';
    default: return String(v);
  }
}
const right = (c: ReportColumn) => c.type === 'money' || c.type === 'number';

/** The report table: horizontal scroll, sticky header, totals row, and a pager (the server does the paging). */
export function ReportTable({ data, onPage, onSize, busy }: { data: ReportData; onPage: (p: number) => void; onSize: (n: number) => void; busy: boolean }) {
  const { columns, rows, totals, pagination: pg } = data;
  const hasTotals = totals && Object.keys(totals).length > 0;
  return (
    <div className={`rep-wrap ${busy ? 'busy' : ''}`}>
      <div className="rep-scroll">
        <table className="rep-table">
          <thead><tr>{columns.map((c) => <th key={c.key} className={right(c) ? 'r' : ''}>{c.label}</th>)}</tr></thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan={columns.length || 1} className="rep-empty">No rows for these filters. Change the dates or filters and run again.</td></tr> :
              rows.map((r, i) => <tr key={i}>{columns.map((c) => <td key={c.key} className={right(c) ? 'r' : ''}>{cellText(c, r[c.key])}</td>)}</tr>)}
          </tbody>
          {hasTotals && rows.length > 0 && (
            <tfoot><tr>{columns.map((c, i) => <td key={c.key} className={right(c) ? 'r' : ''}>{i === 0 ? 'Total' : totals![c.key] != null ? cellText(c, totals![c.key]) : ''}</td>)}</tr></tfoot>
          )}
        </table>
      </div>
      <div className="rep-pager">
        <span className="muted small">{pg.total_rows} row{pg.total_rows === 1 ? '' : 's'}</span>
        <span className="rep-pager-right">
          <label className="small muted">Rows per page <select className="select" value={pg.page_size} onChange={(e) => onSize(Number(e.target.value))}>{[25, 50, 100, 200, 500].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
          <button className="icon-btn" aria-label="Previous page" disabled={pg.page <= 1 || busy} onClick={() => onPage(pg.page - 1)}><ChevronLeft size={18} /></button>
          <span className="small">Page {pg.page} of {Math.max(pg.total_pages, 1)}</span>
          <button className="icon-btn" aria-label="Next page" disabled={pg.page >= pg.total_pages || busy} onClick={() => onPage(pg.page + 1)}><ChevronRight size={18} /></button>
        </span>
      </div>
    </div>
  );
}
