import { useNavigate } from 'react-router-dom';
import { useCanOpen } from '../../core/canOpen';
import { AlertTriangle, Banknote, Briefcase, Headphones, IndianRupee, LifeBuoy, ListChecks, Palmtree, UserCheck, UserPlus, Users, Wallet, DoorOpen, ClipboardCheck, Laptop } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { StatCard } from '../../components/Charts';
import type { Widgets } from '../../models/dashboard';
import { short } from './cards/charts';

interface K { icon: LucideIcon; label: string; value: string | number; tone?: 'accent' | 'ok' | 'warn' | 'danger' | 'info'; to?: string }
const sum = (m: Record<string, number>) => Object.values(m).reduce((a, b) => a + b, 0);
const inr = (n: number) => `₹${short(Math.round(n))}`;

/** The headline numbers across the top. Built only from the widgets the server sent, so each person sees what is theirs. */
export function buildKpis(w: Widgets): K[] {
  const k: K[] = [];
  if (w.headcount) k.push({ icon: Users, label: 'Employees', value: w.headcount.total, to: '/employees' });
  if (w.org_today) k.push({ icon: UserCheck, label: 'Present today', value: `${w.org_today.present} / ${w.org_today.total}`, tone: 'ok', to: '/attendance' });
  else if (w.team_today) k.push({ icon: UserCheck, label: 'My team present', value: `${w.team_today.present} / ${w.team_today.total}`, tone: 'ok', to: '/attendance' });
  if (w.org_today && w.org_today.on_leave) k.push({ icon: Palmtree, label: 'On leave today', value: w.org_today.on_leave, tone: 'info', to: '/leave/applications' });
  if (w.pending_approvals) { const n = (w.pending_approvals.leave?.count ?? 0) + (w.pending_approvals.attendance_corrections?.count ?? 0); if (n) k.push({ icon: ClipboardCheck, label: 'Waiting for approval', value: n, tone: 'warn', to: w.pending_approvals.leave?.count ? '/leave/applications' : '/attendance/corrections' }); }
  if (w.projects) { const n = sum(w.projects.by_status); k.push({ icon: Briefcase, label: 'Projects', value: n, to: '/projects' }); k.push({ icon: ListChecks, label: 'Open tasks', value: w.projects.open_tasks, tone: 'info', to: '/projects/tasks' });
    if (w.projects.overdue_tasks) k.push({ icon: AlertTriangle, label: 'Overdue tasks', value: w.projects.overdue_tasks, tone: 'danger', to: '/projects/tasks' }); }
  if (w.helpdesk) k.push({ icon: Headphones, label: 'Open tickets', value: w.helpdesk.open, tone: w.helpdesk.unassigned ? 'warn' : 'accent', to: '/helpdesk/queue' });
  if (w.receivables) { k.push({ icon: IndianRupee, label: 'To collect', value: inr(w.receivables.outstanding), tone: 'info', to: '/payments' }); if (w.receivables.overdue) k.push({ icon: Banknote, label: 'Overdue payments', value: inr(w.receivables.overdue), tone: 'danger', to: '/payments' }); }
  if (w.payroll_summary?.last_run) k.push({ icon: Wallet, label: 'Last net payroll', value: inr(w.payroll_summary.last_run.net), to: '/payroll' });
  if (w.recruitment_pipeline && w.recruitment_pipeline.open_applicants) k.push({ icon: UserPlus, label: 'Open applicants', value: w.recruitment_pipeline.open_applicants, to: '/recruitment' });
  if (w.visitors_today && w.visitors_today.total) k.push({ icon: DoorOpen, label: 'Visitors inside', value: w.visitors_today.inside, tone: 'ok', to: '/visitors' });
  if (w.assets && w.assets.total) k.push({ icon: Laptop, label: 'Assets', value: w.assets.total, to: '/assets' });
  // a person with only their own cards still gets a few numbers of their own
  if (!k.length) {
    if (w.my_leave_balance?.length) k.push({ icon: Palmtree, label: 'Leave left', value: w.my_leave_balance.reduce((a, b) => a + b.available, 0), tone: 'ok', to: '/me/leave' });
    if (w.my_work) { k.push({ icon: ListChecks, label: 'Tasks due soon', value: w.my_work.tasks_due.length, tone: w.my_work.tasks_due.some((t) => t.overdue) ? 'danger' : 'info', to: '/projects/tasks' }); k.push({ icon: LifeBuoy, label: 'My open tickets', value: w.my_work.open_tickets, to: '/helpdesk/my' }); }
    if (w.my_month) k.push({ icon: UserCheck, label: 'Days present', value: w.my_month.present, tone: 'ok', to: '/me/attendance' });
  }
  return k.slice(0, 10);
}

export function KpiStrip({ w }: { w: Widgets }) {
  const nav = useNavigate(); const canOpen = useCanOpen(); const k = buildKpis(w).map((x) => (x.to && !canOpen(x.to) ? { ...x, to: undefined } : x));
  if (!k.length) return null;
  return <div className="kpi-grid">{k.map((x) => <StatCard key={x.label} icon={x.icon} label={x.label} value={x.value} tone={x.tone} onClick={x.to ? () => nav(x.to!) : undefined} />)}</div>;
}
