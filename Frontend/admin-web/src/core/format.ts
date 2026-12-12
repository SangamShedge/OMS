/**
 * format.ts: HOW THINGS ARE SHOWN. Dates (dd MMM yyyy), times (hh:mm a), money (Rs, Indian grouping),
 * and a dash for empty values. Formats themselves are set in config/appConfig.ts.
 * `apiDate(date)` makes the yyyy-MM-dd text the API expects. Use these everywhere; never format by hand in a page.
 */
import { format, parseISO, isValid } from 'date-fns';
import { DATE_FORMAT, DATETIME_FORMAT, TIME_FORMAT } from '../config/appConfig';

/** The ONLY place date / time / money formats live. */
function toDate(v: string | null | undefined): Date | null {
  if (!v) return null;
  const d = parseISO(v); // 'Z' / '+05:30' timestamps become the viewer's local time when formatted
  return isValid(d) ? d : null;
}

export const fmtDate = (v: string | null | undefined) => { const d = toDate(v); return d ? format(d, DATE_FORMAT) : '—'; };
export const fmtTime = (v: string | null | undefined) => { const d = toDate(v); return d ? format(d, TIME_FORMAT) : '—'; };
export const fmtDateTime = (v: string | null | undefined) => { const d = toDate(v); return d ? format(d, DATETIME_FORMAT) : '—'; };

/** Date for the API: yyyy-MM-dd */
export const apiDate = (d: Date) => format(d, 'yyyy-MM-dd');

/** Indian grouping: ₹1,23,456 */
export const fmtMoney = (v: number | null | undefined) =>
  v == null ? '—' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v);

/** Whole numbers without ".00" */
export const fmtDays = (v: number | null | undefined) =>
  v == null ? '—' : Number.isInteger(v) ? String(v) : String(v);

export const orDash = (v: string | number | null | undefined) =>
  v === null || v === undefined || String(v).trim() === '' ? '—' : String(v);

/** 485 -> "8h 05m"; 0 -> "0m"; null -> "—" */
export const fmtMinutes = (m: number | null | undefined) => {
  if (m == null) return '—';
  const h = Math.floor(m / 60), r = m % 60;
  return h ? `${h}h ${String(r).padStart(2, '0')}m` : `${r}m`;
};

/** "09:30:00" -> "09:30 AM" (shift and settings times have no date) */
export const fmtClock = (v: string | null | undefined) => {
  if (!v) return '—';
  const [h, m] = v.split(':').map(Number);
  const d = new Date(2000, 0, 1, h, m);
  return format(d, TIME_FORMAT);
};

// ---------------------------------------------------------------- payroll money
/** "28000.00" | number | null -> number (0 when empty) */
export const num = (v: string | number | null | undefined) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

/** ₹28,000.50 : rupees with paise, Indian grouping (payslip amounts). */
export const fmtInr = (v: string | number | null | undefined) =>
  v == null || v === '' ? '—' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num(v));

/** Yearly package as lakhs: 622500 -> "₹6.23 LPA" (1 LPA = 1,00,000 a year). Crores above 1,00,00,000. */
export const fmtLpa = (annual: string | number | null | undefined) => {
  if (annual == null || annual === '') return '—';
  const a = num(annual);
  if (a >= 1e7) return `₹${(a / 1e7).toFixed(2)} Cr`;
  return `₹${(a / 1e5).toFixed(2)} LPA`;
};

/** A date as YYYY-MM-DD in the browser's own time zone (toISOString would give the UTC day). */
export const localIso = (d: Date = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
