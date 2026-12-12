# My Office HRMS Admin Web

## Workspace and backend

- Open the frontend root in VS Code. On Windows it is `D:\S_Projects\Angular_Pr\admin-web`.
- This is the React, TypeScript and Vite admin panel. `src/` contains the app and `public/` contains static files and the Firebase service worker.
- Django backend repository: https://github.com/quivonex-backup/office_management_test
- Django URL comments describe the intended callers. `#A` marks admin-web routes, a `perm: <code>` comment identifies the permission for a restricted action, `#S` or `#SU` marks super-admin routes outside this app, and `#E` marks employee self-service routes that admin-web can reuse for the corresponding workflow. Verify access in the view and its permission checks.
- Review `backend/app/communications/` for notification routes, serializers, queries and FCM payloads. Check the active backend revision before assuming a contract from an older copy. Keep backend edits separate unless the task requires them.
- Respect existing worktree changes. Make focused changes using existing components, service helpers and theme tokens. Preserve authentication, authorization and organization scoping. Do not commit, push or deploy unless asked.

## Local development

- Use Node 24.12.0 or newer within the 24.x line for the packaged Firebase dependencies.
- Run `npm ci` when dependencies need to be installed, `npm run dev` for local development and `npm run build` for validation.
- Firebase public Web configuration belongs in `.env.local` beside `package.json`. Use `.env.example` for variable names. Do not include real credentials, tokens or private keys in logs or commits. The Firebase Admin service-account JSON belongs on the Django server.
- Report the files changed, commands run and what was verified. Distinguish builds and simulated checks from live delivery and browser verification.

## Notifications

- Start with `public/firebase-messaging-sw.js`, `src/core/webPush.ts`, `src/core/useNotificationPush.ts`, `src/components/NotificationBell.tsx`, `src/services/communications.ts` and `src/pages/notifications/useOpenNotification.ts`.
- Existing endpoints include `POST /communications/device-token/register/` with `device_type: WEB`, `POST /communications/notifications/unread-count/` and `POST /communications/notifications/list/`.
- The signed-in foreground app should show the incoming notification title, a short body, an Open action and a dismiss control. Dismissing leaves it unread. Fetch preview content through the authenticated API. A push event can carry the notification ID, which must be matched to the returned row.
- Keep background browser alerts generic to protect message content. Preserve the notification list and existing deep links.
- Retain the 30-second visible-tab fallback when push cannot register. After registration, use incoming push events to refresh the badge and preview. Successful token registration alone does not prove delivery.
- When debugging an updated worker, check which script is active and which is waiting before changing registration or unsubscribing. Verify foreground and background behavior separately.
