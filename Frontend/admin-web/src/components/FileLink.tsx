import { ExternalLink } from 'lucide-react';
import { mediaUrl } from '../core/media';
import { imageLinkClick, isImageFile } from './ImageViewer';

/** Documents, offer letters. Pictures open in the image viewer; other files open in a new tab (full URL or MEDIA_BASE_URL + path). */
export function FileLink({ file, children }: { file: string | null | undefined; children: React.ReactNode }) {
  if (!file) return <span className="muted small" title="The file was deleted by the storage policy">{typeof children === 'string' ? `${children} · ` : ''}File removed (storage policy)</span>;
  const url = mediaUrl(file);
  if (!url) return <span title="File link not available. Set MEDIA_BASE_URL in config/api.ts">{children}</span>;
  const title = typeof children === 'string' ? children : undefined;
  const pic = isImageFile(url) || isImageFile(title);
  return <a href={url} target="_blank" rel="noopener noreferrer" className={pic ? 'iv-link-img' : undefined} onClick={imageLinkClick(url, title, title)}>{children} <ExternalLink size={13} style={{ verticalAlign: -1 }} /></a>;
}
