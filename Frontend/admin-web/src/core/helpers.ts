/**
 * helpers.ts: SMALL SHARED HELPERS used by many pages.
 *  - fieldErrors(result): the server's per-field errors as { field: 'message' } for inline errors under inputs.
 *  - allowedScopes(can, codes): which of Mine / My team / Everyone this user may switch between.
 *  - presetRange('week'): from/to dates for quick date filters (used by attendance and reports later).
 *  - initials(name): "Asha Patil" -> "AP" for avatars.
 */
import { startOfMonth, endOfMonth, startOfWeek, endOfWeek, subDays, subMonths, subWeeks } from 'date-fns';
import type { ApiResult, FieldErrors } from '../models/common';
import { apiDate } from './format';

// ---------------------------------------------------------------- errors
/** First server message per field, for inline errors. */
export function fieldErrors(r: ApiResult<unknown> | null | undefined): FieldErrors {
  const out: FieldErrors = {};
  if (r) Object.entries(r.errors).forEach(([k, v]) => { out[k] = v.join(' '); });
  return out;
}

/**
 * The server message PLUS the reasons it gave in `errors`, e.g.
 *   "Invalid shift assignment. Employee already has a shift assignment for 'Night Shift' from 2026-10-25 to open-ended..."
 * Many backend failures put the real reason only in `errors`, so showing `message` alone hides it.
 * Reasons already contained in the message are not repeated.
 */
export function explain(r: ApiResult<unknown>): string {
  const base = r.message || (r.ok ? 'Done.' : 'Request failed.');
  // Per-item reasons found inside data (core/http.ts) are shown even when the call partly succeeded.
  if (r.ok && !r.errors.reasons?.length) return base;
  const seen = new Set<string>();
  Object.values(r.errors).flat().forEach((t) => { const x = String(t).trim(); if (x && !base.includes(x)) seen.add(x); });
  return seen.size ? `${base.replace(/\s+$/, '')} ${[...seen].join(' ')}` : base;
}

// ---------------------------------------------------------------- scope (Mine / My team / Everyone)
export interface ScopeOption { value: 'self' | 'team' | 'all'; label: string }

/**
 * Only the scopes the backend would actually give this user (common/permissions.py resolve_scope):
 *  - Everyone: needs the "view all" code (the owner has every code).
 *  - My team and Mine: need an EMPLOYEE RECORD for this login. An owner/admin without one cannot use them (the backend answers 403).
 * Payroll/salary: pass team=false (self or all only). includeSelf=false hides "Mine" (the Employees page: your own record is My profile).
 */
export function allowedScopes(
  can: (code: string) => boolean,
  codes: { all?: string; team?: string; self?: string },
  hasEmployee: boolean,
  team = true,
  includeSelf = true,
): ScopeOption[] {
  const out: ScopeOption[] = [];
  const hasAll = !!codes.all && can(codes.all);
  if (hasAll) out.push({ value: 'all', label: 'Everyone' });
  if (team && hasEmployee && !!codes.team && can(codes.team)) out.push({ value: 'team', label: 'My team' });
  if (includeSelf && hasEmployee && (!codes.self || can(codes.self))) out.push({ value: 'self', label: 'Mine' });
  // nothing allowed: keep one option so the page still calls the API and shows the server's own message
  return out.length ? out : [{ value: 'all', label: 'Everyone' }];
}

// ---------------------------------------------------------------- date presets (used from Batch 2)
export type RangePreset = 'today' | 'yesterday' | 'lastSevenDays' | 'lastThirtyDays' | 'thisMonth' | 'lastWeek' | 'lastMonth' | 'custom';
export function presetRange(p: Exclude<RangePreset, 'custom'>): { from_date: string; to_date: string } {
  const now = new Date();
  switch (p) {
    case 'lastSevenDays': return { from_date: apiDate(subDays(now, 6)), to_date: apiDate(now) };
    case 'lastThirtyDays': return { from_date: apiDate(subDays(now, 29)), to_date: apiDate(now) };
    case 'thisMonth': return { from_date: apiDate(startOfMonth(now)), to_date: apiDate(now) };
    case 'today': return { from_date: apiDate(now), to_date: apiDate(now) };
    case 'yesterday': { const y = subDays(now, 1); return { from_date: apiDate(y), to_date: apiDate(y) }; }
    // last full Monday-Sunday week, and the last full calendar month
    case 'lastWeek': { const w = subWeeks(now, 1); return { from_date: apiDate(startOfWeek(w, { weekStartsOn: 1 })), to_date: apiDate(endOfWeek(w, { weekStartsOn: 1 })) }; }
    case 'lastMonth': { const m = subMonths(now, 1); return { from_date: apiDate(startOfMonth(m)), to_date: apiDate(endOfMonth(m)) }; }
  }
}

export const initials = (name: string) =>
  name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?';

/** Drops empty values so list filters are only sent when they are set. */
export function clean(o: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  Object.entries(o).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') out[k] = v; });
  return out;
}

/** "HH:mm" or "HH:mm:ss" -> "HH:mm" for <input type=time> */
export const hhmm = (v: string | null | undefined) => (v ? v.slice(0, 5) : '');
