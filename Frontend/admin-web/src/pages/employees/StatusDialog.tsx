import { useEffect, useState } from 'react';
import { Modal } from '../../components/Modal';
import { SelectField, DateField } from '../../components/Field';
import { Banner } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { explain } from '../../core/helpers';
import * as svc from '../../services/employees';
import type { Employee } from '../../models/employees';

export const EMPLOYMENT_STATUSES = [
  { value: 'ACTIVE', label: 'Active' }, { value: 'ON_LEAVE', label: 'On leave' }, { value: 'INACTIVE', label: 'Inactive' },
  { value: 'RESIGNED', label: 'Resigned' }, { value: 'TERMINATED', label: 'Terminated' },
];
export const statusLabel = (s: string | null | undefined) => EMPLOYMENT_STATUSES.find((x) => x.value === s)?.label ?? (s || '—');
const LEAVING = ['RESIGNED', 'TERMINATED'];

/**
 * Change an employee's employment status (Active / On leave / Inactive / Resigned / Terminated) on its own, not inside the edit form.
 * It only changes the status and the resignation date. The backend does NOT close shift/salary assignments or stop the login for this change,
 * so for Resigned / Terminated the dialog lists what still has to be done.
 */
export function StatusDialog({ employee, onClose, onDone, onEndShift }: { employee: Employee | null; onClose: () => void; onDone: () => void; onEndShift: () => void }) {
  const toast = useToast();
  const [status, setStatus] = useState('ACTIVE'); const [day, setDay] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  useEffect(() => { if (employee) { setStatus(employee.employment_status || 'ACTIVE'); setDay(employee.resignation_date ?? ''); setErr(''); } }, [employee]);
  const leaving = LEAVING.includes(status);
  const changed = !!employee && (status !== employee.employment_status || (leaving && day !== (employee.resignation_date ?? '')));

  async function save() {
    if (!employee) return;
    if (leaving && !day) { setErr(`Choose the ${status === 'RESIGNED' ? 'resignation' : 'termination'} date.`); return; }
    setBusy(true); setErr('');
    // Going back to a non-leaving status clears the date.
    const r = await svc.employeeUpdate(employee.id, { employment_status: status, resignation_date: leaving ? day : '' });
    setBusy(false);
    if (!r.ok) { setErr(explain(r)); toast.err(explain(r)); return; }
    toast.result(r); onDone();
  }

  return (
    <Modal open={!!employee} title="Change employment status" onClose={onClose} width={500}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy || !changed} onClick={save}>{busy ? 'Saving…' : 'Save status'}</button></>}>
      <div className="stack-sm">
        <SelectField label="Status" allowEmpty={false} value={status} onChange={(v) => { setStatus(v); setErr(''); }} options={EMPLOYMENT_STATUSES} />
        {leaving && <DateField label={status === 'RESIGNED' ? 'Resignation date' : 'Termination date'} required value={day} onChange={setDay} hint="Normally the last working day." />}
        {status === 'ON_LEAVE' && <Banner kind="info">Only Active employees can be added to projects or given tasks. Set the status back to Active when they return.</Banner>}
        {status === 'INACTIVE' && <Banner kind="warn">Only Active employees can be added to projects or given tasks. To also stop the login and close shift and salary, use Deactivate instead.</Banner>}
        {leaving && <Banner kind="warn">
          <b>This only saves the status and date. Still to do:</b>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
            <li><button className="link-btn" onClick={() => { onClose(); onEndShift(); }}>End the shift</button> from the last working day.</li>
            <li>End the running salary assignment (Salary tab) and finish the final payroll.</li>
            <li>Remove the person from running projects and give their open tasks to someone else.</li>
            <li>The login keeps working. Deactivate closes shift and salary and stops the login, but it sets the status to Inactive.</li>
          </ul>
        </Banner>}
        {err && <div className="err">{err}</div>}
      </div>
    </Modal>
  );
}
