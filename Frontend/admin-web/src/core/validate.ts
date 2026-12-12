/**
 * Field rules in ONE place.
 *  - `sanitize(kind, text)` runs while typing: characters that do not belong are never accepted
 *    (e.g. letters in a mobile number).
 *  - the `check*` functions run on Save and return an error message, or '' when fine.
 * The server validates again; these only stop obvious mistakes early.
 * To change a rule (for example allow 12-digit mobiles) change it here and it applies everywhere.
 */
export type InputKind =
  | 'text' | 'name' | 'digits' | 'decimal' | 'signed-decimal' | 'upper-alnum' | 'no-space' | 'phone' | 'percent';

export function sanitize(kind: InputKind | undefined, v: string): string {
  switch (kind) {
    case 'name': return v.replace(/[^\p{L}\s.'-]/gu, '').replace(/\s{2,}/g, ' ');
    case 'digits': return v.replace(/\D/g, '');
    case 'phone': return v.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
    case 'decimal': return v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');
    case 'signed-decimal': {
      const neg = v.startsWith('-');
      const d = v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');
      return (neg ? '-' : '') + d;
    }
    case 'percent': { // 0-88 with up to 2 decimals: never more than 2 whole digits, never above 88
      const d = v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');
      const [w, ...r] = d.split('.');
      const out = r.length ? `${w.slice(0, 2)}.${r.join('').slice(0, 2)}` : w.slice(0, 2);
      return Number(out) > 88 ? out.slice(0, -1) : out;
    }
    case 'upper-alnum': return v.toUpperCase().replace(/[^A-Z0-9]/g, '');
    case 'no-space': return v.replace(/\s/g, '');
    default: return v;
  }
}

export const inputModeOf = (k?: InputKind): 'numeric' | 'decimal' | 'tel' | 'text' =>
  k === 'digits' ? 'numeric' : k === 'decimal' || k === 'signed-decimal' || k === 'percent' ? 'decimal' : k === 'phone' ? 'tel' : 'text';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Opt = { required?: boolean };
const empty = (v: string) => v.trim() === '';
const wrap = (v: string, o: Opt | undefined, label: string, test: (s: string) => string): string => {
  if (empty(v)) return o?.required ? `${label} is required.` : '';
  return test(v.trim());
};

export const checkRequired = (v: string, label: string) => (empty(v) ? `${label} is required.` : '');
export const checkName = (v: string, label: string, o?: Opt) =>
  wrap(v, o, label, (s) => (s.length < 2 ? `${label} is too short.` : ''));
export const checkMobile = (v: string, label = 'Mobile', o?: Opt) =>
  wrap(v, o, label, (s) => (/^[6-9]\d{9}$/.test(s) ? '' : `${label} must be 10 digits and start with 6, 7, 8 or 9.`));
export const checkEmail = (v: string, label = 'Email', o?: Opt) =>
  wrap(v, o, label, (s) => (EMAIL.test(s) ? '' : `Enter a valid ${label.toLowerCase()}.`));
export const checkPincode = (v: string, o?: Opt) =>
  wrap(v, o, 'Pincode', (s) => (/^[1-9]\d{5}$/.test(s) ? '' : 'Pincode must be 6 digits.'));
export const checkPan = (v: string, o?: Opt) =>
  wrap(v, o, 'PAN', (s) => (/^[A-Z]{5}\d{4}[A-Z]$/.test(s) ? '' : 'PAN looks like ABCDE1234F.'));
export const checkIfsc = (v: string, o?: Opt) =>
  wrap(v, o, 'IFSC', (s) => (/^[A-Z]{4}0[A-Z0-9]{6}$/.test(s) ? '' : 'IFSC looks like HDFC0001234.'));
export const checkGst = (v: string, o?: Opt) =>
  wrap(v, o, 'GST number', (s) => (/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(s) ? '' : 'GST number must be 15 characters, like 27ABCDE1234F1Z5.'));
export const checkUan = (v: string, o?: Opt) =>
  wrap(v, o, 'PF UAN', (s) => (/^\d{12}$/.test(s) ? '' : 'PF UAN must be 12 digits.'));
export const checkAccount = (v: string, o?: Opt) =>
  wrap(v, o, 'Account number', (s) => (/^\d{9,18}$/.test(s) ? '' : 'Account number must be 9 to 18 digits.'));
export const checkUrl = (v: string, o?: Opt) =>
  wrap(v, o, 'Website', (s) => (/^https?:\/\/[^\s.]+\.[^\s]{2,}$/i.test(s) ? '' : 'Website must start with http:// or https://'));
export const checkUpi = (v: string, o?: Opt) =>
  wrap(v, o, 'UPI ID', (s) => (/^[\w.\-]{2,}@[A-Za-z]{2,}$/.test(s) ? '' : 'UPI ID looks like name@bank.'));
export const checkPassword = (v: string, label = 'Password') =>
  v.length < 8 ? `${label} must be at least 8 characters.` : '';

/** Login accepts a username OR an email in the same box. */
export function checkLoginId(v: string): string {
  const s = v.trim();
  if (!s) return 'Enter your username or email.';
  if (s.includes('@') && !EMAIL.test(s)) return 'That email address looks incomplete.';
  return '';
}

/** Latitude / longitude: both or neither, inside the valid range (same rule as the server). */
export function checkLatLng(lat: string, lng: string): { latitude?: string; longitude?: string } {
  const out: { latitude?: string; longitude?: string } = {};
  const a = lat.trim(), b = lng.trim();
  if (!a && !b) return out;
  if (!a || !b) { out.latitude = 'Enter latitude and longitude together, or leave both empty.'; return out; }
  const la = Number(a), lo = Number(b);
  if (Number.isNaN(la) || la < -90 || la > 90) out.latitude = 'Latitude must be between -90 and 90.';
  if (Number.isNaN(lo) || lo < -180 || lo > 180) out.longitude = 'Longitude must be between -180 and 180.';
  return out;
}

/** Suggest a short, editable code from up to three characters per word. */
export function suggestCode(name: string): string {
  const normalized = name.normalize('NFKD').replace(/\p{M}/gu, '').toUpperCase();
  const words = normalized.match(/[A-Z0-9]+/g) ?? [];
  return words.map((word) => word.slice(0, 3)).join('_').slice(0, 30).replace(/_$/, '');
}

/** The server stores 6 decimals. */
export const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

/** Drop empty-string errors so `Object.keys(errs).length` means "has problems". */
export function compact(errs: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(Object.entries(errs).filter(([, v]) => !!v)) as Record<string, string>;
}

/** Landline or mobile: 8 to 15 digits, optional leading +. */
export const checkPhone = (v: string, label = 'Phone', o?: { required?: boolean }) =>
  wrap(v, o, label, (s) => (/^\+?\d{8,15}$/.test(s) ? '' : `${label} must be 8 to 15 digits.`));
