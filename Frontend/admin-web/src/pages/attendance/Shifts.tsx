import { useState } from 'react';
import { Moon, Pencil, Plus, Power } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { ActiveBadge, ToneBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { SelectField, TextField, TimeField, Toggle } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useApi } from '../../core/useApi';
import { fieldErrors, hhmm } from '../../core/helpers';
import { fmtClock } from '../../core/format';
import type { FieldErrors } from '../../models/common';
import type { Shift, ShiftBreak } from '../../models/attendance';
import { Trash2 } from 'lucide-react';
import * as svc from '../../services/attendance';
import './attendance.css';

const BREAK_PAID_HELP = <>
  <p><b>Paid:</b> the break counts as working time. Worked hours are simply check-in to check-out.</p>
  <p><b>Unpaid:</b> the part of the break the employee was present for is taken off their worked hours, but only when “Deduct unpaid breaks” is on in Attendance settings. Otherwise it is shown for information only.</p>
  <p>Salary is based on present, half and absent days, so a break only affects pay if it brings a day below the half-day hours. Late, leaving early and overtime are never affected.</p>
</>;

const blank = { name: '', start: '09:00', end: '18:00', late: '', early: '' };

export default function Shifts() {
  const toast = useToast();
  const confirm = useConfirm();
  const [status, setStatus] = useState('1');
  const list = useApi(() => svc.shiftList(status === '' ? undefined : status === '1'), [status]);
  const [edit, setEdit] = useState<Shift | 'new' | null>(null);
  const [f, setF] = useState(blank);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [breaks, setBreaks] = useState<ShiftBreak[]>([]);
  const setBreak = (i: number, k: keyof ShiftBreak) => (v: string | boolean) => setBreaks((b) => b.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const set = (k: keyof typeof blank) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  // a shift ending at an earlier clock time than it starts runs into the next day: the form works this out
  const crosses = !!f.start && !!f.end && f.end < f.start;

  function open(s: Shift | 'new') {
    setEdit(s); setErrs({});
    setBreaks(s === 'new' ? [] : (s.breaks ?? []).map((b) => ({ ...b, start_time: hhmm(b.start_time), end_time: hhmm(b.end_time) })));
    setF(s === 'new' ? blank : { name: s.name, start: hhmm(s.start_time), end: hhmm(s.end_time), late: s.late_grace_minutes == null ? '' : String(s.late_grace_minutes), early: s.early_departure_grace_minutes == null ? '' : String(s.early_departure_grace_minutes) });
  }
  async function save() {
    const e: FieldErrors = {};
    if (!f.name.trim()) e.name = 'Name is required.';
    if (!f.start) e.start_time = 'Required.';
    if (!f.end) e.end_time = 'Required.';
    if (f.start && f.end && f.start === f.end) e.end_time = 'Start and end time cannot be the same.';
    if (breaks.some((b) => !b.name.trim() || !b.start_time || !b.end_time)) e.breaks = 'Give every break a name, a start and an end time.';
    else if (breaks.some((b) => b.start_time === b.end_time)) e.breaks = 'A break cannot start and end at the same time.';
    setErrs(e);
    if (Object.keys(e).length) return;
    const body = {
      name: f.name.trim(), start_time: f.start, end_time: f.end, crosses_midnight: crosses,
      late_grace_minutes: f.late === '' ? null : Number(f.late), early_departure_grace_minutes: f.early === '' ? null : Number(f.early),
      // batch 29: the sent list replaces every break of the shift
      breaks: breaks.map((b) => ({ name: b.name.trim(), break_type: b.break_type, start_time: b.start_time, end_time: b.end_time, is_paid: b.is_paid })),
    };
    setBusy(true);
    const r = edit === 'new' ? await svc.shiftCreate(body) : await svc.shiftUpdate((edit as Shift).id, body);
    setBusy(false);
    if (!r.ok) { const fe = fieldErrors(r); setErrs({ ...fe, start_time: fe.start_time ?? '', end_time: fe.end_time ?? fe.crosses_midnight ?? '' }); toast.result(r); return; }
    toast.result(r); setEdit(null); list.reload();
  }
  async function deactivate(s: Shift) {
    if (!(await confirm({ title: 'Deactivate shift', message: `Deactivate "${s.name}"? Existing assignments stay as they are and past attendance is not affected, but you cannot assign this shift to anyone new.`, confirmText: 'Deactivate', danger: true }))) return;
    const r = await svc.shiftDeactivate(s.id);
    toast.result(r); if (r.ok) list.reload();
  }

  return (
    <div className="att-page">
      <PageHeader title="Shifts" subtitle="Working hours. Create shifts first, then weekly offs and assignments."
        actions={<button className="btn btn-primary" onClick={() => open('new')}><Plus size={16} /> Add shift</button>} />
      <Card flush>
        <FilterBar>
          <FilterSelect value={status} onChange={setStatus} placeholder="All" options={[{ value: '1', label: 'Active' }, { value: '0', label: 'Inactive' }]} />
        </FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          <DataTable rows={list.data ?? []} rowKey={(s) => s.id}
            emptyTitle="No shifts yet" emptyHint="Add a shift such as “General 09:00 to 18:00”." emptyAction={{ label: 'Add shift', onClick: () => open('new') }}
            columns={[
              { header: 'Name', render: (s) => <b>{s.name}</b> },
              { header: 'Hours', render: (s) => <>{fmtClock(s.start_time)} – {fmtClock(s.end_time)} {s.crosses_midnight && <ToneBadge tone="info"><Moon size={12} /> Next day</ToneBadge>}</> },
              { header: 'Breaks', hideOnMobile: true, render: (s) => (s.breaks?.length ? s.breaks.map((b) => <div key={b.id ?? b.name} className="small">{b.name} {fmtClock(b.start_time)}–{fmtClock(b.end_time)}{b.is_paid ? ' (paid)' : ' (unpaid)'}</div>) : <span className="muted">—</span>) },
              { header: 'Late grace', render: (s) => (s.late_grace_minutes == null ? <span className="muted">Default</span> : `${s.late_grace_minutes} min`), hideOnMobile: true },
              { header: 'Early grace', render: (s) => (s.early_departure_grace_minutes == null ? <span className="muted">Default</span> : `${s.early_departure_grace_minutes} min`), hideOnMobile: true },
              { header: 'Status', render: (s) => <ActiveBadge active={s.is_active} /> },
            ]}
            actions={[
              { label: 'Edit', icon: <Pencil size={16} />, inline: true, onClick: open },
              { label: 'Deactivate', icon: <Power size={16} />, danger: true, hidden: (s) => !s.is_active, onClick: deactivate },
            ]} />
        </Async>
      </Card>
      <Modal guard open={edit !== null} title={edit === 'new' ? 'Add shift' : 'Edit shift'} onClose={() => setEdit(null)} width={720}
        footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
        <div className="stack">
          <TextField label="Name" value={f.name} onChange={set('name')} required error={errs.name} maxLength={100} onEnter={save} />
          <div className="two-col">
            <TimeField label="Start time" value={f.start} onChange={set('start')} required error={errs.start_time} />
            <TimeField label="End time" value={f.end} onChange={set('end')} required error={errs.end_time} />
          </div>
          {crosses && <Banner>This shift ends the next day (a night shift).</Banner>}
          <div className="two-col">
            <TextField label="Late grace (minutes)" kind="digits" maxLength={4} value={f.late} onChange={set('late')} error={errs.late_grace_minutes} hint="Empty = use the attendance settings." />
            <TextField label="Early departure grace (minutes)" kind="digits" maxLength={4} value={f.early} onChange={set('early')} error={errs.early_departure_grace_minutes} hint="Empty = use the attendance settings." />
          </div>
          <div className="stack-sm">
            <div className="row-between"><b>Breaks</b>
              <button type="button" className="btn btn-sm" onClick={() => setBreaks((b) => [...b, { name: b.length ? 'Tea' : 'Lunch', break_type: b.length ? 'TEA' : 'LUNCH', start_time: '', end_time: '', is_paid: true }])}><Plus size={14} /> Add break</button></div>
            {breaks.length === 0 && <div className="small muted">No breaks. Unpaid breaks are taken off worked time only when “Deduct unpaid breaks” is on in Attendance settings.</div>}
            {breaks.map((b, i) => <div key={i} className="break-row">
              <TextField label="Name" value={b.name} onChange={setBreak(i, 'name')} maxLength={50} />
              <SelectField label="Type" value={b.break_type} onChange={setBreak(i, 'break_type')} allowEmpty={false}
                options={[{ value: 'LUNCH', label: 'Lunch' }, { value: 'TEA', label: 'Tea' }, { value: 'OTHER', label: 'Other' }]} />
              <TimeField label="From" value={b.start_time} onChange={setBreak(i, 'start_time')} />
              <TimeField label="To" value={b.end_time} onChange={setBreak(i, 'end_time')} />
              <div className="break-paid"><Toggle label={b.is_paid ? 'Paid' : 'Unpaid'} checked={b.is_paid} onChange={(v) => setBreak(i, 'is_paid')(v)} info={BREAK_PAID_HELP} /></div>
              <button type="button" className="icon-btn danger" aria-label="Remove break" style={{ marginBottom: 6 }} onClick={() => setBreaks((x) => x.filter((_, j) => j !== i))}><Trash2 size={16} /></button>
            </div>)}
            {errs.breaks && <div className="err" role="alert">{errs.breaks}</div>}
          </div>
        </div>
      </Modal>
    </div>
  );
}
