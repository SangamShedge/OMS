import { useEffect, useState } from 'react';
import { Clock, Coffee, LogIn, LogOut, Sunrise } from 'lucide-react';
import { ToneBadge } from '../../../components/Badge';
import type { MyToday } from '../../../models/dashboard';
import { nice } from './charts';

/** "09:42" -> Date today at that time (the server sends plain HH:MM in the organization's time). */
function atToday(hhmm: string, plusDay = false): Date {
  const [h, m] = hhmm.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); if (plusDay) d.setDate(d.getDate() + 1); return d;
}
const pad = (n: number) => String(n).padStart(2, '0');
const clock = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`; };
const words = (ms: number) => { const m = Math.max(0, Math.round(ms / 60000)); const h = Math.floor(m / 60); return h ? `${h}h ${m % 60}m` : `${m} min`; };
const hoursText = (h: number) => `${Math.floor(h)}h ${Math.round((h % 1) * 60)}m`;

/**
 * The hero card: today's shift and a LIVE worked-time counter.
 *  - punched in, not out : counter runs from the punch-in time (browser clock), with a bar against the shift length
 *  - not punched yet     : "starts in …" before the shift, "started … ago" after it
 *  - punched out         : the server's worked hours (breaks already taken off)
 * The counter is an estimate from the punch-in time; the official figure is the server's worked_hours after check-out.
 */
export function TodayCard({ t, name }: { t: MyToday; name: string }) {
  const [now, setNow] = useState(() => Date.now());
  const running = !!t.check_in && !t.check_out;
  useEffect(() => { if (!running && t.check_in) return; const id = setInterval(() => setNow(Date.now()), running ? 1000 : 30000); return () => clearInterval(id); }, [running, t.check_in]);

  const start = t.shift ? atToday(t.shift.start) : null;
  let end = t.shift ? atToday(t.shift.end) : null;
  if (start && end && end <= start) end = atToday(t.shift!.end, true); // night shift
  const shiftMs = start && end ? end.getTime() - start.getTime() : 0;
  const off = t.day_type === 'HOLIDAY' || t.day_type === 'WEEKLY_OFF';
  const elapsed = running ? now - atToday(t.check_in!).getTime() : 0;
  const pct = shiftMs ? Math.min(100, Math.round((elapsed / shiftMs) * 100)) : 0;
  const over = running && end ? now - end.getTime() : 0;
  const hello = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening';

  let main: React.ReactNode; let sub: React.ReactNode; let icon = <Clock size={18} />;
  if (t.check_out) { icon = <LogOut size={18} />; main = hoursText(t.worked_hours); sub = <>Worked today · out at {t.check_out}</>; }
  else if (running) { icon = <LogIn size={18} />; main = clock(elapsed); sub = over > 0 ? <>Shift is over. Extra time <b>{words(over)}</b></> : end ? <>{words(end.getTime() - now)} left in your shift</> : <>Since you punched in</>; }
  else if (off) { icon = <Coffee size={18} />; main = t.day_type === 'HOLIDAY' ? 'Holiday' : 'Weekly off'; sub = 'Enjoy your day. No punch needed.'; }
  else if (start && now < start.getTime()) { icon = <Sunrise size={18} />; main = `Starts in ${words(start.getTime() - now)}`; sub = 'You have not punched in yet.'; }
  else if (start) { main = 'Not punched in'; sub = <>Your shift started {words(now - start.getTime())} ago.</>; }
  else { main = 'No shift today'; sub = 'You are not on a shift today.'; }

  return (
    <div className={`today-card ${running ? 'running' : ''}`}>
      <div className="today-top">
        <div><div className="today-hello">{hello}{name ? `, ${name}` : ''}</div>
          <div className="today-shift">{t.shift ? <><b>{t.shift.name}</b> · {t.shift.start} – {t.shift.end}</> : 'No shift assigned'}</div></div>
        <div className="today-badges">
          {t.remote && <ToneBadge tone="info">Remote</ToneBadge>}
          {t.late_minutes > 0 && <ToneBadge tone="pending">Late {t.late_minutes} min</ToneBadge>}
          {(t.overtime_minutes ?? 0) > 0 && <ToneBadge tone="info">Overtime {t.overtime_minutes} min</ToneBadge>}
          <ToneBadge tone={t.check_out ? 'good' : running ? 'info' : 'neutral'}>{t.check_in ? nice(t.status) : 'Not punched'}</ToneBadge>
        </div>
      </div>
      <div className="today-main"><span className="today-ico">{icon}</span><span className={`today-time ${running ? 'live' : ''}`}>{main}</span></div>
      <div className="today-sub">{sub}</div>
      {(running || t.check_out) && shiftMs > 0 && (
        <div className="today-bar" aria-hidden><span style={{ width: `${t.check_out ? Math.min(100, Math.round((t.worked_hours * 3600000 / shiftMs) * 100)) : pct}%` }} /></div>
      )}
      <div className="today-foot">
        <div><span>Punch in</span><b>{t.check_in ?? '—'}</b></div>
        <div><span>Punch out</span><b>{t.check_out ?? '—'}</b></div>
        <div><span>Shift ends</span><b>{t.shift?.end ?? '—'}</b></div>
      </div>
    </div>
  );
}
