/** reports/dashboard/ : one call, one block per widget. A widget the user may not see is simply not sent. */
export interface ApiChartData { type: 'line' | 'bar'; labels: string[]; series: { name: string; data: number[] }[] }
export interface Person { employee_id: number; employee_code: string; name: string; department: string | null; designation: string | null; photo: string | null; years?: number }

export interface MyToday { date: string; day_type: string | null; shift: { name: string; start: string; end: string } | null; check_in: string | null; check_out: string | null; status: string; late_minutes: number; worked_hours: number; remote: boolean; /** batch 64 */ overtime_minutes?: number }
export interface MyMonth { month: string; present: number; half_days: number; absent: number; on_leave: number; late_days: number; late_minutes: number; overtime_hours: number; chart: ApiChartData; /** batch 64 */ overtime_days?: number; overtime_minutes?: number }
export interface LeaveBalanceRow { leave_type: string; code: string; allocated: number; used: number; pending: number; available: number }
export interface MyLeave { id: number; leave_type: string; from: string; to: string; days: number; status: string }
export interface MyWork { open_tickets: number; assigned_tickets: number; assets_held: number; tasks_due: { id: number; title: string; project: string; due_date: string; status: string; overdue: boolean }[] }
export interface Celebrations { date: string; birthdays: Person[]; anniversaries: Person[] }
export interface Holiday { date: string; name: string; holiday_type: string; is_optional: boolean }
export interface AnnouncementRow { id: number; title: string; priority: string; is_pinned: boolean; created_at: string }
export interface DayCounts { total: number; present: number; late: number; on_leave: number; absent: number; day_off: number; not_punched: number; /** batch 64 */ overtime?: number }
export interface TeamToday extends DayCounts { team_size: number }
export interface OrgToday extends DayCounts { recent_punches: { employee: string; employee_code: string; punch_type: string; time: string }[] }
export interface Approvals {
  leave?: { count: number; latest: { id: number; employee: string; leave_type: string; from: string; to: string; days: number }[] };
  attendance_corrections?: { count: number; latest: { id: number; employee: string; work_date: string; field: string; reason: string }[] };
}
export interface RecentLeaveRequests { pending: number; latest: { id: number; employee: string; leave_type: string; from: string; to: string; days: number; status: string }[] }
export interface Headcount { total: number; joined_this_month: number; exited_this_month: number; remote: number; by_department?: ApiChartData; by_branch?: ApiChartData }
export interface PayrollSummary { last_run: { id: number; period_start: string; period_end: string; status: string; employees: number; gross: number; deductions: number; net: number } | null; trend: ApiChartData | null }
export interface RecruitmentPipeline { open_applicants: number; funnel: ApiChartData; offers_this_month: { created: number; accepted: number; declined: number }; joining_this_month: number }
export interface HelpdeskWidget { open: number; unassigned: number; by_status: Record<string, number>; open_by_category: ApiChartData }
export interface AssetsWidget { total: number; by_status: Record<string, number>; warranty_ending_30_days: number }
export interface VisitorsToday { total: number; inside: number; latest: { id: number; visitor_name: string; company: string | null; purpose: string; host: string; check_in: string; inside: boolean }[] }
export interface ProjectsWidget { by_status: Record<string, number>; open_tasks: number; overdue_tasks: number; due_this_week: number }
export interface Receivables { billed: number; received: number; outstanding: number; overdue: number; collection_trend: ApiChartData }
export interface ExpensesWidget { month: string; total: number; unpaid: number; by_category: ApiChartData }

export interface Widgets {
  my_today?: MyToday; my_month?: MyMonth; my_leave_balance?: LeaveBalanceRow[]; my_recent_leaves?: MyLeave[]; my_work?: MyWork;
  celebrations?: Celebrations; upcoming_holidays?: Holiday[]; announcements?: AnnouncementRow[];
  team_today?: TeamToday; pending_approvals?: Approvals; org_today?: OrgToday; attendance_trend?: ApiChartData; recent_leave_requests?: RecentLeaveRequests;
  headcount?: Headcount; payroll_summary?: PayrollSummary; recruitment_pipeline?: RecruitmentPipeline; helpdesk?: HelpdeskWidget; assets?: AssetsWidget;
  visitors_today?: VisitorsToday; projects?: ProjectsWidget; receivables?: Receivables; expenses?: ExpensesWidget;
}
export interface DashboardData { generated_at: string; month: string; available_widgets: string[]; widgets: Widgets; failed_widgets: string[] }
