/**
 * Login state. The backend does not say in the login answer whether a user is a super admin
 * (is_superuser is not serialized), so after login we call a super-admin-only API
 * (support/su/settings/ with an empty body, which only reads) and turn everyone else away.
 */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { clearTokens, endSession, hasTokens, loadTokens, setOnSessionExpired, setTokens } from './http';
import * as api from '../services/api';
import type { LoginSuccess, TwoFactorChallenge } from '../services/api';
import type { Profile } from '../services/models';

const TRUST_KEY = 'su_trusted_device';
const getTrusted = () => { try { return localStorage.getItem(TRUST_KEY); } catch { return null; } };
const setTrusted = (t?: string) => { if (!t) return; try { localStorage.setItem(TRUST_KEY, t); } catch { /* ignore */ } };

export type SignInResult =
  | { ok: true }
  | { ok: false; error: string }
  | { ok: false; challenge: TwoFactorChallenge; message: string };

interface AuthState {
  ready: boolean;
  profile: Profile | null;
  signIn: (username: string, password: string, remember: boolean) => Promise<SignInResult>;
  signInGoogle: (idToken: string, remember: boolean) => Promise<SignInResult>;
  complete2fa: (challenge_token: string, code: string, trust_device: boolean, remember: boolean, recovery?: boolean) => Promise<{ ok: boolean; status: number; error?: string }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  notice: string;
}

const Ctx = createContext<AuthState>(null as unknown as AuthState);
const NOT_SU = 'This console is only for platform super admins.';
/** Friendly text for login/google/ refusals (data.reason). Anything else shows the server's message. */
const GOOGLE_REASONS: Record<string, string> = {
  NO_ACCOUNT: 'No login uses this Google email. Sign in with your username and password.',
  OTHER_GOOGLE_ACCOUNT: 'This login is linked to a different Google account.',
  GOOGLE_OFF: 'Google sign-in is turned off for the platform.',
  NOT_CONFIGURED: 'Google sign-in is not set up on the server.',
  BAD_TOKEN: 'Google sign-in failed. Please try again.',
  WRONG_AUDIENCE: 'This Google client ID is not allowed by the server.',
  EMAIL_NOT_VERIFIED: 'Verify your Google email first.',
};

async function verifySuper(): Promise<string | null> {
  const r = await api.supportSettings();
  if (r.ok) return null;
  if (r.status === 403) return NOT_SU;
  return r.message || 'Could not verify your access.';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [notice, setNotice] = useState('');

  const refreshProfile = useCallback(async () => {
    const r = await api.myProfile();
    if (r.ok && r.data) setProfile(r.data);
  }, []);

  useEffect(() => {
    setOnSessionExpired(() => { setProfile(null); setNotice('Your session has ended. Please sign in again.'); });
    loadTokens();
    (async () => {
      if (hasTokens()) {
        const [p, su] = await Promise.all([api.myProfile(), verifySuper()]);
        if (p.ok && p.data && !su) setProfile(p.data);
        else if (su === NOT_SU) { clearTokens(); setNotice(su); }
      }
      setReady(true);
    })();
    return () => setOnSessionExpired(null);
  }, []);

  const finishLogin = useCallback(async (data: LoginSuccess, remember: boolean): Promise<string | null> => {
    if (!data.access || !data.refresh) return 'Sign in failed: missing tokens.';
    setTrusted(data.trusted_device_token);
    setTokens(data.access, data.refresh, remember);
    const su = await verifySuper();
    if (su) { await endSession(); return su; }
    const p = await api.myProfile();
    setProfile(p.ok && p.data ? p.data : (data.user as Profile));
    return null;
  }, []);

  const signIn = useCallback(async (username: string, password: string, remember: boolean): Promise<SignInResult> => {
    setNotice('');
    const r = await api.login(username.trim(), password, getTrusted());
    if (!r.ok || !r.data) return { ok: false, error: r.message || 'Sign in failed.' };
    if ('two_factor_required' in r.data && r.data.two_factor_required) {
      return { ok: false, challenge: r.data, message: r.message || 'Enter the verification code.' };
    }
    const err = await finishLogin(r.data as LoginSuccess, remember);
    return err ? { ok: false, error: err } : { ok: true };
  }, [finishLogin]);

  /** batch 61: same answers as signIn (tokens or the 2-step challenge); refusals carry data.reason. */
  const signInGoogle = useCallback(async (idToken: string, remember: boolean): Promise<SignInResult> => {
    setNotice('');
    const r = await api.loginGoogle(idToken, getTrusted());
    if (!r.ok || !r.data) {
      const reason = String((r.raw as { data?: { reason?: string } }).data?.reason ?? '');
      return { ok: false, error: GOOGLE_REASONS[reason] || r.message || 'Google sign-in failed.' };
    }
    if ('two_factor_required' in r.data && r.data.two_factor_required) {
      return { ok: false, challenge: r.data, message: r.message || 'Enter the verification code.' };
    }
    const err = await finishLogin(r.data as LoginSuccess, remember);
    return err ? { ok: false, error: err } : { ok: true };
  }, [finishLogin]);

  const complete2fa = useCallback(async (challenge_token: string, code: string, trust_device: boolean, remember: boolean, recovery = false) => {
    const r = await api.verify2fa(challenge_token, code, trust_device, recovery ? 'RECOVERY' : undefined);
    if (!r.ok || !r.data) return { ok: false, status: r.status, error: r.message || 'Invalid code.' };
    const err = await finishLogin(r.data, remember);
    return err ? { ok: false, status: 403, error: err } : { ok: true, status: 200 };
  }, [finishLogin]);

  const signOut = useCallback(async () => {
    await endSession();
    setProfile(null);
  }, []);

  return <Ctx.Provider value={{ ready, profile, signIn, signInGoogle, complete2fa, signOut, refreshProfile, notice }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
