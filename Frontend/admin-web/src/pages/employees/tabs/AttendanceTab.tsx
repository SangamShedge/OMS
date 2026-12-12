import { AttendanceView } from '../../attendance/AttendanceView';

/** Employee page → Attendance tab: the same list as the Attendance page, fixed to this employee (opens on this month). */
export function AttendanceTab({ employeeId }: { employeeId: number }) {
  return <AttendanceView employeeId={employeeId} defaultRange="lastMonth" />;
}
