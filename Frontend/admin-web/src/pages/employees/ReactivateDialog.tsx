import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { DateField } from '../../components/Field';
import { Banner } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { explain } from '../../core/helpers';
import { encodeId } from '../../core/idcode';
import { fmtDate } from '../../core/format';
import * as svc from '../../services/employees';
import type { Employee } from '../../models/employees';

/**
 * Rehire a former employee (employees/reactivate). Same record, history and login come back; the shift and
 * salary assignment do NOT, so after success the dialog lists what to assign again. The joining date is optional.
 */
export function ReactivateDialog({ employee, onClose, onDone }: { employee: Employee | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [day, setDay] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const [res, setRes] = useState<svc.ReactivateResult | null>(null);
  useEffect(() => { if (employee) { setDay(''); setErr(''); setRes(null); } }, [employee]);

  async function go() {
    if (!employee) return;
    setBusy(true); setErr('');
    const r = await svc.employeeReactivate(employee.id, day || undefined);
    setBusy(false);
    if (!r.ok) { setErr(explain(r)); toast.err(explain(r)); return; }
    toast.result(r); setRes(r.data);
  }
  const finish = () => { const had = !!res; onClose(); if (had) onDone(); };

  return (
    <Modal open={!!employee} title={res ? 'Employee reactivated' : 'Reactivate employee'} onClose={finish} width={480}
      footer={res
        ? <button className="btn btn-primary" onClick={finish}>Done</button>
        : <><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={go}>{busy ? 'Working…' : 'Reactivate'}</button></>}>
      {!res ? (
        <div className="stack-sm">
          <p><b>{employee?.full_name}</b> ({employee?.employee_code}) comes back with the same record and history. The login is switched on again.</p>
          <DateField label="New joining date (optional)" value={day} onChange={setDay} hint="Leave empty to keep the old joining date." />
          <Banner kind="info">The shift and the salary assignment are not restored. You assign them again after this, like for a new joiner.</Banner>
          {err && <div className="err">{err}</div>}
        </div>
      ) : (
        <div className="stack-sm">
          <div className="result-ok"><CheckCircle2 size={20} /> <b>{res.employee_code}</b> is active again{res.joining_date ? `, joining date ${fmtDate(res.joining_date)}` : ''}.</div>
          <div className="small muted">{res.has_login ? (res.login_enabled ? 'Login is on again.' : 'Login stays off.') : 'This person has no login yet.'}</div>
          <div><b>Do next</b>
            <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{res.next_steps.map((t) => <li key={t}>{t}</li>)}</ul></div>
          <Link className="btn" to={`/employees/${encodeId(res.employee_id)}`} onClick={finish}>Open employee</Link>
        </div>
      )}
    </Modal>
  );
}
