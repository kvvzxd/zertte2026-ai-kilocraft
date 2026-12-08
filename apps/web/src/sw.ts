/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches, createHandlerBoundToURL } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';

declare const self: ServiceWorkerGlobalScope;

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// SPA navigation fallback; never intercept the API, auth callbacks or the APK download (a link click is a navigation).
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html'), { denylist: [/^\/api\//, /^\/download\//] }));

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') void self.skipWaiting();
});

// P3: every push must display a notification.
self.addEventListener('push', (event) => {
  const data = (() => {
    try {
      return event.data?.json() as { title?: string; body?: string; url?: string; tag?: string; image?: string } | undefined;
    } catch {
      return undefined;
    }
  })();
  event.waitUntil(
    self.registration.showNotification(data?.title ?? 'SaqBol', {
      body: data?.body ?? '',
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      tag: data?.tag,
      data: { url: data?.url ?? '/home' },
    }),
  );
});

// X6: only internal paths — no open redirects through notifications.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const raw = String((event.notification.data as { url?: string } | null)?.url ?? '/home');
  const path = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/home';
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const w of wins) {
        if ('focus' in w) {
          await (w as WindowClient).navigate(path);
          return (w as WindowClient).focus();
        }
      }
      return self.clients.openWindow(path);
    })(),
  );
});
