import type { ReactNode } from 'react';
import { ReportShortcut } from './ReportLink';

export type Tone = 'blue' | 'green' | 'teal' | 'violet' | 'amber' | 'rose' | 'slate';

/**
 * Top card of a detail page: a coloured icon tile (or a photo), the title in the display font,
 * a line under it, tags, actions on the right, and an optional strip of key facts along the bottom.
 */
export function DetailHero({ icon, media, tone = 'blue', title, subtitle, tags, actions, facts }: {
  icon?: ReactNode; media?: ReactNode; tone?: Tone; title: ReactNode; subtitle?: ReactNode; tags?: ReactNode; actions?: ReactNode;
  facts?: [string, ReactNode][];
}) {
  const shown = (facts ?? []).filter(Boolean);
  return (
    <div className="card detail-hero">
      <div className={`detail-hero-main tone-${tone}`}>
        {media ?? (icon && <span className="detail-hero-ico">{icon}</span>)}
        <div className="detail-hero-id">
          <h1 className="display">{title}</h1>
          {subtitle && <div className="detail-hero-sub">{subtitle}</div>}
          {tags && <div className="detail-hero-tags">{tags}</div>}
        </div>
        <div className="detail-hero-actions">{actions}<ReportShortcut /></div>
      </div>
      {shown.length > 0 && (
        <div className="detail-facts" style={{ ['--facts' as string]: Math.min(shown.length, 6) }}>
          {shown.map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}
        </div>
      )}
    </div>
  );
}

/** A titled card of label / value pairs laid out as a grid (label above value). */
export function InfoSection({ icon, title, cols = 2, rows, actions, children }: {
  icon?: ReactNode; title: string; cols?: 1 | 2 | 3; rows?: ([string, ReactNode, boolean?] | false | null)[]; actions?: ReactNode; children?: ReactNode;
}) {
  return (
    <div className="card info-section">
      <div className="info-head">
        <h3 className="info-title">{icon && <span className="info-ico">{icon}</span>}{title}</h3>
        {actions && <div className="row-actions">{actions}</div>}
      </div>
      {rows && <dl className={`info-grid cols-${cols}`}>
        {rows.filter((r): r is [string, ReactNode, boolean?] => !!r).map(([k, v, wide]) => <div key={k} className={wide ? 'wide' : ''}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>}
      {children}
    </div>
  );
}

/** A small dashboard tile: coloured icon, label, big value, hint. */
export function Glance({ icon, tone, label, value, hint }: { icon: ReactNode; tone: Tone; label: string; value: ReactNode; hint?: ReactNode }) {
  return <div className={`glance tone-${tone}`}><span className="glance-ico">{icon}</span><div><span className="glance-label">{label}</span><b className="glance-value">{value}</b>{hint && <span className="glance-hint">{hint}</span>}</div></div>;
}

export function GlanceRow({ children }: { children: ReactNode }) {
  return <div className="glance-row">{children}</div>;
}
