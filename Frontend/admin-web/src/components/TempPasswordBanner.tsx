import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { Banner } from './Page';
import { useAuth } from '../core/auth';

const KEY = 'om_temp_pw_tip_hidden';

/** Batch 51: a reminder (never forced) for someone still signing in with the emailed temporary password. Hidden for this tab once closed. */
export function TempPasswordBanner() {
  const { profile } = useAuth();
  const { pathname } = useLocation();
  const [hidden, setHidden] = useState(() => { try { return window.sessionStorage.getItem(KEY) === '1'; } catch { return false; } });
  if (!profile?.password_is_temporary || hidden || pathname === '/change-password') return null;
  const hide = () => { setHidden(true); try { window.sessionStorage.setItem(KEY, '1'); } catch { /* optional */ } };
  return (
    <div className="temp-pw-tip">
      <Banner kind="warn">
        <span>You are using a temporary password. <Link to="/change-password">Set your own password</Link> to keep your account safe.</span>
        <button type="button" className="icon-btn" aria-label="Hide this reminder" onClick={hide}><X size={16} /></button>
      </Banner>
    </div>
  );
}
