import { useMemo, useState } from 'react';
import { CalendarCheck, Undo2 } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { ToneBadge } from '../../components/Badge';
import { Tabs } from '../../components/Tabs';
import { DateField, SelectField, TextField, Toggle } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { post } from '../../core/http';
import { apiDate, fmtDate } from '../../core/format';
import { useConfirm } from '../../components/ConfirmDialog';
import { QuickRange } from '../../components/DateRangeBar';
import { EP } from '../../config/api';
import * as empSvc from '../../services/employees';
import './manualAttendance.css';

type AnyObj = Record<string, any>;

export default function ManualAttendance() {
  const [tab, setTab] = useState('sheet');
  return (
    <div className="page stack">
      <PageHeader title="Mark attendance" subtitle="Manually record daily attendance, bulk mark selected employees present, or undo manual entries." />
      <Tabs tabs={[
        { id: 'sheet', label: 'Daily sheet' },
        { id: 'bulk', label: 'Bulk mark present' },
        { id: 'undo', label: 'Undo manual' },
      ]} active={tab} onChange={setTab} />
      {tab === 'sheet' && <SheetTab />}
      {tab === 'bulk' && <BulkTab />}
      {tab === 'undo' && <UndoTab />}
    </div>
  );
}

/** Shared checkbox registry picker for Bulk mark present & Undo manual. */
function EmployeeChecklist({ selected, onChange }: { selected: number[]; onChange: (ids: number[]) => void }) {
  const [search, setSearch] = useState('');
  const [dept, setDept] = useState('');
  const emps = useApi(() => empSvc.employeeList({ scope: 'all', page_size: 500 }), []);
  const depts = useApi(() => empSvc.departmentList({ is_active: true }), []);

  const allRows = useMemo(() => {
    const items = emps.data?.items ?? [];
    const q = search.trim().toLowerCase();
    return items.filter((e) => {
      if (dept && String(e.department_ref?.id ?? '') !== dept) return false;
      if (q && !`${e.full_name} ${e.employee_code}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [emps.data, search, dept]);

  const visibleIds = allRows.map((e) => e.id);
  const allVisibleChecked = visibleIds.length > 0 && visibleIds.every((id) => selected.includes(id));

  const toggleAllVisible = () => {
    if (allVisibleChecked) onChange(selected.filter((id) => !visibleIds.includes(id)));
    else onChange(Array.from(new Set([...selected, ...visibleIds])));
  };
  const toggleOne = (id: number) =>
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  return (
    <div className="stack-sm">
      <div className="form-2">
        <TextField label="Filter employees" value={search} onChange={setSearch} placeholder="Search name or code" />
        <SelectField label="Department" value={dept} onChange={setDept} placeholder="All departments"
          options={(depts.data ?? []).map((d) => ({ value: String(d.id), label: d.name }))} />
      </div>
      <div className="row-between">
        <div className="row-actions">
          <ToneBadge tone={selected.length ? 'info' : 'neutral'}>{selected.length} selected</ToneBadge>
          {selected.length > 0 && <button type="button" className="btn btn-sm" onClick={() => onChange([])}>Clear selection</button>}
        </div>
        <span className="small muted">{allRows.length} employee(s) shown</span>
      </div>
      <Async loading={emps.loading} error={emps.error} hasData={!!emps.data} onRetry={emps.retry}>
        <div className="table-wrap" style={{ maxHeight: 340, overflowY: 'auto', border: '1px solid var(--line, #e5e7eb)', borderRadius: 10 }}>
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 40 }}>
                  <input type="checkbox" checked={allVisibleChecked} onChange={toggleAllVisible} aria-label="Select all visible" />
                </th>
                <th>Employee</th>
                <th>Department</th>
                <th>Designation</th>
              </tr>
            </thead>
            <tbody>
              {allRows.length === 0 ? (
                <tr><td colSpan={4} className="muted small">No employees match.</td></tr>
              ) : allRows.map((e) => (
                <tr key={e.id} onClick={() => toggleOne(e.id)} style={{ cursor: 'pointer' }}>
                  <td onClick={(ev) => ev.stopPropagation()}>
                    <input type="checkbox" checked={selected.includes(e.id)} onChange={() => toggleOne(e.id)} aria-label={`Select ${e.full_name}`} />
                  </td>
                  <td><b>{e.full_name}</b><div className="small muted">{e.employee_code}</div></td>
                  <td className="small">{e.department_ref?.name ?? e.department ?? '—'}</td>
                  <td className="small">{e.designation_ref?.name ?? e.designation ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Async>
    </div>
  );
}

function SheetTab() {
  const toast = useToast();
  const [date, setDate] = useState(apiDate(new Date()));
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<number[]>([]);
  const [edits, setEdits] = useState<Record<number, { status: string; note: string }>>({});
  const [overwrite, setOverwrite] = useState(false);
  const [reason, setReason] = useState('');
  const [preview, setPreview] = useState<AnyObj | null>(null);
  const [busy, setBusy] = useState(false);

  const sheet = useApi(() => post<AnyObj>(EP.attManualSheet, { date, ...(search.trim() ? { search: search.trim() } : {}) }), [date, search]);
  const rows: AnyObj[] = Array.isArray(sheet.data?.rows) ? sheet.data!.rows : Array.isArray(sheet.data) ? sheet.data! : [];
  const rowIds = rows.map((r) => r.employee?.id ?? r.employee_id ?? r.id);
  const allChecked = rowIds.length > 0 && rowIds.every((id) => selected.includes(id));

  const toggleAll = () => setSelected(allChecked ? selected.filter((id) => !rowIds.includes(id)) : Array.from(new Set([...selected, ...rowIds])));
  const toggleOne = (id: number) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const setRow = (id: number, patch: Partial<{ status: string; note: string }>) =>
    setEdits((p) => ({ ...p, [id]: { status: p[id]?.status ?? '', note: p[id]?.note ?? '', ...patch } }));

  const applyToSelected = (status: string) => {
    if (!selected.length) return;
    setEdits((p) => {
      const next = { ...p };
      selected.forEach((id) => { next[id] = { status, note: next[id]?.note ?? '' }; });
      return next;
    });
  };

  async function submit(isPreview: boolean) {
    const payloadRows = Object.entries(edits)
      .filter(([, v]) => v.status)
      .map(([id, v]) => ({ employee_id: Number(id), status: v.status, ...(v.note.trim() ? { note: v.note.trim() } : {}) }));
    if (!payloadRows.length) { toast.err('Select a status for at least one employee.'); return; }
    if (overwrite && !reason.trim()) { toast.err('Reason is required when overwriting existing records.'); return; }
    setBusy(true);
    const r = await post<AnyObj>(EP.attManualSave, { date, rows: payloadRows, overwrite, ...(reason.trim() ? { reason: reason.trim() } : {}), preview: isPreview });
    setBusy(false);
    if (!r.ok) { toast.err(r.message || 'Failed.'); return; }
    if (isPreview) { setPreview(r.data); return; }
    toast.result(r);
    setPreview(null); setEdits({}); setSelected([]); sheet.reload();
  }

  return (
    <Card>
      <h3 style={{ margin: '0 0 12px' }}>Daily sheet — {date}</h3>
        <div className="form-3" style={{ marginBottom: 12 }}>
          <DateField label="Date" value={date} onChange={(v) => { setDate(v); setEdits({}); setSelected([]); setPreview(null); }} />
          <TextField label="Search employee" value={search} onChange={setSearch} placeholder="Name or code" />
          <TextField label="Reason (if overwriting)" value={reason} onChange={setReason} />
        </div>
        <div className="row-between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <Toggle label="Overwrite existing attendance" checked={overwrite} onChange={setOverwrite} />
          <div className="row-actions">
            <ToneBadge tone={selected.length ? 'info' : 'neutral'}>{selected.length} selected</ToneBadge>
            <div className="att-pills" role="group" aria-label="Mark selected">
              {(['P', 'HD', 'A'] as const).map((st) => (
                <button key={st} type="button" className="att-pill" disabled={!selected.length} onClick={() => applyToSelected(st)} title={`Mark selected as ${st}`}>
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>
        {preview && (
          <Banner kind="info">
            <div>
              Preview: <b>{preview.counts?.created ?? 0}</b> new · <b>{preview.counts?.updated ?? 0}</b> updated · <b>{preview.counts?.skipped ?? 0}</b> skipped.
              (Nothing is saved until you click <b>Save attendance</b>.)
            </div>
            {Array.isArray(preview.skipped_by_reason) && preview.skipped_by_reason.length > 0 && (
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                {preview.skipped_by_reason.map((s: AnyObj) => (
                  <li key={s.reason}><b>{s.days}</b> day(s): {s.label || s.reason}</li>
                ))}
              </ul>
            )}
            {Array.isArray(preview.warnings) && preview.warnings.map((w: string, i: number) => <div key={i} style={{ marginTop: 4 }}>{w}</div>)}
          </Banner>
        )}
        <Async loading={sheet.loading} error={sheet.error} hasData={!!sheet.data} onRetry={sheet.retry}>
          <div className="table-wrap"><table className="table">
            <thead>
              <tr>
                <th style={{ width: 40 }}><input type="checkbox" checked={allChecked} onChange={toggleAll} aria-label="Select all" /></th>
                <th>Employee</th><th>Existing on {date}</th><th>Mark as</th><th>Note</th>
              </tr>
            </thead>
            <tbody>{rows.map((r) => {
              const id = r.employee?.id ?? r.employee_id ?? r.id;
              const name = r.employee?.full_name ?? r.employee?.name ?? r.employee_name ?? r.name ?? `Employee #${id}`;
              const code = r.employee?.employee_code ?? r.employee_code ?? '';
              const curRec = r.current as { status?: string; entry_source?: string; check_in?: string; check_out?: string; note?: string } | null | undefined;
              const locked = r.editable === false && !(overwrite && (r.locked_reason === 'PUNCHED' || r.locked_reason === 'ALREADY_MARKED' || r.locked_reason === 'ABSENT_MARKED'));
              const cur = edits[id] ?? { status: '', note: '' };
              return (
                <tr key={id} style={locked ? { opacity: 0.65 } : undefined}>
                  <td><input type="checkbox" checked={selected.includes(id)} disabled={locked} onChange={() => toggleOne(id)} aria-label={`Select ${name}`} /></td>
                  <td>
                    <b>{name}</b>
                    <div className="small muted">{code}{r.shift_start && r.shift_end ? ` · ${r.shift_start}–${r.shift_end}` : ''}</div>
                    {r.day_type && r.day_type !== 'WORKING' && <div className="small muted">{r.day_type}</div>}
                  </td>
                  <td>
                    {curRec?.status ? (
                      <div className="stack-sm" style={{ gap: 2 }}>
                        <div className="row-actions" style={{ gap: 4 }}>
                          <ToneBadge tone={curRec.status === 'PRESENT' ? 'good' : curRec.status === 'HALF_DAY' ? 'pending' : curRec.status === 'ABSENT' ? 'bad' : 'neutral'}>
                            {curRec.status}
                          </ToneBadge>
                          {curRec.entry_source && (
                            <ToneBadge tone={curRec.entry_source === 'PUNCH' ? 'info' : 'neutral'}>
                              {curRec.entry_source === 'PUNCH' ? 'App punch' : curRec.entry_source === 'DEVICE' ? 'Device import' : curRec.entry_source}
                            </ToneBadge>
                          )}
                        </div>
                        {(curRec.check_in || curRec.check_out) && (
                          <div className="small muted">{curRec.check_in || '—'} – {curRec.check_out || '—'}</div>
                        )}
                        {curRec.note && <div className="small muted">{curRec.note}</div>}
                      </div>
                    ) : (
                      <span className="small muted">No record</span>
                    )}
                    {r.locked_label && <div className="small" style={{ color: 'var(--warn, #b45309)', marginTop: 2 }}>{r.locked_label}</div>}
                  </td>
                  <td>
                    <div className="att-pills" role="group" aria-label={`Status for ${name}`}>
                      {(['P', 'HD', 'A'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={locked}
                          className={`att-pill ${cur.status === st ? `active-${st}` : ''}`}
                          onClick={() => setRow(id, { status: cur.status === st ? '' : st })}
                          title={st === 'P' ? 'Present' : st === 'HD' ? 'Half Day' : 'Absent'}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </td>
                  <td style={{ minWidth: 180 }}>
                    <TextField label="" value={cur.note} disabled={locked} onChange={(v) => setRow(id, { note: v })} placeholder="Optional note" />
                  </td>
                </tr>
              );
            })}</tbody>
          </table></div>
        </Async>
        <div className="row-actions" style={{ marginTop: 12 }}>
          <button className="btn" disabled={busy} onClick={() => void submit(true)}>Preview</button>
          <button className="btn btn-primary" disabled={busy} onClick={() => void submit(false)}><CalendarCheck size={16} /> Save attendance</button>
        </div>
      </Card>
  );
}

function BulkTab() {
  const toast = useToast();
  const today = apiDate(new Date());
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [status, setStatus] = useState('P');
  const [selected, setSelected] = useState<number[]>([]);
  const [overwrite, setOverwrite] = useState(false);
  const [reason, setReason] = useState('');
  const [preview, setPreview] = useState<AnyObj | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(isPreview: boolean) {
    if (!selected.length) { toast.err('Select at least one employee from the checklist.'); return; }
    if (overwrite && !reason.trim()) { toast.err('Reason is required when overwriting.'); return; }
    setBusy(true);
    const r = await post<AnyObj>(EP.attBulkPresent, {
      from_date: from, to_date: to, status,
      employee_ids: selected,
      overwrite, ...(reason.trim() ? { reason: reason.trim() } : {}), preview: isPreview,
    });
    setBusy(false);
    if (!r.ok) { toast.err(r.message || 'Failed.'); return; }
    if (isPreview) setPreview(r.data);
    else { toast.result(r); setPreview(null); }
  }

  return (
    <Card>
      <div className="stack">
        <div className="form-3">
          <DateField label="From date" value={from} onChange={setFrom} />
          <DateField label="To date" value={to} onChange={setTo} />
          <SelectField label="Status" allowEmpty={false} value={status} onChange={setStatus} options={[{ value: 'P', label: 'Present (P)' }, { value: 'HD', label: 'Half Day (HD)' }]} />
        </div>
        <div className="form-2">
          <Toggle label="Overwrite existing attendance" checked={overwrite} onChange={setOverwrite} />
          <TextField label="Reason (if overwriting)" value={reason} onChange={setReason} />
        </div>
        <EmployeeChecklist selected={selected} onChange={(ids) => { setSelected(ids); setPreview(null); }} />
        {preview && <Banner kind="info">Preview complete for {selected.length} selected employee(s). Click Apply to save.</Banner>}
        <div className="row-actions">
          <button className="btn" disabled={busy || !selected.length} onClick={() => void run(true)}>Preview</button>
          <button className="btn btn-primary" disabled={busy || !selected.length} onClick={() => void run(false)}>Apply to {selected.length} employee(s)</button>
        </div>
      </div>
    </Card>
  );
}

/** Undo manual: remove days marked by hand or in bulk. Batch 66: dates start on the last 30 days, Preview lists every
 *  day it found (and why some days are kept), Undo works only after a preview that found something, and shows the same
 *  result afterwards with the "regenerate payroll" warning. */
const UNDO_MAX_DAYS = 62;
function UndoTab() {
  const toast = useToast(); const confirm = useConfirm();
  const today = apiDate(new Date());
  const [from, setFrom] = useState(() => apiDate(new Date(Date.now() - 29 * 86400000)));
  const [to, setTo] = useState(today);
  const [selected, setSelected] = useState<number[]>([]);
  const [preview, setPreview] = useState<AnyObj | null>(null);
  const [done, setDone] = useState<AnyObj | null>(null);
  const [busy, setBusy] = useState<'' | 'preview' | 'undo'>('');
  const span = Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86400000) + 1;
  const rangeErr = !from || !to ? 'Choose both dates.' : from > to ? 'From date is after To date.' : to > today ? 'To date cannot be in the future.' : span > UNDO_MAX_DAYS ? `Up to ${UNDO_MAX_DAYS} days at a time.` : '';
  const reset = () => { setPreview(null); setDone(null); };

  async function run(isPreview: boolean) {
    if (!selected.length) { toast.err('Select at least one employee from the checklist.'); return; }
    if (rangeErr) { toast.err(rangeErr); return; }
    if (!isPreview) {
      const n = preview?.counts?.removed ?? 0;
      if (!(await confirm({ title: 'Undo manual attendance', message: `Remove ${n} manual day${n === 1 ? '' : 's'} between ${fmtDate(from)} and ${fmtDate(to)}? Those days go back to how they were before they were marked (no record, so they count from punches only). This cannot be undone.`, confirmText: `Remove ${n} day${n === 1 ? '' : 's'}`, danger: true }))) return;
    }
    setBusy(isPreview ? 'preview' : 'undo');
    const r = await post<AnyObj>(EP.attManualUndo, { from_date: from, to_date: to, employee_ids: selected, preview: isPreview });
    setBusy('');
    if (!r.ok) { toast.err(r.message || 'Failed.'); return; }
    if (isPreview) { setPreview(r.data); setDone(null); } else { toast.result(r); setDone(r.data); setPreview(null); }
  }
  const shown = done ?? preview;
  const removable = preview?.counts?.removed ?? 0;

  return (
    <Card>
      <div className="stack">
        <p className="small muted" style={{ margin: 0 }}>Removes days that were marked by hand or with Bulk mark present. Punched days and imported days are never touched.</p>
        <div className="form-2">
          <DateField label="From date" value={from} max={to || today} onChange={(v) => { setFrom(v); reset(); }} error={rangeErr && from > to ? rangeErr : undefined} />
          <DateField label="To date" value={to} max={today} onChange={(v) => { setTo(v); reset(); }} error={rangeErr && !(from > to) ? rangeErr : undefined} />
        </div>
        <QuickRange from={from} to={to} allowAll={false} onChange={(a, b) => { setFrom(a); setTo(b > today ? today : b); reset(); }} />
        <EmployeeChecklist selected={selected} onChange={(ids) => { setSelected(ids); reset(); }} />
        {shown && <UndoResult r={shown} done={!!done} />}
        <div className="row-actions">
          <button className="btn" disabled={!!busy || !selected.length || !!rangeErr} onClick={() => void run(true)}>{busy === 'preview' ? 'Checking…' : 'Preview'}</button>
          <button className="btn btn-danger" disabled={!!busy || !preview || removable === 0} title={!preview ? 'Preview first to see what will be removed.' : removable === 0 ? 'Nothing to remove in these dates.' : undefined}
            onClick={() => void run(false)}><Undo2 size={16} /> {busy === 'undo' ? 'Removing…' : preview ? `Undo ${removable} day${removable === 1 ? '' : 's'}` : 'Undo'}</button>
          {!preview && !done && <span className="small muted">Preview first to see what will be removed.</span>}
        </div>
      </div>
    </Card>
  );
}

function UndoResult({ r, done }: { r: AnyObj; done: boolean }) {
  const removed = r.counts?.removed ?? 0, kept = r.counts?.skipped ?? 0;
  const rows: AnyObj[] = Array.isArray(r.rows) ? r.rows : [];
  return (
    <div className="stack-sm">
      {removed === 0 && kept === 0
        ? <Banner kind="info">No days marked by hand were found for the selected people in these dates. Try a wider date range: manual days are on the dates they were marked for, not the day they were entered.</Banner>
        : <Banner kind={done ? 'success' : removed ? 'warn' : 'info'}>
            {done ? 'Removed' : 'Will remove'} <b>{removed}</b> manual day{removed === 1 ? '' : 's'}{kept ? <>; <b>{kept}</b> kept</> : ''}.{!done && removed > 0 && ' Nothing is removed until you click Undo.'}
            {Array.isArray(r.skipped_by_reason) && r.skipped_by_reason.length > 0 && (
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{r.skipped_by_reason.map((s: AnyObj) => <li key={s.reason}><b>{s.days}</b> kept: {s.label || s.reason}</li>)}</ul>
            )}
          </Banner>}
      {Array.isArray(r.warnings) && r.warnings.map((w: string, i: number) => <Banner key={i} kind="warn">{w}</Banner>)}
      {rows.length > 0 && (
        <div className="table-wrap" style={{ maxHeight: 320, overflow: 'auto' }}><table className="table">
          <thead><tr><th>Employee</th><th>Date</th><th>Was marked</th><th>How</th><th>{done ? 'Result' : 'Will be'}</th></tr></thead>
          <tbody>{rows.map((x, i) => (
            <tr key={i}>
              <td>{x.employee_name || x.employee_code}</td><td>{fmtDate(x.date)}</td><td>{STATUS_LABEL[x.status] ?? x.status}</td>
              <td>{x.entry_source === 'BULK' ? 'Bulk mark' : 'By hand'}</td>
              <td>{x.result === 'REMOVED' ? <ToneBadge tone={done ? 'neutral' : 'pending'}>Removed</ToneBadge> : <span className="small"><ToneBadge tone="info">Kept</ToneBadge> {x.reason_label || x.reason}</span>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </div>
  );
}
const STATUS_LABEL: Record<string, string> = { PRESENT: 'Present', HALF_DAY: 'Half day', ABSENT: 'Absent', P: 'Present', HD: 'Half day', A: 'Absent', ON_LEAVE: 'On leave', LATE: 'Late' };
