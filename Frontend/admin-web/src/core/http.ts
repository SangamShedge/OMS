/**
 * http.ts: THE ONLY FILE THAT TALKS TO THE SERVER.
 * Every service (src/services/*) calls `post()` or `postForm()` from here. Nothing else uses axios.
 *
 * What it does for every request, so no page has to:
 *  1. Adds the login token (Authorization: Bearer ...), except on public paths (login, OTP, forgot password).
 *  2. Adds `organization_id` ONLY when the user belongs to several organizations and picked one.
 *     Users with one organization never send it; the backend works it out from the token.
 *     Paths in NO_ORG_ID_PREFIXES (config/api.ts) never get it.
 *  3. On 401 (token expired): calls refresh-token ONCE (even if 5 requests fail together),
 *     saves BOTH new tokens, and repeats the original request once. If refresh fails: back to Login.
 *  4. Turns the server answer {status, message, data, errors} into one ApiResult that never throws:
 *       ok / message (exactly what the server said) / data / errors (per field) / raw (whole body).
 *  5. Network problems and timeouts become a plain message instead of a crash.
 *
 * Tokens: with "Remember me" (default) they are kept in localStorage, so the login survives closing the browser;
 * without it they live in sessionStorage and end with the tab. They are never logged.
 * Several tabs share one login: a token refreshed in one tab is picked up by the others (and a refresh
 * is done under a browser lock so two tabs never use the same single-use refresh token).
 * You change this file only if the login or refresh behaviour of the backend changes.
 */
import axios from 'axios';
import type { AxiosResponse } from 'axios';
import { API_BASE_URL, EP, NO_ORG_ID_PREFIXES, PUBLIC_PATHS } from '../config/api';
import type { ApiResult } from '../models/common';

/**
 * Every API in this backend is POST. This file:
 *  - adds the Bearer token,
 *  - adds organization_id (only for users in several organizations),
 *  - on 401 refreshes ONCE (shared by parallel calls) and retries ONCE,
 *  - never throws: always returns an ApiResult.
 * Tokens are never logged.
 */
const client = axios.create({ baseURL: API_BASE_URL, timeout: 60000, validateStatus: () => true });

// ---------------------------------------------------------------- token storage
const K_ACCESS = 'om_access';
const K_REFRESH = 'om_refresh';
const K_ORG = 'om_org';
let accessMem: string | null = null;
let refreshMem: string | null = null;
/** true: localStorage (survives closing the browser). false: sessionStorage (ends with the tab). */
let persistMode = true;

const ls = (): Storage | null => { try { return window.localStorage; } catch { return null; } };
const ss = (): Storage | null => { try { return window.sessionStorage; } catch { return null; } };
const here = () => (persistMode ? ls() : ss());

/** Read whatever is saved (localStorage first, then sessionStorage) into memory. */
export function loadTokens() {
  const l = ls();
  if (l?.getItem(K_REFRESH)) {
    persistMode = true;
    accessMem = l.getItem(K_ACCESS);
    refreshMem = l.getItem(K_REFRESH);
    return;
  }
  persistMode = false;
  accessMem = ss()?.getItem(K_ACCESS) ?? null;
  refreshMem = ss()?.getItem(K_REFRESH) ?? null;
}
export const hasTokens = () => !!accessMem && !!refreshMem;
/** `persist` only on login (Remember me). A refresh keeps whatever mode the login chose. */
export function setTokens(access: string, refresh: string, persist: boolean = persistMode) {
  accessMem = access;
  refreshMem = refresh;
  persistMode = persist;
  try {
    const keep = here(), drop = persist ? ss() : ls();
    keep?.setItem(K_ACCESS, access); keep?.setItem(K_REFRESH, refresh);
    drop?.removeItem(K_ACCESS); drop?.removeItem(K_REFRESH); drop?.removeItem(K_ORG);
  } catch { /* ignore */ }
}
export function clearTokens() {
  accessMem = null;
  refreshMem = null;
  try { [ls(), ss()].forEach((st) => { st?.removeItem(K_ACCESS); st?.removeItem(K_REFRESH); st?.removeItem(K_ORG); }); } catch { /* ignore */ }
}
export const getSavedOrg = (): number | null => {
  const v = here()?.getItem(K_ORG);
  return v ? Number(v) : null;
};
export function saveOrg(id: number | null) {
  try { id == null ? here()?.removeItem(K_ORG) : here()?.setItem(K_ORG, String(id)); } catch { /* ignore */ }
}

// ---------------------------------------------------------------- session hooks
let activeOrgId: number | null = null;
export const setActiveOrg = (id: number | null) => { activeOrgId = id; };
let onRemoteLogout: (() => void) | null = null;
/** Called when ANOTHER tab logs out, so this tab goes to Login quietly. */
export const setOnRemoteLogout = (fn: () => void) => { onRemoteLogout = fn; };

// another tab changed the saved login: follow it
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.storageArea !== window.localStorage || (e.key !== K_REFRESH && e.key !== K_ACCESS)) return;
    if (!window.localStorage.getItem(K_REFRESH)) {
      if (hasTokens()) { accessMem = null; refreshMem = null; onRemoteLogout?.(); }
    } else loadTokens();
  });
}

let onExpired: (() => void) | null = null;
/** batch 50: any company endpoint answers 403 + data.organization_status when the company is suspended / closed */
let onOrgStopped: ((message: string) => void) | null = null;
export const setOnOrgStopped = (fn: ((message: string) => void) | null) => { onOrgStopped = fn; };
function checkStopped(path: string, res: AxiosResponse) {
  // my-profile / my-organizations are what the handler itself reads, so they never trigger it (no loop)
  if (res.status !== 403 || isPublic(path) || path.includes('my-profile') || path.includes('my-organizations')) return;
  const b = res.data as { message?: string; data?: { organization_status?: unknown } } | null;
  if (b && typeof b === 'object' && b.data && typeof b.data === 'object' && b.data.organization_status) onOrgStopped?.(String(b.message ?? 'Your company account is not active. Contact your administrator.'));
}
export const setOnSessionExpired = (fn: (() => void) | null) => { onExpired = fn; };

// ---------------------------------------------------------------- helpers
const wantsOrg = (path: string, organizationId = activeOrgId) =>
  organizationId != null && !NO_ORG_ID_PREFIXES.some((p) => path.startsWith(p));
const isPublic = (path: string) => PUBLIC_PATHS.includes(path);
const authHeader = (path: string): Record<string, string> =>
  !isPublic(path) && accessMem ? { Authorization: `Bearer ${accessMem}` } : {};

function failure<T>(message: string, status = 0): ApiResult<T> {
  return { ok: false, status, message, data: null, errors: {}, raw: {} };
}

function parse<T>(res: AxiosResponse): ApiResult<T> {
  const body = res.data;
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const map = body as Record<string, unknown>;
    const hasStatus = 'status' in map;
    const ok = hasStatus ? map.status === true : res.status >= 200 && res.status < 300;
    let message = String(map.message ?? map.detail ?? '');
    if (!message && !ok) message = `Request failed (${res.status}).`;
    const errors: Record<string, string[]> = {};
    const e = map.errors;
    if (Array.isArray(e)) {
      // list-style errors (structure components, holiday import rows): keep every reason so it can be shown
      const rows: string[] = [];
      e.forEach((x, i) => {
        if (x == null || typeof x !== 'object') { if (x) rows.push(String(x)); return; }
        const o = x as Record<string, unknown>;
        const label = o.row != null ? `Row ${o.row}` : `Item ${i + 1}`;
        const detail = (o.errors && typeof o.errors === 'object' ? (o.errors as Record<string, unknown>) : o);
        const parts = Object.entries(detail).filter(([k]) => k !== 'row').map(([k, v]) => `${k.replace(/_/g, ' ')}: ${Array.isArray(v) ? v.join(' ') : String(v)}`);
        if (parts.length) rows.push(`${label} – ${parts.join('; ')}`);
      });
      if (rows.length) errors.items = rows;
    } else if (e && typeof e === 'object') {
      Object.entries(e as Record<string, unknown>).forEach(([k, v]) => {
        if (Array.isArray(v)) errors[k] = v.map(String);
        else if (v != null) errors[k] = [String(v)];
      });
    }
    // Many endpoints (bulk sends, imports) report WHY each item failed inside data, e.g. failed_clients:[{client_name, reason}].
    // Collect those so the screen can show the real reason, not only the generic message.
    const why = failureReasons(map.data);
    if (why.length) errors.reasons = why;
    return { ok, status: res.status, message, data: (hasStatus ? map.data ?? null : map) as T | null, errors, raw: map };
  }
  if (res.status >= 200 && res.status < 300) {
    return { ok: true, status: res.status, message: '', data: (body ?? null) as T | null, errors: {}, raw: {} };
  }
  return failure(`Request failed (${res.status}).`, res.status);
}

// ---------------------------------------------------------------- refresh (one at a time)
let refreshing: Promise<boolean> | null = null;

async function expire() {
  clearTokens();
  onExpired?.();
}

async function doRefresh(failedAccess: string | null): Promise<boolean> {
  // One tab at a time. The refresh token is single-use (the server rotates it).
  const work = async (): Promise<boolean> => {
    if (persistMode) {
      loadTokens(); // another tab may have refreshed while we waited
      if (accessMem && accessMem !== failedAccess) return true;
    }
    if (!refreshMem) { await expire(); return false; }
    const usedRefresh = refreshMem;
    try {
      const res = await client.post(EP.refresh, { refresh: usedRefresh });
      if (refreshMem !== usedRefresh) return false;
      const b = res.data as { status?: boolean; data?: { access?: string; refresh?: string } } | null;
      if (b && b.status === true && b.data?.access && b.data?.refresh) {
        setTokens(b.data.access, b.data.refresh); // BOTH are new; the old refresh is dead
        return true;
      }
    } catch {
      return false; // network problem: keep tokens, let the call fail
    }
    await expire();
    return false;
  };
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  return locks ? locks.request('om_refresh', work) : work();
}

function refreshOnce(failedAccess: string | null): Promise<boolean> {
  if (!refreshing) refreshing = doRefresh(failedAccess).finally(() => { refreshing = null; });
  return refreshing;
}

async function run<T>(path: string, send: () => Promise<AxiosResponse>): Promise<ApiResult<T>> {
  try {
    const usedAccess = accessMem;
    let res = await send();
    if (res.status === 401 && !isPublic(path)) {
      if (await refreshOnce(usedAccess)) {
        res = await send();
        if (res.status === 401) await expire();
      }
    }
    checkStopped(path, res);
    // batch 62: a legal document must be accepted first; the plan banner opens the accept screen
    if (res.status === 428 && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('oms:legal-required'));
    return parse<T>(res);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'ECONNABORTED') return failure('The server took too long to respond. Please try again.');
    if (!(e as { isAxiosError?: boolean }).isAxiosError) { console.error('[http] unexpected error for', path, e); return failure('Something went wrong. Please try again.'); }
    console.warn(`[http] no response from ${API_BASE_URL}${path}. Is the backend running at that address, and does it allow this origin (CORS)?`);
    return failure('We couldn’t connect. Please try again in a moment.');
  }
}

// ---------------------------------------------------------------- public API
/**
 * Read calls (…/list/, …/detail/, my-profile, my-organizations, location lists) that are already on their way
 * with the SAME path + body share one request. Two components asking for the same list at the same moment,
 * or React dev mode running an effect twice, therefore hit the server once.
 * Writes (create / update / delete) are never shared.
 */
const inflight = new Map<string, Promise<ApiResult<unknown>>>();
const isRead = (path: string) => /\/(list|detail)\/$/.test(path) || /my-(profile|organizations)\/$/.test(path);

/** JSON POST. */
export function post<T = unknown>(
  path: string,
  body: Record<string, unknown> = {},
  headers: Record<string, string> = {},
  organizationId = activeOrgId,
): Promise<ApiResult<T>> {
  const data = wantsOrg(path, organizationId) ? { ...body, organization_id: organizationId } : body;
  const send = () => run<T>(path, () => {
    return client.post(path, data, { headers: { ...headers, ...authHeader(path) } });
  });
  if (!isRead(path) || Object.keys(headers).length) return send();
  const key = `${organizationId ?? ''}|${path}|${JSON.stringify(body)}`;
  const running = inflight.get(key);
  if (running) return running as Promise<ApiResult<T>>;
  const p = send().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

export interface UploadPart { field: string; file: File }

/** Multipart POST. Array values repeat the key. null/undefined are skipped. Booleans -> "true"/"false". */
export function postForm<T = unknown>(
  path: string,
  fields: Record<string, unknown> = {},
  files: UploadPart[] = [],
): Promise<ApiResult<T>> {
  return run<T>(path, () => {
    const form = new FormData();
    const add = (k: string, v: unknown) => { if (v !== null && v !== undefined) form.append(k, String(v)); };
    Object.entries(fields).forEach(([k, v]) => (Array.isArray(v) ? v.forEach((x) => add(k, x)) : add(k, v)));
    if (wantsOrg(path)) add('organization_id', activeOrgId);
    files.forEach((f) => form.append(f.field, f.file, f.file.name));
    return client.post(path, form, { headers: authHeader(path) });
  });
}

/** Finds {reason|error|message} on items inside data (up to 3 levels), labelled by the item's name. Deduplicated. */
function failureReasons(data: unknown, depth = 0, out = new Set<string>()): string[] {
  if (depth > 3 || data == null || typeof data !== 'object') return [...out];
  if (Array.isArray(data)) { data.forEach((x) => failureReasons(x, depth + 1, out)); return [...out]; }
  const o = data as Record<string, unknown>;
  const why = typeof o.reason === 'string' ? o.reason : typeof o.error === 'string' ? o.error : '';
  if (why.trim()) {
    const who = ['client_name', 'employee_name', 'name', 'title', 'project_name', 'email'].map((k) => o[k]).find((v) => typeof v === 'string' && v) as string | undefined;
    out.add(who ? `${who}: ${why.trim()}` : why.trim());
  }
  Object.values(o).forEach((v) => { if (v && typeof v === 'object') failureReasons(v, depth + 1, out); });
  return [...out];
}

/**
 * POST that answers with a FILE (payslip PDF). Success -> data = { blob, filename }.
 * A failure comes back as JSON from the server; that body is read so its message is shown as usual.
 */
export async function postBlob(path: string, body: Record<string, unknown> = {}, fallbackName = 'payslip.pdf'): Promise<ApiResult<{ blob: Blob; filename: string }>> {
  const send = () => client.post(path, wantsOrg(path) ? { ...body, organization_id: activeOrgId } : body, { headers: authHeader(path), responseType: 'blob' });
  try {
    const used = accessMem;
    let res = await send();
    if (res.status === 401 && (await refreshOnce(used))) res = await send();
    const blob = res.data as Blob;
    const type = String(res.headers['content-type'] ?? blob.type ?? '');
    if (res.status >= 200 && res.status < 300 && !type.includes('json')) {
      const cd = String(res.headers['content-disposition'] ?? '');
      const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
      return { ok: true, status: res.status, message: '', data: { blob, filename: m ? decodeURIComponent(m[1]) : fallbackName }, errors: {}, raw: {} };
    }
    let text = '';
    try { text = await blob.text(); } catch { /* ignore */ }
    try { const j = JSON.parse(text) as { message?: string; detail?: string }; return failure(j.message ?? j.detail ?? `Request failed (${res.status}).`, res.status); }
    catch { return failure(`Request failed (${res.status}).`, res.status); }
  } catch {
    return failure('Cannot reach the server. Check your internet connection.');
  }
}

/** Share the refresh lock so logout revokes the latest rotated token. */
export async function endDeviceSession() {
  const revoke = async () => {
    if (persistMode) loadTokens();
    const refresh = refreshMem;
    const result = refresh ? await post(EP.logout, { refresh }) : null;
    if (refreshMem === refresh) clearTokens();
    return result;
  };
  if (navigator.locks) return navigator.locks.request('om_refresh', revoke);
  await refreshing;
  return revoke();
}
