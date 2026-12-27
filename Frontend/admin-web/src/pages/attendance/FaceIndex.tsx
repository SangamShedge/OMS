import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, ScanFace } from 'lucide-react';
import { Banner } from '../../components/Page';
import { Modal } from '../../components/Modal';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { ToneBadge } from '../../components/Badge';
import type { Tone } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import * as svc from '../../services/attendance63';
import { encodeId } from '../../core/idcode';
import './attendance-import.css';

const PROBLEM: Record<string, { label: string; tone: Tone; fix: string }> = {
  NO_FACE: { label: 'No face found', tone: 'bad', fix: 'Change the photo to a clear, front-facing one.' },
  MANY_FACES: { label: 'Several faces', tone: 'bad', fix: 'Use a photo with only this person in it.' },
  ERROR: { label: 'Could not read', tone: 'bad', fix: 'Upload the photo again.' },
  NOT_BUILT: { label: 'Not built yet', tone: 'pending', fix: 'Click “Build now”.' },
};

/**
 * Attendance settings › Face-only kiosk: one status line ("212 of 251 ready · 39 need a photo") and a
 * "Manage face index" button that opens the full list in a pop-up. Replaces the old Face index page.
 */
export function FaceIndexStatus({ on }: { on: boolean }) {
  const q = useApi(() => svc.faceIndex(), []);
  const [open, setOpen] = useState(false);
  const d = q.data;
  const problems = d ? d.problems.filter((p) => p.status !== 'NOT_BUILT').length : 0;
  const warn = !!d && on && d.ready === 0;
  const parts = d ? [
    `${d.ready} of ${d.employees} ready`,
    d.no_photo ? `${d.no_photo} need a photo` : '',
    d.not_built ? `${d.not_built} not built yet` : '',
    problems ? `${problems} photo${problems === 1 ? '' : 's'} with a problem` : '',
  ].filter(Boolean) : [];
  return (
    <>
      <div className={`fi-status ${warn ? 'warn' : ''}`}>
        <ScanFace size={18} aria-hidden="true" />
        <div className="fi-status-text">
          <b>Face index</b>
          <span>{q.loading ? 'Checking…' : q.error ? 'Could not load the face index.' : warn ? 'Nobody can be recognised yet. Add profile photos, then build the index.' : parts.join(' · ')}</span>
        </div>
        <button type="button" className="btn btn-sm" onClick={() => setOpen(true)}>Manage face index</button>
      </div>
      <FaceIndexDialog open={open} on={on} onClose={() => { setOpen(false); q.reload(); }} />
    </>
  );
}

function FaceIndexDialog({ open, on, onClose }: { open: boolean; on: boolean; onClose: () => void }) {
  return (
    <Modal open={open} title="Face index" onClose={onClose} width={820} footer={<button className="btn" onClick={onClose}>Close</button>}>
      {open && <FaceIndexBody on={on} />}
    </Modal>
  );
}

function FaceIndexBody({ on }: { on: boolean }) {
  const toast = useToast();
  const q = useApi(() => svc.faceIndex(), []);
  const [busy, setBusy] = useState(false);
  const d = q.data;
  async function build(onlyMissing: boolean) {
    setBusy(true);
    const r = await svc.faceIndexBuild(onlyMissing);
    setBusy(false); toast.result(r);
    if (r.ok) window.setTimeout(() => q.reload(), 4000);
  }
  return (
    <div className="stack-sm">
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="small muted">Who the face-only kiosk can recognise, made from each employee's profile photo. No photo is copied: only a face signature is kept, and it is removed when the photo is removed or the person leaves.</div>
        <div className="row-actions">
          <button className="btn btn-sm" onClick={() => q.reload()}><RefreshCw size={14} /> Refresh</button>
          <button className="btn btn-sm" disabled={busy} onClick={() => void build(true)}>Build missing only</button>
          <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => void build(false)}><ScanFace size={14} /> {busy ? 'Starting…' : 'Build now'}</button>
        </div>
      </div>
      {!on && <Banner kind="info">The face-only kiosk is off. You can still build the index now, so it is ready when you turn it on.</Banner>}
      <Async loading={q.loading} error={q.error} hasData={!!d} onRetry={q.retry}>
        {d && <>
          <div className="ai-counts">
            <div className="ai-count good"><b>{d.ready}</b><span>ready to be recognised</span></div>
            <div className="ai-count"><b>{d.employees}</b><span>active employees</span></div>
            <div className="ai-count"><b>{d.no_photo}</b><span>no profile photo</span></div>
            <div className="ai-count"><b>{d.not_built}</b><span>not built yet</span></div>
            <div className="ai-count"><b>{d.problems.filter((p) => p.status !== 'NOT_BUILT').length}</b><span>photos with a problem</span></div>
          </div>
          <DataTable rows={d.problems} rowKey={(p) => `${p.employee_code}-${p.status}`}
            emptyTitle="No problems" emptyHint={d.no_photo >= d.employees ? 'Nobody has a profile photo yet. Add photos on each employee’s profile, then click “Build now”.' : d.no_photo ? `Everyone with a photo is ready. ${d.no_photo} people have no profile photo yet.` : 'Everyone is ready for the face-only kiosk.'}
            columns={[
              { header: 'Employee', render: (p) => <><b>{p.name}</b><div className="small muted">{p.employee_code}</div></> },
              { header: 'Problem', render: (p) => <><ToneBadge tone={PROBLEM[p.status]?.tone ?? 'neutral'}>{PROBLEM[p.status]?.label ?? p.status}</ToneBadge><div className="small muted">{p.message}</div></> },
              { header: 'How to fix', hideOnMobile: true, render: (p) => <span className="small">{PROBLEM[p.status]?.fix ?? '—'}{p.employee_id && p.status !== 'NOT_BUILT' ? <> <Link className="link" to={`/employees/${encodeId(p.employee_id)}`}>Change photo</Link></> : null}</span> },
            ]} />
        </>}
      </Async>
    </div>
  );
}
