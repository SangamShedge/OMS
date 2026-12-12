import type { Pagination } from '../models/gatepass';

/** Previous / Next for lists the SERVER pages (backend "pagination" block, batch 29). */
export function ServerPager({ pagination, page, onPage, noun = 'records' }: {
  pagination: Pagination | undefined; page: number; onPage: (page: number) => void; noun?: string;
}) {
  if (!pagination || pagination.total_pages <= 1) return null;
  return (
    <div className="record-pagination row-between">
      <span className="small muted">Page {page} of {pagination.total_pages} · {pagination.total} {noun}</span>
      <div className="row-actions">
        <button className="btn btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <button className="btn btn-sm" disabled={page >= pagination.total_pages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}
