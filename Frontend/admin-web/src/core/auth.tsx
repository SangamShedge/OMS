/**
 * auth.tsx: WHO IS LOGGED IN, and what they may do.
 * Wrap the app in <AuthProvider>; read it anywhere with `const { profile, can, ... } = useAuth()`.
 *
 * `status` drives which screen App.tsx shows:
 *   booting -> restoring a saved session   |  out -> Login   |  needOrg -> pick an organization
 *   noAccess -> account has no organization |  ready -> the panel
 *
 * Login steps: login -> my-organizations -> (pick one if more than one) -> my-profile.
 * `profile` holds the user, role and the list of permission codes.
 * `can('employee.update')` is true for the organization owner (owner has every permission) or when the role has it.
 * `canAny([...])` is true if any one matches (or the list is empty). Menu, routes and buttons all use these.
 * The server still checks every request; this only decides what to show.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  clearTokens, endDeviceSession, getSavedOrg, hasTokens, loadTokens, saveOrg, setActiveOrg, setOnOrgStopped, setOnRemoteLogout, setOnSessionExpired, setTokens,
} from './http';
import * as accounts from '../services/accounts';
import { clearLocationCache } from '../services/location';
import type { Organization, Profile } from '../models/accounts';
import type { ApiResult } from '../models/common';
import { clearWebPushToken } from './webPush';

export type AuthStatus = 'booting' | 'out' | 'needOrg' | 'noAccess' | 'ready' | 'stopped';

const TRUST_KEY = 'om_trusted_device';
const getTrusted = () => { try { return window.localStorage.getItem(TRUST_KEY); } catch { return null; } };
const setTrusted = (t?: string) => { if (!t) return; try { window.localStorage.setItem(TRUST_KEY, t); } catch { /* ignore */ } };

interface AuthValue {
  status: AuthStatus;
  profile: Profile | null;
  organizations: Organization[];
  /** the active organization (logo, name) */
  org: Organization | null;
  /** one-time message for the Login page */
  notice: string | null;
  clearNotice: () => void;
  /** remember = keep the login after the browser is closed */
  login: (username: string, password: string, remember: boolean) => Promise<ApiResult<accounts.LoginSuccess | accounts.TwoFactorChallenge>>;
  /** batch 61: "Continue with Google" with the Google button's id_token. Same answers as login. */
  loginGoogle: (id_token: string, remember: boolean) => Promise<ApiResult<accounts.LoginSuccess | accounts.TwoFactorChallenge>>;
  /** method RECOVERY = a recovery code (batch 61) */
  verify2fa: (challenge_token: string, code: string, trust_device: boolean, remember: boolean, method?: 'RECOVERY') => Promise<ApiResult<accounts.LoginSuccess>>;
  logout: () => Promise<void>;
  logoutAll: typeof accounts.logoutAllSessions;
  selectOrganization: (id: number) => Promise<string | null>;
  /** reload my-profile + organizations (after editing profile / organization) */
  refresh: () => Promise<void>;
  can: (code: string) => boolean;
  canAny: (codes?: string[]) => boolean;
}

const Ctx = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('booting');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const started = useRef(false);

  const reset = useCallback((message: string | null) => {
    void clearWebPushToken();
    setProfile(null);
    setOrganizations([]);
    setActiveOrg(null);
    clearLocationCache();
    setNotice(message);
    setStatus('out');
  }, []);

  const loadProfile = useCallback(async (): Promise<string | null> => {
    const p = await accounts.myProfile();
    if (!p.ok || !p.data) return p.status === 401 ? null : p.message;
    setProfile(p.data);
    const st = p.data.organization_status;
    // batch 50: a suspended / closed company. Its owner sees only the status page; everyone else is signed out.
    if (st && st.status !== 'ACTIVE') {
      if (st.is_owner) { setStatus('stopped'); return null; }
      return st.message || 'Your company account is not active. Contact your administrator.';
    }
    setStatus(p.data.organization ? 'ready' : 'noAccess');
    return null;
  }, []);

  /** organizations -> (organization choice) -> my-profile. Returns an error message or null. */
  const bootstrap = useCallback(async (): Promise<string | null> => {
    const orgs = await accounts.myOrganizations();
    if (!orgs.ok) return orgs.status === 401 ? null : orgs.message;
    const list = orgs.data ?? [];
    setOrganizations(list);
    if (list.length > 1) {
      const saved = getSavedOrg();
      if (saved && list.some((o) => o.id === saved)) {
        setActiveOrg(saved);
      } else {
        setActiveOrg(null);
        setProfile(null);
        setStatus('needOrg');
        return null;
      }
    } else {
      setActiveOrg(null); // single-organization users never send organization_id
    }
    return loadProfile();
  }, [loadProfile]);

  // start: restore the session
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    setOnSessionExpired(() => reset('Your session has expired. Please log in again.'));
    setOnRemoteLogout(() => reset(null));
    // a company endpoint said the company is stopped: owners go to the status page, others are signed out with the message
    let checking = false;
    setOnOrgStopped((message) => { if (checking) return; checking = true; void loadProfile().finally(() => { checking = false; }).then((err) => { if (err) { clearTokens(); reset(err || message); } }); });
    loadTokens();
    if (!hasTokens()) { setStatus('out'); return; }
    void bootstrap().then((err) => { if (err) reset(err); });
  }, [bootstrap, reset, loadProfile]);

  const finishTokens = useCallback(async (data: accounts.LoginSuccess, remember: boolean) => {
    setTrusted(data.trusted_device_token);
    setTokens(data.access, data.refresh, remember);
    saveOrg(null);
    setNotice(null);
    return bootstrap();
  }, [bootstrap]);

  // Password or Google sign-in answered: either a 2-step challenge (the Login page shows the code screen) or tokens.
  const afterFirstStep = useCallback(async (r: ApiResult<accounts.LoginSuccess | accounts.TwoFactorChallenge>, remember: boolean) => {
    if (!r.ok || !r.data) return r;
    if ('two_factor_required' in r.data && r.data.two_factor_required) {
      return r;
    }
    const data = r.data as accounts.LoginSuccess;
    if (!data.access || !data.refresh) {
      return { ...r, ok: false, message: 'Sign-in failed: missing tokens.', data: null };
    }
    const err = await finishTokens(data, remember);
    if (err) {
      clearTokens();
      reset(null);
      return { ...r, ok: false, message: err, data: null };
    }
    return r;
  }, [finishTokens, reset]);

  const login = useCallback(async (username: string, password: string, remember: boolean) => {
    const r = await accounts.login(username, password, getTrusted());
    return afterFirstStep(r, remember);
  }, [afterFirstStep]);

  const loginGoogle = useCallback(async (id_token: string, remember: boolean) => {
    const r = await accounts.loginGoogle(id_token, getTrusted());
    return afterFirstStep(r, remember);
  }, [afterFirstStep]);

  const verify2fa = useCallback(async (challenge_token: string, code: string, trust_device: boolean, remember: boolean, method?: 'RECOVERY') => {
    const r = await accounts.verify2fa(challenge_token, code, trust_device, method);
    if (!r.ok || !r.data) return r;
    if (!r.data.access || !r.data.refresh) {
      return { ...r, ok: false, message: 'Verification failed: missing tokens.', data: null };
    }
    const err = await finishTokens(r.data, remember);
    if (err) {
      clearTokens();
      reset(null);
      return { ...r, ok: false, message: err, data: null };
    }
    return r;
  }, [finishTokens, reset]);

  const logout = useCallback(async () => {
    const result = await endDeviceSession();
    reset(result && !result.ok ? 'Signed out locally. Server sign-out could not be confirmed.' : null);
  }, [reset]);

  const logoutAll = useCallback(async () => {
    const result = await accounts.logoutAllSessions();
    if (result.ok) { clearTokens(); reset(null); }
    return result;
  }, [reset]);

  const selectOrganization = useCallback(async (id: number) => {
    // Fetch the new profile without changing the scope of requests from the current page.
    const result = await accounts.myProfile(id);
    if (!result.ok || !result.data) return result.message || 'Could not switch organizations.';
    if (!hasTokens() || result.data.organization?.id !== id) return 'This organization could not be opened.';
    saveOrg(id);
    setActiveOrg(id);
    clearLocationCache();
    setProfile(result.data);
    setStatus('ready');
    return null;
  }, []);

  const refresh = useCallback(async () => {
    const orgs = await accounts.myOrganizations();
    if (orgs.ok && orgs.data) setOrganizations(orgs.data);
    await loadProfile();
  }, [loadProfile]);

  const value = useMemo<AuthValue>(() => {
    const perms = new Set(profile?.permissions ?? []);
    const can = (code: string) => !!profile && (profile.is_org_owner || perms.has(code));
    const org = organizations.find((o) => o.id === profile?.organization?.id) ?? null;
    return {
      status, profile, organizations, org, notice,
      clearNotice: () => setNotice(null),
      login, loginGoogle, verify2fa, logout, logoutAll, selectOrganization, refresh,
      can,
      canAny: (codes) => !codes || codes.length === 0 || codes.some(can),
    };
  }, [status, profile, organizations, notice, login, loginGoogle, verify2fa, logout, logoutAll, selectOrganization, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used inside AuthProvider');
  return v;
}
