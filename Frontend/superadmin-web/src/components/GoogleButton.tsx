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

/** Renders nothing when no client ID is set. */
export default function GoogleButton({ onToken, disabled }: { onToken: (idToken: string) => void; disabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onToken);
  cb.current = onToken;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let live = true;
    loadGsi().then(() => {
      if (!live || !ref.current || !window.google) return;
      window.google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: (r) => r.credential && cb.current(r.credential), ux_mode: 'popup' });
      const width = Math.min(400, ref.current.parentElement?.clientWidth || 360);
      window.google.accounts.id.renderButton(ref.current, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', logo_alignment: 'center', width });
    }).catch(() => live && setFailed(true));
    return () => { live = false; };
  }, []);

  if (!GOOGLE_CLIENT_ID) return null;
  if (failed) return <div className="cell-sub" style={{ textAlign: 'center' }}>Google sign-in could not load.</div>;
  return (
    <>
      <div className="or-line"><span>or</span></div>
      <div ref={ref} className="google-btn" style={disabled ? { pointerEvents: 'none', opacity: 0.6 } : undefined} />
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
