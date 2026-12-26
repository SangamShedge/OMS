import { useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronRight, Search, UserCheck } from 'lucide-react';
import { Banner, Card } from '../../components/Page';
import { SelectField } from '../../components/Field';
import { EmployeeSelect } from '../../components/EmployeePicker';
import { useApi } from '../../core/useApi';
import { explain } from '../../core/helpers';
import * as svc from '../../services/approvals';
import type { FlowPreview } from '../../services/approvals';

/** Batch 62: read-only "How approvals work" + "Check for an employee" (who would approve their request). */
export function HowApprovalsWork() {
  const q = useApi(() => svc.approvalFlows(), []);
  const [openMod, setOpenMod] = useState<string | null>(null);
  const [mod, setMod] = useState(''); const [emp, setEmp] = useState('');
  const [prev, setPrev] = useState<FlowPreview | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  if (q.error || !q.data) return null;
  const flows = q.data.flows ?? [];
  const rm = q.data.reporting_managers;
  async function check() {
    if (!mod) return;
    setBusy(true); setErr(''); setPrev(null);
    const r = await svc.approvalFlowPreview(mod, emp ? Number(emp) : undefined);
    setBusy(false);
    if (!r.ok || !r.data) { setErr(explain(r)); return; }
    setPrev(r.data);
  }
  return (
    <Card>
      <h3>How approvals work</h3>
      <p className="small muted" style={{ marginTop: 0 }}>Read only. Who acts at each step, from the settings above, access roles{rm?.enabled ? ' and reporting managers' : ''}.{rm?.enabled ? ` Reporting managers approve first${rm.reach ? ` (reach: ${rm.reach})` : ''}.` : ''}</p>
      <div className="flows">
        {flows.map((f) => {
          const isOpen = openMod === f.module;
          return (
            <div key={f.module} className={`flow ${f.no_role_warning ? 'warn' : ''}`}>
              <button type="button" className="flow-head" aria-expanded={isOpen} onClick={() => setOpenMod(isOpen ? null : f.module)}>
                {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                <b>{f.label}</b>
                <span className="small muted">{f.levels === 0 ? 'Approved automatically' : `${f.levels} step${f.levels > 1 ? 's' : ''}${f.maker_checker ? ' · maker-checker' : ''}`}</span>
                {f.no_role_warning && <AlertTriangle size={15} className="flow-warn-ico" aria-label="Needs attention" />}
              </button>
              {isOpen && (
                <div className="flow-body">
                  {f.no_role_warning && <Banner kind="warn">{f.no_role_warning}</Banner>}
                  {f.steps.length === 0 ? <p className="small muted">No approval needed.</p> : (
                    <ol className="flow-steps">
                      {f.steps.map((s) => (
                        <li key={s.step}>
                          <b>{s.title}</b>
                          <div className="small">
                            {s.reporting_manager && <span className="flow-chip">Reporting manager{s.reporting_manager_reach ? ` (${s.reporting_manager_reach})` : ''}</span>}
                            {s.roles.map((r) => <span key={r.id} className="flow-chip">{r.name}</span>)}
                            {!s.reporting_manager && s.roles.length === 0 && <span className="muted">No access role has this permission yet.</span>}
                            {s.different_person && <span className="small muted"> · must be a different person</span>}
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                  {f.owner_override && <p className="small muted" style={{ margin: 0 }}>The owner can also approve every step.</p>}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="flow-check">
        <h4><UserCheck size={15} /> Check for an employee</h4>
        <div className="form-3">
          <SelectField label="Request type" value={mod} onChange={(v) => { setMod(v); setPrev(null); }} options={flows.map((f) => ({ value: f.module, label: f.label }))} placeholder="Choose…" />
          <EmployeeSelect labelText="Employee" value={emp} onChange={(v) => { setEmp(v); setPrev(null); }} placeholder="Me" />
          <div style={{ alignSelf: 'flex-end' }}><button className="btn" disabled={!mod || busy} onClick={() => void check()}><Search size={15} /> {busy ? 'Checking…' : 'Who approves?'}</button></div>
        </div>
        {err && <Banner kind="error">{err}</Banner>}
        {prev && (
          <div className="flow-result">
            {prev.employee && <div className="small muted">For {prev.employee.name ?? prev.employee.employee_code}{prev.employee.reports_to ? ` (reports to ${prev.employee.reports_to.name})` : ''}</div>}
            {prev.message && <p style={{ margin: '4px 0' }}>{prev.message}</p>}
            {prev.steps.length === 0 ? <p className="small muted">No approval needed.</p> : (
              <ol className="flow-steps">
                {prev.steps.map((s) => (
                  <li key={s.step}><b>{s.title}</b>
                    <div className="small">{s.people.length ? s.people.map((p) => <span key={p.user_id} className="flow-chip">{p.name}{p.employee_code ? ` (${p.employee_code})` : ''}{p.is_owner ? ' · owner' : ''}</span>) : <span className="muted">Nobody</span>}</div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
