/**
 * Six separate digit boxes for verification codes. Typing moves to the next box, Backspace moves back,
 * arrow keys move, and pasting a whole code fills every box. Phones offer the code from SMS / email
 * through autocomplete="one-time-code".
 */
import { useEffect, useRef } from 'react';
import type { ClipboardEvent, KeyboardEvent } from 'react';

export default function OtpInput({ value, onChange, length = 6, autoFocus, disabled, invalid, onComplete }: {
  value: string;
  onChange: (v: string) => void;
  length?: number;
  autoFocus?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  onComplete?: (v: string) => void;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? '');

  useEffect(() => { if (autoFocus) refs.current[0]?.focus(); }, [autoFocus]);

  const focus = (i: number) => { const el = refs.current[Math.max(0, Math.min(length - 1, i))]; el?.focus(); el?.select(); };

  const set = (next: string) => {
    const v = next.replace(/\D/g, '').slice(0, length);
    onChange(v);
    if (v.length === length) onComplete?.(v);
  };

  const type = (i: number, raw: string) => {
    const d = raw.replace(/\D/g, '');
    if (!d) return;
    if (d.length > 1) { set(value.slice(0, i) + d); focus(i + d.length); return; }  // autofill / paste into one box
    const arr = digits.slice();
    arr[i] = d;
    set(arr.join('').slice(0, length));
    focus(i + 1);
  };

  const key = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const arr = digits.slice();
      if (arr[i]) { arr[i] = ''; onChange(arr.join('').replace(/\s/g, '')); }
      else if (i > 0) { arr[i - 1] = ''; onChange(arr.join('')); focus(i - 1); }
    } else if (e.key === 'ArrowLeft') { e.preventDefault(); focus(i - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); focus(i + 1); }
  };

  const paste = (e: ClipboardEvent<HTMLInputElement>) => {
    const d = e.clipboardData.getData('text').replace(/\D/g, '');
    if (!d) return;
    e.preventDefault();
    set(d);
    focus(d.length);
  };

  return (
    <div className={`otp ${invalid ? 'invalid' : ''}`} role="group" aria-label="Verification code">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          className={d ? 'filled' : ''}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={i === 0 ? length : 1}
          aria-label={`Digit ${i + 1}`}
          value={d}
          disabled={disabled}
          onChange={(e) => type(i, e.target.value)}
          onKeyDown={(e) => key(i, e)}
          onPaste={paste}
          onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  );
}
