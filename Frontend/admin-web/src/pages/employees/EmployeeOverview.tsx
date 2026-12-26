import { differenceInMonths, differenceInYears, addYears, isBefore, parseISO } from 'date-fns';
import { Briefcase, CalendarHeart, Clock3, Hourglass, Landmark, Palmtree, ShieldCheck, User } from 'lucide-react';
import { useApi } from '../../core/useApi';
import { balanceList } from '../../services/leave';
import { Glance, InfoSection } from '../../components/Detail';
import { LoginBox } from './LoginBox';
import { statusLabel } from './StatusDialog';
import { fmtDate, orDash } from '../../core/format';
import type { Employee } from '../../models/employees';
import { usePayslipMode } from '../payroll/usePayslipMode';
import './employees.css';

/** Read-only employee details (job, personal, statutory, bank). Used by the employee page and My profile. */
const Section = InfoSection;

function tenure(joined: string | null | undefined) {
  if (!joined) return { text: '—', next: null as Date | null };
  const d = parseISO(joined); const now = new Date();
  const y = differenceInYears(now, d); const m = differenceInMonths(now, d) % 12;
  let next = addYears(d, y + 1); if (isBefore(next, now)) next = addYears(next, 1);
  return { text: y ? `${y} yr${y > 1 ? 's' : ''}${m ? ` ${m} mo` : ''}` : `${m} mo`, next };
}

export function EmployeeOverview({ e, showLeave = false }: { e: Employee; showLeave?: boolean }) {
  const { isSimple } = usePayslipMode();
  const year = new Date().getFullYear();
  const bal = useApi(() => (showLeave ? balanceList({ scope: 'all', employee_id: e.id, leave_year: year }) : Promise.resolve({ ok: true, status: 200, message: '', data: null, errors: {}, raw: {} } as never)), [e.id, showLeave]);
  const items = (bal.data as { items?: { available_days: string; used_days: string }[] } | null)?.items ?? [];
  const avail = items.reduce((t, b) => t + Number(b.available_days || 0), 0);
  const used = items.reduce((t, b) => t + Number(b.used_days || 0), 0);
  const t = tenure(e.joining_date);
  const probation = e.confirmation_status && e.confirmation_status !== 'NOT_APPLICABLE'
    ? (e.confirmation_status === 'CONFIRMED' ? `Confirmed${e.confirmed_on ? ` on ${fmtDate(e.confirmed_on)}` : ''}` : `Until ${fmtDate(e.probation_end_date)}`) : null;
  return (
    <div className="info-layout">
      <div className="glance-row">
        <Glance icon={<Clock3 size={18} />} tone="blue" label="Time with us" value={t.text} hint={e.joining_date ? `Since ${fmtDate(e.joining_date)}` : undefined} />
        <Glance icon={<CalendarHeart size={18} />} tone="rose" label="Next work anniversary" value={t.next ? fmtDate(t.next.toISOString()) : '—'} />
        <Glance icon={<Hourglass size={18} />} tone="amber" label="Probation" value={e.confirmation_status === 'ON_PROBATION' ? 'On probation' : e.confirmation_status === 'CONFIRMED' ? 'Confirmed' : 'Not applicable'}
          hint={e.confirmation_status === 'ON_PROBATION' ? `Ends ${fmtDate(e.probation_end_date)}` : e.confirmed_on ? `On ${fmtDate(e.confirmed_on)}` : undefined} />
        {showLeave && <Glance icon={<Palmtree size={18} />} tone="green" label={`Leave left in ${year}`} value={items.length ? `${avail} days` : '—'} hint={items.length ? `${used} days taken` : 'Balances not set up'} />}
      </div>
      {e.login_status && <LoginBox e={e} />}
      <Section icon={<Briefcase size={16} />} title="Job" cols={3} rows={[
        ['Designation', orDash(e.designation_ref?.name ?? e.designation)], ['Department', orDash(e.department_ref?.name ?? e.department)], ['Branch', orDash(e.branch?.name)],
        ...(e.old_staff_number ? [['Old staff number', e.old_staff_number] as [string, string]] : []),
        ...(e.biometric_id ? [['Device ID', e.biometric_id] as [string, string]] : []),
        ['Reports to', orDash(e.reports_to?.full_name)], ['Joining date', fmtDate(e.joining_date)], ['Status', statusLabel(e.employment_status) + (e.resignation_date ? ` (${fmtDate(e.resignation_date)})` : '')],
        ...(probation ? [['Probation', probation] as [string, string]] : []),
        ['Access role', orDash(e.access_role?.name)], ['Work state', orDash(e.work_state_name)], ['Remote / WFH', e.attendance_location_exempt ? 'Yes' : 'No'],
      ]} />
      <div className="info-cols">
        <Section icon={<User size={16} />} title="Personal" rows={[
          ['Date of birth', fmtDate(e.date_of_birth)], ['Gender', orDash(e.gender)],
          ['Mobile', orDash(e.mobile)], ['Alternate mobile', orDash(e.alternate_mobile)],
          ['Personal email', orDash(e.personal_email), true],
          ...(e.work_email ? [['Work email', e.work_email, true] as [string, string, boolean]] : []),
          ['Login uses', e.login_email_source === 'WORK' ? 'Work email' : 'Personal email'],
          ['Address', orDash([e.address, e.taluka, e.district, e.state, e.pincode].filter(Boolean).join(', ')), true],
          ['Emergency contact', orDash([e.emergency_contact_name, e.emergency_contact_relation, e.emergency_contact_number].filter(Boolean).join(' · ')), true],
        ]} />
        <div className="info-stack">
          <Section icon={<ShieldCheck size={16} />} title="Statutory and tax" rows={[
            ['PAN', orDash(e.pan_number)], ['Tax regime', orDash(e.tax_regime)],
            ['PF UAN', isSimple ? (e.pf_uan ? `${e.pf_uan} (Full mode only)` : 'Not used (Simple mode)') : orDash(e.pf_uan)],
            ['Voluntary PF', isSimple ? (e.vpf_percentage && Number(e.vpf_percentage) > 0 ? `${Number(e.vpf_percentage)}% (Full mode only)` : 'Not used (Simple mode)') : (e.vpf_percentage && Number(e.vpf_percentage) > 0 ? `${Number(e.vpf_percentage)}%` : '—')],
            ['ESI IP', isSimple ? (e.esi_ip_number ? `${e.esi_ip_number} (Full mode only)` : 'Not used (Simple mode)') : orDash(e.esi_ip_number)],
          ]} />
          <Section icon={<Landmark size={16} />} title="Bank and payment" rows={[
            ['Bank', orDash([e.bank_name, e.bank_branch].filter(Boolean).join(', ')), true],
            ['Account number', orDash(e.bank_account_number)], ['IFSC', orDash(e.bank_ifsc)], ['UPI', orDash(e.upi_id)],
          ]} />
        </div>
      </div>
    </div>
  );
}
