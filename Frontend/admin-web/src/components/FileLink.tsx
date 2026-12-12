import { ExternalLink } from 'lucide-react';
import { mediaUrl } from '../core/media';

/** Documents, offer letters. Opens the file (full URL or MEDIA_BASE_URL + path). */
export function FileLink({ file, children }: { file: string | null | undefined; children: React.ReactNode }) {
  const url = mediaUrl(file);
  if (!url) return <span title="File link not available. Set MEDIA_BASE_URL in config/api.ts">{children}</span>;
  return <a href={url} target="_blank" rel="noopener noreferrer">{children} <ExternalLink size={13} style={{ verticalAlign: -1 }} /></a>;
}
