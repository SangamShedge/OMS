import { useState } from 'react';
import { mediaUrl } from '../core/media';
import { initials } from '../core/helpers';
import { openImage } from './ImageViewer';

/** People photos and organization logos. Full URL or relative path both work. Falls back to initials.
 *  `zoom` makes a real photo clickable: it opens full size in the image viewer. */
export function Avatar({ name, src, size = 36, square = false, zoom = false, logo = false }: {
  name: string; src?: string | null; size?: number; square?: boolean; zoom?: boolean;
  /** batch 66: a company logo: round, the whole logo fits inside the circle on white (never cropped) */
  logo?: boolean;
}) {
  const url = mediaUrl(src);
  const [broken, setBroken] = useState(false);
  const style = { width: size, height: size, fontSize: Math.max(11, size * 0.38), ...(logo && url && !broken ? { padding: Math.round(size * 0.1) } : {}) };
  const shape = logo ? 'logo' : square ? 'square' : '';
  if (url && !broken) {
    const img = <img className={`avatar ${shape}`} style={style} src={url} alt={name} onError={() => setBroken(true)} />;
    if (!zoom) return img;
    return (
      <button type="button" className={`zoom-img avatar-zoom ${logo ? '' : square ? 'square' : ''}`} aria-label={`View photo of ${name}`} title="View photo"
        onClick={(e) => { e.stopPropagation(); e.preventDefault(); openImage(url, name); }}>{img}</button>
    );
  }
  return <span className={`avatar ${shape}`} style={style} aria-label={name}>{initials(name)}</span>;
}
