/** Shared input sanitization & validation helpers for superadmin-web. */

export type InputKind = 'text' | 'digits' | 'decimal' | 'upper-alnum' | 'no-space';

export function sanitize(kind: InputKind | undefined, v: string): string {
  switch (kind) {
    case 'digits': return v.replace(/\D/g, '');
    case 'decimal': return v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');
    case 'upper-alnum': return v.toUpperCase().replace(/[^A-Z0-9]/g, '');
    case 'no-space': return v.replace(/\s/g, '');
    default: return v;
  }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const empty = (v: string) => v.trim() === '';
const wrap = (v: string, test: (s: string) => string): string => (empty(v) ? '' : test(v.trim()));

export const checkMobile = (v: string, label = 'Phone') =>
  wrap(v, (s) => (/^[6-9]\d{9}$/.test(s) ? '' : `${label} must be 10 digits and start with 6, 7, 8 or 9.`));

export const checkEmail = (v: string, label = 'Email') =>
  wrap(v, (s) => (EMAIL.test(s) ? '' : `Enter a valid ${label.toLowerCase()}.`));

export const checkPan = (v: string) =>
  wrap(v, (s) => (/^[A-Z]{5}\d{4}[A-Z]$/.test(s) ? '' : 'PAN must look like ABCDE1234F.'));

export const checkGst = (v: string) =>
  wrap(v, (s) => (/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(s) ? '' : 'GSTIN must be 15 characters, like 27ABCDE1234F1Z5.'));

export const checkReminderDays = (v: string) =>
  wrap(v, (s) => (/^\d+(\s*,\s*\d+)*$/.test(s) ? '' : 'Use comma-separated days like 0,1,3,5.'));

export function compact(obj: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  Object.entries(obj).forEach(([k, v]) => { if (v) out[k] = v; });
  return out;
}

/* ---------------------------------------------------------------- form rules (match the backend) */
/**
 * Each rule returns '' when the value is fine (or empty: add `required` for that) and a short message otherwise.
 * The backend still checks everything; these only catch obvious mistakes before a request.
 */
export type Rule = (v: string) => string;
const rx = (r: RegExp, msg: string): Rule => (v) => (empty(v) || r.test(v.trim()) ? '' : msg);

export const rules = {
  required: ((v) => (empty(v) ? 'Required.' : '')) as Rule,
  email: rx(EMAIL, 'Enter a valid email, like name@company.com.'),
  url: ((v) => {
    const s = v.trim();
    if (!s) return '';
    if (!/^https?:\/\//i.test(s)) return 'Start with https:// (or http://).';
    try { return new URL(s).hostname.includes('.') ? '' : 'Enter a full web address.'; } catch { return 'Enter a full web address.'; }
  }) as Rule,
  /** login mobile: 10 to 15 digits, optional leading + (backend field max 15) */
  mobile: rx(/^\+?[0-9]{10,15}$/, '10 to 15 digits (a leading + is fine).'),
  /** office phone: digits, spaces, + - ( ), 6 to 15 digits, max 20 characters */
  phone: ((v) => {
    const s = v.trim();
    if (!s) return '';
    if (!/^[0-9+\-\s()]+$/.test(s)) return 'Only digits, spaces and + - ( ).';
    const n = s.replace(/\D/g, '').length;
    return n >= 6 && n <= 15 && s.length <= 20 ? '' : '6 to 15 digits.';
  }) as Rule,
  pincode: rx(/^[1-9][0-9]{5}$/, '6 digits, not starting with 0.'),
  pan: rx(/^[A-Z]{5}[0-9]{4}[A-Z]$/i, 'PAN looks like ABCDE1234F.'),
  gstin: rx(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i, 'GSTIN looks like 27ABCDE1234F1Z5 (15 characters).'),
  version: rx(/^v?\d+(\.\d+){0,3}$/, 'Use a version like 1.4.2.'),
  planCode: rx(/^[A-Z0-9_-]{2,30}$/i, 'Letters, numbers, - or _ (2 to 30 characters).'),
  emailList: ((v) => {
    const bad = v.split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean).find((x) => !EMAIL.test(x));
    return bad ? `"${bad}" is not a valid email.` : '';
  }) as Rule,
  maxLen: (n: number): Rule => (v) => (v.length <= n ? '' : `At most ${n} characters.`),
  /** numbers: blank is fine; otherwise a number within [min, max], whole when int */
  num: (min = 0, max = Number.MAX_SAFE_INTEGER, int = false): Rule => (v) => {
    const s = String(v ?? '').trim();
    if (!s) return '';
    const n = Number(s);
    if (!Number.isFinite(n)) return 'Enter a number.';
    if (int && !Number.isInteger(n)) return 'Whole numbers only.';
    if (n < min) return `At least ${min}.`;
    if (n > max) return `At most ${max}.`;
    return '';
  },
};

/** First failing message for one value. */
export function check(value: unknown, ...list: Rule[]): string {
  const v = value == null ? '' : String(value);
  for (const r of list) { const m = r(v); if (m) return m; }
  return '';
}

/** Check a whole form: { field: [value, ...rules] } -> { field: [message] } (the backend's error shape). */
export function checkAll(spec: Record<string, [unknown, ...Rule[]]>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [k, [v, ...list]] of Object.entries(spec)) {
    const m = check(v, ...list);
    if (m) out[k] = [m];
  }
  return out;
}

/**
 * Number fields everywhere: no mouse-wheel or arrow-key nudging, no "e" / "+", and no minus sign unless the
 * field's min is below zero. Installed once at start-up (main.tsx).
 */
export function installNumberGuards() {
  const isNum = (t: EventTarget | null): t is HTMLInputElement => t instanceof HTMLInputElement && t.type === 'number';
  const negOk = (el: HTMLInputElement) => el.min !== '' && Number(el.min) < 0;
  document.addEventListener('wheel', (e) => {
    if (isNum(e.target) && document.activeElement === e.target) e.target.blur();
  }, { passive: true });
  document.addEventListener('keydown', (e) => {
    if (!isNum(e.target)) return;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'e' || e.key === 'E' || e.key === '+') { e.preventDefault(); return; }
    if (e.key === '-' && !negOk(e.target)) e.preventDefault();
  });
  document.addEventListener('paste', (e) => {
    if (!isNum(e.target)) return;
    const t = e.clipboardData?.getData('text') ?? '';
    if (/[eE+]/.test(t) || (t.includes('-') && !negOk(e.target))) e.preventDefault();
  });
}
