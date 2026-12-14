import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Async } from '../../components/EmptyState';
import { SelectField, TextField, Toggle } from '../../components/Field';
import { BackLink, Card, PageHeader } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { explain, fieldErrors } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import type { ExitSettings as Settings } from '../../models/exits';
import * as svc from '../../services/exits';
import { leaveTypeList } from '../../services/leave';
import { SaveBar, useUnsaved } from '../../components/SaveBar';

/** Exit settings (batch 31): notice periods, gratuity, leave encashment, settlement due date, checklist template. */
export default function ExitSettings() {
  const toast = useToast();
  const s = useApi(() => svc.exitSettings(), []);
  const types = useApi(() => leaveTypeList(), []);
  const [f, setF] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const saved = useUnsaved(f);
  useEffect(() => { if (s.data) { setF(s.data); saved.reset(s.data); } }, [s.data]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!f) return <div className="page stack"><Async loading={s.loading} error={s.error} hasData={false} onRetry={s.retry}>{null}</Async></div>;
  const set = <K extends keyof Settings>(k: K) => (v: Settings[K]) => setF({ ...f, [k]: v });
  const num = (k: keyof Settings) => (v: string) => setF({ ...f, [k]: v === '' ? '' : Number(v) } as Settings);

  async function save() {
    if (!f) return;
    setBusy(true);
    const r = await svc.exitSettings({ ...f, checklist_template: f.checklist_template.filter((x) => x.title.trim()) });
    setBusy(false); setErrs(fieldErrors(r));
    if (!r.ok) { toast.err(explain(r)); return; }
    toast.result(r); if (r.data) { setF(r.data); saved.reset(r.data); }
  }
  const tpl = f.checklist_template;
  const setTpl = (i: number, k: 'title' | 'owner', v: string) => setF({ ...f, checklist_template: tpl.map((x, j) => (j === i ? { ...x, [k]: v } : x)) });

  return <div className="page stack">
    <BackLink to="/exits">Exits</BackLink>
    <PageHeader title="Exit settings" subtitle="Notice periods and how the full & final settlement is worked out." />
    <Card><div className="stack">
      <b>Resignation and notice</b>
      <Toggle label="Employees can resign from the app" info="On: employees can submit their resignation from the mobile app; it then goes for approval. Off: only HR can start an exit." checked={f.allow_employee_resignation} onChange={set('allow_employee_resignation')} />
      <div className="grid-2">
        <TextField label="Notice period (days)" info="How many days an employee must keep working after resigning. Used to suggest the last working day and to work out any shortfall." value={String(f.default_notice_days ?? '')} onChange={num('default_notice_days')} digitsOnly error={errs.default_notice_days} />
        <TextField label="Notice period during probation (days)" info="A shorter notice period for people still on probation." value={String(f.probation_notice_days ?? '')} onChange={num('probation_notice_days')} digitsOnly error={errs.probation_notice_days} />
      </div>
      <Toggle label="Recover pay for notice not served" info="If the employee leaves before the notice period ends, the unserved days are deducted in the settlement. You can waive this for one exit on its page." checked={f.recover_notice_shortfall} onChange={set('recover_notice_shortfall')} />
      <Toggle label="Pay notice in lieu" info="If the organization ends employment early, the employee is paid for the notice days they did not get." checked={f.pay_notice_in_lieu} onChange={set('pay_notice_in_lieu')} />
    </div></Card>
    <Card><div className="stack">
      <b>Gratuity</b>
      <Toggle label="Pay gratuity" info="15 days of basic + DA for each year of service (6 months or more counts as a year), worked out on 26 working days a month, up to the limit below." checked={f.gratuity_enabled} onChange={set('gratuity_enabled')} />
      {f.gratuity_enabled && <div className="grid-3">
        <TextField label="Years of service needed" info="Gratuity is paid only after this many years of continuous service. The law says 5." value={String(f.gratuity_min_years ?? '')} onChange={num('gratuity_min_years')} digitsOnly error={errs.gratuity_min_years} />
        <TextField label="Years needed, fixed-term contract" info="The service needed for gratuity for fixed-term contract staff, which can be shorter (often 1 year)." value={String(f.gratuity_min_years_fixed_term ?? '')} onChange={num('gratuity_min_years_fixed_term')} digitsOnly error={errs.gratuity_min_years_fixed_term} />
        <TextField label="Maximum gratuity (₹)" info="The most gratuity paid to one person. The legal cap is ₹20,00,000." value={String(f.gratuity_cap ?? '')} onChange={set('gratuity_cap')} error={errs.gratuity_cap} />
      </div>}
    </div></Card>
    <Card><div className="stack">
      <b>Leave encashment</b>
      <Toggle label="Pay for unused leave" info="On: unused leave balance is paid out in the full and final settlement (leave encashment)." checked={f.leave_encashment_enabled} onChange={set('leave_encashment_enabled')} />
      {f.leave_encashment_enabled && <>
        <div>
          <div className="small"><b>Leave types paid out</b></div>
          <div className="chip-row">{(types.data ?? []).map((t) => <label key={t.id} className="check-chip">
            <input type="checkbox" checked={f.encashable_leave_type_ids.includes(t.id)}
              onChange={(e) => setF({ ...f, encashable_leave_type_ids: e.target.checked ? [...f.encashable_leave_type_ids, t.id] : f.encashable_leave_type_ids.filter((x) => x !== t.id) })} /> {t.name}
          </label>)}</div>
          {f.encashable_leave_type_ids.length === 0 && <div className="small muted">No leave type chosen, so nothing is encashed.</div>}
        </div>
        <div className="grid-2">
          <SelectField label="Pay per day based on" info="Which salary is used to value one day of leave or notice: Basic + DA, or the full gross salary." value={f.encashment_basis} onChange={(v) => set('encashment_basis')(v as Settings['encashment_basis'])} allowEmpty={false}
            options={[{ value: 'BASIC', label: 'Basic + DA' }, { value: 'GROSS', label: 'Gross salary' }]} />
          <TextField label="Days in a month for the daily rate" info="Monthly salary is divided by this number to get one day's pay. 26 is common (working days); 30 is also used." value={String(f.encashment_divisor ?? '')} onChange={num('encashment_divisor')} digitsOnly error={errs.encashment_divisor} />
        </div>
      </>}
    </div></Card>
    <Card><div className="stack">
      <b>Settlement due date</b>
      <TextField label="Pay within (working days after the last day)" value={String(f.fnf_due_working_days ?? '')} onChange={num('fnf_due_working_days')} digitsOnly error={errs.fnf_due_working_days}
        hint="The Code on Wages asks for 2 working days." />
    </div></Card>
    <Card><div className="stack">
      <b>Checklist template</b>
      <div className="small muted">Added to every approved exit. One item per company asset still with the employee is added automatically.</div>
      {tpl.map((x, i) => <div key={i} className="break-row">
        <TextField label="Item" value={x.title} onChange={(v) => setTpl(i, 'title', v)} />
        <TextField label="Owner" value={x.owner} onChange={(v) => setTpl(i, 'owner', v)} />
        <button className="btn btn-sm" aria-label="Remove item" onClick={() => setF({ ...f, checklist_template: tpl.filter((_, j) => j !== i) })}><Trash2 size={14} /></button>
      </div>)}
      <div><button className="btn btn-sm" onClick={() => setF({ ...f, checklist_template: [...tpl, { title: '', owner: '' }] })}><Plus size={14} /> Add item</button></div>
      {errs.checklist_template && <div className="err">{errs.checklist_template}</div>}
    </div></Card>
    <SaveBar dirty={saved.dirty} busy={busy} onSave={() => void save()} onDiscard={() => { setF(saved.original); setErrs({}); }} />
  </div>;
}
