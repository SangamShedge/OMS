import { useEffect, useState } from 'react';
import { Avatar } from './Avatar';

/** Profile photo with an animated ring that fills to show how complete the profile is. */
export function ProfileRing({ name, src, percent, size = 96 }: { name: string; src?: string | null; percent: number; size?: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = window.setTimeout(() => setShown(percent), 120); return () => window.clearTimeout(t); }, [percent]);
  const stroke = 5;
  const r = size / 2 - stroke / 2;
  const c = 2 * Math.PI * r;
  const tone = percent >= 80 ? 'var(--success)' : percent >= 50 ? 'var(--accent)' : 'var(--warn)';
  return (
    <div className="profile-ring" style={{ width: size, height: size }} title={`Profile ${percent}% complete`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={tone} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - shown / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      <div className="profile-ring-photo"><Avatar name={name} src={src ?? undefined} size={size - 16} zoom /></div>
      <span className="profile-ring-pct" style={{ color: tone }} aria-label={`Profile ${percent}% complete`}>{percent}%</span>
    </div>
  );
}
