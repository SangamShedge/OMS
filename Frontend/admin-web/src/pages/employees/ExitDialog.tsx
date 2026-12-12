import { Link } from 'react-router-dom';
import { encodeId } from '../../core/idcode';
import { explain } from '../../core/helpers';
import { useEffect, useState } from 'react';
import { Modal } from '../../components/Modal';
import { DateField } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { apiDate, fmtDate } from '../../core/format';
import { Banner } from '../../components/Page';
import * as svc from '../../services/employees';
import type { Employee } from '../../models/employees';

/** Deactivate an employee with a last working day. The backend message is shown as received. */
export function ExitDialog({ employee, onClose, onDone }: { employee: Employee | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [day, setDay] = useState(apiDate(new Date()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [res, setRes] = useState<svc.ExitResult | null>(null);
  useEffect(() => { if (employee) setRes(null); }, [employee]);
  useEffect(() => { if (error) { toast.err(error); setError(''); } }, [error, toast]);
  async function go() {
    if (!employee) return;
    setBusy(true); setError('');
    const r = await svc.employeeDeactivate(employee.id, day || undefined);
    setBusy(false);
    if (!r.ok) { setError(explain(r)); return; }
    toast.result(r); setRes(r.data ?? {});
  }
  const finish = () => { const had = !!res; onClose(); if (had) onDone(); };
  return (
    <Modal open={!!employee} title={res ? 'Employee deactivated' : 'Deactivate employee'} onClose={finish} width={480}
      footer={res ? <button className="btn btn-primary" onClick={finish}>Done</button>
        : <><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-danger" disabled={busy} onClick={go}>{busy ? 'Working…' : 'Deactivate'}</button></>}>
      {!res ? (
        <div className="stack">
          <p>{employee?.full_name} will no longer be able to log in. Open shift and salary assignments are closed on the last working day.</p>
          <DateField label="Last working day" value={day} onChange={setDay} />
        </div>
      ) : (
        <div className="stack-sm">
          <p><b>{employee?.full_name}</b> is deactivated. Last working day: <b>{res.last_working_day ? fmtDate(res.last_working_day) : '—'}</b>.</p>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>Shift assignments closed: {res.closed_shift_assignments ?? 0}{res.future_shift_assignments ? ` (${res.future_shift_assignments} starting later are left as they are; remove them if planned by mistake)` : ''}</li>
            <li>Salary assignments closed: {res.closed_salary_assignments ?? 0}{res.future_salary_assignments ? ` (${res.future_salary_assignments} starting later are left as they are)` : ''}</li>
            <li>{res.login_disabled ? 'Login switched off.' : 'Login was not switched off (owner, or the person also belongs to another organization).'}</li>
          </ul>
          {(res.assets_held?.length ?? 0) > 0 && <Banner kind="warn">
            <b>Collect these company assets:</b>
            <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{res.assets_held!.map((a) => <li key={a.id}><Link to={`/assets/${encodeId(a.id)}`}>{a.name}</Link> ({a.asset_code})</li>)}</ul>
          </Banner>}
        </div>
      )}
    </Modal>
  );
}
