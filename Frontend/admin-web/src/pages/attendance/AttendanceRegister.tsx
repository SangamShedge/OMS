import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, UserX } from 'lucide-react';
import { PageHeader } from '../../components/Page';
import { useAuth } from '../../core/auth';
import { AttendanceView } from './AttendanceView';
import { BulkAbsentDialog } from './BulkAbsentDialog';

export default function AttendanceRegister() {
  const { can } = useAuth();
  const [bulk, setBulk] = useState(false);
  const [version, setVersion] = useState(0);
  return (
    <div className="att-page">
      <PageHeader title="Attendance" subtitle="Who came in, when, and whether the selfie and location checks passed."
        actions={can('attendance.correct') ? (
          <div className="row-actions">
            <button className="btn" onClick={() => setBulk(true)}><UserX size={16} /> Fill missing as absent</button>
            <Link className="btn btn-primary" to="/attendance/manual"><CalendarCheck size={16} /> Mark attendance</Link>
          </div>
        ) : undefined} />
      <AttendanceView key={version} />
      <BulkAbsentDialog open={bulk} onClose={() => setBulk(false)} onDone={() => setVersion((v) => v + 1)} />
    </div>
  );
}
