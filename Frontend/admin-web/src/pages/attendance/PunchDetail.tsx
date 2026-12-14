import { ExternalLink } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { StatusBadge, ToneBadge } from '../../components/Badge';
import { fmtDate, fmtDateTime, fmtMinutes, fmtTime } from '../../core/format';
import { mediaUrl } from '../../core/media';
import { ZoomImage } from '../../components/ImageViewer';
import type { ViewerImage } from '../../components/ImageViewer';
import type { AttendanceRecord, Punch } from '../../models/attendance';

const num = (v: string | number | null | undefined, unit = '') => (v == null || v === '' ? '—' : `${Math.round(Number(v) * 10) / 10}${unit}`);

function PunchCard({ p, gallery }: { p: Punch; gallery: ViewerImage[] }) {
  const selfie = mediaUrl(p.selfie);
  const d = p.verification_details ?? {};
  const branch = d.branch as { name?: string } | null | undefined;
  const hasPlace = p.latitude != null && p.longitude != null;
  return (
    <div className="punch-card">
      {selfie ? <ZoomImage className="selfie" src={selfie} alt="Selfie" gallery={gallery} index={Math.max(0, gallery.findIndex((g) => g.src === selfie))} /> : <div className="selfie none">No selfie</div>}
      <div className="punch-body">
        <div className="row" style={{ gap: 8 }}>
          <b>{p.punch_type === 'CHECK_IN' ? 'Check in' : 'Check out'}</b>
          <span>{fmtTime(p.punched_at)}</span>
          <StatusBadge status={p.verification_status} />
          {p.is_manual && <ToneBadge tone="neutral">Manual</ToneBadge>}
          {d.location_exempt === true && <ToneBadge tone="info">Remote employee</ToneBadge>}
        </div>
        <dl className="kv small">
          <dt>Location</dt>
          <dd>
            {p.location_verified == null ? '—' : p.location_verified ? <ToneBadge tone="good">Inside office area</ToneBadge> : <ToneBadge tone="bad">Outside office area</ToneBadge>}
            {hasPlace && <> <a className="link" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${p.latitude}&mlon=${p.longitude}#map=17/${p.latitude}/${p.longitude}`}>Map <ExternalLink size={12} /></a></>}
          </dd>
          <dt>Distance</dt><dd>{num(p.office_distance_meters, ' m')}{d.allowed_radius_meters != null ? ` (allowed ${num(d.allowed_radius_meters as number, ' m')})` : ''}</dd>
          <dt>GPS accuracy</dt><dd>{num(p.gps_accuracy_meters, ' m')}</dd>
          <dt>Office used</dt><dd>{branch?.name ? `Branch: ${branch.name}` : 'Organization location'}</dd>
          <dt>Face match</dt>
          <dd>{p.face_verified == null ? '—' : p.face_verified ? <ToneBadge tone="good">Matched</ToneBadge> : <ToneBadge tone="bad">Not matched</ToneBadge>}{p.face_similarity != null ? ` · similarity ${num(p.face_similarity)}` : ''}</dd>
        </dl>
      </div>
    </div>
  );
}

/** One attendance day with every punch: selfie, place, distance, face match. The list endpoint already carries the punches. */
export function PunchDetail({ row, onClose }: { row: AttendanceRecord | null; onClose: () => void }) {
  // Every selfie of the day, so the viewer can step from check-in to check-out.
  const gallery: ViewerImage[] = (row?.punches ?? []).flatMap((p) => {
    const src = mediaUrl(p.selfie);
    return src ? [{ src, title: `${row?.employee_name ?? ''} · ${p.punch_type === 'CHECK_IN' ? 'Check in' : 'Check out'} ${fmtTime(p.punched_at)}` }] : [];
  });
  return (
    <Modal open={!!row} title={row ? `${row.employee_name} · ${fmtDate(row.work_date)}` : ''} onClose={onClose} width={680}
      footer={<button className="btn" onClick={onClose}>Close</button>}>
      {row && (
        <div className="stack">
          <div className="att-summary">
            <div><span className="muted small">Status</span><div><StatusBadge status={row.status} /></div></div>
            <div><span className="muted small">Shift</span><div>{row.shift_name ?? '—'}</div></div>
            <div><span className="muted small">Scheduled</span><div>{row.scheduled_start ? `${fmtTime(row.scheduled_start)} – ${fmtTime(row.scheduled_end)}` : '—'}</div></div>
            <div><span className="muted small">Worked</span><div>{fmtMinutes(row.net_work_minutes)}</div>{(row.break_minutes_deducted ?? 0) > 0 && <div className="small muted">after {fmtMinutes(row.break_minutes_deducted)} unpaid break</div>}</div>
            <div><span className="muted small">Late</span><div>{fmtMinutes(row.late_minutes)}</div></div>
            <div><span className="muted small">Left early</span><div>{fmtMinutes(row.early_departure_minutes)}</div></div>
            <div><span className="muted small">Overtime</span><div>{fmtMinutes(row.overtime_minutes)}</div></div>
            <div><span className="muted small">First in / last out</span><div>{fmtDateTime(row.check_in)} / {row.check_out ? fmtDateTime(row.check_out) : '—'}</div></div>
          </div>
          {row.punches.length === 0 ? <div className="muted">No punches on this day.</div> : row.punches.map((p) => <PunchCard key={p.id} p={p} gallery={gallery} />)}
        </div>
      )}
    </Modal>
  );
}
