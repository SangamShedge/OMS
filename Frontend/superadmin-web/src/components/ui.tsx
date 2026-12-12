/** Small shared building blocks. */
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Inbox, Loader2, Upload, X } from 'lucide-react';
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
  return (
    <>
      {back}
      <div className="page-head">
        <div>
          <h1>{icon && <span className="icon-tile">{icon}</span>}{title}</h1>
          {sub && <p>{sub}</p>}
        </div>
        {actions && <div className="actions">{actions}</div>}
      </div>
    </>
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

export function Confirm({ open, onClose, onConfirm, title, text, confirmLabel = 'Confirm', danger = true, icon, busy }: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string; text?: ReactNode; confirmLabel?: string; danger?: boolean; icon?: ReactNode; busy?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} icon={icon} tone={danger ? 'red' : 'blue'}
      footer={<>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className={`btn ${danger ? 'danger' : 'primary'}`} disabled={busy} onClick={onConfirm}>{busy && <Spinner />}{confirmLabel}</button>
      </>}>
      {text && <div className="muted">{text}</div>}
    </Modal>
  );
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: string; icon?: ReactNode; count?: number }[] }) {
  return (
    <div className="tabs">
      {items.map((t) => (
        <button key={t.id} className={`tab ${value === t.id ? 'on' : ''}`} onClick={() => onChange(t.id)}>
          {t.icon}{t.label}{t.count != null && <span className="badge t-grey">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Seg<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: string }[] }) {
  return (
    <div className="seg">
      {items.map((t) => <button key={t.id} className={value === t.id ? 'on' : ''} onClick={() => onChange(t.id)}>{t.label}</button>)}
    </div>
  );
}

/** Pick one image; shows a preview next to the current one. */
export function PhotoPick({ current, name, file, onFile, square }: { current?: string | null; name?: string; file: File | null; onFile: (f: File | null) => void; square?: boolean }) {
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
      <Avatar name={name} src={preview ?? current} size="lg" square={square} />
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
      <button type="button" className="btn sm" onClick={() => ref.current?.click()}><Upload />Upload</button>
      {file && <button type="button" className="btn sm ghost" onClick={() => onFile(null)}>Remove</button>}
    </div>
  );
}

/** Simple client-side pager over an array. */
export function usePaged<T>(rows: T[], size = 20) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  useEffect(() => { if (page > pages) setPage(1); }, [page, pages]);
  return { page, setPage, pages, slice: rows.slice((page - 1) * size, page * size), total: rows.length, size };
}

export function Pager({ page, pages, total, size, setPage }: { page: number; pages: number; total: number; size: number; setPage: (n: number) => void }) {
  if (total <= size) return null;
  const from = (page - 1) * size + 1;
  const to = Math.min(total, page * size);
  return (
    <div className="pager">
      <span>{from}–{to} of {total}</span>
      <div className="btns">
        <button className="btn sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <button className="btn sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}
