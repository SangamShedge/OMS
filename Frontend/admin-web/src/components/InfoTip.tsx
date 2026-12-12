import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Info } from 'lucide-react';

/**
 * Small "i" icon that explains a field or a term in plain words (hover, keyboard focus or tap).
 * Rendered in a portal so a dialog or a scrolling table never clips it.
 */
export function InfoTip({ children, label = 'More information' }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: -9999, left: 0 });
  const [shown, setShown] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLDivElement | null>(null);
  const touch = useRef(false); // a tap: let the click toggle it, not focus / mouseenter

  useLayoutEffect(() => {
    if (!open || !btn.current) return;
    const r = btn.current.getBoundingClientRect();
    const vw = window.innerWidth; const vh = window.innerHeight;
    const w = Math.min(300, vw - 24);
    const h = tip.current?.offsetHeight ?? 0;
    const left = Math.max(12, Math.min(r.left + r.width / 2 - w / 2, vw - w - 12));
    // Below the icon when it fits, otherwise above it; always kept inside the screen.
    let top = r.bottom + 8;
    if (top + h > vh - 12) top = r.top - h - 8 >= 12 ? r.top - h - 8 : Math.max(12, vh - h - 12);
    setPos({ top, left });
  }, [open, shown]);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!btn.current?.contains(t) && !tip.current?.contains(t)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key);
    window.addEventListener('scroll', () => setOpen(false), { once: true, capture: true });
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [open]);

  return (
    <>
      <button type="button" ref={btn} className="info-tip" aria-label={label} aria-expanded={open}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen((v) => !v); }}
        onPointerDown={(e) => { touch.current = e.pointerType !== 'mouse'; }}
        onMouseEnter={() => { if (!touch.current) setOpen(true); }} onMouseLeave={() => { if (!touch.current) setOpen(false); }}
        onFocus={() => { if (!touch.current) setOpen(true); }} onBlur={() => setOpen(false)}>
        <Info size={14} />
      </button>
      {open && createPortal(<div className="info-pop" role="tooltip" ref={(el) => { tip.current = el; if (el && shown !== el.offsetHeight) setShown(el.offsetHeight); }} style={{ top: pos.top, left: pos.left }}>{children}</div>, document.body)}
    </>
  );
}
