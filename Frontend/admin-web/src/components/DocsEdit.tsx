import { Trash2, X } from 'lucide-react';
import { FileUpload } from './FileUpload';
import { FileLink } from './FileLink';
import type { Doc } from '../models/business';

/**
 * Documents on a form: the files already saved (tick “remove” to delete them on Save) and new files waiting to upload.
 * The page keeps `files` and `removed`; both are sent with the form.
 */
export function DocsEdit({ existing = [], removed, onRemoved, files, onFiles, label = 'Documents' }: {
  existing?: Doc[]; removed: number[]; onRemoved: (ids: number[]) => void; files: File[]; onFiles: (f: File[]) => void; label?: string;
}) {
  const toggle = (id: number) => onRemoved(removed.includes(id) ? removed.filter((x) => x !== id) : [...removed, id]);
  return (
    <div className="field">
      <label>{label}</label>
      {existing.length > 0 && (
        <ul className="plain-list">
          {existing.map((d) => (
            <li key={d.id} style={{ opacity: removed.includes(d.id) ? 0.45 : 1 }}>
              <FileLink file={d.file}>{d.title}</FileLink>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => toggle(d.id)}>
                <Trash2 size={14} /> {removed.includes(d.id) ? 'Keep' : 'Remove'}
              </button>
            </li>
          ))}
        </ul>
      )}
      {files.length > 0 && (
        <ul className="plain-list">
          {files.map((f, i) => (
            <li key={i}>{f.name} <span className="muted small">new</span>
              <button type="button" className="icon-btn" aria-label={`Do not upload ${f.name}`} onClick={() => onFiles(files.filter((_, j) => j !== i))}><X size={14} /></button></li>
          ))}
        </ul>
      )}
      <FileUpload multiple onFiles={(f) => onFiles([...files, ...f])} label="Click to add files or drop them here" />
    </div>
  );
}
