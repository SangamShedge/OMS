export type Tone = 'good' | 'pending' | 'bad' | 'info' | 'neutral';

const MAP: Record<string, Tone> = {
  ACTIVE: 'good', APPROVED: 'good', PRESENT: 'good', PAID: 'good', FINALIZED: 'good', JOINED: 'good',
  PENDING: 'pending', AWAITING_APPROVAL: 'pending', ON_LEAVE: 'pending', DRAFT: 'pending', GENERATED: 'pending', LATE: 'pending',
  REJECTED: 'bad', TERMINATED: 'bad', ABSENT: 'bad', ERROR: 'bad', RESIGNED: 'bad',
  HALF_DAY: 'pending', INCOMPLETE: 'pending', PENDING_REVIEW: 'pending', WEEKLY_OFF: 'info', HOLIDAY: 'info', APPLIED: 'good', VERIFIED: 'good', FAILED: 'bad', MANUAL: 'info', CANCELLED: 'neutral',
  INFO: 'info', OPEN: 'info', UNPAID: 'bad', SHORTLISTED: 'info', SELECTED: 'good', WITHDRAWN: 'neutral', SENT: 'info', DECLINED: 'bad', REVOKED: 'neutral', SUPERSEDED: 'neutral', WAIVED: 'info', DONE: 'good', COMPLETED: 'good', ONBOARDING: 'info', VERIFICATION: 'info', APPLICANT: 'neutral', CLOSED: 'neutral', PASSED: 'good', ON_HOLD: 'pending', NO_SHOW: 'bad', SCHEDULED: 'info', PARTIALLY_PAID: 'pending', SKIPPED: 'neutral',
};

const pretty = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

/** One colour mapping for every status in the app. */
export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <span className={`badge ${MAP[status.toUpperCase()] ?? 'neutral'}`}>{label ?? pretty(status)}</span>;
}

export function ActiveBadge({ active }: { active: boolean }) {
  return <StatusBadge status={active ? 'ACTIVE' : 'INACTIVE'} />;
}

export function ToneBadge({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
