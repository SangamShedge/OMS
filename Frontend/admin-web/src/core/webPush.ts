const env = import.meta.env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  appId: env.VITE_FIREBASE_APP_ID,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
};
const vapidKey = env.VITE_FIREBASE_VAPID_KEY;
let connection: ReturnType<typeof connect> | undefined;

export function canUseWebPush() {
  return Object.values(config).every(Boolean) && !!vapidKey && window.isSecureContext &&
    'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
}

async function connect() {
  const [appSdk, sdk] = await Promise.all([
    import('firebase/app'),
    import('firebase/messaging'),
  ]);
  if (!await sdk.isSupported()) throw new Error('Firebase Messaging is unsupported.');
  return { sdk, messaging: sdk.getMessaging(appSdk.initializeApp(config)) };
}

export async function getWebPushToken() {
  if (!canUseWebPush() || Notification.permission !== 'granted') return null;
  connection ??= connect().catch((error: unknown) => { connection = undefined; throw error; });
  const { sdk, messaging } = await connection;
  await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  const serviceWorkerRegistration = await navigator.serviceWorker.ready;
  if (!serviceWorkerRegistration.active?.scriptURL.endsWith('/firebase-messaging-sw.js')) return null;
  return sdk.getToken(messaging, { vapidKey, serviceWorkerRegistration });
}

export async function clearWebPushToken() {
  if (!canUseWebPush()) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration('/');
    if (!registration?.active?.scriptURL.endsWith('/firebase-messaging-sw.js')) return;
    const subscription = await registration.pushManager.getSubscription();
    await subscription?.unsubscribe();
    if (connection) {
      const { sdk, messaging } = await connection;
      await sdk.deleteToken(messaging);
    }
  } catch {
    // A network failure must not block sign-out.
  }
}
