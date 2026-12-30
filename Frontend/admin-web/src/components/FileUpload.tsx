import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Camera, Trash2, UploadCloud, X } from 'lucide-react';
import { Avatar } from './Avatar';

/** Click or drop files. Reports the picked files; the page uploads them. */
export function FileUpload({ onFiles, multiple = false, accept, label = 'Click to choose a file or drop it here' }: {
  onFiles: (files: File[]) => void; multiple?: boolean; accept?: string; label?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      className={`dropzone ${over ? 'over' : ''}`} role="button" tabIndex={0}
      onClick={() => input.current?.click()}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.current?.click(); } }}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onFiles(Array.from(e.dataTransfer.files)); }}
    >
      <UploadCloud size={22} /><div>{label}</div>
      <input ref={input} type="file" hidden multiple={multiple} accept={accept}
        onChange={(e) => { onFiles(Array.from(e.target.files ?? [])); e.target.value = ''; }} />
    </div>
  );
}

/** Photo / logo with a preview of the picked image BEFORE it is uploaded. */
export function PhotoPicker({ name, currentUrl, file, onChange, square = false, logo = false, size = 84, disabled = false, children, onRemove, removeLabel = 'Remove picture' }: {
  name: string; currentUrl?: string | null; file: File | null; onChange: (f: File | null) => void;
  square?: boolean; logo?: boolean; size?: number; disabled?: boolean; children?: ReactNode;
  /** when given, a "Remove picture" button shows while there is a saved photo and no new one picked */
  onRemove?: () => void; removeLabel?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <div className="photo-picker">
      <Avatar name={name || '?'} src={preview ?? currentUrl} size={size} square={square} logo={logo} />
      {children}
      <div className="stack" style={{ gap: 6 }}>
        <div className="row">
          <button type="button" className="btn btn-sm" disabled={disabled} onClick={() => input.current?.click()}><Camera size={15} /> Choose image</button>
          {file && <button type="button" className="btn btn-sm btn-ghost" onClick={() => onChange(null)}><X size={15} /> Undo</button>}
          {!file && currentUrl && onRemove && <button type="button" className="btn btn-sm btn-ghost" style={{ color: "var(--danger, #c0392b)" }} disabled={disabled} onClick={onRemove}><Trash2 size={15} /> {removeLabel}</button>}
        </div>
        <span className="hint small muted">Preview only. It is saved when you press Save.</span>
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { onChange(e.target.files?.[0] ?? null); e.target.value = ''; }} />
      </div>
    </div>
  );
}
