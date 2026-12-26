import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, ScanFace } from 'lucide-react';
import { Card, PageHeader, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { ToneBadge } from '../../components/Badge';
import type { Tone } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import * as svc from '../../services/attendance63';
import * as att from '../../services/attendance';
import { encodeId } from '../../core/idcode';
import './attendance-import.css';

const PROBLEM: Record<string, { label: string; tone: Tone; fix: string }> = {
  NO_FACE: { label: 'No face found', tone: 'bad', fix: 'Change the photo to a clear, front-facing one.' },
  MANY_FACES: { label: 'Several faces', tone: 'bad', fix: 'Use a photo with only this person in it.' },
  ERROR: { label: 'Could not read', tone: 'bad', fix: 'Upload the photo again.' },
  NOT_BUILT: { label: 'Not built yet', tone: 'pending', fix: 'Click “Build now”.' },
};

/** Attendance → Face index (batch 63): who the face-only kiosk can recognise. */
export default function FaceIndex() {
  const toast = useToast();
  const q = useApi(() => svc.faceIndex(), []);
  const st = useApi(() => att.settingsGet(), []);
  const [busy, setBusy] = useState(false);
  const d = q.data;
  const on = st.data?.kiosk_face_identify === true;

  async function build(onlyMissing: boolean) {
    setBusy(true);
    const r = await svc.faceIndexBuild(onlyMissing);
    setBusy(false); toast.result(r);
    if (r.ok) window.setTimeout(() => q.reload(), 4000);
  }

  return (
    <div className="att-page">
      <PageHeader title="Face index" subtitle="Who the face-only kiosk can recognise, made from each employee's profile photo."
        actions={<div className="row-actions">
          <button className="btn" onClick={() => q.reload()}><RefreshCw size={15} /> Refresh</button>
          <button className="btn" disabled={busy} onClick={() => void build(true)}>Build missing only</button>
          <button className="btn btn-primary" disabled={busy} onClick={() => void build(false)}><ScanFace size={15} /> {busy ? 'Starting…' : 'Build now'}</button>
        </div>} />
      <div className="stack">
        {st.data && !on && <Banner kind="info">The face-only kiosk is off. Turn it on in <Link className="link" to="/attendance-settings">Attendance settings</Link> (Face-only kiosk). You can still build the index now.</Banner>}
        <Banner kind="warn">Employees should accept the biometric notice first. No photo is copied: only a face signature is kept, and it is removed when the photo is removed or the person leaves.</Banner>
        <Async loading={q.loading} error={q.error} hasData={!!d} onRetry={q.retry}>
          {d && <>
            <div className="ai-counts">
              <div className="ai-count good"><b>{d.ready}</b><span>ready to be recognised</span></div>
              <div className="ai-count"><b>{d.employees}</b><span>active employees</span></div>
              <div className="ai-count"><b>{d.no_photo}</b><span>no profile photo</span></div>
              <div className="ai-count"><b>{d.not_built}</b><span>not built yet</span></div>
              <div className="ai-count"><b>{d.problems.filter((p) => p.status !== 'NOT_BUILT').length}</b><span>photos with a problem</span></div>
            </div>
            <Card flush>
              <DataTable rows={d.problems} rowKey={(p) => `${p.employee_code}-${p.status}`}
                emptyTitle="No problems" emptyHint={d.no_photo >= d.employees ? 'Nobody has a profile photo yet. Add photos on each employee’s profile, then click “Build now”.' : d.no_photo ? `Everyone with a photo is ready. ${d.no_photo} people have no profile photo yet.` : 'Everyone is ready for the face-only kiosk.'}
                columns={[
                  { header: 'Employee', render: (p) => <><b>{p.name}</b><div className="small muted">{p.employee_code}</div></> },
                  { header: 'Problem', render: (p) => <><ToneBadge tone={PROBLEM[p.status]?.tone ?? 'neutral'}>{PROBLEM[p.status]?.label ?? p.status}</ToneBadge><div className="small muted">{p.message}</div></> },
                  { header: 'How to fix', hideOnMobile: true, render: (p) => <span className="small">{PROBLEM[p.status]?.fix ?? '—'}{p.employee_id && p.status !== 'NOT_BUILT' ? <> <Link className="link" to={`/employees/${encodeId(p.employee_id)}`}>Change photo</Link></> : null}</span> },
                ]} />
            </Card>
          </>}
        </Async>
      </div>
    </div>
  );
}
