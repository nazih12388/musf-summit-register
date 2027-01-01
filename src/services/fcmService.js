/**
 * Firebase Cloud Messaging (FCM) Web Push Service — Spark (Free) Plan
 * MUSF Union / Majlis Umariyya Wafy College
 *
 * - Uses VAPID key from VITE_FIREBASE_VAPID_KEY
 * - Registers /firebase-messaging-sw.js under /firebase-cloud-messaging-push-scope
 *   so it coexists cleanly with /sw.js
 * - Persists FCM token to Firestore users/{uid} without extra read/write loops
 * - Zero localStorage usage for shared state
 */
import { doc, setDoc, arrayUnion, serverTimestamp } from 'firebase/firestore';
import { signInAnonymously } from 'firebase/auth';
import { getMessaging, getToken, onMessage, isSupported } from 'firebase/messaging';
import { app, db, auth } from './firebase';

const DEFAULT_VAPID_KEY =
  'BNdUZw6_AE43Qa_IrNGiZ__flKgkvp3K6GOuoV3SwC_--DQTdGwN-sSC9F7ADEIBdbAEhOOBaHMCu5vDknroErg';

const FCM_SW_PATH = '/firebase-messaging-sw.js';
const FCM_SW_SCOPE = '/firebase-cloud-messaging-push-scope/';

let cachedSwRegistration = null;
let lastSyncedKey = '';
let activeForegroundUnsub = null;
const foregroundListeners = new Set();

function waitForSwActive(reg, timeoutMs = 2500) {
  if (!reg || reg.active) return Promise.resolve(reg);
  const worker = reg.installing || reg.waiting;
  if (!worker) return Promise.resolve(reg);
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(reg), timeoutMs);
    const onState = () => {
      if (worker.state === 'activated' || worker.state === 'redundant') {
        clearTimeout(timer);
        worker.removeEventListener('statechange', onState);
        resolve(reg);
      }
    };
    worker.addEventListener('statechange', onState);
  });
}

export function getVapidKey() {
  const envKey = import.meta.env?.VITE_FIREBASE_VAPID_KEY;
  return (typeof envKey === 'string' && envKey.trim()) ? envKey.trim() : DEFAULT_VAPID_KEY;
}

export function getNotificationPermissionState() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function isPushSupported() {
  if (typeof window === 'undefined') return false;
  if (!('Notification' in window) || !('serviceWorker' in navigator)) return false;
  try {
    return await isSupported();
  } catch {
    return false;
  }
}

export async function registerMessagingServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  if (cachedSwRegistration) return cachedSwRegistration;
  try {
    const existing = await navigator.serviceWorker.getRegistration(FCM_SW_SCOPE);
    if (existing) {
      await waitForSwActive(existing);
      cachedSwRegistration = existing;
      return existing;
    }
    const reg = await navigator.serviceWorker.register(FCM_SW_PATH, { scope: FCM_SW_SCOPE });
    await waitForSwActive(reg);
    cachedSwRegistration = reg;
    return reg;
  } catch (err) {
    console.warn('[FCM] Service worker registration notice:', err?.message || err);
    return null;
  }
}

async function saveFcmTokenToFirestore(uid, token, role) {
  if (!db || !uid || !token) return false;
  const syncKey = `${uid}::${token}`;
  if (lastSyncedKey === syncKey) return true;

  const payload = {
    fcmToken: token,
    fcmTokens: arrayUnion(token),
    pushEnabled: true,
    pushUpdatedAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
  if (role) {
    payload.role = role;
  }

  await setDoc(doc(db, 'users', uid), payload, { merge: true });
  lastSyncedKey = syncKey;
  return true;
}

/**
 * Prompts user for notification permission, retrieves FCM token with VAPID key,
 * and stores it in Firestore users/{uid}.
 */
export async function enablePushNotifications({ uid, role } = {}) {
  const supported = await isPushSupported();
  if (!supported) {
    return { ok: false, reason: 'unsupported', permission: getNotificationPermissionState() };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return { ok: false, reason: permission === 'denied' ? 'denied' : 'dismissed', permission };
  }

  if (!app) {
    return { ok: false, reason: 'no_firebase_app', permission };
  }

  const vapidKey = getVapidKey();
  if (!vapidKey) {
    return { ok: false, reason: 'missing_vapid_key', permission };
  }

  try {
    const swRegistration = await registerMessagingServiceWorker();
    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey,
      ...(swRegistration ? { serviceWorkerRegistration: swRegistration } : {})
    });

    if (!token) {
      return { ok: false, reason: 'no_token', permission };
    }

    let targetUid = uid || auth?.currentUser?.uid || null;
    if (!targetUid && auth) {
      try {
        const cred = await signInAnonymously(auth);
        targetUid = cred?.user?.uid || null;
      } catch {
        // Ignore anonymous sign-in fallback errors
      }
    }
    if (targetUid) {
      await saveFcmTokenToFirestore(targetUid, token, role);
    }

    return { ok: true, token, permission };
  } catch (err) {
    console.warn('[FCM] Failed to obtain/save token:', err?.message || err);
    return { ok: false, reason: err?.message || 'token_error', permission };
  }
}

/**
 * Silently refreshes and saves the FCM token if permission was already granted.
 * Never prompts the user or causes write loops.
 */
export async function syncExistingFcmToken({ uid, role } = {}) {
  if (getNotificationPermissionState() !== 'granted') return null;
  const targetUid = uid || auth?.currentUser?.uid || null;
  if (!targetUid) return null;
  const res = await enablePushNotifications({ uid: targetUid, role });
  return res.ok ? res.token : null;
}

/**
 * Displays a native OS/browser notification for an unseen Firestore notification
 * or foreground FCM message when permission is granted.
 */
export async function showNativeBrowserNotification({ title, body, tag, url = '/' } = {}) {
  if (getNotificationPermissionState() !== 'granted') return false;
  const safeTitle = String(title || 'MUSF Union Notice');
  const safeBody = String(body || '');
  const options = {
    body: safeBody,
    icon: '/musf-official-emblem.png',
    badge: '/musf-official-emblem.png',
    tag: tag || 'musf-union-notice',
    renotify: false,
    data: { url }
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg =
        (await navigator.serviceWorker.getRegistration(FCM_SW_SCOPE)) ||
        (await navigator.serviceWorker.getRegistration('/'));
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(safeTitle, options);
        return true;
      }
    }
  } catch {
    // Fallback to window.Notification below
  }

  try {
    const n = new Notification(safeTitle, options);
    n.onclick = () => {
      try {
        window.focus();
        n.close();
      } catch {
        // Ignore
      }
    };
    return true;
  } catch {
    return false;
  }
}

/**
 * Subscribes to foreground FCM messages while the app is open.
 */
export async function listenForegroundFcmMessages(onPayload) {
  if (typeof onPayload !== 'function') return () => {};
  const supported = await isPushSupported();
  if (!supported || !app) return () => {};

  foregroundListeners.add(onPayload);

  if (!activeForegroundUnsub) {
    try {
      const messaging = getMessaging(app);
      activeForegroundUnsub = onMessage(messaging, (payload) => {
        foregroundListeners.forEach((cb) => {
          try {
            cb(payload);
          } catch {
            // Ignore listener errors
          }
        });
      });
    } catch {
      activeForegroundUnsub = null;
    }
  }

  return () => {
    foregroundListeners.delete(onPayload);
    if (foregroundListeners.size === 0 && typeof activeForegroundUnsub === 'function') {
      try {
        activeForegroundUnsub();
      } catch {
        // Ignore
      }
      activeForegroundUnsub = null;
    }
  };
}

/**
 * Lightweight Free-Tier Push Sender Helper
 * Compatible with Google Apps Script Web App or any free serverless webhook.
 * Does NOT require Firebase Blaze plan / Cloud Functions.
 */
export async function sendFreeTierPushNotification({
  webhookUrl,
  title,
  body,
  tokens = [],
  audience = '',
  url = '/',
  data = {}
} = {}) {
  const endpoint =
    (typeof webhookUrl === 'string' && webhookUrl.trim()) ||
    (typeof import.meta.env?.VITE_FREE_PUSH_WEBHOOK_URL === 'string' &&
      import.meta.env.VITE_FREE_PUSH_WEBHOOK_URL.trim()) ||
    '';

  if (!endpoint) {
    return { ok: false, skipped: true, reason: 'No free-tier push webhook configured' };
  }

  const cleanTokens = Array.isArray(tokens) ? tokens.filter(Boolean) : [];
  if (cleanTokens.length === 0 && !audience) {
    return { ok: false, skipped: true, reason: 'No target FCM tokens or audience' };
  }

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        title: String(title || 'MUSF Union Notice'),
        body: String(body || ''),
        tokens: cleanTokens,
        audience: String(audience || 'all'),
        url: String(url || '/'),
        data: {
          ...data,
          audience: String(audience || 'all'),
          url: String(url || '/')
        }
      })
    });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, reason: err?.message || 'webhook_error' };
  }
}
