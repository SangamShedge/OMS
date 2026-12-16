import { Star } from 'lucide-react';
import './perf.css';

/** 1 to 5 stars. Without onChange it only shows the rating. */
export function Stars({ value, onChange, label = 'Rating' }: { value: number | null | undefined; onChange?: (v: number) => void; label?: string }) {
  return (
    <span className="stars" role={onChange ? 'radiogroup' : 'img'} aria-label={`${label}: ${value ?? 'none'} of 5`} data-ro={!onChange}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" tabIndex={onChange ? 0 : -1} className={(value ?? 0) >= n ? 'on' : ''} onClick={() => onChange?.(n)} aria-label={`${n} star${n > 1 ? 's' : ''}`} disabled={!onChange}>
          <Star size={20} fill={(value ?? 0) >= n ? 'currentColor' : 'none'} />
        </button>
      ))}
    </span>
  );
}
