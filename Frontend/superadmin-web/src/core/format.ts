import { MEDIA_BASE_URL } from '../config/api';

const DT = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const DTT = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const NUM = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

export function fmtDate(v?: string | null) {
  if (!v) return '–';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v : DT.format(d);
}
export function fmtDateTime(v?: string | null) {
  if (!v) return '–';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v : DTT.format(d);
}
export function fmtNum(v?: string | number | null) {
  if (v === null || v === undefined || v === '') return '–';
  const n = Number(v);
  return Number.isNaN(n) ? String(v) : NUM.format(n);
}
export function fmtMoney(v?: string | number | null) {
  const s = fmtNum(v);
  return s === '–' ? s : `₹${s}`;
}
/** "2 h ago", "3 d ago". */
export function ago(v?: string | null) {
  if (!v) return '–';
  const ms = Date.now() - new Date(v).getTime();
  if (Number.isNaN(ms)) return v;
  const m = Math.round(ms / 60000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} d ago`;
  return fmtDate(v);
}
export function initials(name?: string | null) {
  const p = (name || '?').trim().split(/\s+/);
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() || '?';
}
export function fullName(u?: { first_name?: string | null; last_name?: string | null; username?: string | null } | null) {
  if (!u) return '–';
  const n = [u.first_name, u.last_name].filter(Boolean).join(' ').trim();
  return n || u.username || '–';
}
export function mediaUrl(value?: string | null): string | null {
  const v = (value || '').trim();
  if (!v) return null;
  if (/^(https?:|data:|blob:)/i.test(v)) return v;
  return MEDIA_BASE_URL ? MEDIA_BASE_URL + v.replace(/^\/+/, '') : null;
}
export function fileSize(bytes?: number | null) {
  if (!bytes && bytes !== 0) return '–';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
/** "FEATURE_REQUEST" -> "Feature Request" */
export function titleCase(code?: string | null) {
  if (!code) return '–';
  return code.toLowerCase().split(/[_\s]+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}
/** First message of a field error map, for inputs. */
export function fieldErr(errors: Record<string, string[]>, key: string) {
  return errors[key]?.[0];
}
