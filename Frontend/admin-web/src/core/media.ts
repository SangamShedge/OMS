/**
 * media.ts: IMAGE / FILE LINKS. The API sometimes returns a full URL (https://...) and sometimes only a path
 * (users/photo.jpg). `mediaUrl(value)` returns a usable link for both: full URLs are kept as they are,
 * paths are joined to MEDIA_BASE_URL (config/api.ts, for S3 / CDN). Empty gives null, and the Avatar shows initials.
 */
import { MEDIA_BASE_URL } from '../config/api';

/**
 * Full URL for a file value from the API.
 *  - already http(s)://...   -> used as it is
 *  - relative path           -> MEDIA_BASE_URL + path
 *  - empty                   -> null (the screen shows initials / placeholder)
 */
export function mediaUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const v = value.trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v) || v.startsWith('data:') || v.startsWith('blob:')) return v;
  if (!MEDIA_BASE_URL) return null;
  const base = MEDIA_BASE_URL.endsWith('/') ? MEDIA_BASE_URL : `${MEDIA_BASE_URL}/`;
  return base + v.replace(/^\/+/, '');
}
