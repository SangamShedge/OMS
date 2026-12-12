const notificationsUrl = new URL('/notifications', self.location.origin).href;
const icon = '/brand/mo-favicon.png';

self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    let notificationId;
    try {
      const id = event.data?.json()?.data?.notification_id;
      if (typeof id === 'string' && /^\d+$/.test(id)) {
        const value = Number(id);
        if (Number.isSafeInteger(value) && value > 0) notificationId = value;
      }
    } catch {
      // Even a push without valid JSON refreshes the unread count.
    }
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const window of windows) {
      window.postMessage({
        type: 'hrms-notifications-changed',
        notificationId: window.visibilityState === 'visible' ? notificationId : undefined,
      });
    }
    if (windows.some((window) => window.visibilityState === 'visible')) return;

    // Keep work details out of browser notifications, including on shared devices.
    await self.registration.showNotification('My Office HRMS', {
      body: 'Open My Office HRMS to check your notifications.',
      icon,
      tag: 'hrms-notifications',
    });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find((window) => window.url === notificationsUrl) ?? windows[0];
    if (existing) {
      if (existing.url !== notificationsUrl) await existing.navigate(notificationsUrl);
      await existing.focus();
    } else {
      await self.clients.openWindow(notificationsUrl);
    }
  })());
});
