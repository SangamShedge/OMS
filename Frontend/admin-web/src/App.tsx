import { lazy } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from './core/auth';
import { useCanOpen } from './core/canOpen';
import { CompanyStopped } from './pages/organization/CompanyStatus';
import { AppShell } from './components/AppShell';
import { ReportCatalogProvider } from './core/reportCatalog';
import { Banner } from './components/Page';
import Login from './pages/auth/Login';
import ForgotPassword from './pages/auth/ForgotPassword';
import { NoAccess, OrgPicker } from './pages/auth/OrgPicker';

const Dashboard = lazy(() => import('./pages/dashboard/Dashboard'));
const EmployeeList = lazy(() => import('./pages/employees/EmployeeList'));
const EmployeeForm = lazy(() => import('./pages/employees/EmployeeForm'));
const EmployeeDetail = lazy(() => import('./pages/employees/EmployeeDetail'));
const OrgSettings = lazy(() => import('./pages/organization/OrgSettings'));
const Branches = lazy(() => import('./pages/organization/Branches'));
const Departments = lazy(() => import('./pages/organization/Departments'));
const Designations = lazy(() => import('./pages/organization/Designations'));
const AccessRoles = lazy(() => import('./pages/organization/AccessRoles'));
const AttendanceRegister = lazy(() => import('./pages/attendance/AttendanceRegister'));
const ManualAttendance = lazy(() => import('./pages/attendance/ManualAttendance'));
const ShiftSwaps = lazy(() => import('./pages/attendance/ShiftSwaps'));
const Corrections = lazy(() => import('./pages/attendance/Corrections'));
const AttendanceDevices = lazy(() => import('./pages/attendance/AttendanceDevices'));
const Shifts = lazy(() => import('./pages/attendance/Shifts'));
const ShiftAssignments = lazy(() => import('./pages/attendance/ShiftAssignments'));
const AttendanceSettings = lazy(() => import('./pages/attendance/AttendanceSettings'));
const AttendanceImport = lazy(() => import('./pages/attendance/AttendanceImport'));
const FaceIndex = lazy(() => import('./pages/attendance/FaceIndex'));
const LeaveApplications = lazy(() => import('./pages/leave/LeaveApplications'));
const LeaveBalances = lazy(() => import('./pages/leave/LeaveBalances'));
const LeaveTypes = lazy(() => import('./pages/leave/LeaveTypes'));
const LeaveTransactions = lazy(() => import('./pages/leave/LeaveTransactions'));
const Holidays = lazy(() => import('./pages/calendar/Holidays'));
const WeeklyOffs = lazy(() => import('./pages/calendar/WeeklyOffs'));
const MyProfile = lazy(() => import('./pages/settings/MyProfile'));
const ChangePassword = lazy(() => import('./pages/settings/ChangePassword'));
const MySecurity = lazy(() => import('./pages/settings/MySecurity'));
const PayoutHistory = lazy(() => import('./pages/settings/PayoutHistory'));
const PayoutProviders = lazy(() => import('./pages/settings/PayoutProviders'));
const Appearance = lazy(() => import('./pages/settings/Appearance'));
const SettingsHub = lazy(() => import('./pages/settings/SettingsHub'));
const PlanBilling = lazy(() => import('./pages/subscriptions/PlanBilling'));
const StoragePage = lazy(() => import('./pages/subscriptions/Storage'));
const SecuritySettingsPage = lazy(() => import('./pages/settings/SecuritySettings'));
import { PlanBanner } from './pages/subscriptions/PlanBanner';
const MyCalendar = lazy(() => import('./pages/calendar/MyCalendar'));
const EndingSoon = lazy(() => import('./pages/employees/EndingSoon'));
const ExpiringDocuments = lazy(() => import('./pages/employees/ExpiringDocuments'));
const ChangeRequests = lazy(() => import('./pages/employees/ChangeRequests'));
const PerfReviews = lazy(() => import('./pages/performance/Reviews'));
const PerfReviewDetail = lazy(() => import('./pages/performance/ReviewDetail'));
const PerfCycles = lazy(() => import('./pages/performance/Cycles'));
const PerfReport = lazy(() => import('./pages/performance/PerfReport'));
const PerfSettings = lazy(() => import('./pages/performance/PerfSettings'));
const EngSurveys = lazy(() => import('./pages/engagement/Surveys'));
const EngResults = lazy(() => import('./pages/engagement/SurveyResults'));
const EngRecognition = lazy(() => import('./pages/engagement/Recognition'));
const EngSettings = lazy(() => import('./pages/engagement/EngSettings'));
const ImportHistory = lazy(() => import('./pages/imports/ImportHistory'));
const MyAttendance = lazy(() => import('./pages/me/MyAttendance'));
const MyLeave = lazy(() => import('./pages/me/MyLeave'));
const MyPayslips = lazy(() => import('./pages/me/MyPayslips'));
const RecReferrals = lazy(() => import('./pages/recruitment/Referrals'));
const RecCriteria = lazy(() => import('./pages/recruitment/Criteria'));
const PayrollOverview = lazy(() => import('./pages/payroll/PayrollOverview'));
const PayrollRuns = lazy(() => import('./pages/payroll/PayrollRuns'));
const NewRun = lazy(() => import('./pages/payroll/NewRun'));
const RunDetail = lazy(() => import('./pages/payroll/RunDetail'));
const Payments = lazy(() => import('./pages/payroll/Payments'));
const SalaryAssignments = lazy(() => import('./pages/payroll/SalaryAssignments'));
const SalaryStructures = lazy(() => import('./pages/payroll/SalaryStructures'));
const PayrollCalculator = lazy(() => import('./pages/payroll/Calculator'));
const PayrollSettings = lazy(() => import('./pages/payroll/PayrollSettings'));
const RecruitmentOverview = lazy(() => import('./pages/recruitment/RecruitmentOverview'));
const JobOpenings = lazy(() => import('./pages/recruitment/JobOpenings'));
const ApplicantList = lazy(() => import('./pages/recruitment/ApplicantList'));
const ApplicantForm = lazy(() => import('./pages/recruitment/ApplicantForm'));
const ApplicantDetail = lazy(() => import('./pages/recruitment/ApplicantDetail'));
import { ProjectsEntry, ProjectDetailEntry } from './pages/business/ProjectsEntry';
const TasksPage = lazy(() => import('./pages/business/TasksPanel'));
const TeamPage = lazy(() => import('./pages/business/TeamPanel'));
const ProjectChat = lazy(() => import('./pages/business/ProjectChat'));
const Clients = lazy(() => import('./pages/business/Clients'));
const Vendors = lazy(() => import('./pages/business/Vendors'));
const PaymentsPage = lazy(() => import('./pages/business/PaymentsView'));
const PaymentSettings = lazy(() => import('./pages/business/PaymentSettings'));
const Invoices = lazy(() => import('./pages/business/Invoices'));
const Expenses = lazy(() => import('./pages/business/Expenses'));
const RecurringPage = lazy(() => import('./pages/business/Recurring'));
const Reimbursements = lazy(() => import('./pages/business/Reimbursements'));
const MyTickets = lazy(() => import('./pages/helpdesk/MyTickets'));
const HelpdeskQueue = lazy(() => import('./pages/helpdesk/Queue'));
const TicketDetail = lazy(() => import('./pages/helpdesk/TicketDetail'));
const TicketCategories = lazy(() => import('./pages/helpdesk/Categories'));
const Assets = lazy(() => import('./pages/assets/Assets'));
const AssetDetail = lazy(() => import('./pages/assets/AssetDetail'));
const AssetCategories = lazy(() => import('./pages/assets/AssetCategories'));
const MyAssets = lazy(() => import('./pages/assets/MyAssets'));
const FrontDesk = lazy(() => import('./pages/visitors/FrontDesk'));
const MyVisitors = lazy(() => import('./pages/visitors/MyVisitors'));
const Worklog = lazy(() => import('./pages/worklog/Worklog'));
const WorklogSettings = lazy(() => import('./pages/worklog/WorklogSettings'));
const ReportHub = lazy(() => import('./pages/reports/ReportHub'));
const ReportPage = lazy(() => import('./pages/reports/ReportPage'));
const Announcements = lazy(() => import('./pages/announcements/Announcements'));
const Notifications = lazy(() => import('./pages/notifications/Notifications'));
const GatePasses = lazy(() => import('./pages/gatepass/GatePasses'));
const GatePassDesk = lazy(() => import('./pages/gatepass/GatePassDesk'));
const GatePassSettings = lazy(() => import('./pages/gatepass/GatePassSettings'));
const ApprovalsInbox = lazy(() => import('./pages/approvals/ApprovalsInbox'));
const ApprovalWorkflows = lazy(() => import('./pages/approvals/ApprovalWorkflows'));
const Organizations = lazy(() => import('./pages/organization/Organizations'));
const TeamApprovals = lazy(() => import('./pages/team/TeamApprovals'));
const MyTeam = lazy(() => import('./pages/team/MyTeam'));
const Help = lazy(() => import('./pages/help/Help'));
const SupportTicket = lazy(() => import('./pages/help/SupportTicket'));
const CompOffRequests = lazy(() => import('./pages/leave/CompOffRequests'));
const OptionalHolidayRequests = lazy(() => import('./pages/leave/OptionalHolidayRequests'));
const Probation = lazy(() => import('./pages/employees/Probation'));
const OrgChart = lazy(() => import('./pages/employees/OrgChart'));
const Arrears = lazy(() => import('./pages/payroll/Arrears'));
const StatutoryRates = lazy(() => import('./pages/payroll/StatutoryRates'));
const TaxDeclarations = lazy(() => import('./pages/tax/TaxDeclarations'));
const EmployeeTax = lazy(() => import('./pages/tax/EmployeeTax'));
const TaxSettings = lazy(() => import('./pages/tax/TaxSettings'));
const Form138 = lazy(() => import('./pages/tax/Form138'));
const TaxChallans = lazy(() => import('./pages/tax/TaxChallans'));
const Exits = lazy(() => import('./pages/exits/Exits'));
const ExitDetail = lazy(() => import('./pages/exits/ExitDetail'));
const ExitSettings = lazy(() => import('./pages/exits/ExitSettings'));
const Loans = lazy(() => import('./pages/loans/Loans'));
const LoanDetail = lazy(() => import('./pages/loans/LoanDetail'));
const LoanPolicies = lazy(() => import('./pages/loans/LoanPolicies'));
const OneTimeLines = lazy(() => import('./pages/payroll/OneTimeLines'));
const Bonus = lazy(() => import('./pages/bonus/Bonus'));
const BonusPlan = lazy(() => import('./pages/bonus/BonusPlan'));
const BonusPayout = lazy(() => import('./pages/bonus/BonusPayout'));
const AuditLog = lazy(() => import('./pages/audit/AuditLog'));
const Patterns = lazy(() => import('./pages/design/Patterns'));

const Splash = () => <div className="splash"><Loader2 size={34} className="spin" /></div>;

function Forbidden() {
  return <Banner kind="warn">You do not have access to this page.</Banner>;
}

/** Wraps a page with the permission its menu entry (or ROUTE_PERMISSIONS) asks for. */
function Guard({ path, children }: { path: string; children: JSX.Element }) {
  const canOpen = useCanOpen();
  return canOpen(path) ? children : <Forbidden />;
}

export default function App() {
  const { status, profile } = useAuth();
  const nav = useNavigate();
  const { logout } = useAuth();

  if (status === 'booting') return <Splash />;
  if (status === 'out') {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword onDone={() => nav('/login')} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }
  if (status === 'needOrg') return <OrgPicker />;
  if (status === 'noAccess') return <NoAccess />;
  if (status === 'stopped') return <CompanyStopped />;

  const g = (path: string, el: JSX.Element) => <Route path={path} element={<Guard path={path}>{el}</Guard>} />;
  void logout;
  return (
    <ReportCatalogProvider key={profile?.organization?.id}><AppShell>
      <PlanBanner />
      <>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/login" element={<Navigate to="/dashboard" replace />} />
          {g('/dashboard', <Dashboard />)}
          {g('/employees', <EmployeeList />)}
          {g('/performance', <PerfReviews />)}
          {g('/performance/team', <PerfReviews team />)}
          {g('/performance/cycles', <PerfCycles />)}
          {g('/performance/report', <PerfReport />)}
          {g('/performance/settings', <PerfSettings />)}
          <Route path="/performance/reviews/:id" element={<Guard path="/performance/team"><PerfReviewDetail /></Guard>} />
          {g('/engagement', <EngSurveys />)}
          {g('/engagement/recognition', <EngRecognition />)}
          {g('/engagement/settings', <EngSettings />)}
          <Route path="/engagement/surveys/:id" element={<Guard path="/engagement"><EngResults /></Guard>} />
          {g('/imports', <ImportHistory />)}
          {g('/me/attendance', <MyAttendance />)}
          {g('/me/leave', <MyLeave />)}
          {g('/me/payslips', <MyPayslips />)}
          {g('/recruitment/referrals', <RecReferrals />)}
          {g('/recruitment/criteria', <RecCriteria />)}
          {g('/employees/probation', <Probation />)}
          {g('/employees/team-structure', <OrgChart />)}
          <Route path="/employees/org-chart" element={<Navigate to="/employees/team-structure" replace />} />
          {g('/employees/ending-soon', <EndingSoon />)}
          {g('/employees/documents', <ExpiringDocuments />)}
          {g('/employees/change-requests', <ChangeRequests />)}
          {g('/employees/new', <EmployeeForm />)}
          <Route path="/employees/:id/edit" element={<Guard path="/employees/new"><EmployeeForm /></Guard>} />
          <Route path="/employees/:id" element={<Guard path="/employees"><EmployeeDetail /></Guard>} />
          {g('/attendance', <AttendanceRegister />)}
          {g('/attendance/manual', <ManualAttendance />)}
          {g('/attendance/shift-swaps', <ShiftSwaps />)}
          {g('/attendance/corrections', <Corrections />)}
          {g('/attendance/import', <AttendanceImport />)}
          {g('/attendance/face-index', <FaceIndex />)}
          {g('/shifts', <Shifts />)}
          {g('/attendance-devices', <AttendanceDevices />)}
          {g('/shift-assignments', <ShiftAssignments />)}
          {g('/attendance-settings', <AttendanceSettings />)}
          {g('/my-calendar', <MyCalendar />)}
          {g('/leave/applications', <LeaveApplications />)}
          {g('/leave/balances', <LeaveBalances />)}
          {g('/leave/types', <LeaveTypes />)}
          {g('/leave/history', <LeaveTransactions />)}
          {g('/leave/comp-off', <CompOffRequests />)}
          {g('/leave/optional-holidays', <OptionalHolidayRequests />)}
          {g('/payroll', <PayrollOverview />)}
          {g('/payroll/runs', <PayrollRuns />)}
          {g('/payroll/runs/new', <NewRun />)}
          <Route path="/payroll/runs/:id" element={<Guard path="/payroll/runs"><RunDetail /></Guard>} />
          {g('/payroll/payments', <Payments />)}
          {g('/payroll/assignments', <SalaryAssignments />)}
          {g('/payroll/structures', <SalaryStructures />)}
          {g('/payroll/calculator', <PayrollCalculator />)}
          {g('/payroll/settings', <PayrollSettings />)}
          {g('/payroll/arrears', <Arrears />)}
          {g('/payroll/one-time', <OneTimeLines />)}
          {g('/payroll/loans', <Loans />)}
          {g('/payroll/loans/policies', <LoanPolicies />)}
          {g('/payroll/loans/:id', <LoanDetail />)}
          {g('/payroll/bonus', <Bonus />)}
          {g('/payroll/bonus/plans/:id', <BonusPlan />)}
          {g('/payroll/bonus/payouts/:id', <BonusPayout />)}
          {g('/payroll/statutory-rates', <StatutoryRates />)}
          {g('/tax', <TaxDeclarations />)}
          {g('/tax/employees/:id', <EmployeeTax />)}
          {g('/tax/settings', <TaxSettings />)}
          {g('/tax/form-138', <Form138 />)}
          {g('/tax/challans', <TaxChallans />)}
          {g('/exits', <Exits />)}
          {g('/exits/settings', <ExitSettings />)}
          {g('/exits/:id', <ExitDetail />)}
          {g('/recruitment', <RecruitmentOverview />)}
          {g('/recruitment/openings', <JobOpenings />)}
          {g('/recruitment/applicants', <ApplicantList />)}
          {g('/recruitment/applicants/new', <ApplicantForm />)}
          <Route path="/recruitment/applicants/:id/edit" element={<Guard path="/recruitment/applicants/new"><ApplicantForm /></Guard>} />
          <Route path="/recruitment/applicants/:id" element={<Guard path="/recruitment/applicants"><ApplicantDetail /></Guard>} />
          {g('/projects', <ProjectsEntry />)}
          {g('/projects/tasks', <TasksPage />)}
          {g('/projects/team', <TeamPage />)}
          <Route path="/projects/:id" element={<Guard path="/projects"><ProjectDetailEntry /></Guard>} />
          {g('/project-chat', <ProjectChat />)}
          {g('/clients', <Clients />)}
          {g('/vendors', <Vendors />)}
          {g('/payments', <PaymentsPage />)}
          {g('/payments/settings', <PaymentSettings />)}
          {g('/payments/invoices', <Invoices />)}
          {g('/expenses', <Expenses />)}
          {g('/expenses/recurring', <RecurringPage />)}
          {g('/expenses/reimbursements', <Reimbursements />)}
          {g('/helpdesk/my', <MyTickets />)}
          {g('/helpdesk/queue', <HelpdeskQueue />)}
          {g('/helpdesk/categories', <TicketCategories />)}
          <Route path="/helpdesk/tickets/:id" element={<Guard path="/helpdesk/tickets"><TicketDetail /></Guard>} />
          {g('/assets', <Assets />)}
          {g('/assets/categories', <AssetCategories />)}
          <Route path="/assets/:id" element={<Guard path="/assets"><AssetDetail /></Guard>} />
          {g('/my-assets', <MyAssets />)}
          {g('/visitors', <FrontDesk />)}
          {g('/my-visitors', <MyVisitors />)}
          {g('/gatepass', <GatePasses />)}
          {g('/gatepass/desk', <GatePassDesk />)}
          {g('/gatepass/settings', <GatePassSettings />)}
          {g('/approvals', <ApprovalsInbox />)}
          {g('/approvals/workflows', <ApprovalWorkflows />)}
          {g('/team-approvals', <TeamApprovals />)}
          {g('/organizations', <Organizations />)}
          {g('/my-team', <MyTeam />)}
          <Route path="/help" element={<Help />} />
          <Route path="/help/tickets/:id" element={<SupportTicket />} />
          <Route path="/reports" element={<Guard path="/reports"><ReportHub /></Guard>} />
          <Route path="/reports/:key" element={<Guard path="/reports"><ReportPage /></Guard>} />
          {g('/announcements', <Announcements />)}
          {g('/notifications', <Notifications />)}
          {g('/holidays', <Holidays />)}
          {g('/worklog', <Worklog />)}
          {g('/worklog/settings', <WorklogSettings />)}
          {g('/weekly-offs', <WeeklyOffs />)}
          {g('/organization', <OrgSettings />)}
          {g('/settings/plan', <PlanBilling />)}
          {g('/settings/storage', <StoragePage />)}
          {g('/settings/security', <SecuritySettingsPage />)}
          {g('/settings/payout-providers', <PayoutProviders />)}
          {g('/payouts/history', <PayoutHistory />)}
          {g('/branches', <Branches />)}
          {g('/departments', <Departments />)}
          {g('/designations', <Designations />)}
          {g('/access-roles', <AccessRoles />)}
          {g('/audit-log', <AuditLog />)}
          {g('/profile', <MyProfile />)}
          {g('/change-password', <ChangePassword />)}
          {g('/security', <MySecurity />)}
          {g('/appearance', <Appearance />)}
          {g('/settings', <SettingsHub />)}
          {import.meta.env.DEV && g('/patterns', <Patterns />)}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </>
    </AppShell></ReportCatalogProvider>
  );
}
