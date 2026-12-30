import { ImportDialog } from '../imports/ImportDialog';
import { useMemo, useState } from 'react';
import { CalendarClock, Download, PlusCircle, SlidersHorizontal } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect, ScopeSwitch } from '../../components/FilterBar';
import { Modal } from '../../components/Modal';
import { CheckField, SelectField, TextField } from '../../components/Field';
import { EmployeeChecklist, EmployeeFilter } from '../../components/EmployeePicker';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { allowedScopes, fieldErrors } from '../../core/helpers';
import { fmtDays } from '../../core/format';
import type { FieldErrors } from '../../models/common';
import type { CarryReport, CarryResult, LeaveBalance } from '../../models/leave';
import { ToneBadge } from '../../components/Badge';
import * as svc from '../../services/leave';
import './leave.css';
import { CapNote } from '../../components/CapNote';

const d = (v: string) => fmtDays(Number(v));
const thisYear = new Date().getFullYear();
const YEARS = [thisYear - 1, thisYear, thisYear + 1].map((y) => ({ value: String(y), label: String(y) }));

/** The balance table (also used, filtered to one employee, on the employee's Leave tab). */
export function BalanceTable({ rows, onAdjust, hideEmployee }: { rows: LeaveBalance[]; onAdjust?: (b: LeaveBalance) => void; hideEmployee?: boolean }) {
  return (
    <DataTable rows={rows} rowKey={(b) => b.id}
      emptyTitle="No balances for this selection" emptyHint="Balances are created when you initialize a leave year."
      columns={[
        ...(hideEmployee ? [] : [{ header: 'Employee', render: (b: LeaveBalance) => <><b>{b.employee_name}</b><div className="small muted">{b.employee_code}</div></> }]),
        { header: 'Leave type', render: (b) => b.leave_type_name },
        { header: 'Year', render: (b) => b.leave_year, hideOnMobile: true },
        { header: 'Carried forward', render: (b) => d(b.opening_balance), hideOnMobile: true },
        { header: 'Allocated', render: (b) => d(b.allocated_days) },
        { header: 'Used', render: (b) => d(b.used_days) },
        { header: 'Pending', render: (b) => d(b.pending_days) },
        { header: 'Available', render: (b) => <b>{d(b.available_days)}</b> },
      ]}
      actions={onAdjust ? [{ label: 'Adjust days', icon: <SlidersHorizontal size={16} />, inline: true, onClick: onAdjust }] : []} />
  );
}

export default function LeaveBalances() {
  const { can, profile } = useAuth();
  const toast = useToast();
  const scopes = useMemo(() => allowedScopes(can, { all: 'leave.view_all', team: 'leave.view_team', self: 'leave.apply' }, !!profile?.employee), [can, profile]);
  const [scope, setScope] = useState<string>(scopes[0].value);
  const [emp, setEmp] = useState('');
  const [type, setType] = useState('');
  const [year, setYear] = useState(String(thisYear));
  const types = useApi(() => svc.leaveTypeList(), []);
  const list = useApi(() => svc.balanceList({ scope, employee_id: emp ? Number(emp) : undefined, leave_type_id: type ? Number(type) : undefined, leave_year: Number(year) }), [scope, emp, type, year]);
  const canManage = can('settings.manage');
  const [importing, setImporting] = useState(false);
  const typeOpts = (types.data ?? []).map((t) => ({ value: String(t.id), label: t.name }));

  // initialize
  const [init, setInit] = useState(false);
  const [iyear, setIyear] = useState(String(thisYear));
  const [iemployees, setIemployees] = useState<number[]>([]);
  const [itypes, setItypes] = useState<number[]>([]);
  const [carry, setCarry] = useState(false);
  // adjust
  const [adj, setAdj] = useState<LeaveBalance | null>(null);
  const [days, setDays] = useState('');
  const [remarks, setRemarks] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  async function runInit() {
    setBusy(true);
    const r = await svc.balanceInitialize(Number(iyear), itypes, iemployees);
    setBusy(false);
    if (!r.ok) { toast.result(r); return; }
    toast.ok(`Balances initialized for ${iyear}: ${r.data?.created ?? 0} created, ${r.data?.existing ?? 0} already existed.`);
    setInit(false); setYear(iyear); list.reload();
  }
  async function runAdjust() {
    const e: FieldErrors = {};
    if (!/^-?\d+$/.test(days) || Number(days) === 0) e.days = 'Enter a whole number other than 0 (for example 2 or -1).';
    setErrs(e); if (Object.keys(e).length || !adj) return;
    setBusy(true);
    const r = await svc.balanceAdjust(adj.id, Number(days), remarks.trim());
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); setAdj(null); list.reload();
  }

  return (
    <div className="leave-page">
      <PageHeader title="Leave balances" subtitle="Available = carried forward + allocated − used − pending."
        actions={canManage ? <div className="row-actions">
          <button className="btn" onClick={() => setImporting(true)}><Download size={16} /> Import opening balances</button>
          <button className="btn" onClick={() => setCarry(true)}><CalendarClock size={16} /> Year-end carry forward</button>
          <button className="btn btn-primary" onClick={() => { setIyear(String(thisYear)); setItypes([]); setIemployees([]); setInit(true); }}><PlusCircle size={16} /> Initialize year</button></div> : undefined} />
      {types.data && types.data.length === 0 && canManage && <Banner kind="warn">There are no leave types yet. Add leave types first, then initialize balances.</Banner>}
      <Card flush>
        <FilterBar>
          <ScopeSwitch options={scopes} value={scope} onChange={setScope} />
          <EmployeeFilter value={emp} onChange={setEmp} />
          <FilterSelect value={type} onChange={setType} placeholder="All leave types" options={typeOpts} />
          <select className="select" aria-label="Year" value={year} onChange={(e) => setYear(e.target.value)} style={{ width: 110 }}>{YEARS.map((y) => <option key={y.value} value={y.value}>{y.label}</option>)}</select>
        </FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}><CapNote raw={list.raw} what="leave balances" hint="Pick a year, leave type or employee to see the rest." />
          <BalanceTable rows={list.data?.items ?? []} onAdjust={canManage ? (b) => { setAdj(b); setDays(''); setRemarks(''); setErrs({}); } : undefined} />
        </Async>
      </Card>

      <Modal open={init} title="Initialize leave year" onClose={() => setInit(false)} width={480}
        footer={<><button className="btn" onClick={() => setInit(false)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={runInit}>{busy ? 'Working…' : 'Initialize'}</button></>}>
        <div className="stack">
          <Banner>Creates balances for the selected employees and leave types. Existing balances are kept.</Banner>
          {init && <div className="stack-sm"><b>Employees</b><span className="muted small">Leave empty to initialize all eligible employees.</span><EmployeeChecklist value={iemployees} onChange={setIemployees} /></div>}
          <SelectField label="Year" value={iyear} onChange={setIyear} options={YEARS} allowEmpty={false} />
          <div>
            <div className="small muted" style={{ marginBottom: 6 }}>Leave types (none ticked = all active types)</div>
            <div className="stack" style={{ gap: 6 }}>
              {typeOpts.map((t) => <CheckField key={t.value} label={t.label} checked={itypes.includes(Number(t.value))}
                onChange={(on) => setItypes((p) => (on ? [...p, Number(t.value)] : p.filter((x) => x !== Number(t.value))))} />)}
            </div>
          </div>
        </div>
      </Modal>

      <CarryDialog open={carry} types={types.data ?? []} onClose={() => setCarry(false)} onDone={(y) => { setYear(String(y)); list.reload(); }} />

      <Modal open={!!adj} title="Adjust leave days" onClose={() => setAdj(null)} width={460}
        footer={<><button className="btn" onClick={() => setAdj(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={runAdjust}>{busy ? 'Saving…' : 'Apply'}</button></>}>
        {adj && (
          <div className="stack">
            <div><b>{adj.employee_name}</b> · {adj.leave_type_name} {adj.leave_year}<div className="muted small">Allocated {d(adj.allocated_days)} · Available {d(adj.available_days)}</div></div>
            <TextField label="Days to add (use − to remove)" kind="signed-decimal" maxLength={4} value={days} onChange={setDays} error={errs.days} required hint="For example 2 adds two days; -1 removes one." />
            <TextField label="Reason" value={remarks} onChange={setRemarks} multiline rows={2} maxLength={250} error={errs.remarks} hint="Saved in the leave history." />
          </div>
        )}
      </Modal>
      {importing && <ImportDialog kind="LEAVE_BALANCES" onClose={() => setImporting(false)} onFinished={() => list.reload()} />}
    </div>
  );
}

const RESULT: Record<CarryResult, { label: string; tone: 'good' | 'info' | 'neutral' | 'bad' | 'pending' }> = {
  CARRIED: { label: 'Carried', tone: 'good' }, UPDATED: { label: 'Updated', tone: 'info' }, ALREADY_DONE: { label: 'Already done', tone: 'neutral' },
  NOTHING_TO_CARRY: { label: 'Nothing to carry', tone: 'neutral' }, ERROR: { label: 'Error', tone: 'bad' },
};

/** Year-end carry forward: preview first (saves nothing), then confirm. A real run is allowed from 1 January of the next year. */
function CarryDialog({ open, types, onClose, onDone }: { open: boolean; types: { id: number; name: string; carry_forward_enabled: boolean }[]; onClose: () => void; onDone: (toYear: number) => void }) {
  const toast = useToast();
  const [year, setYear] = useState(String(thisYear - 1));
  const [ids, setIds] = useState<number[]>([]);
  const [again, setAgain] = useState(false);
  const [rep, setRep] = useState<CarryReport | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(false);
  if (open !== shown) { setShown(open); if (open) { setYear(String(thisYear - 1)); setIds([]); setAgain(false); setRep(null); setErr(''); } }
  const eligible = types.filter((t) => t.carry_forward_enabled);
  const y = Number(year);
  const ended = new Date() >= new Date(y + 1, 0, 1);
  const years = [thisYear - 2, thisYear - 1, thisYear].map((v) => ({ value: String(v), label: String(v) }));
  const reset = () => { setRep(null); setErr(''); };

  async function run(dry: boolean) {
    setBusy(true); setErr('');
    const r = await svc.balanceCarryForward({ from_year: y, dry_run: dry, leave_type_ids: ids, recalculate: again });
    setBusy(false);
    if (!r.ok || !r.data) { setErr(r.message || 'Could not run carry forward.'); if (!dry) setRep(null); return; }
    setRep(r.data);
    if (!dry) { toast.ok(`Carry forward done: ${r.data.summary.carried} carried, ${r.data.summary.updated} updated.`); onDone(r.data.to_year); }
  }
  const s = rep?.summary;
  const pending = !!rep && rep.dry_run;
  return (
    <Modal open={open} title="Year-end carry forward" onClose={onClose} width={760}
      footer={<><button className="btn" onClick={onClose}>{rep && !rep.dry_run ? 'Close' : 'Cancel'}</button>
        {!(rep && !rep.dry_run) && <button className={`btn ${pending ? '' : 'btn-primary'}`} disabled={busy || eligible.length === 0} onClick={() => run(true)}>{busy && !pending ? 'Working…' : pending ? 'Preview again' : 'Preview'}</button>}
        {pending && <button className="btn btn-primary" disabled={busy || !ended || (s?.carried === 0 && s?.updated === 0)} title={!ended ? `Allowed from 1 Jan ${y + 1}` : undefined} onClick={() => run(false)}>{busy ? 'Working…' : `Confirm and carry to ${rep?.to_year}`}</button>}</>}>
      <div className="stack">
        <Banner>Moves each employee's unused days of the chosen year into next year's balance, up to the limit set on the leave type. Days above the limit lapse. The old year is not changed. Preview first: it saves nothing.</Banner>
        {eligible.length === 0 && <Banner kind="warn">No leave type has carry forward turned on. Turn it on in Leave types first.</Banner>}
        <div className="two-col">
          <SelectField label="Carry forward from year" value={year} onChange={(v) => { setYear(v); reset(); }} options={years} allowEmpty={false} hint={ended ? `Goes into ${y + 1}.` : `A real run is allowed from 1 January ${y + 1}. You can preview now.`} />
          <div>
            <div className="small muted" style={{ marginBottom: 6 }}>Leave types (none ticked = all with carry forward)</div>
            <div className="stack" style={{ gap: 6 }}>{eligible.map((t) => <CheckField key={t.id} label={t.name} checked={ids.includes(t.id)} onChange={(on) => { setIds((p) => (on ? [...p, t.id] : p.filter((x) => x !== t.id))); reset(); }} />)}</div>
          </div>
        </div>
        <CheckField label="Recalculate people already carried forward" hint="Use after a late change, for example an old-year leave was cancelled in January. The difference is logged." checked={again} onChange={(v) => { setAgain(v); reset(); }} />
        {err && <Banner kind="error">{err}</Banner>}
        {rep && s && (
          <>
            <Banner kind={rep.dry_run ? 'info' : 'success'}><b>{rep.dry_run ? 'Preview only, nothing saved.' : `Done. Balances for ${rep.to_year} are updated.`}</b>{' '}
              {s.carried} carried, {s.updated} updated, {s.skipped_already_done} already done, {s.nothing_to_carry} with nothing to carry{s.errors > 0 ? `, ${s.errors} error(s)` : ''}. Total carried {fmtDays(Number(s.total_days_carried))} days, lapsed {fmtDays(Number(s.total_days_lapsed))} days.</Banner>
            {rep.dry_run && !ended && <div className="small muted">The Confirm button is enabled from 1 January {y + 1}.</div>}
            <DataTable rows={rep.rows} rowKey={(r) => `${r.employee_id}-${r.leave_type_id}`} emptyTitle="Nothing to show"
              columns={[
                { header: 'Employee', render: (r) => <><b>{r.employee_code}</b></> },
                { header: 'Leave type', render: (r) => r.leave_type },
                { header: 'Unused', render: (r) => d(r.unused_days) },
                { header: 'Carried', render: (r) => <b>{d(r.carry_forward_days)}</b> },
                { header: 'Lapsed', render: (r) => d(r.lapsed_days) },
                { header: 'Result', render: (r) => <div><ToneBadge tone={RESULT[r.result]?.tone ?? 'neutral'}>{RESULT[r.result]?.label ?? r.result}</ToneBadge>{r.change_days && <div className="small muted">{Number(r.change_days) > 0 ? '+' : ''}{d(r.change_days)}</div>}{r.error && <div className="small err-text">{r.error}</div>}</div> },
              ]} />
          </>
        )}
      </div>
    </Modal>
  );
}
