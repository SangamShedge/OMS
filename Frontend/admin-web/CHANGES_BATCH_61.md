# Batch 61 in the admin panel (Dec 24, 2026)

Backend: OMS-TEST-BACKEND (batch 61: 2-step sign-in, authenticator app, recovery codes, Google sign-in).
Built on the repo version of Dec 24 (commit 990d58a). Also wires the batch 57 "my security" endpoints that were
not used yet (security/my/, my/two-factor/, my/devices/revoke/, security/unlock/).

## Setup
- `.env.local`: `VITE_GOOGLE_CLIENT_ID=<web client id>.apps.googleusercontent.com` (public; no client secret anywhere).
  Empty = no Google button. Name added to `.env.example`.
- Google Cloud: add every admin site URL + `http://localhost:5173` to the web client's Authorized JavaScript origins.
- Server `.env`: `GOOGLE_CLIENT_IDS=<web>,<android>,<ios>` (backend side).
- New package: `qrcode.react` (QR for the authenticator app). Run `npm install`.
  The Google button uses Google's own script (accounts.google.com/gsi/client), no package.

## Sign-in (pages/auth/Login.tsx, core/auth.tsx, core/google.ts, components/GoogleButton.tsx)
- "Continue with Google" under the password form -> accounts/login/google/ {id_token, trusted_device_token}.
  Same answers as login/ (tokens or the 2-step code screen). Clear messages for NO_ACCOUNT, OTHER_GOOGLE_ACCOUNT,
  GOOGLE_OFF, GOOGLE_OFF_FOR_COMPANY, NOT_CONFIGURED, BAD_TOKEN, WRONG_AUDIENCE, EMAIL_NOT_VERIFIED.
- Code screen: channel APP -> "Enter the 6-digit code from your authenticator app" (no resend timer).
  "Send code by email instead" (methods has EMAIL) -> resend-2fa {method: EMAIL}; "Use a recovery code"
  (methods has RECOVERY) -> verify-2fa {method: RECOVERY}. email_sent false / 502 -> the message is shown.

## Sign-in security (new page /security; account menu, Settings hub "Your account", Ctrl+K)
- 2-step sign-in: company rule, where codes come from, own on/off switch when the rule is Optional (password asked).
- Authenticator app: set up (password -> QR + key -> 6-digit code) -> 10 recovery codes shown once with Copy /
  Download / "I saved them"; New recovery codes; Turn off (password + app or recovery code).
- Google: linked / not linked, Remove (password). Logins without a password (Google sign-up) are not asked for one
  and see how to set one.
- Trusted devices: list with Forget / Forget all. Password-expired banner.

## Security settings (pages/settings/SecuritySettings.tsx)
- New card "How people can sign in": Email codes, Authenticator app (at least one stays on), Sign in with Google
  (greyed out "Not set up on the server" when google_available is false).
- Note on who follows the admin rule.
- Fix: 0 in "Lockout after attempts" (never lock) and other number boxes was turned back into the default.

## Employee page (pages/employees/LoginBox.tsx, Login box)
- "Unlock sign-in" (security/unlock/) and "Reset 2-step sign-in" (security/two-factor/reset/) with the tick
  "Allow one sign-in without a code (24 hours)". Both need employee.update. The owner can only be reset by the super admin.

Checked: tsc clean; browser run against the batch 61 backend: app setup with a real TOTP code, 10 recovery codes,
sign-in with the app challenge, sign-in with a recovery code, email fallback message, security settings save
(at-least-one rule, lockout 0), reset 2-step with the 24-hour skip, unlock. The Google button renders; a real
Google sign-in needs a browser on an authorised origin.
