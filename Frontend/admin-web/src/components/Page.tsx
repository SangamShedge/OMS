import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSettingsHub } from '../core/useSettingsHub';
import { PAGE_INFO } from '../config/pageInfo';
import { InfoTip } from './InfoTip';
import { HUB_PATHS } from '../config/settingsHub';
import { MENU } from '../config/menu';
import { ReportShortcut } from './ReportLink';
import { ArrowLeft, ChevronLeft, Info, AlertTriangle, CircleAlert, CircleCheck, Maximize2, Minimize2 } from 'lucide-react';

const CardExpandContext = createContext<(() => () => void) | null>(null);

/** Registers a data table inside the nearest flush <Card> so it gets an automatic Maximize / Minimize toggle. */
export function useRegisterCardTable() {
  const register = useContext(CardExpandContext);
  useEffect(() => register?.(), [register]);
}

export function Card({ children, className = '', hover = false, flush = false }: {
  children: ReactNode; className?: string; hover?: boolean; flush?: boolean;
}) {
  const [tableCount, setTableCount] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [title, setTitle] = useState('');
  const { pathname } = useLocation();
  const cardRef = useRef<HTMLDivElement>(null);

  const registerTable = useCallback(() => {
    setTableCount((c) => c + 1);
    return () => setTableCount((c) => Math.max(0, c - 1));
  }, []);

  const openExpanded = useCallback(() => {
    const heading = document.querySelector('.page-header h1');
    const text = heading?.childNodes[0]?.textContent?.trim() || heading?.textContent?.trim() || 'Table view';
    setTitle(text);
    setExpanded(true);
  }, []);

  // Collapse automatically when navigating away so body scroll is never left locked.
  useEffect(() => { setExpanded(false); }, [pathname]);

  useEffect(() => {
    if (!expanded) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Let open modals, command palette, or image viewer consume Esc first.
      if (document.querySelector('.overlay, .cp-back, .iv-overlay')) return;
      setExpanded(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [expanded]);

  const canExpand = flush && tableCount > 0;
  const body = (
    <div
      ref={cardRef}
      className={`card ${hover ? 'hover' : ''} ${flush ? 'flush' : ''} ${expanded ? 'maximized' : ''} ${canExpand ? 'has-fs-bar' : ''} ${className}`}
      role={expanded ? 'dialog' : undefined}
      aria-modal={expanded ? true : undefined}
      aria-label={expanded ? (title || 'Expanded table view') : undefined}
    >
      {canExpand && (
        <div className="card-fs-bar">
          {expanded && <span className="card-fs-title">{title}</span>}
          <div className="card-fs-actions">
            {expanded && <span className="card-fs-hint"><kbd>Esc</kbd> to exit</span>}
            <button
              type="button"
              className={`card-fs-btn ${expanded ? 'is-exit' : ''}`}
              onClick={() => (expanded ? setExpanded(false) : openExpanded())}
              aria-label={expanded ? 'Minimize table view' : 'Maximize table view'}
              title={expanded ? 'Minimize (Esc)' : 'Expand full view'}
            >
              {expanded ? <Minimize2 size={14} aria-hidden="true" /> : <Maximize2 size={13} aria-hidden="true" />}
              <span>{expanded ? 'Minimize' : 'Full view'}</span>
            </button>
          </div>
        </div>
      )}
      {children}
    </div>
  );

  return flush ? (
    <CardExpandContext.Provider value={registerTable}>{body}</CardExpandContext.Provider>
  ) : body;
}

export function PageHeader({ title, subtitle, actions, info, icon }: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** what the page is for; defaults to config/pageInfo.ts */
  info?: ReactNode;
  /** optional icon override; defaults to the matching MENU item icon */
  icon?: ReactNode;
}) {
  // Pages that live in the settings hub get a small way back to it.
  const { pathname } = useLocation();
  const hasHub = useSettingsHub().hasAdmin;
  const hit = MENU.flatMap((g) => g.items)
    .filter((i) => pathname === i.path || pathname.startsWith(i.path + '/'))
    .sort((a, b) => b.path.length - a.path.length)[0];
  const Icon = hit?.icon;
  const tile = icon ?? (Icon ? <Icon size={20} aria-hidden="true" /> : null);
  return (
    <div className="page-header">
      <div className="page-head-main">
        {tile && <span className="page-icon" aria-hidden="true">{tile}</span>}
        <div className="page-head-copy">
          {HUB_PATHS.has(pathname) && hasHub && <Link to="/settings" className="page-crumb"><ChevronLeft size={14} aria-hidden="true" />All settings</Link>}
          <h1>{title}{(info ?? PAGE_INFO[pathname]) && <InfoTip label={`About ${title}`}>{info ?? PAGE_INFO[pathname]}</InfoTip>}</h1>
          {subtitle && <div className="sub">{subtitle}</div>}
        </div>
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
