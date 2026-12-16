import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronLeft, ChevronRight, MoreVertical } from 'lucide-react';
import { DEFAULT_PAGE_SIZE } from '../config/appConfig';
import { EmptyState } from './EmptyState';

export interface Column<T> {
  header: string;
  render: (row: T) => ReactNode;
  className?: string;
  hideOnMobile?: boolean;
}

export interface RowAction<T> {
  label: string;
  icon?: ReactNode;
  onClick: (row: T) => void;
  danger?: boolean;
  hidden?: (row: T) => boolean;
  /** shown as an icon button next to the menu (use for the one common action, e.g. Edit) */
  inline?: boolean;
}

/** Three-dot menu. Positioned with `fixed` so a scrolling table never clips it. */
export function RowMenu({ items, label }: { items: { label: string; icon?: ReactNode; danger?: boolean; run: () => void }[]; /** text button instead of the three dots */ label?: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean }>({ top: 0, left: 0, up: false });
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open || !btn.current) return;
    const r = btn.current.getBoundingClientRect();
    const h = items.length * 38 + 14;
    const up = r.bottom + h > window.innerHeight && r.top > h;
    setPos({ left: Math.max(8, Math.min(r.right - 200, window.innerWidth - 208)), top: up ? r.top - 4 : r.bottom + 4, up });
  }, [open, items.length]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const down = (e: MouseEvent) => { const t = e.target as Node; if (!btn.current?.contains(t) && !panel.current?.contains(t)) close(); };
    document.addEventListener('mousedown', down);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', down);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  if (items.length === 0) return <span style={{ display: 'inline-block', width: 34 }} />;
  return (
    <span className="menu-anchor" onClick={(e) => e.stopPropagation()}>
      {label
        ? <button ref={btn} className="btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{label} <ChevronDown size={15} /></button>
        : <button ref={btn} className="icon-btn" aria-label="More actions" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <MoreVertical size={18} />
      </button>}
      {open && createPortal(
        <div className="menu" role="menu" ref={panel}
          style={{ position: 'fixed', right: 'auto', width: 200, left: pos.left, top: pos.top, transform: pos.up ? 'translateY(-100%)' : undefined }}>
          {items.map((it) => (
            <button key={it.label} role="menuitem" className={it.danger ? 'danger' : ''}
              onClick={() => { setOpen(false); it.run(); }}>
              {it.icon}{it.label}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </span>
  );
}

/**
 * THE list pattern: sticky header, optional row click, one actions column
 * (inline icon for the common action + three-dot menu for the rest), client-side paging.
 */
export function DataTable<T>({
  rows, columns, rowKey, onRowClick, actions = [], pageSize = DEFAULT_PAGE_SIZE,
  emptyTitle = 'Nothing here yet', emptyHint, emptyAction,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string | number;
  onRowClick?: (row: T) => void;
  actions?: RowAction<T>[];
  pageSize?: number;
  emptyTitle?: string;
  emptyHint?: string;
  emptyAction?: { label: string; onClick: () => void };
}) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  useEffect(() => { if (page > pages - 1) setPage(pages - 1); }, [page, pages]);

  if (rows.length === 0) return <EmptyState title={emptyTitle} hint={emptyHint} action={emptyAction} />;

  const start = page * pageSize;
  const slice = rows.slice(start, start + pageSize);
  const hasActions = actions.length > 0;

  return (
    <>
      <div className="table-wrap">
        <table className="table dt">
          <thead>
            <tr>
              {columns.map((c) => <th key={c.header} className={c.hideOnMobile ? 'hide-mobile' : ''}>{c.header}</th>)}
              {hasActions && <th aria-label="Actions" />}
            </tr>
          </thead>
          <tbody>
            {slice.map((row) => {
              const visible = actions.filter((a) => !a.hidden?.(row));
              return (
                <tr key={rowKey(row)} className={onRowClick ? 'clickable' : ''}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}>
                  {columns.map((c) => (
                    <td key={c.header} data-label={c.header} className={`${c.className ?? ''} ${c.hideOnMobile ? 'hide-mobile' : ''}`}>{c.render(row)}</td>
                  ))}
                  {hasActions && (
                    <td className="actions-cell" onClick={(e) => e.stopPropagation()}>
                      {visible.filter((a) => a.inline).map((a) => (
                        <button key={a.label} className={`icon-btn ${a.danger ? 'danger' : ''}`} title={a.label} aria-label={a.label} onClick={() => a.onClick(row)}>
                          {a.icon}
                        </button>
                      ))}
                      <RowMenu items={visible.filter((a) => !a.inline).map((a) => ({ label: a.label, icon: a.icon, danger: a.danger, run: () => a.onClick(row) }))} />
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rows.length > pageSize && (
        <div className="table-foot">
          <span className="small">{start + 1}–{Math.min(rows.length, start + pageSize)} of {rows.length}</span>
          <button className="icon-btn" aria-label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft size={18} /></button>
          <button className="icon-btn" aria-label="Next page" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}><ChevronRight size={18} /></button>
        </div>
      )}
    </>
  );
}
