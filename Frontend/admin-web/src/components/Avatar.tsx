import { useState } from 'react';
import { mediaUrl } from '../core/media';
import { initials } from '../core/helpers';

/** People photos and organization logos. Full URL or relative path both work. Falls back to initials. */
export function Avatar({ name, src, size = 36, square = false }: {
  name: string; src?: string | null; size?: number; square?: boolean;
}) {
  const url = mediaUrl(src);
  const [broken, setBroken] = useState(false);
  const style = { width: size, height: size, fontSize: Math.max(11, size * 0.38) };
  if (url && !broken) {
    return <img className={`avatar ${square ? 'square' : ''}`} style={style} src={url} alt={name} onError={() => setBroken(true)} />;
  }
  return <span className={`avatar ${square ? 'square' : ''}`} style={style} aria-label={name}>{initials(name)}</span>;
}
