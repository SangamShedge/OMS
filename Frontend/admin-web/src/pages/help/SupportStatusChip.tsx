import type { SupportStatus } from '../../models/support';

const TEXT: Record<SupportStatus, string> = {
  OPEN: 'Open', IN_PROGRESS: 'In progress', WAITING_ON_CUSTOMER: 'Waiting for your reply', RESOLVED: 'Resolved', CLOSED: 'Closed',
};
/** Status colours from the backend guide: open grey, in progress blue, waiting amber, resolved green, closed dark grey. */
export function SupportStatusChip({ status, label }: { status: SupportStatus; label?: string }) {
  return <span className={`sp-chip sp-${status.toLowerCase()}`}>{status === 'WAITING_ON_CUSTOMER' ? TEXT[status] : label || TEXT[status]}</span>;
}
