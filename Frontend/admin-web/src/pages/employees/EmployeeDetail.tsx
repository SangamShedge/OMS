import { HandoverDialog } from './BulkTools';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Award, Briefcase, ImageOff, BadgeCheck, RotateCcw, CalendarClock, CalendarPlus, CalendarCheck, CalendarX, DoorOpen, Pencil, Power, UserPlus, Users } from 'lucide-react';
import { StartExitDialog } from '../exits/StartExitDialog';
import { ApplyForEmployeeDialog } from '../leave/ApplyForEmployee';
import { EXIT_STATUS, exitTypeLabel } from '../../models/exits';
import { Card, BackLink, Banner } from '../../components/Page';
import { RowMenu } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { ProfileRing } from '../../components/ProfileRing';
import { Tabs } from '../../components/Tabs';
import { ActiveBadge, ToneBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { fmtDate, orDash } from '../../core/format';
import { decodeId, encodeId } from '../../core/idcode';
import { balanceInitialize } from '../../services/leave';
import * as svc from '../../services/employees';
import { employmentLabel } from '../../models/employees';
import { SalaryTab } from './tabs/SalaryTab';
import { MonthCalendar } from '../calendar/MonthCalendar';
import { AssignShiftDialog } from '../attendance/AssignShiftDialog';
import { EndShiftDialog } from '../attendance/EndShiftDialog';
import { ExitDialog } from './ExitDialog';
import { StatusDialog } from './StatusDialog';
import { ReactivateDialog } from './ReactivateDialog';
import { AttendanceTab } from './tabs/AttendanceTab';
import { EmployeeAssets } from '../assets/EmployeeAssets';
import { LeaveTab } from './tabs/LeaveTab';
import { EmployeeOverview } from './EmployeeOverview';
import { EmployeeDocuments } from './EmployeeDocuments';
import { HistoryTab } from './HistoryTab';
import { CertificateDialog, JobChangeDialog } from './JobDialogs';
import './employees.css';

const TABS = [
  { id: 'overview', label: 'Overview' }, { id: 'attendance', label: 'Attendance' }, { id: 'calendar', label: 'Calendar' }, { id: 'leave', label: 'Leave' },
  { id: 'salary', label: 'Salary' }, { id: 'assets', label: 'Assets' }, { id: 'documents', label: 'Documents' }, { id: 'history', label: 'History' },
];

export default function EmployeeDetail() {
  const { id: code } = useParams();
  const id = decodeId(code);
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const { can, canAny, profile } = useAuth();
  const [, setInitializingLeave] = useState(false);
  const [leaveVersion, setLeaveVersion] = useState(0);
  const [tab, setTab] = useState('overview');
  const [exit, setExit] = useState(false);
  const [startExit, setStartExit] = useState(false);
  const [applyLeave, setApplyLeave] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [backOpen, setBackOpen] = useState(false);
  const [shiftOpen, setShiftOpen] = useState(false);
  const [endOpen, setEndOpen] = useState(false);
  const [jobOpen, setJobOpen] = useState(false);
  const [handover, setHandover] = useState(false); // batch 68
  const [certOpen, setCertOpen] = useState(false);
  const [histV, setHistV] = useState(0);
  const d = useApi(() => (id ? svc.employeeDetail(id) : Promise.resolve({ ok: false, status: 404, message: 'This employee link is not valid.', data: null, errors: {}, raw: {} })), [id]);
  const e = d.data;
  const profileFields = e ? [e.mobile, e.personal_email, e.address, e.joining_date,
    e.department_ref?.name ?? e.department, e.designation_ref?.name ?? e.designation] : [];
  const canEdit = can('employee.update');
  const seeAttendance = can('attendance.view_all') || can('attendance.view_team');
  const seeSalary = can('salary.assign') || can('payroll.view_all') || can('payroll.generate') || can('payroll.finalize');
  const seeLeave = can('leave.view_all') || can('leave.view_team');

  async function initLeave() {
    if (!e) return;
    const year = new Date().getFullYear();
    if (!await confirm({ title: 'Set up leave balances', message: `Create missing ${year} leave balances for ${e.full_name}?`, confirmText: 'Set up leave' })) return;
    setInitializingLeave(true);
    const result = await balanceInitialize(year, undefined, [e.id]);
    setInitializingLeave(false);
    if (!result.ok) { toast.result(result); return; }
    toast.ok(`${result.data?.created ?? 0} created · ${result.data?.existing ?? 0} already existed`);
    setLeaveVersion((current) => current + 1);
    if (seeLeave) setTab('leave');
  }

  async function resetPhoto() {
    if (!e || !(await confirm({ title: 'Reset face photo', message: `Remove ${e.full_name}'s face photo? They will be asked to add one again, once. Face attendance needs a photo.`, confirmText: 'Reset photo', danger: true }))) return;
    const r = await svc.photoReset(e.id);
    toast.result(r); if (r.ok) d.reload();
  }

  async function removePhoto() {
    if (!e || !(await confirm({ title: 'Remove photo', message: `Remove ${e.full_name}'s photo? They cannot add a new one themselves after this. Use "Reset face photo" instead when they should add it again.`, confirmText: 'Remove photo', danger: true }))) return;
    const r = await svc.employeeUpdate(e.id, { remove_profile_photo: true });
    toast.result(r); if (r.ok) d.reload();
  }

  async function createLogin() {
    if (!e || !(await confirm({ title: 'Create login', message: `Create a login for ${e.full_name}?`, confirmText: 'Create login' }))) return;
    const r = await svc.employeeCreateUser(e.id);
    toast.result(r); if (r.ok) d.reload();
  }

  return (
    <div className="emp-detail">
      <BackLink to="/employees">Employees</BackLink>
      <Async loading={d.loading} error={d.error} hasData={!!e} onRetry={d.retry}>
        {e && <>
          <Card className="emp-hero">
            <div className="emp-hero-main">
              <ProfileRing name={e.full_name} src={e.profile_photo} percent={Math.round(100 * profileFields.filter((value) => !!value?.trim()).length / Math.max(1, profileFields.length))} />
              <div className="emp-hero-id">
                <h1 className="display">{e.full_name}</h1>
                <div className="emp-hero-role">{[e.designation_ref?.name ?? e.designation, e.department_ref?.name ?? e.department].filter(Boolean).join(' · ') || 'No designation yet'}</div>
                <div className="emp-hero-tags">
                  <span className="tag-code">{e.employee_code}</span>
                  <ActiveBadge active={e.is_active} />
                  {e.has_user_account ? <ToneBadge tone="info">Has login</ToneBadge> : <ToneBadge tone="neutral">No login</ToneBadge>}
                  {e.employment_type && e.employment_type !== 'FULL_TIME' && <ToneBadge tone="info">{employmentLabel(e.employment_type)}</ToneBadge>}
                  {e.employment_end_date && <ToneBadge tone="pending">Ends {fmtDate(e.employment_end_date)}</ToneBadge>}
                  {e.confirmation_status === 'ON_PROBATION' && <ToneBadge tone="pending">On probation</ToneBadge>}
                </div>
              </div>
              {canEdit && <div className="emp-hero-actions">
                {!e.is_active && <button className="btn" onClick={() => setBackOpen(true)}><RotateCcw size={16} /> Reactivate</button>}
                <button className="btn btn-primary" onClick={() => nav(`/employees/${encodeId(e.id)}/edit`)}><Pencil size={16} /> Edit profile</button>
              </div>}
            </div>
            {canEdit && e.is_active && (() => {
              const quick = [
                ...(!e.has_user_account && can('employee.create_user') ? [{ key: 'login', label: 'Create login', icon: <UserPlus size={16} />, run: () => void createLogin(), tip: 'Let them sign in to the mobile app' }] : []),
                ...(can('settings.manage') ? [{ key: 'shift', label: 'Assign shift', icon: <CalendarClock size={16} />, run: () => setShiftOpen(true), tip: 'Set their working hours' }] : []),
                ...(can('settings.manage') && ['ACTIVE', 'ON_LEAVE'].includes(e.employment_status) ? [{ key: 'leave', label: 'Set up leave', icon: <CalendarPlus size={16} />, run: () => void initLeave(), tip: 'Create this year\'s leave balances' }] : []),
                ...(can('leave.approve') && profile?.employee?.id !== e.id ? [{ key: 'applyleave', label: 'Apply leave', icon: <CalendarCheck size={16} />, run: () => setApplyLeave(true), tip: 'Apply a leave on their behalf, past days included' }] : []),
                { key: 'status', label: 'Change status', icon: <BadgeCheck size={16} />, run: () => setStatusOpen(true), tip: 'Active, on leave, suspended…' },
                ...(!e.exit && can('exit.manage') ? [{ key: 'exit', label: 'Start exit', icon: <DoorOpen size={16} />, run: () => setStartExit(true), tip: 'Resignation or termination with notice and F&F' }] : []),
              ];
              const more = [
                ...(can('settings.manage') ? [{ label: 'End current shift', icon: <CalendarX size={16} />, run: () => setEndOpen(true) }] : []),
                { label: 'Job change (promotion, transfer…)', icon: <Briefcase size={16} />, run: () => setJobOpen(true) },
                ...(can('employee.update') ? [{ label: 'Hand over their team…', icon: <Users size={16} />, run: () => setHandover(true) }] : []),
                { label: 'Make certificate', icon: <Award size={16} />, run: () => setCertOpen(true) },
                ...(e.profile_photo ? [{ label: 'Reset face photo', icon: <ImageOff size={16} />, run: () => void resetPhoto() }] : []),
                ...(e.profile_photo && can('employee.update') ? [{ label: 'Remove photo', icon: <ImageOff size={16} />, danger: true, run: () => void removePhoto() }] : []),
                { label: 'Deactivate now', icon: <Power size={16} />, danger: true, run: () => setExit(true) },
              ];
              return (
                <div className="emp-actionbar" role="toolbar" aria-label="Employee actions">
                  <span className="emp-actionbar-label">Quick actions</span>
                  {quick.map((a) => <button key={a.key} className="emp-action" onClick={a.run} title={a.tip}>{a.icon}<span>{a.label}</span></button>)}
                  <span className="emp-actionbar-more"><RowMenu label="More" items={more} /></span>
                </div>
              );
            })()}
            <div className="emp-facts">
              <div><span>Branch</span><b>{orDash(e.branch?.name)}</b></div>
              <div><span>Joined</span><b>{fmtDate(e.joining_date)}</b></div>
              <div><span>Reports to</span><b>{orDash(e.reports_to?.full_name)}</b></div>
              <div><span>Mobile</span><b>{orDash(e.mobile)}</b></div>
              <div><span>Email</span><b className="ellipsis">{orDash(e.personal_email)}</b></div>
              <div><span>Access role</span><b>{orDash(e.access_role?.name)}</b></div>
            </div>
          </Card>
          {e.exit && <Banner kind={e.exit.status === 'COMPLETED' ? 'info' : 'warn'}><b>{exitTypeLabel(e.exit.exit_type)}: {EXIT_STATUS[e.exit.status].label.toLowerCase()}.</b>{e.exit.last_working_day ? ` Last working day ${fmtDate(e.exit.last_working_day)}.` : ''} <Link to={`/exits/${encodeId(e.exit.id)}`}>Open the exit</Link></Banner>}
          {!e.is_active && <Banner kind="warn">This employee is inactive.</Banner>}
          <Tabs tabs={TABS.filter((t) => (t.id === 'salary' ? seeSalary : t.id === 'attendance' || t.id === 'calendar' ? seeAttendance : t.id === 'leave' ? seeLeave : t.id === 'assets' ? canAny(['asset.view', 'asset.manage']) : true))} active={tab} onChange={setTab} />
          <div className="tab-panel" key={tab}>
            {tab === 'overview' && <EmployeeOverview e={e} showLeave={seeLeave} />}
            {tab === 'attendance' && <AttendanceTab employeeId={e.id} />}
            {tab === 'calendar' && <Card><MonthCalendar employeeId={e.id} /></Card>}
            {tab === 'leave' && <LeaveTab key={leaveVersion} employeeId={e.id} />}
            {tab === 'salary' && <SalaryTab employee={e} />}
            {tab === 'assets' && <EmployeeAssets employeeId={e.id} />}
            {tab === 'documents' && <EmployeeDocuments e={e} canEdit={canEdit} reload={d.reload} />}
            {tab === 'history' && <HistoryTab employeeId={e.id} version={histV} />}
          </div>
          {handover && <HandoverDialog from={{ id: e.id, name: e.full_name }} onClose={() => setHandover(false)} onDone={() => setHistV((v) => v + 1)} />}
          <JobChangeDialog employee={jobOpen ? e : null} onClose={() => setJobOpen(false)} onDone={() => { d.reload(); setHistV((v) => v + 1); }} />
          <CertificateDialog employee={certOpen ? e : null} onClose={() => setCertOpen(false)} onDone={d.reload} />
          <AssignShiftDialog employee={shiftOpen ? e : null} onClose={() => setShiftOpen(false)} />
          <EndShiftDialog employee={endOpen ? e : null} onClose={() => setEndOpen(false)} />
          <StatusDialog employee={statusOpen ? e : null} onClose={() => setStatusOpen(false)} onDone={() => { setStatusOpen(false); d.reload(); }} onEndShift={() => setEndOpen(true)} />
          <ReactivateDialog employee={backOpen ? e : null} onClose={() => setBackOpen(false)} onDone={d.reload} />
          {applyLeave && <ApplyForEmployeeDialog employeeId={e.id} employeeName={e.full_name} onClose={() => setApplyLeave(false)} onDone={() => { setApplyLeave(false); void d.reload(); }} />}
          {startExit && <StartExitDialog employeeId={e.id} employeeName={e.full_name} onClose={() => setStartExit(false)} />}
          <ExitDialog employee={exit ? e : null} onClose={() => setExit(false)} onDone={d.reload} />
        </>}
      </Async>
    </div>
  );
}
