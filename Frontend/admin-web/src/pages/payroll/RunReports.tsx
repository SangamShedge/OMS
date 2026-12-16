import { useState } from 'react';
import { Download, FileSpreadsheet, FileText, Play } from 'lucide-react';
import { InfoTip } from '../../components/InfoTip';
import { Banner, Card } from '../../components/Page';
import { SelectField, TextField, Toggle } from '../../components/Field';
import { ToneBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { fmtDate, fmtInr } from '../../core/format';
import { explain } from '../../core/helpers';
import { downloadBlob } from '../../core/xlsx';
import * as svc from '../../services/payroll';
import type { Journal, JournalGroup, VarianceReport, VarianceRow } from '../../services/payroll';
import './payroll.css';

const pct = (v: string | null | undefined) => (v == null ? '' : `${Number(v) > 0 ? '+' : ''}${Number(v).toFixed(1)}%`);
const sign = (v: string) => `${Number(v) > 0 ? '+' : Number(v) < 0 ? '− ' : ''}${fmtInr(String(Math.abs(Number(v))))}`;
const STATUS_TONE: Record<VarianceRow['status'], 'bad' | 'good' | 'neutral' | 'pending'> = { CHANGED: 'bad', NEW: 'good', LEFT: 'neutral', MINOR: 'pending', SAME: 'neutral' };

/** Batch 49: "Compare with last month": what moved between two pay runs, and why. */
export function VarianceCard({ runId }: { runId: number }) {
  const toast = useToast();
  const runs = useApi(() => svc.runList(), []);
  const [compare, setCompare] = useState('');
  const [threshold, setThreshold] = useState('10');
  const [onlyChanges, setOnlyChanges] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rep, setRep] = useState<VarianceReport | null>(null);
  const others = (runs.data ?? []).filter((r) => r.id !== runId && (r.status === 'GENERATED' || r.status === 'FINALIZED'));
  const input = () => ({ run_id: runId, compare_run_id: compare ? Number(compare) : undefined, threshold_percent: threshold.trim() === '' ? undefined : Number(threshold), only_changes: onlyChanges });
  const bad = threshold.trim() !== '' && !(Number(threshold) >= 0);

  async function show() {
    if (bad) return;
    setBusy(true); const r = await svc.varianceReport(input()); setBusy(false);
    if (!r.ok || !r.data) { toast.err(explain(r)); return; }
    setRep(r.data);
  }
  async function excel() {
    setBusy(true); const r = await svc.varianceFile(input()); setBusy(false);
    if (!r.ok || !r.data) { toast.err(explain(r)); return; }
    downloadBlob(r.data.blob, r.data.filename);
  }
  const sm = rep?.summary;
  const tiles: [string, string, string, string | null][] = sm ? [
    ['Net pay', fmtInr(sm.current.net), sign(sm.change.net), sm.change_percent.net],
    ['Gross', fmtInr(sm.current.gross), sign(sm.change.gross), sm.change_percent.gross],
    ['Employees', String(sm.current.employees), `${Number(sm.change.employees) > 0 ? '+' : ''}${sm.change.employees}`, sm.change_percent.employees],
    ['Employer cost', fmtInr(sm.current.employer_cost), sign(sm.change.employer_cost), sm.change_percent.employer_cost],
  ] : [];

  return (
    <Card>
      <h3>Compare with last month <InfoTip>Shows what changed in net pay between this run and an earlier one, employee by employee, with the reasons. Use it to catch mistakes before you finalize.</InfoTip></h3>
      <div className="form-3" style={{ marginTop: 12 }}>
        <SelectField label="Compare with" value={compare} onChange={setCompare} options={others.map((r) => ({ value: String(r.id), label: `${fmtDate(r.period_start)} – ${fmtDate(r.period_end)} (${r.status.toLowerCase()})` }))}
          placeholder="Latest earlier run" hint="Leave as it is to use the latest earlier run." />
        <TextField label="Flag a change of at least (%)" kind="decimal" value={threshold} onChange={setThreshold} error={bad ? 'Enter 0 or more.' : undefined} hint="Net pay moving this much is marked Changed." />
        <div style={{ alignSelf: 'end', paddingBottom: 6 }}><Toggle label="Only changes" checked={onlyChanges} onChange={setOnlyChanges} hint="Hide employees who are the same or moved a little." /></div>
      </div>
      <div className="row-actions" style={{ marginTop: 12 }}>
        <button className="btn btn-primary" disabled={busy || bad} onClick={() => void show()}><Play size={15} /> Compare</button>
        <button className="btn" disabled={busy || bad} onClick={() => void excel()}><Download size={15} /> Download Excel</button>
      </div>
      {rep && <div className="stack" style={{ marginTop: 16 }}>
        {rep.warnings?.map((w) => <Banner key={w} kind="warn">{w}</Banner>)}
        {!rep.compared_run || !sm ? <div className="muted">There is no earlier generated or finalized run to compare with.</div> : <>
          <div className="small muted">Compared with {fmtDate(rep.compared_run.period_start)} – {fmtDate(rep.compared_run.period_end)}.</div>
          <div className="var-tiles">
            {tiles.map(([t, v, d, p]) => <div key={t} className="var-tile"><span className="muted small">{t}</span><b>{v}</b><span className={`small ${Number(p) > 0 ? 'var-up' : Number(p) < 0 ? 'var-down' : 'muted'}`}>{d} {p != null && `(${pct(p)})`}</span></div>)}
          </div>
          <div className="row-actions">{(['CHANGED', 'NEW', 'LEFT', 'MINOR', 'SAME'] as const).map((k) => <ToneBadge key={k} tone={STATUS_TONE[k]}>{k.charAt(0) + k.slice(1).toLowerCase()} {sm.counts[k] ?? 0}</ToneBadge>)}</div>
          {rep.rows.length === 0 ? <div className="muted">No employees to show.</div> : <div className="table-wrap"><table className="table small">
            <thead><tr><th>Employee</th><th>Status</th><th>Previous net</th><th>Net now</th><th>Change</th><th>Why</th></tr></thead>
            <tbody>{rep.rows.map((r) => <tr key={r.employee_id}>
              <td><b>{r.name}</b><div className="muted small">{r.employee_code}{r.department ? ` · ${r.department}` : ''}</div></td>
              <td><ToneBadge tone={STATUS_TONE[r.status]}>{r.status.charAt(0) + r.status.slice(1).toLowerCase()}</ToneBadge></td>
              <td>{fmtInr(r.previous_net)}</td><td>{fmtInr(r.current_net)}</td>
              <td className={Number(r.net_change) > 0 ? 'var-up' : Number(r.net_change) < 0 ? 'var-down' : ''}>{sign(r.net_change)} {r.net_change_percent != null && <span className="small">({pct(r.net_change_percent)})</span>}</td>
              <td>{r.reasons?.length ? <ul className="issue-ul small">{r.reasons.map((x) => <li key={x}>{x}</li>)}</ul> : <span className="muted">—</span>}</td>
            </tr>)}</tbody>
          </table></div>}
          {rep.components.length > 0 && <>
            <h4>By component</h4>
            <div className="table-wrap"><table className="table small">
              <thead><tr><th>Component</th><th>Previous</th><th>Now</th><th>Change</th></tr></thead>
              <tbody>{rep.components.map((c) => <tr key={c.component_code}><td>{c.component_name}</td><td>{fmtInr(c.previous)}</td><td>{fmtInr(c.current)}</td><td className={Number(c.change) > 0 ? 'var-up' : Number(c.change) < 0 ? 'var-down' : ''}>{sign(c.change)} {c.change_percent != null && <span className="small">({pct(c.change_percent)})</span>}</td></tr>)}</tbody>
            </table></div>
          </>}
        </>}
      </div>}
    </Card>
  );
}

/** Batch 49: one journal voucher for the run, for the accounts team. */
export function JournalCard({ runId }: { runId: number }) {
  const toast = useToast();
  const [group, setGroup] = useState<JournalGroup>('none');
  const [tally, setTally] = useState('');
  const [busy, setBusy] = useState(false);
  const [j, setJ] = useState<Journal | null>(null);
  async function show() {
    setBusy(true); const r = await svc.journalGet({ run_id: runId, group_by: group }); setBusy(false);
    if (!r.ok || !r.data) { toast.err(explain(r)); return; }
    setJ(r.data);
  }
  async function file(format: 'xlsx' | 'csv' | 'tally') {
    setBusy(true); const r = await svc.journalFile({ run_id: runId, group_by: group, tally_company: tally.trim() || undefined }, format); setBusy(false);
    if (!r.ok || !r.data) { toast.err(explain(r)); return; }
    downloadBlob(r.data.blob, r.data.filename);
  }
  return (
    <Card>
      <h3>Accounting export <InfoTip>One journal voucher for this run: salary expense, employer contributions and what is payable. Ledger names come from Payroll settings → Accounting ledgers. For Tally, the ledgers must already exist there with the same names.</InfoTip></h3>
      <div className="form-3" style={{ marginTop: 12 }}>
        <SelectField label="Cost centre" allowEmpty={false} value={group} onChange={(v) => { setGroup(v as JournalGroup); setJ(null); }}
          options={[{ value: 'none', label: 'None' }, { value: 'department', label: 'By department' }, { value: 'branch', label: 'By branch' }]} />
        <TextField label="Tally company name (optional)" value={tally} onChange={setTally} hint="Only used for the Tally file." />
      </div>
      <div className="row-actions" style={{ marginTop: 12 }}>
        <button className="btn btn-primary" disabled={busy} onClick={() => void show()}><Play size={15} /> View journal</button>
        <button className="btn" disabled={busy} onClick={() => void file('xlsx')}><FileSpreadsheet size={15} /> Excel</button>
        <button className="btn" disabled={busy} onClick={() => void file('csv')}><FileText size={15} /> CSV</button>
        <button className="btn" disabled={busy} onClick={() => void file('tally')}><Download size={15} /> Tally XML</button>
      </div>
      {j && <div className="stack" style={{ marginTop: 16 }}>
        {j.warnings?.map((w) => <Banner key={w} kind="warn">{w}</Banner>)}
        <div className="small muted"><b>{j.voucher_no}</b> · {fmtDate(j.voucher_date)} · {j.employees} employees<br />{j.narration}</div>
        <div className="table-wrap"><table className="table small">
          <thead><tr><th>Ledger</th><th>Cost centre</th><th className="num">Debit</th><th className="num">Credit</th></tr></thead>
          <tbody>{j.entries.map((e, i) => <tr key={i}><td>{e.ledger}</td><td>{e.cost_centre ?? '—'}</td><td className="num">{Number(e.debit) ? fmtInr(e.debit) : ''}</td><td className="num">{Number(e.credit) ? fmtInr(e.credit) : ''}</td></tr>)}</tbody>
          <tfoot><tr><td colSpan={2}><b>Total</b> {j.balanced ? <ToneBadge tone="good">Balanced</ToneBadge> : <ToneBadge tone="bad">Not balanced</ToneBadge>}</td><td className="num"><b>{fmtInr(j.total_debit)}</b></td><td className="num"><b>{fmtInr(j.total_credit)}</b></td></tr></tfoot>
        </table></div>
      </div>}
    </Card>
  );
}
