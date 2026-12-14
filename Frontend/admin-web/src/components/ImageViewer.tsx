import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { MouseEvent as ReactMouseEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Download, ExternalLink, RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { mediaUrl } from '../core/media';

/**
 * ImageViewer: click any photo to see it full size.
 * One viewer is mounted once (main.tsx). Anywhere in the app call `openImages([...], index)` or use <ZoomImage>.
 * Keys: Esc closes, ← → move between images, + / − zoom, 0 resets. Wheel zooms, drag pans when zoomed.
 */

export type ViewerImage = { src: string; title?: string };

type State = { images: ViewerImage[]; index: number } | null;
let state: State = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Open the viewer. Empty or broken sources are skipped. */
export function openImages(images: ViewerImage[], index = 0) {
  const list = images.filter((i) => !!i.src);
  if (!list.length) return;
  state = { images: list, index: Math.min(Math.max(0, index), list.length - 1) };
  emit();
}
export function openImage(src: string | null | undefined, title?: string) {
  if (src) openImages([{ src, title }]);
}
function closeViewer() { state = null; emit(); }
function setIndex(index: number) { if (state) { state = { ...state, index }; emit(); } }

const IMAGE_RE = /\.(png|jpe?g|gif|webp|bmp|svg|avif)(\?|#|$)/i;
/** True when a file name / URL looks like a picture the browser can show. */
export function isImageFile(name: string | null | undefined): boolean {
  if (!name) return false;
  return IMAGE_RE.test(name) || /^data:image\//i.test(name);
}

/**
 * Click handler for a link to a file: pictures open in the viewer, everything else keeps its normal behaviour.
 * Ctrl / Cmd / middle click still open a new tab.
 */
export function imageLinkClick(url: string | null | undefined, title?: string, nameHint?: string) {
  return (e: ReactMouseEvent) => {
    if (!url || !(isImageFile(nameHint) || isImageFile(url))) return;
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    openImage(url, title);
  };
}

/** A small image that opens the viewer. `gallery` lets ← → move through sibling images. */
export function ZoomImage({ src, alt = '', title, className, gallery, index = 0, children }: {
  src: string | null | undefined; alt?: string; title?: string; className?: string;
  gallery?: ViewerImage[]; index?: number; children?: ReactNode;
}) {
  const url = mediaUrl(src);
  if (!url) return <>{children}</>;
  return (
    <button type="button" className={`zoom-img ${className ?? ''}`} aria-label={`View ${title || alt || 'image'} full size`}
      onClick={(e) => { e.stopPropagation(); gallery ? openImages(gallery, index) : openImage(url, title || alt); }}>
      {children ?? <img src={url} alt={alt} loading="lazy" />}
    </button>
  );
}

const MIN = 1, MAX = 6;

function Viewer({ images, index }: { images: ViewerImage[]; index: number }) {
  const img = images[index];
  const [zoom, setZoom] = useState(1);
  const [rot, setRot] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const many = images.length > 1;

  // Reset the view for every new picture.
  useEffect(() => { setZoom(1); setRot(0); setPan({ x: 0, y: 0 }); setLoaded(false); setFailed(false); }, [img.src]);

  const zoomTo = (z: number) => {
    const next = Math.min(MAX, Math.max(MIN, Math.round(z * 100) / 100));
    setZoom(next);
    if (next === 1) setPan({ x: 0, y: 0 });
  };
  const go = (step: number) => { if (many) setIndex((index + step + images.length) % images.length); };

  useEffect(() => {
    const last = document.activeElement as HTMLElement | null;
    root.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; last?.focus?.(); };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); closeViewer(); }
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === '+' || e.key === '=') zoomTo(zoom + 0.5);
      else if (e.key === '-') zoomTo(zoom - 0.5);
      else if (e.key === '0') { zoomTo(1); setRot(0); }
    };
    // Capture phase so an open dialog underneath does not also close on Esc.
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  });

  const name = img.title || decodeURIComponent(img.src.split('?')[0].split('/').pop() || 'image');

  return (
    <div className="iv-overlay" role="dialog" aria-modal="true" aria-label={`Image: ${name}`} tabIndex={-1} ref={root}
      onMouseDown={(e) => { if (e.target === e.currentTarget) closeViewer(); }}>
      <div className="iv-top">
        <div className="iv-title" title={name}>{name}{many && <span className="iv-count">{index + 1} / {images.length}</span>}</div>
        <div className="iv-tools">
          <button type="button" className="iv-btn" onClick={() => zoomTo(zoom - 0.5)} disabled={zoom <= MIN} aria-label="Zoom out" title="Zoom out (−)"><ZoomOut size={18} /></button>
          <button type="button" className="iv-btn iv-pct" onClick={() => zoomTo(1)} title="Reset zoom (0)">{Math.round(zoom * 100)}%</button>
          <button type="button" className="iv-btn" onClick={() => zoomTo(zoom + 0.5)} disabled={zoom >= MAX} aria-label="Zoom in" title="Zoom in (+)"><ZoomIn size={18} /></button>
          <button type="button" className="iv-btn" onClick={() => setRot((r) => (r + 90) % 360)} aria-label="Rotate" title="Rotate"><RotateCw size={18} /></button>
          <a className="iv-btn" href={img.src} download target="_blank" rel="noopener noreferrer" aria-label="Download" title="Download"><Download size={18} /></a>
          <a className="iv-btn" href={img.src} target="_blank" rel="noopener noreferrer" aria-label="Open in new tab" title="Open in new tab"><ExternalLink size={18} /></a>
          <button type="button" className="iv-btn" onClick={closeViewer} aria-label="Close" title="Close (Esc)"><X size={20} /></button>
        </div>
      </div>

      <div className="iv-stage"
        onMouseDown={(e) => { if (e.target === e.currentTarget) closeViewer(); }}
        onWheel={(e) => zoomTo(zoom + (e.deltaY < 0 ? 0.25 : -0.25))}>
        {!loaded && !failed && <div className="iv-spinner" aria-label="Loading" />}
        {failed
          ? <div className="iv-failed">This image could not be loaded.<a href={img.src} target="_blank" rel="noopener noreferrer">Open it in a new tab</a></div>
          : <img key={img.src} src={img.src} alt={name} draggable={false}
              className={`iv-img ${loaded ? 'in' : ''} ${zoom > 1 ? 'zoomed' : ''}`}
              style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rot}deg)` }}
              onLoad={() => setLoaded(true)} onError={() => setFailed(true)}
              onDoubleClick={() => zoomTo(zoom > 1 ? 1 : 2.5)}
              onMouseDown={(e) => { if (zoom > 1) { e.preventDefault(); drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }; } }}
              onMouseMove={(e) => { const d = drag.current; if (d) setPan({ x: d.px + (e.clientX - d.x), y: d.py + (e.clientY - d.y) }); }}
              onMouseUp={() => { drag.current = null; }} onMouseLeave={() => { drag.current = null; }} />}
        {many && <>
          <button type="button" className="iv-nav prev" onClick={() => go(-1)} aria-label="Previous image"><ChevronLeft size={26} /></button>
          <button type="button" className="iv-nav next" onClick={() => go(1)} aria-label="Next image"><ChevronRight size={26} /></button>
        </>}
      </div>

      {many && (
        <div className="iv-strip">
          {images.map((i, n) => (
            <button type="button" key={`${i.src}-${n}`} className={`iv-thumb ${n === index ? 'on' : ''}`} onClick={() => setIndex(n)} aria-label={`Image ${n + 1}`}>
              <img src={i.src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Mount once near the root. */
export function ImageViewerHost() {
  const s = useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => state);
  if (!s) return null;
  return createPortal(<Viewer images={s.images} index={s.index} />, document.body);
}
