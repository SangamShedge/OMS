import { useMemo, useState } from 'react';
import { CalendarOff, Pencil, Plus } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { ToneBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { DateField, SelectField } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import { apiDate, fmtDate } from '../../core/format';
import type { FieldErrors } from '../../models/common';
import { DAYS } from '../../models/calendar';
import type { WeeklyOffRule } from '../../models/calendar';
import * as shiftSvc from '../../services/attendance';
import * as svc from '../../services/calendar';
import './calendar.css';

const ORD = ['Every', '1st', '2nd', '3rd', '4th', '5th'];
const today = apiDate(new Date());
const label = (r: WeeklyOffRule) => (r.week_of_month ? `${ORD[r.week_of_month]} ${DAYS[r.day_of_week]} of the month` : `Every ${DAYS[r.day_of_week]}`);

export default function WeeklyOffs() {
  const { can } = useAuth();
  const toast = useToast();
  const canEdit = can('calendar.manage');
  const [shiftF, setShiftF] = useState('');
  const list = useApi(() => svc.weeklyOffList(shiftF ? Number(shiftF) : undefined), [shiftF]);
  const shifts = useApi(() => shiftSvc.shiftList(true), []);
  const shiftOpts = useMemo(() => (shifts.data ?? []).map((s) => ({ value: String(s.id), label: s.name })), [shifts.data]);
  const noShifts = !!shifts.data && shifts.data.length === 0;

  const [edit, setEdit] = useState<WeeklyOffRule | 'new' | null>(null);
  const [closing, setClosing] = useState<WeeklyOffRule | null>(null);
  const [shift, setShift] = useState('ALL');
  const [day, setDay] = useState('6');
  const [week, setWeek] = useState('');
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState('');
  const [closeOn, setCloseOn] = useState(today);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  function open(r: WeeklyOffRule | 'new') {
    setEdit(r); setErrs({});
    if (r === 'new') { setShift('ALL'); setDay('6'); setWeek(''); setFrom(today); setTo(''); }
    else { setShift(String(r.shift)); setDay(String(r.day_of_week)); setWeek(r.week_of_month ? String(r.week_of_month) : ''); setFrom(r.effective_from); setTo(r.effective_to ?? ''); }
  }
  async function save() {
    const e: FieldErrors = {};
    if (!from) e.effective_from = 'Choose a start date.';
    if (from && to && to < from) e.effective_to = 'End date cannot be before the start date.';
    setErrs(e); if (Object.keys(e).length) return;
    const body = { day_of_week: Number(day), week_of_month: week ? Number(week) : null, effective_from: from, effective_to: to || null };
    setBusy(true);
    const r = edit === 'new'
      ? (shift === 'ALL' ? await svc.weeklyOffBulkCreate(body) : await svc.weeklyOffCreate({ shift: Number(shift), ...body }))
      : await svc.weeklyOffUpdate((edit as WeeklyOffRule).id, body);
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); setEdit(null); list.reload();
  }
  async function close() {
    if (!closing) return;
    if (closeOn < closing.effective_from) { setErrs({ effective_to: 'Cannot be before the rule starts.' }); return; }
    setBusy(true);
    const r = await svc.weeklyOffClose(closing.id, closeOn);
    setBusy(false);
    toast.result(r); if (r.ok) { setClosing(null); list.reload(); }
  }

  return (
    <div className="cal-page">
      <PageHeader title="Weekly offs" subtitle="Recurring days off, set per shift. For “2nd and 4th Saturday” add two rules."
        actions={canEdit ? <button className="btn btn-primary" onClick={() => open('new')} disabled={noShifts}><Plus size={16} /> Add weekly off</button> : undefined} />
      {noShifts && <Banner kind="warn">Weekly offs belong to a shift. Add a shift first (Attendance → Shifts).</Banner>}
      <Card flush>
        <FilterBar><FilterSelect value={shiftF} onChange={setShiftF} placeholder="All shifts" options={shiftOpts} /></FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          <DataTable rows={list.data ?? []} rowKey={(r) => r.id}
            emptyTitle="No weekly offs yet" emptyHint="Without a weekly off every day of the week counts as a working day."
            emptyAction={canEdit && !noShifts ? { label: 'Add weekly off', onClick: () => open('new') } : undefined}
            columns={[
              { header: 'Shift', render: (r) => <b>{r.shift_name}</b> },
              { header: 'Day off', render: (r) => label(r) },
              { header: 'From', render: (r) => fmtDate(r.effective_from), hideOnMobile: true },
              { header: 'Until', render: (r) => (r.effective_to ? fmtDate(r.effective_to) : <span className="muted">Open-ended</span>), hideOnMobile: true },
              { header: 'Status', render: (r) => (r.effective_to && r.effective_to < today ? <ToneBadge tone="neutral">Ended</ToneBadge> : r.effective_from > today ? <ToneBadge tone="info">Upcoming</ToneBadge> : <ToneBadge tone="good">Active</ToneBadge>) },
            ]}
            actions={canEdit ? [
              { label: 'Edit', icon: <Pencil size={16} />, inline: true, onClick: open },
              { label: 'End this rule', icon: <CalendarOff size={16} />, danger: true, hidden: (r) => !!r.effective_to && r.effective_to < today, onClick: (r) => { setClosing(r); setCloseOn(today); setErrs({}); } },
            ] : []} />
        </Async>
      </Card>

      <Modal guard open={edit !== null} title={edit === 'new' ? 'Add weekly off' : 'Edit weekly off'} onClose={() => setEdit(null)} width={520}
        footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
        <div className="stack">
          {edit === 'new'
            ? <SelectField label="Applies to" value={shift} onChange={setShift} allowEmpty={false} options={[{ value: 'ALL', label: 'All active shifts' }, ...shiftOpts]} error={errs.shift} hint={shift === 'ALL' ? 'All or nothing: if one shift cannot take the rule, none gets it.' : undefined} />
            : <SelectField label="Shift" value={shift} onChange={() => undefined} options={shiftOpts} disabled />}
          <div className="two-col">
            <SelectField label="Day" value={day} onChange={setDay} allowEmpty={false} options={DAYS.map((d, i) => ({ value: String(i), label: d }))} error={errs.day_of_week} />
            <SelectField label="Which one in the month" info="For alternate offs, for example only the 2nd and 4th Saturday. Leave empty for every week." value={week} onChange={setWeek} placeholder="Every week" options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${ORD[n]} of the month` }))} error={errs.week_of_month} />
          </div>
          <div className="two-col">
            <DateField label="From" value={from} onChange={setFrom} required error={errs.effective_from} />
            <DateField label="Until" value={to} onChange={setTo} min={from} error={errs.effective_to} hint="Empty = open-ended." />
          </div>
          <div className="muted small">A specific occurrence (for example the 2nd Sunday) wins over an “every Sunday” rule on those days. Two rules for the same day and period cannot overlap.</div>
        </div>
      </Modal>

      <Modal open={!!closing} title="End weekly off" onClose={() => setClosing(null)} width={460}
        footer={<><button className="btn" onClick={() => setClosing(null)}>Cancel</button><button className="btn btn-danger" disabled={busy} onClick={close}>{busy ? 'Saving…' : 'End rule'}</button></>}>
        {closing && (
          <div className="stack">
            <div><b>{closing.shift_name}</b> · {label(closing)}</div>
            <DateField label="Last day this rule applies" value={closeOn} onChange={setCloseOn} min={closing.effective_from} error={errs.effective_to} required />
            <div className="muted small">Rules are never deleted. After this date the day counts as a working day again; past attendance is not changed.</div>
          </div>
        )}
      </Modal>
    </div>
  );
}
