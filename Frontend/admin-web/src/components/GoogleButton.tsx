import { useEffect, useRef, useState } from 'react';
import { GOOGLE_CLIENT_ID, googleEnabled, loadGoogle } from '../core/google';

/**
 * The official "Continue with Google" button (batch 61). Calls onCredential with the id_token.
 * Renders nothing when VITE_GOOGLE_CLIENT_ID is not set. If the Google script cannot load, shows a quiet note.
 */
export function GoogleButton({ onCredential, disabled, text = 'continue_with' }: {
  onCredential: (idToken: string) => void; disabled?: boolean; text?: 'continue_with' | 'signin_with';
}) {
  const box = useRef<HTMLDivElement>(null);
  const cb = useRef(onCredential);
  cb.current = onCredential;
  const [failed, setFailed] = useState('');

  useEffect(() => {
    if (!googleEnabled()) return;
    let alive = true;
    loadGoogle().then((g) => {
      if (!alive || !box.current) return;
      g.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: (r) => { if (r.credential) cb.current(r.credential); }, cancel_on_tap_outside: true });
      const width = Math.min(400, Math.max(220, Math.round(box.current.getBoundingClientRect().width || 320)));
      g.accounts.id.renderButton(box.current, { type: 'standard', theme: 'outline', size: 'large', text, shape: 'rectangular', logo_alignment: 'center', width });
    }).catch((e: Error) => { if (alive) setFailed(e.message); });
    return () => { alive = false; };
  }, [text]);

  if (!googleEnabled()) return null;
  return (
    <div className={`google-btn ${disabled ? 'is-disabled' : ''}`} aria-busy={disabled || undefined}>
      <div className="auth-or" style={{ width: '100%' }}>or</div>
      <div ref={box} className="google-btn-slot" />
      {failed && <div className="small muted">{failed}</div>}
    </div>
  );
}
