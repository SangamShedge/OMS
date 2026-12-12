import { useEffect, useState } from 'react';
import { registerWebDevice } from '../services/communications';
import { canUseWebPush, getWebPushToken } from './webPush';

export function useNotificationPush(accountId: number | undefined, onPush: (id: number | undefined, signal: AbortSignal) => void) {
  const available = canUseWebPush();
  const [permission, setPermission] = useState(() => available ? Notification.permission : 'denied');
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!available || accountId === undefined) return;
    let cancelled = false;
    let pending = false;
    let registered = '';
    async function register() {
      const currentPermission = Notification.permission;
      setPermission(currentPermission);
      if (currentPermission !== 'granted') { setActive(false); return; }
      if (pending) return;
      pending = true;
      try {
        const token = await getWebPushToken();
        if (cancelled) return;
        if (!token) { setActive(false); return; }
        if (token !== registered) {
          const result = await registerWebDevice(token);
          if (cancelled) return;
          if (!result.ok || !result.data?.is_active) { setActive(false); return; }
          registered = token;
        }
        setActive(true);
      } catch {
        if (!cancelled) setActive(false);
      } finally {
        pending = false;
      }
    }
    void register();
    window.addEventListener('focus', register);
    window.addEventListener('online', register);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', register);
      window.removeEventListener('online', register);
    };
  }, [accountId, available, permission]);

  useEffect(() => {
    if (!available || accountId === undefined) return;
    const controller = new AbortController();
    function onMessage(event: MessageEvent) {
      if (event.data?.type !== 'hrms-notifications-changed') return;
      const id = event.data.notificationId;
      onPush(Number.isSafeInteger(id) && id > 0 ? id : undefined, controller.signal);
    }
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => {
      controller.abort();
      navigator.serviceWorker.removeEventListener('message', onMessage);
    };
  }, [accountId, available, onPush]);

  return {
    active: available && permission === 'granted' && active,
    canEnable: available && permission === 'default',
    enable: async () => { try { setPermission(await Notification.requestPermission()); } catch { /* Polling remains active. */ } },
  };
}
