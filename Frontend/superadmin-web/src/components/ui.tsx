/** Small shared building blocks. */
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, CircleHelp, Info, Inbox, Loader2, RotateCcw, Trash2, TriangleAlert, Upload, X } from 'lucide-react';
import { helpFor } from '../layout/help';
import { initials, mediaUrl } from '../core/format';

export type Tone = 'blue' | 'green' | 'amber' | 'red' | 'violet' | 'cyan' | 'grey';

export function Badge({ tone = 'grey', children, icon }: { tone?: Tone; children: ReactNode; icon?: ReactNode }) {
  return <span className={`badge t-${tone}`}>{icon}{children}</span>;
}

export function Avatar({ name, src, size = '', square = false }: { name?: string | null; src?: string | null; size?: '' | 'lg' | 'xl'; square?: boolean }) {
  const url = mediaUrl(src);
  const [broken, setBroken] = useState(false);
  return (
    <span className={`avatar ${size} ${square ? 'sq' : ''}`}>
      {url && !broken ? <img src={url} alt="" onError={() => setBroken(true)} /> : initials(name)}
    </span>
  );
}

export function PageHead({ icon, title, sub, actions, back }: { icon?: ReactNode; title: ReactNode; sub?: ReactNode; actions?: ReactNode; back?: ReactNode }) {
  const help = helpFor(useLocation().pathname);
  const [open, setOpen] = useState(false);
  return (
    <>
      {back}
      <div className="page-head">
        <div className="page-title">
          <h1>{icon && <span className="icon-tile">{icon}</span>}<span>{title}</span>
            {help && <button type="button" className="help-btn" onClick={() => setOpen(true)} aria-label="How it works" title="How it works"><CircleHelp /><span>How it works</span></button>}
          </h1>
          {sub && <p>{sub}</p>}
        </div>
        {actions && <div className="actions">{actions}</div>}
      </div>
      {help && (
        <Modal open={open} onClose={() => setOpen(false)} title={`How ${help.title} Works`} icon={<CircleHelp />}
          footer={<button className="btn primary" onClick={() => setOpen(false)}>Got It</button>}>
          <ol className="help-list">{help.points.map((p) => <li key={p}>{p}</li>)}</ol>
        </Modal>
      )}
    </>
  );
}

/** Small "i" icon with a short explanation on hover, focus or tap. */
export function InfoTip({ children, side = 'top' }: { children: ReactNode; side?: 'top' | 'bottom' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('touchstart', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('touchstart', close); };
  }, [open]);
  return (
    <span className={`info-tip ${open ? 'open' : ''} ${side}`} ref={ref}
      onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" aria-label="More info" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}><Info /></button>
      {open && <span className="tip" role="tooltip">{children}</span>}
    </span>
  );
}

export function Card({ title, icon, actions, children, body = true, className = '', foot }: {
  title?: ReactNode; icon?: ReactNode; actions?: ReactNode; children: ReactNode; body?: boolean; className?: string; foot?: ReactNode;
}) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <div className="card-head">
          <h3>{icon}{title}</h3>
          {actions && <div className="row gap-s">{actions}</div>}
        </div>
      )}
      {body ? <div className="card-body">{children}</div> : children}
      {foot && <div className="card-foot">{foot}</div>}
    </section>
  );
}

export function Stat({ icon, tone, value, label, href }: { icon: ReactNode; tone: Tone; value: ReactNode; label: string; href?: string }) {
  const inner = (
    <>
      <span className={`ic t-${tone}`}>{icon}</span>
      <div><div className="v">{value}</div><div className="l">{label}</div></div>
    </>
  );
  return href ? <Link className="card stat" to={href}>{inner}</Link> : <div className="card stat">{inner}</div>;
}

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="ic">{icon ?? <Inbox />}</div>
      <b>{title}</b>
      {text && <div>{text}</div>}
      {action && <div className="mt-s">{action}</div>}
    </div>
  );
}

export function Loading({ text = 'Loading' }: { text?: string }) {
  return <div className="loading"><Loader2 className="spin" size={18} /> {text}</div>;
}

export function Spinner() { return <Loader2 className="spin" size={16} />; }

export function Field({ label, error, hint, required, children, full, className = '' }: {
  label: ReactNode; error?: string; hint?: ReactNode; required?: boolean; children: ReactNode; full?: boolean; className?: string;
}) {
  return (
    <div className={`field ${full ? 'full' : ''} ${className}`}>
      <label>{label}{required && <span className="req">*</span>}</label>
      {children}
      {error ? <span className="error">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; disabled?: boolean }) {
  return (
    <label className="check">
      <span className="switch">
        <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <i />
      </span>
      {label}
    </label>
  );
}

export function Modal({ open, onClose, title, icon, tone = 'blue', children, footer, wide }: {
  open: boolean; onClose: () => void; title: ReactNode; icon?: ReactNode; tone?: Tone; children: ReactNode; footer?: ReactNode; wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true">
        <div className="modal-head">
          {icon && <span className={`ic t-${tone}`}>{icon}</span>}
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Confirm({ open, onClose, onConfirm, title, text, confirmLabel = 'Confirm', danger = true, icon, busy, permanent, reversible }: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string; text?: ReactNode; confirmLabel?: string; danger?: boolean; icon?: ReactNode; busy?: boolean;
  /** shows "This cannot be undone." */ permanent?: boolean; /** shows "You can undo this later." */ reversible?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} icon={icon} tone={danger ? 'red' : 'blue'}
      footer={<>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className={`btn ${danger ? 'danger' : 'primary'}`} disabled={busy} onClick={onConfirm}>{busy && <Spinner />}{confirmLabel}</button>
      </>}>
      {text && <div className="confirm-text">{text}</div>}
      {permanent && <div className="alert bad mt-s"><TriangleAlert />This cannot be undone.</div>}
      {reversible && <div className="alert ok mt-s"><RotateCcw />You can undo this later.</div>}
    </Modal>
  );
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: string; icon?: ReactNode; count?: number }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState('');
  const measure = () => {
    const el = ref.current; if (!el) return;
    const l = el.scrollLeft > 2; const r = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setFade(`${l ? ' fade-l' : ''}${r ? ' fade-r' : ''}`);
  };
  useEffect(() => {
    measure();
    const el = ref.current; if (!el) return;
    const on = el.querySelector<HTMLElement>('.tab.on');
    if (on && el.scrollWidth > el.clientWidth) el.scrollLeft = Math.max(0, on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2);
    measure();
    const ro = new ResizeObserver(measure); ro.observe(el);
    return () => ro.disconnect();
  }, [value, items.length]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`tabs${fade}`} ref={ref} onScroll={measure}>
      {items.map((t) => (
        <button key={t.id} type="button" className={`tab ${value === t.id ? 'on' : ''}`} onClick={() => onChange(t.id)}>
          {t.icon}{t.label}{t.count != null && <span className="badge t-grey">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Seg<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: string }[] }) {
  return (
    <div className="seg">
      {items.map((t) => <button type="button" key={t.id} className={value === t.id ? 'on' : ''} onClick={() => onChange(t.id)}>{t.label}</button>)}
    </div>
  );
}

/** Pick one image; shows a preview next to the current one. */
export function PhotoPick({ current, name, file, onFile, square, removed, onRemovedChange }: {
  current?: string | null; name?: string; file: File | null; onFile: (f: File | null) => void; square?: boolean;
  /** batch 61b: "Remove picture" for the saved photo (sent as remove_profile_photo on save) */ removed?: boolean; onRemovedChange?: (v: boolean) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <div className="photo-pick">
      <Avatar name={name} src={preview ?? (removed ? null : current)} size="lg" square={square} />
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => { onFile(e.target.files?.[0] ?? null); onRemovedChange?.(false); e.target.value = ''; }} />
      <button type="button" className="btn sm" onClick={() => ref.current?.click()}><Upload />{current || file ? 'Change' : 'Upload'}</button>
      {file && <button type="button" className="btn sm ghost" onClick={() => onFile(null)}>Cancel</button>}
      {!file && current && onRemovedChange && (removed
        ? <><span className="cell-sub">Picture will be removed on save.</span><button type="button" className="btn sm ghost" onClick={() => onRemovedChange(false)}>Undo</button></>
        : <button type="button" className="btn sm ghost danger-text" onClick={() => onRemovedChange(true)}><Trash2 />Remove Picture</button>)}
    </div>
  );
}

/** Client-side paging over an array, with a rows-per-page choice. */
export function usePaged<T>(rows: T[], initialSize = 20) {
  const [page, setPage] = useState(1);
  const [size, setSizeState] = useState(initialSize);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  useEffect(() => { if (page > pages) setPage(pages); }, [page, pages]);
  const setSize = (n: number) => { setSizeState(n); setPage(1); };
  return { page, setPage, pages, slice: rows.slice((page - 1) * size, page * size), total: rows.length, size, setSize };
}

/** Page numbers with gaps: 1 … 4 5 6 … 100 */
function pageList(page: number, pages: number): (number | '…')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const set = new Set([1, pages, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((n) => set.add(n));
  if (page >= pages - 2) [pages - 3, pages - 2, pages - 1].forEach((n) => set.add(n));
  const nums = [...set].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const out: (number | '…')[] = [];
  nums.forEach((n, i) => { if (i && n - nums[i - 1] > 1) out.push('…'); out.push(n); });
  return out;
}

/**
 * Full pagination bar: "Showing 41–60 of 1,234", rows per page, First / Previous / numbers / Next / Last and a
 * "Go to page" box. When the total is unknown (server lists without a count), pass hasNext instead of pages.
 */
export function Pagination({ page, pages, total, size, onPage, onSize, sizes = [20, 50, 100], hasNext, noun = 'rows' }: {
  page: number; pages?: number; total?: number; size: number; onPage: (n: number) => void; onSize?: (n: number) => void;
  sizes?: number[]; hasNext?: boolean; noun?: string;
}) {
  const [jump, setJump] = useState('');
  const known = pages != null;
  const last = known ? Math.max(1, pages!) : undefined;
  const canNext = known ? page < last! : !!hasNext;
  if (known && last === 1 && (total ?? 0) <= Math.min(size, ...sizes)) return null;
  if (!known && page === 1 && !hasNext) return null;
  const go = (n: number) => { const t = Math.max(1, last ? Math.min(last, n) : n); if (t !== page) onPage(t); };
  const from = (page - 1) * size + 1;
  const to = total != null ? Math.min(total, page * size) : page * size;
  const sizeOpts = Array.from(new Set([...sizes, size])).sort((a, b) => a - b);
  return (
    <div className="pager">
      <div className="pager-info">
        <span>{total != null ? <>Showing <b>{from.toLocaleString('en-IN')}–{to.toLocaleString('en-IN')}</b> of <b>{total.toLocaleString('en-IN')}</b> {noun}</> : <>Page <b>{page}</b></>}</span>
        {onSize && (
          <label className="pager-size">Rows
            <select className="select sm" value={size} onChange={(e) => onSize(Number(e.target.value))}>
              {sizeOpts.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        )}
      </div>
      <div className="pager-nav">
        {known && <button className="pg-btn" disabled={page <= 1} onClick={() => go(1)} aria-label="First page" title="First page"><ChevronsLeft /></button>}
        <button className="pg-btn" disabled={page <= 1} onClick={() => go(page - 1)} aria-label="Previous page" title="Previous page"><ChevronLeft /></button>
        {known && <span className="pg-nums">{pageList(page, last!).map((n, i) => n === '…'
          ? <span key={`g${i}`} className="pg-gap">…</span>
          : <button key={n} className={`pg-btn num ${n === page ? 'on' : ''}`} onClick={() => go(n)} aria-current={n === page ? 'page' : undefined}>{n}</button>)}</span>}
        {known && <span className="pg-compact">Page {page} of {last}</span>}
        <button className="pg-btn" disabled={!canNext} onClick={() => go(page + 1)} aria-label="Next page" title="Next page"><ChevronRight /></button>
        {known && <button className="pg-btn" disabled={page >= last!} onClick={() => go(last!)} aria-label="Last page" title="Last page"><ChevronsRight /></button>}
        {known && last! > 7 && (
          <form className="pg-jump" onSubmit={(e) => { e.preventDefault(); const n = Number(jump); if (n) go(n); setJump(''); }}>
            <input className="input sm" type="number" min={1} max={last} placeholder="Page" value={jump} onChange={(e) => setJump(e.target.value)} aria-label="Go to page" />
            <button className="btn sm" disabled={!jump}>Go</button>
          </form>
        )}
      </div>
    </div>
  );
}

/** Pager for usePaged() results. */
export function Pager({ page, pages, total, size, setPage, setSize, noun }: { page: number; pages: number; total: number; size: number; setPage: (n: number) => void; setSize?: (n: number) => void; noun?: string }) {
  return <Pagination page={page} pages={pages} total={total} size={size} onPage={setPage} onSize={setSize} noun={noun} />;
}
