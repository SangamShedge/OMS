/**
 * google.ts: "Continue with Google" (batch 61).
 * Uses Google Identity Services (https://accounts.google.com/gsi/client). Only the PUBLIC web client ID is needed:
 *   .env.local  ->  VITE_GOOGLE_CLIENT_ID=<web client id>.apps.googleusercontent.com
 * No client secret is used anywhere: the button gives an id_token ("credential") and the server checks it.
 * Empty / missing client ID = the Google button is not shown.
 * Google Cloud console: add every site URL (and http://localhost:5173 for dev) to the web client's
 * "Authorized JavaScript origins", otherwise the button reports "origin not allowed".
 */
export const GOOGLE_CLIENT_ID: string = String(import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim();
export const googleEnabled = () => GOOGLE_CLIENT_ID.length > 0;

interface GsiButtonOptions { type?: string; theme?: string; size?: string; text?: string; shape?: string; logo_alignment?: string; width?: number }
interface Gsi {
  accounts: { id: {
    initialize: (o: { client_id: string; callback: (r: { credential?: string }) => void; ux_mode?: string; auto_select?: boolean; cancel_on_tap_outside?: boolean }) => void;
    renderButton: (el: HTMLElement, o: GsiButtonOptions) => void;
    disableAutoSelect: () => void;
  } };
}
declare global { interface Window { google?: Gsi } }

let loading: Promise<Gsi> | null = null;
/** Loads the Google script once. Rejects when it cannot load (offline, blocked). */
export function loadGoogle(): Promise<Gsi> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  if (loading) return loading;
  loading = new Promise<Gsi>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true; s.defer = true;
    s.onload = () => (window.google?.accounts?.id ? resolve(window.google) : reject(new Error('Google sign-in did not load.')));
    s.onerror = () => { loading = null; reject(new Error('Google sign-in could not load. Check the connection.')); };
    document.head.appendChild(s);
  });
  return loading;
}

/** Friendly text for the server's data.reason on login/google/ refusals (the server message is used when known). */
export const GOOGLE_REASON: Record<string, string> = {
  NO_ACCOUNT: 'No account uses this Google email. Ask your company admin to add you.',
  OTHER_GOOGLE_ACCOUNT: 'Your login is linked to a different Google account. Use that one, or sign in with your password.',
  GOOGLE_OFF: 'Sign-in with Google is switched off. Sign in with your password.',
  GOOGLE_OFF_FOR_COMPANY: 'Your company does not allow sign-in with Google. Sign in with your password.',
  NOT_CONFIGURED: 'Google sign-in is not set up on the server yet. Sign in with your password.',
  BAD_TOKEN: 'Google sign-in did not complete. Please try again.',
  WRONG_AUDIENCE: 'This site is not set up for Google sign-in. Sign in with your password.',
  EMAIL_NOT_VERIFIED: 'Your Google email is not verified. Verify it with Google, or sign in with your password.',
};
