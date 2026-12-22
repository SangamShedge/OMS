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
