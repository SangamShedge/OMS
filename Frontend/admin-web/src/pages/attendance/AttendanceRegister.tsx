import { useState } from 'react';
import { UserX } from 'lucide-react';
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
        actions={can('attendance.correct') ? <button className="btn" onClick={() => setBulk(true)}><UserX size={16} /> Mark absent</button> : undefined} />
      <AttendanceView key={version} />
      <BulkAbsentDialog open={bulk} onClose={() => setBulk(false)} onDone={() => setVersion((v) => v + 1)} />
    </div>
  );
}
