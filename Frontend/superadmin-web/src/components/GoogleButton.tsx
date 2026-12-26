/**
 * "Continue with Google" (batch 61). Uses Google Identity Services loaded from accounts.google.com;
 * the button hands back an ID token ("credential") that the backend checks. Only the public web
 * client ID is needed (VITE_GOOGLE_CLIENT_ID). No client secret belongs in a frontend.
 */
import { useEffect, useRef, useState } from 'react';

export const GOOGLE_CLIENT_ID: string = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() || '';

interface Gsi {
  accounts: { id: {
    initialize: (o: { client_id: string; callback: (r: { credential?: string }) => void; ux_mode?: string; auto_select?: boolean }) => void;
    renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
  } };
}
declare global { interface Window { google?: Gsi } }

let loading: Promise<void> | null = null;
function loadGsi(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true; s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => { loading = null; reject(new Error('gsi')); };
      document.head.appendChild(s);
    });
  }
  return loading;
}

/**
 * Renders nothing when no client ID is set. The visible button is our own plain "Continue with Google"
 * (no remembered name or email on it). Google's real button sits invisibly on top so the click still
 * opens Google's account chooser in a popup; the user picks the account there.
 */
export default function GoogleButton({ onToken, disabled, label = 'Continue with Google' }: { onToken: (idToken: string) => void; disabled?: boolean; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onToken);
  cb.current = onToken;
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let live = true;
    loadGsi().then(() => {
      if (!live || !ref.current || !window.google) return;
      window.google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: (r) => r.credential && cb.current(r.credential), ux_mode: 'popup', auto_select: false });
      const width = Math.min(400, Math.max(200, ref.current.clientWidth || 360));
      window.google.accounts.id.renderButton(ref.current, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', width });
      setState('ready');
    }).catch(() => live && setState('failed'));
    return () => { live = false; };
  }, []);

  if (!GOOGLE_CLIENT_ID) return null;
  return (
    <>
      <div className="or-line"><span>or</span></div>
      <div className={`google-wrap ${disabled ? 'off' : ''}`}>
        <button type="button" className="google-btn" tabIndex={-1} aria-hidden={state === 'ready'} disabled={disabled}>
          <GoogleMark size={18} /><span>{label}</span>
        </button>
        <div ref={ref} className="google-real" aria-label={label} />
      </div>
      {state === 'failed' && <div className="cell-sub" style={{ textAlign: 'center', marginTop: 8 }}>Google sign-in could not load. Check your connection.</div>}
    </>
  );
}

export function GoogleMark({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.9 6.2C12.5 13.6 17.8 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z" />
      <path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C1 16.6 0 20.2 0 24s1 7.4 2.7 10.8l7.9-6.2z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}
