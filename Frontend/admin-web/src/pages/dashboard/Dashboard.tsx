import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { PageHeader } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import * as svc from '../../services/dashboard';
import { TodayCard } from './cards/TodayCard';
import { CelebrationsFab } from './cards/Celebrations';
import { LeaveBalanceCard, MyLeavesCard, MyMonthCard, MyWorkCard } from './cards/MyCards';
import { ApprovalsCard, AttendanceTodayCard, HeadcountCard, RecentLeaveCard, TrendCard } from './cards/PeopleCards';
import { AssetsCard, ExpensesCard, HelpdeskCard, PayrollCard, ProjectsCard, RecruitmentCard, ReceivablesCard, VisitorsCard } from './cards/BusinessCards';
import { AnnouncementsCard, HolidaysCard } from './cards/SideCards';
import { SetupChecklist } from './SetupChecklist';
import { KpiStrip } from './Kpis';
import './dashboard.css';

/**
 * Home page. ONE call (reports/dashboard/) returns every block this person may see:
 * the server already filters by permission, so the page only draws what `available_widgets` lists.
 * A block that failed on the server shows "Could not load" on its own card; the rest still work.
 * The month picker only changes the month blocks (my month, people, expenses).
 */
export default function Dashboard() {
  const { profile, can } = useAuth();
  const [month, setMonth] = useState('');
  const q = useApi(() => svc.dashboard(month || undefined), [month]);
  const d = q.data; const w = d?.widgets ?? {};
  const has = (k: string) => !!d && (d.available_widgets.includes(k) || d.failed_widgets.includes(k));
  const bad = (k: string) => !!d && d.failed_widgets.includes(k);
  const sumOf = (m?: Record<string, number>) => Object.values(m ?? {}).reduce((a, b) => a + b, 0);
  const allZero = (c?: { series: { data: number[] }[] }) => !c || c.series.every((s) => s.data.every((v) => !v));
  /** A card with nothing to say is not drawn at all (a failed card still is, so the person knows). */
  const empty = (k: string): boolean => {
    switch (k) {
      case 'my_leave_balance': return !w.my_leave_balance?.length;
      case 'my_recent_leaves': return !w.my_recent_leaves?.length;
      case 'my_work': return !w.my_work || (!w.my_work.open_tickets && !w.my_work.assigned_tickets && !w.my_work.assets_held && !w.my_work.tasks_due.length);
      case 'my_month': return !w.my_month || (!w.my_month.present && !w.my_month.half_days && !w.my_month.absent && !w.my_month.on_leave && allZero(w.my_month.chart));
      case 'pending_approvals': return !w.pending_approvals || ((w.pending_approvals.leave?.count ?? 0) + (w.pending_approvals.attendance_corrections?.count ?? 0)) === 0;
      case 'team_today': return !w.team_today || w.team_today.total === 0;
      case 'org_today': return !w.org_today || w.org_today.total === 0;
      case 'attendance_trend': return allZero(w.attendance_trend);
      case 'recent_leave_requests': return !w.recent_leave_requests?.latest.length;
      case 'headcount': return !w.headcount || w.headcount.total === 0;
      case 'payroll_summary': return !w.payroll_summary?.last_run;
      case 'recruitment_pipeline': { const r = w.recruitment_pipeline; return !r || (!r.open_applicants && !r.joining_this_month && !r.offers_this_month.created && !r.offers_this_month.accepted && !r.offers_this_month.declined); }
      case 'helpdesk': return !w.helpdesk || (!w.helpdesk.open && sumOf(w.helpdesk.by_status) === 0);
      case 'assets': return !w.assets || w.assets.total === 0;
      case 'visitors_today': return !w.visitors_today || w.visitors_today.total === 0;
      case 'projects': return !w.projects || (sumOf(w.projects.by_status) === 0 && !w.projects.open_tasks);
      case 'receivables': return !w.receivables || (!w.receivables.billed && !w.receivables.received && !w.receivables.outstanding);
      case 'expenses': return !w.expenses || (!w.expenses.total && allZero(w.expenses.by_category));
      case 'upcoming_holidays': return !w.upcoming_holidays?.length;
      case 'announcements': return !w.announcements?.length;
      default: return false;
    }
  };
  const show = (k: string) => has(k) && (bad(k) || !empty(k));
  /** A titled group; skipped entirely when none of its cards is drawn. */
  const Section = (title: string, kids: React.ReactNode) => {
    const list = (Array.isArray((kids as { props?: { children?: unknown } })?.props?.children) ? (kids as { props: { children: unknown[] } }).props.children : [(kids as { props?: { children?: unknown } })?.props?.children]).filter(Boolean);
    return list.length ? <div className="dash-section"><h2>{title}</h2><div className="dash-grid">{kids}</div></div> : null;
  };
  const name = profile?.first_name || profile?.username || '';

  return (
    <div className="dash-page">
      <PageHeader title={w.my_today ? 'Dashboard' : `Welcome${name ? `, ${name}` : ''}`} subtitle={profile?.organization?.name}
        actions={<div className="dash-tools">
          <input type="month" className="input month-pick" aria-label="Month" value={month || d?.month || ''} max={format(new Date(), 'yyyy-MM')} onChange={(e) => setMonth(e.target.value)} />
          <button className="btn" onClick={q.retry} title={d ? `Updated ${format(new Date(d.generated_at), 'hh:mm a')}` : 'Refresh'}><RefreshCw size={16} /> Refresh</button>
        </div>} />
      <Async loading={q.loading} error={q.error} hasData={!!d} onRetry={q.retry}>
        {d && <>
          {can('org.manage') && w.headcount && w.headcount.total <= 3 && <SetupChecklist employees={w.headcount.total} />}
          <KpiStrip w={w} />
          {Section('My day', <>
            {w.my_today && <div className="span-2"><TodayCard t={w.my_today} name={name} /></div>}
            {show('my_leave_balance') && <LeaveBalanceCard rows={w.my_leave_balance} failed={bad('my_leave_balance')} />}
            {show('my_work') && <MyWorkCard w={w.my_work} failed={bad('my_work')} />}
            {show('my_month') && <MyMonthCard m={w.my_month} failed={bad('my_month')} />}
            {show('my_recent_leaves') && <MyLeavesCard rows={w.my_recent_leaves} failed={bad('my_recent_leaves')} />}
          </>)}
          {Section('People and attendance', <>
            {show('pending_approvals') && <ApprovalsCard a={w.pending_approvals} failed={bad('pending_approvals')} />}
            {show('team_today') && <AttendanceTodayCard d={w.team_today} title="My team today" hint={w.team_today ? `${w.team_today.team_size} people` : undefined} failed={bad('team_today')} />}
            {show('org_today') && <AttendanceTodayCard d={w.org_today} title="Everyone today" failed={bad('org_today')} />}
            {show('attendance_trend') && <TrendCard chart={w.attendance_trend} failed={bad('attendance_trend')} />}
            {show('recent_leave_requests') && <RecentLeaveCard d={w.recent_leave_requests} failed={bad('recent_leave_requests')} />}
            {show('headcount') && <HeadcountCard h={w.headcount} failed={bad('headcount')} />}
          </>)}
          {Section('Business', <>
            {show('payroll_summary') && <PayrollCard p={w.payroll_summary} failed={bad('payroll_summary')} />}
            {show('recruitment_pipeline') && <RecruitmentCard r={w.recruitment_pipeline} failed={bad('recruitment_pipeline')} />}
            {show('receivables') && <ReceivablesCard r={w.receivables} failed={bad('receivables')} />}
            {show('helpdesk') && <HelpdeskCard h={w.helpdesk} failed={bad('helpdesk')} />}
            {show('projects') && <ProjectsCard p={w.projects} failed={bad('projects')} />}
            {show('assets') && <AssetsCard a={w.assets} failed={bad('assets')} />}
            {show('visitors_today') && <VisitorsCard v={w.visitors_today} failed={bad('visitors_today')} />}
            {show('expenses') && <ExpensesCard e={w.expenses} failed={bad('expenses')} />}
          </>)}
          {Section('Updates', <>
            {show('upcoming_holidays') && <HolidaysCard rows={w.upcoming_holidays} failed={bad('upcoming_holidays')} />}
            {show('announcements') && <AnnouncementsCard rows={w.announcements} failed={bad('announcements')} />}
          </>)}
          {w.celebrations && <CelebrationsFab data={w.celebrations} />}
        </>}
      </Async>
    </div>
  );
}
