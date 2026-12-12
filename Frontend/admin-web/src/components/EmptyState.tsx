import type { ReactNode } from 'react';
import { Inbox, TriangleAlert, RefreshCw } from 'lucide-react';

export function EmptyState({ title = 'Nothing here yet', hint, action, icon }: {
  title?: string; hint?: string; action?: { label: string; onClick: () => void }; icon?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="icon">{icon ?? <Inbox size={26} />}</div>
      <h3>{title}</h3>
      {hint && <p>{hint}</p>}
      {action && <button className="btn btn-primary" style={{ marginTop: 8 }} onClick={action.onClick}>{action.label}</button>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="empty" role="alert">
      <div className="icon" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}><TriangleAlert size={26} /></div>
      <h3>Could not load</h3>
      <p>{message}</p>
      {onRetry && <button className="btn" style={{ marginTop: 8 }} onClick={onRetry}><RefreshCw size={16} /> Retry</button>}
    </div>
  );
}

export function Skeleton({ lines = 5 }: { lines?: number }) {
  return (
    <div className="skeleton-block" aria-busy="true" aria-label="Loading">
      <div className="skeleton" style={{ width: '38%', height: 18 }} />
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="skeleton" style={{ width: `${95 - ((i * 13) % 35)}%` }} />
      ))}
    </div>
  );
}

/** loading / error / content in one place */
export function Async({ loading, error, hasData, onRetry, children, skeleton }: {
  loading: boolean; error: string | null; hasData: boolean; onRetry?: () => void; children: ReactNode; skeleton?: ReactNode;
}) {
  if (loading && !hasData) return <div className="card">{skeleton ?? <Skeleton />}</div>;
  if (error && !hasData) return <div className="card"><ErrorState message={error} onRetry={onRetry} /></div>;
  return <>{children}</>;
}
