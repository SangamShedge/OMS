import { AttendanceView } from '../../attendance/AttendanceView';
import { LateCard } from './LateCard';

/** Employee page → Attendance tab: this pay period's late card, then the same list as the Attendance page, fixed to this employee. */
export function AttendanceTab({ employeeId }: { employeeId: number }) {
  return (
    <div className="stack">
      <LateCard employeeId={employeeId} />
      <AttendanceView employeeId={employeeId} defaultRange="lastMonth" />
    </div>
  );
}
