import { Banner } from './Page';

/**
 * Batch 52: lists the server caps at 500 rows when no page is sent. The answer then carries
 * pagination {truncated: true, total}. Put <CapNote raw={list.raw} /> next to such a list; it shows nothing
 * until the cap is hit, then tells the person that only part of the list is shown and how to see the rest.
 */
export function CapNote({ raw, what = 'rows', hint = 'Narrow the filters (dates, status or search) to see the rest.' }: {
  raw: Record<string, unknown> | null | undefined; what?: string; hint?: string;
}) {
  const p = raw?.pagination as { truncated?: boolean; total?: number; page_size?: number } | null | undefined;
  if (!p?.truncated) return null;
  const shown = (p.page_size ?? 500).toLocaleString('en-IN');
  const total = typeof p.total === 'number' ? p.total.toLocaleString('en-IN') : 'more';
  return <Banner kind="warn">Showing the first {shown} of {total} {what}. {hint}</Banner>;
}
