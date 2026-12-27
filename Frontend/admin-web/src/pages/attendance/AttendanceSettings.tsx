import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaceIndexStatus } from './FaceIndex';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { SelectField, TextField, TimeField, Toggle } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { SaveBar, useUnsaved } from '../../components/SaveBar';
import { useApi } from '../../core/useApi';
import { fieldErrors, hhmm } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import type { AttendanceSettings as Settings } from '../../models/attendance';
import * as svc from '../../services/attendance';
import './attendance.css';

type F = Record<string, string | boolean>;
const NUM = [
  'allowed_radius_meters', 'max_gps_accuracy_meters', 'late_grace_minutes', 'early_departure_grace_minutes', 'half_day_threshold_minutes',
  'early_departure_half_day_threshold_minutes', 'late_half_day_threshold_minutes', 'overtime_minimum_minutes', 'absent_after_minutes', 'absent_threshold_minutes',
  'comp_off_expiry_days', 'comp_off_request_window_days', 'max_optional_holidays_per_year',
] as const;
/** batch 29 keys: server defaults, used when an older server does not send them */
const DEFAULTS: Record<string, number> = { comp_off_expiry_days: 60, comp_off_request_window_days: 30, max_optional_holidays_per_year: 2 };
const BOOL = ['photo_required', 'location_required', 'overtime_include_threshold', 'auto_mark_absent', 'shift_swap_enabled', 'shift_swap_requires_approval', 'deduct_unpaid_breaks', 'comp_off_enabled', 'punch_reminders_enabled'] as const;

/** batch 63 kiosk numbers: [key, default, min, max] */
const KIOSK_NUM: [keyof Settings & string, number, number, number][] = [
  ['kiosk_identify_threshold', 45, 30, 90], ['kiosk_identify_margin', 6, 0, 30], ['kiosk_undo_seconds', 30, 0, 120],
];

function toForm(s: Settings): F {
  const f: F = { face_match_threshold: String(s.face_match_threshold ?? ''), default_start_time: hhmm(s.default_start_time), default_end_time: hhmm(s.default_end_time) };
  NUM.forEach((k) => { f[k] = String(s[k] ?? DEFAULTS[k] ?? ''); });
  BOOL.forEach((k) => { f[k] = !!s[k]; });
  f.shift_swap_requires_approval = s.shift_swap_requires_approval ?? true;
  f.punch_reminders_enabled = s.punch_reminders_enabled ?? true;
  f.shift_swap_peer_scope = s.shift_swap_peer_scope ?? 'BRANCH_DEPARTMENT';
  f.attendance_mode = s.attendance_mode ?? 'PUNCH';
  // batch 63: device file import + face-only kiosk
  f.device_import_merge = s.device_import_merge ?? 'MERGE';
  f.kiosk_face_identify = !!s.kiosk_face_identify;
  f.kiosk_match_scope = s.kiosk_match_scope ?? 'BRANCH';
  f.kiosk_liveness_required = s.kiosk_liveness_required ?? true;
  f.kiosk_code_fallback = s.kiosk_code_fallback ?? true;
  KIOSK_NUM.forEach(([k, d]) => { f[k] = String(s[k] ?? d); });
  return f;
}

/** Organization-wide attendance rules. Saving sends every field (the backend accepts partial updates). */
export default function AttendanceSettings() {
  const toast = useToast();
  const q = useApi(() => svc.settingsGet(), []);
  const [f, setF] = useState<F | null>(null);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const saved = useUnsaved(f);
  useEffect(() => { if (q.data) { const next = toForm(q.data); setF(next); saved.reset(next); } }, [q.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: string) => (v: string | boolean) => setF((p) => ({ ...(p as F), [k]: v }));
  const num = (k: string, label: string, hint?: string, max?: number) => (
    <TextField label={label} kind="digits" maxLength={6} value={String(f?.[k] ?? '')} onChange={set(k)} error={errs[k]} hint={hint} {...(max ? {} : {})} />
  );

  async function save() {
    if (!f) return;
    const e: FieldErrors = {};
    NUM.forEach((k) => { if (String(f[k]).trim() === '') e[k] = 'Enter a number (0 or more).'; });
    const th = Number(f.face_match_threshold);
    if (String(f.face_match_threshold).trim() === '' || Number.isNaN(th) || th < 0 || th > 100) e.face_match_threshold = 'Enter a number from 0 to 100.';
    if (Number(f.absent_threshold_minutes) > 0 && Number(f.absent_threshold_minutes) >= Number(f.half_day_threshold_minutes)) e.absent_threshold_minutes = 'Must be less than the minimum work for a full day.';
    if (Number(f.absent_threshold_minutes) > 1440) e.absent_threshold_minutes = 'At most 1440.';
    if (!f.default_start_time) e.default_start_time = 'Required.';
    KIOSK_NUM.forEach(([k, , lo, hi]) => { const v = Number(f[k]); if (String(f[k]).trim() === '' || !Number.isInteger(v) || v < lo || v > hi) e[k] = `Enter ${lo} to ${hi}.`; });
    if (!f.default_end_time) e.default_end_time = 'Required.';
    setErrs(e);
    if (Object.keys(e).length) return;
    const body: Record<string, unknown> = { ...f };
    NUM.forEach((k) => { body[k] = Number(f[k]); });
    body.face_match_threshold = th.toFixed(2);
    KIOSK_NUM.forEach(([k]) => { body[k] = Number(f[k]); });
    setBusy(true);
    const r = await svc.settingsSave(body);
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.ok('Attendance settings saved.'); q.reload();
  }

  return (
    <div className="att-page att-settings">
      <PageHeader title="Attendance settings" subtitle="Rules that apply to every employee's punch." />
      <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
        {f && (
          <div className="stack">
            <Banner>These settings control how attendance is recorded for your organization.</Banner>
            <Card>
              <h3>Attendance mode</h3>
              <div className="form-2" style={{ marginTop: 12 }}>
                <SelectField label="How attendance is recorded" allowEmpty={false} value={String(f.attendance_mode ?? 'PUNCH')} onChange={set('attendance_mode')} error={errs.attendance_mode}
                  options={[
                    { value: 'PUNCH', label: 'Punch only (app / kiosk)' },
                    { value: 'MANUAL', label: 'Manual entry only (HR marks attendance)' },
                    { value: 'BOTH', label: 'Both (app / kiosk punch + HR can mark days)' },
                  ]}
                  hint={f.attendance_mode === 'MANUAL' ? 'App and kiosk punches are refused. HR marks attendance from Mark attendance.' : f.attendance_mode === 'BOTH' ? 'Employees punch on the app or kiosk, and HR can also mark days.' : 'Employees punch in and out on the app or kiosk.'}
                  info="Punch only: employees punch in/out on the app or kiosk. Manual only: punching is refused (app and kiosk) and HR marks attendance from Mark attendance. Both: employees can punch on the app or kiosk and HR can also mark days manually." />
              </div>
            </Card>
            <Card>
              <h3>Selfie and location</h3>
              <div className="stack" style={{ marginTop: 12 }}>
                <Toggle label="Selfie required" hint="Off = not checked; a photo sent is still saved." checked={!!f.photo_required} onChange={set('photo_required')} />
                <Toggle label="Location required" hint="Off = not checked; a location sent is still saved." checked={!!f.location_required} onChange={set('location_required')} />
                <div className="form-3">
                  {num('allowed_radius_meters', 'Allowed distance (metres)', 'From the office. Branches can set their own.')}
                  {num('max_gps_accuracy_meters', 'Max GPS error (metres)', 'Punches with a worse GPS fix are rejected.')}
                  <TextField label="Face match threshold (0–100)" kind="decimal" maxLength={6} value={String(f.face_match_threshold)} onChange={set('face_match_threshold')} error={errs.face_match_threshold} hint="Higher is stricter." />
                </div>
                <div className="muted small">The office location comes from the organization (or the employee's branch). Set it under <Link to="/organization" className="link">Organization</Link> and <Link to="/branches" className="link">Branches</Link>.</div>
              </div>
            </Card>
            <Card>
              <h3>Files from attendance devices</h3>
              <div className="stack-sm">
                <SelectField label="When a file has days that also have app punches" allowEmpty={false} value={String(f.device_import_merge)} onChange={set('device_import_merge')} error={errs.device_import_merge}
                  options={[
                    { value: 'MERGE', label: 'Merge: earliest in and latest out of both' },
                    { value: 'KEEP_APP', label: 'Keep the app punches (skip the file for that day)' },
                    { value: 'DEVICE_WINS', label: 'Use the file (replace the app punches)' },
                  ]}
                  info="Used by Attendance › Import from device. Days marked by hand in the register are always kept unless you choose to replace them during the import." />
                <div className="muted small">Import device or register files from <Link to="/attendance/import" className="link">Import from device</Link>.</div>
              </div>
            </Card>
            <Card>
              <h3>Face-only kiosk</h3>
              <div className="stack-sm">
                {f.attendance_mode === 'MANUAL' && <Banner kind="warn">Kiosks can't punch while attendance mode is “Manual entry only”. Choose “Punch only” or “Both” above to use a kiosk.</Banner>}
                <Toggle label="Recognise people by face at the kiosk" checked={!!f.kiosk_face_identify} onChange={set('kiosk_face_identify')}
                  hint="The kiosk finds the person from their face, without typing an employee code."
                  info="Uses each employee's profile photo. Switching this on builds the face index in the background. No photo is copied." />
                {f.kiosk_face_identify === true && (
                  <>
                    <Banner kind="warn">Employees should accept the biometric notice first. Publish it from your legal documents before you turn this on.</Banner>
                    <div className="form-2">
                      <SelectField label="Look for the person in" allowEmpty={false} value={String(f.kiosk_match_scope)} onChange={set('kiosk_match_scope')} error={errs.kiosk_match_scope}
                        options={[{ value: 'BRANCH', label: "The kiosk's branch" }, { value: 'COMPANY', label: 'The whole company' }]}
                        info="Branch is faster and safer. A kiosk without a branch always looks in the whole company." />
                      <TextField label="Seconds to undo (“Not you?”)" kind="digits" maxLength={3} value={String(f.kiosk_undo_seconds)} onChange={set('kiosk_undo_seconds')} error={errs.kiosk_undo_seconds}
                        placeholder="30" hint="0 to 120. 0 hides the button." />
                    </div>
                    <Toggle label="Liveness check" checked={!!f.kiosk_liveness_required} onChange={set('kiosk_liveness_required')} hint="The person blinks or turns their head, so a printed photo cannot punch." />
                    <Toggle label="Allow employee code when the face is not recognised" checked={!!f.kiosk_code_fallback} onChange={set('kiosk_code_fallback')} hint="Off: only faces can punch." />
                    <div className="form-2">
                      <TextField label="Match strictness" kind="digits" maxLength={2} value={String(f.kiosk_identify_threshold)} onChange={set('kiosk_identify_threshold')} error={errs.kiosk_identify_threshold}
                        placeholder="45" hint="30 to 90. Higher is stricter." info="How close the face must be to the photo. Raise it if the wrong person is picked; lower it if people are often not recognised." />
                      <TextField label="Lead over the next person" kind="digits" maxLength={2} value={String(f.kiosk_identify_margin)} onChange={set('kiosk_identify_margin')} error={errs.kiosk_identify_margin}
                        placeholder="6" hint="0 to 30." info="The best match must beat the second-best person by at least this much, so look-alikes are asked for their code." />
                    </div>
                  </>
                )}
                <FaceIndexStatus on={f.kiosk_face_identify === true} />
              </div>
            </Card>
            <Card>
              <h3>Working hours and grace</h3>
              <div className="form-3" style={{ marginTop: 12 }}>
                <TimeField label="Default start time" value={String(f.default_start_time)} onChange={set('default_start_time')} error={errs.default_start_time} />
                <TimeField label="Default end time" value={String(f.default_end_time)} onChange={set('default_end_time')} error={errs.default_end_time} />
                <span />
                {num('late_grace_minutes', 'Late grace (minutes)', 'Arriving within this is not late. A shift can override it.')}
                {num('early_departure_grace_minutes', 'Early departure grace (minutes)', 'A shift can override it.')}
              </div>
            </Card>
            <Card>
              <h3>Half day</h3>
              <div className="form-3" style={{ marginTop: 12 }}>
                {num('absent_threshold_minutes', 'Minimum work for a half day (minutes)', 'Less work than this counts as absent. 0 = off.')}
                {num('half_day_threshold_minutes', 'Minimum work for a full day (minutes)', 'Less than this becomes a half day.')}
                {num('late_half_day_threshold_minutes', 'Late beyond (minutes)', 'Arriving later than this becomes a half day.')}
                {num('early_departure_half_day_threshold_minutes', 'Left early beyond (minutes)', 'Leaving earlier than this becomes a half day.')}
              </div>
            </Card>
            <Card>
              <h3>Overtime</h3>
              <div className="stack" style={{ marginTop: 12 }}>
                <div className="form-3">{num('overtime_minimum_minutes', 'Minimum overtime (minutes)', 'Extra time below this is ignored.')}</div>
                <Toggle label="Count the threshold itself" hint="When on, overtime counts from the first minute once the minimum is reached; when off, only the time above the minimum counts." checked={!!f.overtime_include_threshold} onChange={set('overtime_include_threshold')} />
              </div>
            </Card>
            <Card>
              <h3>Automatic absent</h3>
              <div className="stack" style={{ marginTop: 12 }}>
                <Toggle label="Mark absent automatically" hint="Needed for the background job and for “Mark absent” on the Attendance page. A background worker checks every 5 minutes; it must be running on the server." checked={!!f.auto_mark_absent} onChange={set('auto_mark_absent')} />
                <div className="form-3">{num('absent_after_minutes', 'Absent after (minutes)', 'After shift start with no punch.')}</div>
              </div>
            </Card>
            <Card>
              <h3>Punch reminders</h3>
              <div className="stack-sm" style={{ marginTop: 12 }}>
                <Toggle label="Remind employees to punch in / out" checked={!!f.punch_reminders_enabled} onChange={set('punch_reminders_enabled')}
                  hint="30 minutes after shift start / end, only for people with a shift that day."
                  info="Sent as a notification on the employee app: 'Did you forget to punch in?' at 30 minutes after the shift starts, and a punch-out reminder 30 minutes after it ends. Not sent on holidays, weekly offs, leave or for people without a shift." />
              </div>
            </Card>
            <Card>
              <h3>Breaks</h3>
              <div className="stack-sm" style={{ marginTop: 12 }}>
                <Toggle label="Deduct unpaid breaks" hint="Unpaid break minutes (set on each shift) while the employee was checked in are taken off worked time. Paid breaks are never deducted." checked={!!f.deduct_unpaid_breaks} onChange={set('deduct_unpaid_breaks')} />
                <div className="muted small">Breaks are set per shift on the <Link to="/shifts" className="link">Shifts</Link> page.</div>
              </div>
            </Card>
            <Card>
              <h3>Comp-off</h3>
              <div className="stack" style={{ marginTop: 12 }}>
                <Toggle label="Allow comp-off" disabled={!f.comp_off_enabled && !!q.data?.payroll_off_day_options?.weekly_off_work_adjustment_enabled}
                  hint={!f.comp_off_enabled && q.data?.payroll_off_day_options?.weekly_off_work_adjustment_enabled ? "Turn off 'Offset absent days' in Payroll settings first." : 'Employees who work on a weekly off or holiday can ask for a day off in return. Can be on together with extra pay for off-day work (Payroll settings).'}
                  info="Comp-off gives a day off. Extra pay gives money. Both can be on: a day taken as comp-off is not also paid. Only the payroll option 'Offset absent days' cannot be combined with comp-off." checked={!!f.comp_off_enabled} onChange={set('comp_off_enabled')} />
                {f.comp_off_enabled && <div className="form-3">
                  {num('comp_off_expiry_days', 'Use within (days)', 'Unused comp-off days expire after this.')}
                  {num('comp_off_request_window_days', 'Request within (days)', 'How long after the worked day an employee can ask.')}
                </div>}
                {errs.comp_off_enabled && <Banner kind="error">{errs.comp_off_enabled}</Banner>}
              </div>
            </Card>
            <Card>
              <h3>Optional holidays</h3>
              <div className="form-3" style={{ marginTop: 12 }}>
                {num('max_optional_holidays_per_year', 'Optional holidays per employee per year', 'An optional holiday is a working day until the employee’s request is approved.')}
              </div>
            </Card>
            <Card>
              <h3>Shift swaps</h3>
              <div className="stack-sm">
                <Toggle label="Allow shift swap" info="Lets employees ask a colleague to swap shifts for a day from the mobile app." checked={!!f.shift_swap_enabled} onChange={set('shift_swap_enabled')} />
                <Toggle label="Swaps need approval" info="On: after the colleague accepts, a manager must also approve the swap. Off: it applies as soon as the colleague accepts." checked={!!f.shift_swap_requires_approval} onChange={set('shift_swap_requires_approval')} />
                <SelectField label="Who can swap with whom" info="Limits who an employee can pick for a swap, for example only people in the same branch and department." value={String(f.shift_swap_peer_scope)} onChange={set('shift_swap_peer_scope')}
                  error={errs.shift_swap_peer_scope} allowEmpty={false} options={[
                    { value: 'BRANCH_DEPARTMENT', label: 'Same branch + department' },
                    { value: 'BRANCH', label: 'Same branch' },
                    { value: 'DEPARTMENT', label: 'Same department' },
                    { value: 'ORGANIZATION', label: 'Anyone in the organization' },
                  ]} />
              </div>
            </Card>
            <SaveBar dirty={saved.dirty} busy={busy} onSave={() => void save()} onDiscard={() => { setF(saved.original); setErrs({}); }} savedAt={q.data?.updated_at} />
          </div>
        )}
      </Async>
    </div>
  );
}
