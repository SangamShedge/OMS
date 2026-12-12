/**
 * http.ts: the only file that talks to the server. Every backend API is POST.
 *  - adds the Bearer token (not on public paths),
 *  - on 401 refreshes ONCE (shared by parallel calls), saves BOTH new tokens and retries once,
 *  - never throws: always returns an ApiResult with the server's own message and field errors.
 */
import axios from 'axios';
import type { AxiosResponse } from 'axios';
import { API_BASE_URL, EP, PUBLIC_PATHS } from '../config/api';
import type { ApiResult } from './types';

const client = axios.create({ baseURL: API_BASE_URL, timeout: 120000, validateStatus: () => true });

// ---------------------------------------------------------------- tokens
const K_ACCESS = 'su_access';
const K_REFRESH = 'su_refresh';
let accessMem: string | null = null;
let refreshMem: string | null = null;
let persist = true;

const store = (): Storage | null => { try { return persist ? window.localStorage : window.sessionStorage; } catch { return null; } };

export function loadTokens() {
  try {
    if (localStorage.getItem(K_REFRESH)) { persist = true; accessMem = localStorage.getItem(K_ACCESS); refreshMem = localStorage.getItem(K_REFRESH); return; }
    persist = false; accessMem = sessionStorage.getItem(K_ACCESS); refreshMem = sessionStorage.getItem(K_REFRESH);
  } catch { /* storage blocked */ }
}
export const hasTokens = () => !!accessMem && !!refreshMem;
export function setTokens(access: string, refresh: string, keep: boolean = persist) {
  accessMem = access; refreshMem = refresh; persist = keep;
  try {
    const other = keep ? sessionStorage : localStorage;
    other.removeItem(K_ACCESS); other.removeItem(K_REFRESH);
    store()?.setItem(K_ACCESS, access); store()?.setItem(K_REFRESH, refresh);
  } catch { /* ignore */ }
}
export function clearTokens() {
  accessMem = null; refreshMem = null;
  try { [localStorage, sessionStorage].forEach((s) => { s.removeItem(K_ACCESS); s.removeItem(K_REFRESH); }); } catch { /* ignore */ }
}

let onExpired: (() => void) | null = null;
export const setOnSessionExpired = (fn: (() => void) | null) => { onExpired = fn; };

// ---------------------------------------------------------------- helpers
const isPublic = (path: string) => PUBLIC_PATHS.includes(path);
const authHeader = (path: string): Record<string, string> => (!isPublic(path) && accessMem ? { Authorization: `Bearer ${accessMem}` } : {});

export function failure<T>(message: string, status = 0): ApiResult<T> {
  return { ok: false, status, message, data: null, errors: {}, raw: {} };
}

function parse<T>(res: AxiosResponse): ApiResult<T> {
  const body = res.data;
  if (body && typeof body === 'object' && !Array.isArray(body) && !(body instanceof Blob)) {
    const map = body as Record<string, unknown>;
    const hasStatus = 'status' in map;
    const ok = hasStatus ? map.status === true : res.status >= 200 && res.status < 300;
    let message = String(map.message ?? map.detail ?? '');
    if (!message && !ok) message = `Request failed (${res.status}).`;
    const errors: Record<string, string[]> = {};
    const e = map.errors;
    if (e && typeof e === 'object' && !Array.isArray(e)) {
      Object.entries(e as Record<string, unknown>).forEach(([k, v]) => {
        if (Array.isArray(v)) errors[k] = v.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x)));
        else if (v != null) errors[k] = [typeof v === 'object' ? JSON.stringify(v) : String(v)];
      });
    }
    return { ok, status: res.status, message, data: (hasStatus ? map.data ?? null : map) as T | null, errors, raw: map };
  }
  if (res.status >= 200 && res.status < 300) return { ok: true, status: res.status, message: '', data: (body ?? null) as T | null, errors: {}, raw: {} };
  return failure(`Request failed (${res.status}).`, res.status);
}

// ---------------------------------------------------------------- refresh (one at a time)
let refreshing: Promise<boolean> | null = null;

async function expire() { clearTokens(); onExpired?.(); }

async function doRefresh(): Promise<boolean> {
  if (!refreshMem) { await expire(); return false; }
  const used = refreshMem;
  try {
    const res = await client.post(EP.refresh, { refresh: used });
    const b = res.data as { status?: boolean; data?: { access?: string; refresh?: string } } | null;
    if (b?.status === true && b.data?.access && b.data?.refresh) { setTokens(b.data.access, b.data.refresh); return true; }
  } catch { return false; }
  await expire();
  return false;
}
function refreshOnce() {
  if (!refreshing) refreshing = doRefresh().finally(() => { refreshing = null; });
  return refreshing;
}

async function run<T>(path: string, send: () => Promise<AxiosResponse>): Promise<ApiResult<T>> {
  try {
    let res = await send();
    if (res.status === 401 && !isPublic(path) && hasTokens()) {
      if (await refreshOnce()) { res = await send(); if (res.status === 401) await expire(); }
    }
    return parse<T>(res);
  } catch (e) {
    if ((e as { code?: string }).code === 'ECONNABORTED') return failure('The server took too long to respond. Please try again.');
    return failure('Could not reach the server. Please try again in a moment.');
  }
}

// ---------------------------------------------------------------- public API
/** JSON POST. */
export function post<T = unknown>(path: string, body: Record<string, unknown> = {}): Promise<ApiResult<T>> {
  return run<T>(path, () => client.post(path, body, { headers: authHeader(path) }));
}

export interface UploadPart { field: string; file: File }

/** Multipart POST. null / undefined are skipped, booleans become "true" / "false". */
export function postForm<T = unknown>(path: string, fields: Record<string, unknown> = {}, files: UploadPart[] = []): Promise<ApiResult<T>> {
  return run<T>(path, () => {
    const form = new FormData();
    Object.entries(fields).forEach(([k, v]) => {
      if (v === null || v === undefined) return;
      if (Array.isArray(v)) v.forEach((x) => form.append(k, String(x)));
      else form.append(k, String(v));
    });
    files.forEach((f) => form.append(f.field, f.file, f.file.name));
    return client.post(path, form, { headers: authHeader(path) });
  });
}

/** POST that answers with a file. Success -> { blob, filename }. A JSON error body is read for its message. */
export async function postBlob(path: string, body: Record<string, unknown>, fallbackName: string): Promise<ApiResult<{ blob: Blob; filename: string }>> {
  const send = () => client.post(path, body, { headers: authHeader(path), responseType: 'blob' });
  try {
    let res = await send();
    if (res.status === 401 && (await refreshOnce())) res = await send();
    const blob = res.data as Blob;
    const type = String(res.headers['content-type'] ?? blob.type ?? '');
    if (res.status >= 200 && res.status < 300 && !type.includes('json')) {
      const cd = String(res.headers['content-disposition'] ?? '');
      const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
      return { ok: true, status: res.status, message: '', data: { blob, filename: m ? decodeURIComponent(m[1]) : fallbackName }, errors: {}, raw: {} };
    }
    let text = '';
    try { text = await blob.text(); } catch { /* ignore */ }
    try { const j = JSON.parse(text) as { message?: string }; return failure(j.message ?? `Request failed (${res.status}).`, res.status); }
    catch { return failure(`Request failed (${res.status}).`, res.status); }
  } catch {
    return failure('Could not reach the server. Please try again in a moment.');
  }
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** End this device's session (refresh token blacklisted). */
export async function endSession() {
  const refresh = refreshMem;
  if (refresh) await post(EP.logout, { refresh });
  clearTokens();
}
