import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import type { Pagination } from '../models/gatepass';

/** Builds page buttons like [1, '...', 4, 5, 6, '...', 20] so navigation stays compact and scannable. */
function pageItems(current: number, total: number): (number | 'gap')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>([1, total, current]);
  if (current - 1 > 1) pages.add(current - 1);
  if (current + 1 < total) pages.add(current + 1);
  if (current <= 3) { pages.add(2); pages.add(3); pages.add(4); }
  if (current >= total - 2) { pages.add(total - 1); pages.add(total - 2); pages.add(total - 3); }
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | 'gap')[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push('gap');
    out.push(p);
  });
  return out;
}

/**
 * Shared pagination bar: distinct footer strip with range summary, First/Prev/Next/Last controls,
 * numbered page buttons, and a "Go to page" jump input when there are more than 5 pages.
 */
export function Pager({
  page,
  totalPages,
  total,
  pageSize,
  onPage,
  noun = 'records',
  busy = false,
  extra,
  alwaysShow = false,
}: {
  page: number;
  totalPages: number;
  total?: number;
  pageSize?: number;
  onPage: (page: number) => void;
  noun?: string;
  busy?: boolean;
  extra?: ReactNode;
  alwaysShow?: boolean;
}) {
  const [jump, setJump] = useState('');
  const safeTotal = Math.max(1, totalPages);
  const current = Math.min(Math.max(1, page), safeTotal);

  if (!alwaysShow && safeTotal <= 1) return null;

  const start = total != null && pageSize ? (current - 1) * pageSize + 1 : undefined;
  const end = total != null && pageSize ? Math.min(total, current * pageSize) : undefined;
  const go = (target: number) => {
    const next = Math.min(Math.max(1, target), safeTotal);
    if (next !== current && !busy) onPage(next);
  };
  const submitJump = (e: FormEvent) => {
    e.preventDefault();
    const n = parseInt(jump, 10);
    if (!Number.isNaN(n)) go(n);
    setJump('');
  };

  return (
    <nav className="pager-bar" aria-label="Pagination">
      <div className="pager-summary">
        {start != null && end != null && total != null && total > 0 ? (
          <>Showing <b>{start}–{end}</b> of <b>{total}</b> {noun}</>
        ) : total != null ? (
          <>Page <b>{current}</b> of <b>{safeTotal}</b> · <b>{total}</b> {noun}</>
        ) : (
          <>Page <b>{current}</b> of <b>{safeTotal}</b></>
        )}
      </div>
      <div className="pager-controls">
        {extra}
        {safeTotal > 1 && (
          <>
            <div className="pager-nav">
              <button type="button" className="pager-btn pager-icon" aria-label="First page" title="First page" disabled={current <= 1 || busy} onClick={() => go(1)}>
                <ChevronsLeft size={15} aria-hidden="true" />
              </button>
              <button type="button" className="pager-btn pager-icon" aria-label="Previous page" title="Previous page" disabled={current <= 1 || busy} onClick={() => go(current - 1)}>
                <ChevronLeft size={15} aria-hidden="true" />
              </button>
              <div className="pager-pages">
                {pageItems(current, safeTotal).map((item, idx) =>
                  item === 'gap' ? (
                    <span className="pager-gap" key={`gap-${idx}`} aria-hidden="true">…</span>
                  ) : (
                    <button
                      type="button"
                      key={item}
                      className={`pager-btn pager-num ${item === current ? 'active' : ''}`}
                      aria-label={`Page ${item}`}
                      aria-current={item === current ? 'page' : undefined}
                      disabled={busy}
                      onClick={() => go(item)}
                    >
                      {item}
                    </button>
                  ),
                )}
              </div>
              <button type="button" className="pager-btn pager-icon" aria-label="Next page" title="Next page" disabled={current >= safeTotal || busy} onClick={() => go(current + 1)}>
                <ChevronRight size={15} aria-hidden="true" />
              </button>
              <button type="button" className="pager-btn pager-icon" aria-label="Last page" title="Last page" disabled={current >= safeTotal || busy} onClick={() => go(safeTotal)}>
                <ChevronsRight size={15} aria-hidden="true" />
              </button>
            </div>
            {safeTotal > 5 && (
              <form className="pager-jump" onSubmit={submitJump}>
                <label>
                  <span>Go to</span>
                  <input
                    type="number"
                    min={1}
                    max={safeTotal}
                    inputMode="numeric"
                    className="pager-jump-input"
                    value={jump}
                    placeholder={String(current)}
                    aria-label="Go to page number"
                    onChange={(e) => setJump(e.target.value)}
                  />
                </label>
                <button type="submit" className="pager-btn pager-go" disabled={busy || !jump.trim()}>Go</button>
              </form>
            )}
          </>
        )}
      </div>
    </nav>
  );
}

/** Pager wrapper for lists paged by the backend ("pagination" block). */
export function ServerPager({ pagination, page, onPage, noun = 'records' }: {
  pagination: Pagination | undefined; page: number; onPage: (page: number) => void; noun?: string;
}) {
  if (!pagination || pagination.total_pages <= 1) return null;
  return (
    <Pager
      page={page}
      totalPages={pagination.total_pages}
      total={pagination.total}
      pageSize={pagination.page_size}
      onPage={onPage}
      noun={noun}
    />
  );
}
