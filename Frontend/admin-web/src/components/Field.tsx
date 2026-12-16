import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { InfoTip } from './InfoTip';
import { inputModeOf, sanitize } from '../core/validate';
import type { InputKind } from '../core/validate';

interface Base { label: string; error?: string; required?: boolean; hint?: string; disabled?: boolean; /** plain-words explanation shown behind an "i" icon next to the label */ info?: ReactNode }

function Wrap({ id, label, error, required, hint, info, children }: Base & { id: string; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}{required && <span className="req"> *</span>}{info && <InfoTip>{info}</InfoTip>}</label>
      {children}
      {hint && !error && <span className="hint">{hint}</span>}
      {error && <span className="err" role="alert">{error}</span>}
    </div>
  );
}

/** A helpful example when the page gave none: the expected format, never a guess at the content. */
function autoPlaceholder(label: string, kind?: InputKind, type?: string, multiline?: boolean): string | undefined {
  const l = label.toLowerCase();
  if (type === 'email' || /e-?mail/.test(l)) return 'name@company.com';
  if (type === 'password') return undefined;
  if (kind === 'phone' || /mobile|phone|contact number|whatsapp/.test(l)) return '10-digit mobile number';
  if (/\bpan\b/.test(l)) return 'ABCDE1234F';
  if (/ifsc/.test(l)) return 'HDFC0001234';
  if (/gstin|\bgst\b/.test(l)) return '22AAAAA0000A1Z5';
  if (/upi/.test(l)) return 'name@bank';
  if (/pin ?code|postal/.test(l)) return '6-digit PIN code';
  if (/\buan\b/.test(l)) return '12-digit UAN';
  if (/account number/.test(l)) return 'Bank account number';
  if (/website|url|link/.test(l)) return 'https://';
  if (kind === 'percent' || /%/.test(l)) return '0 to 100';
  if (kind === 'decimal' || kind === 'signed-decimal') return /₹|amount|salary|ctc|fee|price|cost|pay|bonus|limit|gross|net|value/.test(l) ? '0.00' : '0';
  if (kind === 'digits') return /day/.test(l) ? 'Number of days' : /minute/.test(l) ? 'Minutes' : /hour/.test(l) ? 'Hours' : undefined;
  if (multiline) return /reason/.test(l) ? 'Write a short reason' : /note|comment|remark|feedback/.test(l) ? 'Add a short note (optional)' : /description|details|about/.test(l) ? 'A few words about it' : undefined;
  return undefined;
}

export function TextField(p: Base & {
  value: string; onChange: (v: string) => void; type?: string; placeholder?: string;
  maxLength?: number; kind?: InputKind; digitsOnly?: boolean; multiline?: boolean; rows?: number; autoComplete?: string;
  autoFocus?: boolean; onEnter?: () => void; onBlur?: () => void; uppercase?: boolean; right?: ReactNode; left?: ReactNode;
}) {
  const id = useId();
  const [reveal, setReveal] = useState(false);
  const isPassword = p.type === 'password';
  const common = {
    id, value: p.value, disabled: p.disabled, placeholder: p.placeholder ?? autoPlaceholder(p.label, p.kind, p.type, p.multiline), maxLength: p.maxLength,
    autoComplete: p.autoComplete, autoFocus: p.autoFocus, onBlur: p.onBlur,
    'aria-invalid': !!p.error,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      let v = e.target.value;
      if (p.digitsOnly) v = v.replace(/\D/g, '');
      if (p.uppercase) v = v.toUpperCase();
      v = sanitize(p.kind, v);
      p.onChange(v);
    },
  };
  return (
    <Wrap id={id} {...p}>
      {p.multiline ? (
        <textarea className={`textarea ${p.error ? 'invalid' : ''}`} rows={p.rows ?? 3} {...common} />
      ) : (
        <div className={`input-wrap ${p.left ? 'has-left' : ''}`}>
          {p.left && <span className="input-icon">{p.left}</span>}
          <input
            className={`input ${p.error ? 'invalid' : ''}`}
            type={isPassword && reveal ? 'text' : p.type ?? 'text'}
            inputMode={p.digitsOnly ? 'numeric' : p.kind ? inputModeOf(p.kind) : undefined}
            onKeyDown={(e) => { if (e.key === 'Enter' && p.onEnter) p.onEnter(); }}
            {...common}
          />
          {p.right ?? (isPassword && (
            <button type="button" className="eye-btn" tabIndex={-1} aria-label={reveal ? 'Hide password' : 'Show password'} aria-pressed={reveal}
              onMouseDown={(e) => e.preventDefault()} onClick={() => setReveal((v) => !v)}>
              {reveal ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          ))}
        </div>
      )}
    </Wrap>
  );
}

export interface Option { value: string; label: string }

export function SelectField(p: Base & {
  value: string; onChange: (v: string) => void; options: Option[]; placeholder?: string; allowEmpty?: boolean;
}) {
  const id = useId();
  return (
    <Wrap id={id} {...p}>
      <select id={id} className={`select ${p.error ? 'invalid' : ''}`} value={p.value} disabled={p.disabled}
        onChange={(e) => p.onChange(e.target.value)} aria-invalid={!!p.error}>
        {(p.allowEmpty ?? true) && <option value="">{p.placeholder ?? (p.label && p.label.length <= 28 && !/\b(to|by|for|of|in|on|at|is|from|when|if)\b|\?/i.test(p.label) ? `Choose ${p.label.replace(/\s*\(.*\)$/, '').toLowerCase()}` : 'Choose…')}</option>}
        {p.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Wrap>
  );
}

/** value is yyyy-MM-dd (the same text the API wants) or ''. */
export function DateField(p: Base & { value: string; onChange: (v: string) => void; min?: string; max?: string }) {
  const id = useId();
  return (
    <Wrap id={id} {...p}>
      <input id={id} type="date" className={`input ${p.error ? 'invalid' : ''}`} value={p.value} min={p.min} max={p.max}
        disabled={p.disabled} onChange={(e) => p.onChange(e.target.value)} aria-invalid={!!p.error} />
    </Wrap>
  );
}

/** value is HH:mm (the same text the API accepts) or ''. */
export function TimeField(p: Base & { value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <Wrap id={id} {...p}>
      <input id={id} type="time" className={`input ${p.error ? 'invalid' : ''}`} value={p.value}
        disabled={p.disabled} onChange={(e) => p.onChange(e.target.value)} aria-invalid={!!p.error} />
    </Wrap>
  );
}

export function Toggle({ label, hint, info, checked, onChange, disabled }: {
  label: string; hint?: string; info?: ReactNode; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean;
}) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="track" />
      <span>
        <span className="t-label">{label}{info && <InfoTip>{info}</InfoTip>}</span>
        {hint && <span className="hint" style={{ display: 'block' }}>{hint}</span>}
      </span>
    </label>
  );
}

export function CheckField({ label, hint, checked, onChange, disabled }: {
  label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean;
}) {
  return (
    <label className="checkbox">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <b style={{ fontWeight: 600 }}>{label}</b>
        {hint && <span className="hint" style={{ display: 'block' }}>{hint}</span>}
      </span>
    </label>
  );
}
