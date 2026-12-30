import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useConfirmOptional } from './ConfirmDialog';

/** Dialog: Esc closes, focus moves inside and returns, click outside closes. */
export function Modal({ open, title, onClose, children, footer, width = 560, closeOnOverlay = true, guard = false }: {
  open: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode;
  width?: number; closeOnOverlay?: boolean;
  /** batch 66: a form pop-up. Once something is typed or changed inside, closing with ×, Esc or a click outside asks
   *  first, so edits are not lost by accident. (The footer's own Cancel still closes straight away.) */
  guard?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  const asking = useRef(false);
  const confirm = useConfirmOptional();
  useEffect(() => { if (open) touched.current = false; }, [open]);
  const last = useRef<HTMLElement | null>(null);
  // Keep the latest onClose in a ref. Pages pass a new function on every render; if it were an effect dependency the
  // effect would re-run on every keystroke and pull the focus back to the first field.
  const requestClose = async () => {
    if (guard && touched.current && confirm) {
      if (asking.current) return;
      asking.current = true;
      const leave = await confirm({ title: 'Discard your changes?', message: 'You changed this form but have not saved it. If you close it now, those changes are lost.', confirmText: 'Discard', danger: true });
      asking.current = false;
      if (!leave) return;
    }
    onClose();
  };
  const closeRef = useRef(requestClose);
  closeRef.current = requestClose;

  useEffect(() => {
    if (!open) return;
    last.current = document.activeElement as HTMLElement | null;
    const t = window.setTimeout(() => {
      const focusTargets = ref.current?.querySelectorAll<HTMLElement>('input:not([disabled]), select, textarea, [data-autofocus]');
      const first = focusTargets && Array.from(focusTargets).find((target) => target.getClientRects().length > 0);
      (first ?? ref.current)?.focus();
    }, 30);
    const onKey = (e: KeyboardEvent) => {
      const dialogs = document.querySelectorAll('.overlay > .modal');
      if (dialogs[dialogs.length - 1] !== ref.current) return;
      if (e.key === 'Escape') { e.stopPropagation(); void closeRef.current(); }
      if (e.key === 'Tab' && ref.current) {
        const f = Array.from(ref.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')).filter((target) => target.getClientRects().length > 0);
        if (f.length === 0) return;
        const a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      last.current?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  // Portal to <body>: inside the page, an ancestor's animation/transform would clip a fixed overlay to the content area
  return createPortal(
    <div className="overlay" onMouseDown={(e) => { if (closeOnOverlay && e.target === e.currentTarget) void requestClose(); }}>
      <div className="modal" style={{ maxWidth: width }} role="dialog" aria-modal="true" aria-label={title} ref={ref} tabIndex={-1}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={() => void requestClose()} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="modal-body" onInput={guard ? () => { touched.current = true; } : undefined} onChange={guard ? () => { touched.current = true; } : undefined}>{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
