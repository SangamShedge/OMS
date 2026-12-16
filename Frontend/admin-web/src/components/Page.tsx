import { useSettingsHub } from '../core/useSettingsHub';
import { PAGE_INFO } from '../config/pageInfo';
import { InfoTip } from './InfoTip';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { HUB_PATHS } from '../config/settingsHub';
import { ReportShortcut } from './ReportLink';
import { ArrowLeft, ChevronLeft, Info, AlertTriangle, CircleAlert, CircleCheck } from 'lucide-react';

export function Card({ children, className = '', hover = false, flush = false }: {
  children: ReactNode; className?: string; hover?: boolean; flush?: boolean;
}) {
  return <div className={`card ${hover ? 'hover' : ''} ${flush ? 'flush' : ''} ${className}`}>{children}</div>;
}

export function PageHeader({ title, subtitle, actions, info }: { title: string; subtitle?: ReactNode; actions?: ReactNode; /** what the page is for; defaults to config/pageInfo.ts */ info?: ReactNode }) {
  // Pages that live in the settings hub get a small way back to it.
  const { pathname } = useLocation();
  const hasHub = useSettingsHub().hasAdmin;
  return (
    <div className="page-header">
      <div>
        {HUB_PATHS.has(pathname) && hasHub && <Link to="/settings" className="page-crumb"><ChevronLeft size={14} aria-hidden="true" />All settings</Link>}
        <h1>{title}{(info ?? PAGE_INFO[pathname]) && <InfoTip label={`About ${title}`}>{info ?? PAGE_INFO[pathname]}</InfoTip>}</h1>
        {subtitle && <div className="sub">{subtitle}</div>}
      </div>
      <div className="actions">{actions}<ReportShortcut /></div>
    </div>
  );
}

export function Banner({ kind = 'info', children }: { kind?: 'info' | 'warn' | 'error' | 'success'; children: ReactNode }) {
  const Icon = kind === 'warn' ? AlertTriangle : kind === 'error' ? CircleAlert : kind === 'success' ? CircleCheck : Info;
  return (
    <div className={`banner ${kind}`} role={kind === 'error' ? 'alert' : undefined}>
      <Icon size={18} style={{ flex: 'none', marginTop: 2 }} />
      <div>{children}</div>
    </div>
  );
}

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to} className="back-link"><ArrowLeft size={16} /> {children}</Link>;
}

/** Key / value list used on detail pages. */
export function KeyValues({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="kv">
      {rows.map(([k, v]) => (<div key={k} style={{ display: 'contents' }}><dt>{k}</dt><dd>{v}</dd></div>))}
    </dl>
  );
}
