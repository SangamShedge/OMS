import '../dashboard/dashboard.css';
import { QuickRange } from '../../components/DateRangeBar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Download, Filter, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { endOfMonth, format, startOfMonth } from 'date-fns';
import { Card, PageHeader, Banner } from '../../components/Page';
import { EmptyState } from '../../components/EmptyState';
import { useToast } from '../../components/Toast';
import { downloadBlob } from '../../core/xlsx';
import { useReportCatalog } from '../../core/reportCatalog';
import * as svc from '../../services/reports';
import type { ReportData, ReportMeta } from '../../models/reports';
import { ApiChart, Panel, Tile, nice } from '../dashboard/cards/charts';
import { FilterInput, filterLabel } from './FilterInput';
import type { FVal } from './FilterInput';
import { ReportTable } from './ReportTable';
import { PRESETS, VIEW_LABEL, isFilterOn } from './reportMeta';
import './reports.css';

type Draft = Record<string, FVal>;
const VISIBLE = 6; // filters shown before "More filters"

/** Start values: this month for dates, the report's own default for "view", the rest empty. */
function defaults(meta: ReportMeta): Draft {
  const d: Draft = {}; const now = new Date();
  meta.filters.forEach((f) => {
    if (f.type === 'date') d[f.key] = format(f.key === 'from_date' ? startOfMonth(now) : endOfMonth(now), 'yyyy-MM-dd');
    else if (f.type === 'bool') d[f.key] = false;
    else if (f.type === 'choice' && f.default && (f.options ?? []).some((o) => (typeof o === 'string' ? o : o.value) === f.default)) d[f.key] = f.default;
    else d[f.key] = '';
  });
  return d;
}
/** The request body: only filled boxes, ids as numbers, switches only when on. */
function bodyOf(d: Draft, report = ''): Record<string, unknown> {
  const b: Record<string, unknown> = {};
  Object.entries(d).forEach(([k, v]) => {
    if (v === false || v === '' || v == null) return;
    if (report && !isFilterOn(report, k, d.view)) return;
    b[k] = typeof v === 'string' && (k.endsWith('_id') || k.endsWith('_days')) ? Number(v) : v;
  });
  return b;
}
const sameDraft = (a: Draft, b: Draft, report = '') => JSON.stringify(bodyOf(a, report)) === JSON.stringify(bodyOf(b, report));

/** Summary object -> tiles. Numbers and text become a tile; a small object (e.g. amount by status) becomes a tile with lines. */
function SummaryTiles({ s }: { s: Record<string, unknown> }) {
  const tiles = Object.entries(s).filter(([, v]) => v != null);
  if (!tiles.length) return null;
  return (
    <div className="d-tiles rep-summary">
      {tiles.map(([k, v]) => typeof v === 'object'
        ? <div key={k} className="d-tile"><span className="tile-label">{nice(k)}</span><span className="rep-sub">{Object.entries(v as Record<string, unknown>).map(([a, b]) => <span key={a}>{nice(a)}: <b>{String(b)}</b></span>)}</span></div>
        : <Tile key={k} label={nice(k)} value={typeof v === 'number' ? v.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : String(v)} />)}
    </div>
  );
}

/**
 * ONE page for every report (/reports/<key>). Everything on it comes from the server:
 *   filters  <- reports/list/ (only filters that apply to this organization)
 *   table    <- columns + rows + totals (columns change with the organization's setup)
 *   Excel    <- the same request with format "xlsx" (all rows)
 * Filters are applied with the "Show report" button, so nothing is fetched on every keystroke.
 */
export default function ReportPage() {
  const { key = '' } = useParams(); const [sp] = useSearchParams(); const toast = useToast();
  const nav = useNavigate(); const { reports, find, loading: catLoading } = useReportCatalog(); const meta = find(key);
  const [draft, setDraft] = useState<Draft>({}); const [applied, setApplied] = useState<Draft | null>(null);
  const [page, setPage] = useState(1); const [size, setSize] = useState(50);
  const [data, setData] = useState<ReportData | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const [more, setMore] = useState(false); const [dl, setDl] = useState(false);
  const seq = useRef(0);

  // new report (or shortcut link): reset the boxes, then apply what the link carried (?view=daily&status=ABSENT ...)
  useEffect(() => {
    if (!meta) return;
    const d = defaults(meta);
    meta.filters.forEach((f) => { const v = sp.get(f.key); if (v != null) d[f.key] = f.type === 'bool' ? v === 'true' : v; });
    setDraft(d); setApplied(d); setPage(1); setData(null); setErr(''); setMore(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta?.key, sp.toString()]);

  // run the report whenever the applied filters, page or page size change
  useEffect(() => {
    if (!meta || !applied) return;
    const id = ++seq.current; setBusy(true);
    void svc.reportRun(meta.key, { ...bodyOf(applied, meta.key), page, page_size: size }).then((r) => {
      if (id !== seq.current) return; setBusy(false);
      if (r.ok && r.data) { setData(r.data); setErr(''); } else { setData(null); setErr(r.message || 'Could not load this report.'); }
    });
  }, [meta, applied, page, size]);

  const presets = useMemo(() => (meta ? (PRESETS[meta.key] ?? []).filter((p) => Object.keys(p.values).every((k) => meta.filters.some((f) => f.key === k))) : []), [meta]);

  if (!meta) return catLoading ? <div className="page"><div className="muted">Loading…</div></div> : (
    <div className="page"><PageHeader title="Report" /><Card><EmptyState title="This report is not available" hint="You may not have access to it, or it does not apply to your organization." /></Card></div>
  );

  const set = (k: string) => (v: FVal) => setDraft((d) => ({ ...d, [k]: v }));
  function run() {
    if (draft.from_date && draft.to_date && String(draft.from_date) > String(draft.to_date)) { toast.err('The "From" date must not be after the "To" date.'); return; }
    setPage(1); setApplied({ ...draft });
  }
  function reset() { const d = defaults(meta!); setDraft(d); setApplied(d); setPage(1); }
  function usePreset(values: Record<string, FVal>) { const d = { ...defaults(meta!), ...values }; setDraft(d); setApplied(d); setPage(1); }
  async function excel() {
    if (!applied) return; setDl(true);
    const r = await svc.reportExcel(meta!.key, bodyOf(applied, meta!.key)); setDl(false);
    if (!r.ok || !r.data) { toast.err(r.message || 'Could not create the Excel file.'); return; }
    downloadBlob(r.data.blob, r.data.filename); toast.ok('Excel file downloaded.');
  }

  const ordered = [...meta.filters].sort((a, b) => (a.key === 'view' ? -1 : b.key === 'view' ? 1 : 0));
  const view = ordered.find((f) => f.key === 'view');
  const rest = ordered.filter((f) => f.key !== 'view' && isFilterOn(meta.key, f.key, draft.view));
  const shown = more ? rest : rest.slice(0, VISIBLE);
  const dirty = !!applied && !sameDraft(draft, applied, meta.key);
  const maxV = data?.chart ? Math.max(0, ...data.chart.series.flatMap((s) => s.data)) : 0;

  return (
    <div className="page rep-page">
      <PageHeader title={meta.title} subtitle={data?.title ?? meta.group}
        actions={<>
          <select className="select rep-switch" aria-label="Switch report" value={meta.key} onChange={(e) => nav(`/reports/${e.target.value}`)}>
            {reports.map((r) => <option key={r.key} value={r.key}>{r.title}</option>)}
          </select>
          <button className="btn btn-primary" disabled={dl || !data || data.rows.length === 0} onClick={excel}><Download size={16} /> {dl ? 'Preparing…' : 'Download Excel'}</button>
        </>} />
      <Card>
        {presets.length > 0 && <div className="rep-presets"><span className="muted small">Quick views</span>{presets.map((p) => (
          <button key={p.label} type="button" className="chip" onClick={() => usePreset(p.values)}>{p.label}</button>))}</div>}
        {view && <div className="segmented rep-view" role="group" aria-label={filterLabel('view')}>
          {(view.options ?? []).map((o) => { const v = typeof o === 'string' ? o : o.value; return (
            <button key={v} type="button" className={draft.view === v ? 'active' : ''} aria-pressed={draft.view === v} onClick={() => { const d = { ...draft, view: v }; setDraft(d); setApplied(d); setPage(1); }}>{VIEW_LABEL[meta.key]?.[v] ?? (typeof o === 'string' ? nice(o) : o.label)}</button>); })}
        </div>}
        {meta.filters.some((x) => x.key === 'from_date') && meta.filters.some((x) => x.key === 'to_date') && (
          <div className="rep-quick"><span className="muted small">Dates</span>
            <QuickRange allowAll={false} from={String(draft.from_date ?? '')} to={String(draft.to_date ?? '')} onChange={(x, y) => { const d = { ...draft, from_date: x, to_date: y }; setDraft(d); setApplied(d); setPage(1); }} /></div>
        )}
        <div className="rep-filters">
          {shown.map((f) => <FilterInput key={f.key} f={f} value={draft[f.key] ?? ''} onChange={set(f.key)} data={data} />)}
        </div>
        <div className="rep-actions">
          <button className="btn btn-primary" onClick={run} disabled={busy}><Filter size={16} /> Show report</button>
          <button className="btn" onClick={reset} disabled={busy}><RotateCcw size={16} /> Reset</button>
          {rest.length > VISIBLE && <button className="btn btn-ghost" onClick={() => setMore(!more)}><SlidersHorizontal size={16} /> {more ? 'Fewer filters' : `More filters (${rest.length - VISIBLE})`}</button>}
          {dirty && <span className="muted small">Filters changed. Press “Show report”.</span>}
        </div>
      </Card>

      {err && <Banner kind="warn">{err}</Banner>}
      {busy && !data && <Card><div className="muted" style={{ padding: 24 }}>Loading report…</div></Card>}
      {data && <>
        {data.summary && <SummaryTiles s={data.summary} />}
        {data.chart && data.chart.labels.length > 0 && <Panel title="Chart"><ApiChart chart={data.chart} height={230} money={maxV >= 100000} /></Panel>}
        <Card flush><ReportTable data={data} busy={busy} onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} /></Card>
      </>}
    </div>
  );
}
