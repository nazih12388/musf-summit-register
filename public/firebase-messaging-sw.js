/**
 * Firebase Cloud Messaging Service Worker (Spark Free Plan)
 * MUSF Union / Majlis Umariyya Wafy College
 *
 * Handles background push notifications on mobile & desktop PWAs.
 * Registered under scope '/firebase-cloud-messaging-push-scope' so it
 * coexists cleanly with the offline app-shell worker (/sw.js).
 */
/* eslint-disable no-undef */
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyBmnBkjqOHO65RdMP3RmARuoTlySqZsDO0',
  authDomain: 'musf-wafy-union.firebaseapp.com',
  projectId: 'musf-wafy-union',
  storageBucket: 'musf-wafy-union.firebasestorage.app',
  messagingSenderId: '445889651347',
  appId: '1:445889651347:web:60695ca24786faf790e366',
  measurementId: 'G-6N1SMDDJSK'
});

const messaging = firebase.messaging();

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

messaging.onBackgroundMessage((payload) => {
  const title = payload?.notification?.title || payload?.data?.title || 'MUSF Union Notice';
  const body = payload?.notification?.body || payload?.data?.body || 'You have a new union notification.';
  const tag = payload?.data?.tag || (payload?.data?.notifId ? `musf-notif-${payload.data.notifId}` : 'musf-union-push');
  const targetUrl = payload?.fcmOptions?.link || payload?.data?.url || '/';

  self.registration.showNotification(title, {
    body,
    icon: 'https://musf-wafy-union.web.app/musf-official-emblem.png',
    badge: 'https://musf-wafy-union.web.app/musf-official-emblem.png',
    tag,
    renotify: false,
    data: { url: targetUrl, notifId: payload?.data?.notifId || null }
  });
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if (targetUrl && targetUrl !== '/' && 'navigate' in client) {
            return client.navigate(targetUrl);
          }
          return client;
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
