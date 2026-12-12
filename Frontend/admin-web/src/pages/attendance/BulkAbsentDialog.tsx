import { useState } from 'react';
import { subDays } from 'date-fns';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { Modal } from '../../components/Modal';
import { DateField } from '../../components/Field';
import { EmployeeChecklist } from '../../components/EmployeePicker';
import { Banner } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { apiDate } from '../../core/format';
import { fieldErrors } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import type { BulkAbsentResult } from '../../models/attendance';
import * as svc from '../../services/attendance';

/**
 * Creates ABSENT records for working days that have no attendance at all.
 * Rules (backend): needs "Auto mark absent" ON in Attendance settings, to_date must be yesterday or earlier,
 * at most 62 days per call, never overwrites an existing record, skips holidays and weekly offs.
 */
export function BulkAbsentDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const yesterday = apiDate(subDays(new Date(), 1));
  const [from, setFrom] = useState(yesterday);
  const [to, setTo] = useState(yesterday);
  const [ids, setIds] = useState<number[]>([]);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<BulkAbsentResult | null>(null);

  function close() { setResult(null); setErrs({}); onClose(); }
  async function run() {
    const e: FieldErrors = {};
    if (!from) e.from_date = 'Choose a start date.';
    if (!to) e.to_date = 'Choose an end date.';
    if (from && to && from > to) e.to_date = 'End date cannot be before the start date.';
    if (to && to > yesterday) e.to_date = 'Only dates up to yesterday can be marked.';
    if (from && to && differenceInCalendarDays(parseISO(to), parseISO(from)) > 61) e.to_date = 'Choose at most 62 days at a time.';
    setErrs(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    const r = await svc.bulkMarkAbsent({ from_date: from, to_date: to, ...(ids.length ? { employee_ids: ids } : {}) });
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); setResult(r.data); onDone();
  }

  return (
    <Modal open={open} title="Mark absent for missing days" onClose={close} width={620}
      footer={result ? <button className="btn btn-primary" onClick={close}>Done</button> : <>
        <button className="btn" onClick={close}>Cancel</button>
        <button className="btn btn-primary" disabled={busy} onClick={run}>{busy ? 'Working…' : 'Mark absent'}</button></>}>
      {result ? (
        <div className="stack">
          <Banner kind="success">Created {result.created_count} absent record(s) for {result.employees_processed} employee(s), {fmtRange(result)}.</Banner>
          <dl className="kv"><dt>Created</dt><dd>{result.created_count}</dd><dt>Already had a record</dt><dd>{result.skipped_existing}</dd><dt>Holidays / weekly offs / no shift</dt><dd>{result.skipped_non_working}</dd></dl>
        </div>
      ) : (
        <div className="stack">
          <Banner>Creates an Absent record for every working day without any attendance. Existing records, holidays and weekly offs are skipped. Requires “Auto mark absent” to be switched on in Attendance settings.</Banner>
          <div className="two-col">
            <DateField label="From" value={from} onChange={setFrom} max={yesterday} error={errs.from_date} required />
            <DateField label="To" value={to} onChange={setTo} max={yesterday} error={errs.to_date} required hint="Up to yesterday, at most 62 days." />
          </div>
          <div>
            <div className="small muted" style={{ marginBottom: 6 }}>Employees (leave empty for everyone)</div>
            <EmployeeChecklist value={ids} onChange={setIds} error={errs.employee_ids} />
          </div>
        </div>
      )}
    </Modal>
  );
}

const fmtRange = (r: BulkAbsentResult) => (r.from_date === r.to_date ? r.from_date : `${r.from_date} to ${r.to_date}`);
