/**
 * Login state. The backend does not say in the login answer whether a user is a super admin
 * (is_superuser is not serialized), so after login we call a super-admin-only API
 * (support/su/settings/ with an empty body, which only reads) and turn everyone else away.
 */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { clearTokens, endSession, hasTokens, loadTokens, setOnSessionExpired, setTokens } from './http';
import * as api from '../services/api';
import type { Profile } from '../services/models';

interface AuthState {
  ready: boolean;
  profile: Profile | null;
  signIn: (username: string, password: string, remember: boolean) => Promise<string | null>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  notice: string;
}

const Ctx = createContext<AuthState>(null as unknown as AuthState);
const NOT_SU = 'This console is only for platform super admins.';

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

  const signIn = useCallback(async (username: string, password: string, remember: boolean) => {
    setNotice('');
    const r = await api.login(username.trim(), password);
    if (!r.ok || !r.data) return r.message || 'Sign in failed.';
    setTokens(r.data.access, r.data.refresh, remember);
    const su = await verifySuper();
    if (su) { await endSession(); return su; }
    const p = await api.myProfile();
    setProfile(p.ok && p.data ? p.data : (r.data.user as Profile));
    return null;
  }, []);

  const signOut = useCallback(async () => {
    await endSession();
    setProfile(null);
  }, []);

  return <Ctx.Provider value={{ ready, profile, signIn, signOut, refreshProfile, notice }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
