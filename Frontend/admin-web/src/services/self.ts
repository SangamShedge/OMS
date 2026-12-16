/** Self-service: the signed-in employee's own attendance, leave and payslips (#E endpoints). */
import { EP } from '../config/api';
import { post, postBlob } from '../core/http';
import type { AttendanceRecord } from '../models/attendance';
import type { LeaveApplication, LeaveBalance } from '../models/leave';
import type { PayrollRecord } from '../models/payroll';

export const myAttendance = (from_date: string, to_date: string) => post<AttendanceRecord[]>(EP.myAttendance, { from_date, to_date });
export const myLeaveBalances = (leave_year?: number) => post<LeaveBalance[]>(EP.myLeaveBalances, leave_year ? { leave_year } : {});
export const myLeaveApps = (status?: string) => post<LeaveApplication[]>(EP.myLeaveApps, status ? { status } : {});
export const myLeaveCreate = (f: { leave_type_id: number; start_date: string; end_date: string; reason: string }) => post<LeaveApplication>(EP.myLeaveCreate, f);
export const myLeaveCancel = (application_id: number) => post<LeaveApplication>(EP.myLeaveCancel, { application_id });
export const myPayslips = () => post<PayrollRecord[]>(EP.myPayslips, {});
export const myPayslipDownload = (payroll_record_id: number) => postBlob(EP.myPayslipDownload, { payroll_record_id });
