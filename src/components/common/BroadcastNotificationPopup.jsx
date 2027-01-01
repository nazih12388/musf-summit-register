import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { isNotificationForUser } from '../../utils/notifications';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  Bell,
  BellRing,
  Sparkles,
  X,
  CheckCheck,
  Megaphone,
  Calendar,
  ShieldCheck,
  ExternalLink
} from 'lucide-react';
import {
  enablePushNotifications,
  getNotificationPermissionState,
  listenForegroundFcmMessages,
  showNativeBrowserNotification,
  syncExistingFcmToken
} from '../../services/fcmService';

export const BroadcastNotificationPopup = React.memo(({ setActiveTab }) => {
  const { currentUser } = useAuth();
  const {
    notifications = [],
    seenNotificationIds = [],
    userNotifsLoaded = false,
    markNotificationsSeen,
    markNotificationRead,
    wings = []
  } = useApp();
  const { tr } = useLanguage();

  // In-memory queue of popups currently open during this screen mount (ZERO localStorage / sessionStorage)
  const [queuedPopupIds, setQueuedPopupIds] = useState([]);
  const [forceOpen, setForceOpen] = useState(false);
  const [selectedNotifId, setSelectedNotifId] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [pushPerm, setPushPerm] = useState(() => getNotificationPermissionState());
  const [pushBusy, setPushBusy] = useState(false);
  const recordedSeenInMountRef = useRef(new Set());

  const userIdentityKeys = useMemo(() => {
    if (!currentUser) return [];
    return [
      currentUser.id,
      currentUser.studentId,
      currentUser.username,
      currentUser.cicNo
    ].filter(Boolean);
  }, [currentUser]);

  // Listen for manual bell / ticker clicks to open notifications anytime
  useEffect(() => {
    const handleOpenModal = (e) => {
      if (e?.detail?.notifId) {
        setSelectedNotifId(e.detail.notifId);
      }
      setForceOpen(true);
    };
    window.addEventListener('musf:open-notifications', handleOpenModal);
    return () => window.removeEventListener('musf:open-notifications', handleOpenModal);
  }, []);

  // Filter relevant notifications for current user
  const relevantNotifs = useMemo(() => {
    if (!currentUser) return [];
    return notifications.filter(n => isNotificationForUser(n, currentUser));
  }, [notifications, currentUser]);

  // Reset per-mount tracking when logged-in user switches
  const currentUserIdentityKey = userIdentityKeys[0] || '';
  const prevUserKeyRef = useRef(currentUserIdentityKey);
  useEffect(() => {
    if (prevUserKeyRef.current !== currentUserIdentityKey) {
      prevUserKeyRef.current = currentUserIdentityKey;
      recordedSeenInMountRef.current = new Set();
      setQueuedPopupIds([]);
      setForceOpen(false);
      setCurrentIndex(0);
    }
  }, [currentUserIdentityKey]);

  // Genuinely unseen notifications backed strictly by Firestore (/users/{uid}.seenNotificationIds + notif.seenBy/readBy)
  const unseenPopupNotifs = useMemo(() => {
    if (!currentUser || !userNotifsLoaded) return [];
    return relevantNotifs.filter(n => {
      if (!n?.id) return false;
      if (seenNotificationIds.includes(n.id)) return false;
      if (recordedSeenInMountRef.current.has(n.id)) return false;

      const readBy = Array.isArray(n.readBy) ? n.readBy : [];
      const seenBy = Array.isArray(n.seenBy) ? n.seenBy : [];
      const hasInteracted = userIdentityKeys.some(
        k => readBy.includes(k) || seenBy.includes(k)
      );
      if (hasInteracted) return false;

      const isBroadcast =
        !n.userId ||
        ['all', 'students', 'leaders', 'judges'].includes(String(n.userId).toLowerCase());
      if (!isBroadcast && n.read) return false;

      return true;
    });
  }, [relevantNotifs, currentUser, userNotifsLoaded, seenNotificationIds, userIdentityKeys]);

  // Defer FCM token sync & foreground listener setup until after initial Home render (1.5s)
  const currentUserRole = currentUser?.role || null;
  useEffect(() => {
    if (!currentUserIdentityKey) return;
    let cancelled = false;
    let unsubscribe = () => {};

    const startPushSetup = () => {
      if (cancelled) return;
      const perm = getNotificationPermissionState();
      setPushPerm(perm);
      if (perm === 'granted') {
        syncExistingFcmToken({ role: currentUserRole });
      }
      listenForegroundFcmMessages((payload) => {
        const title = payload?.notification?.title || payload?.data?.title;
        const body = payload?.notification?.body || payload?.data?.body;
        if (title) {
          showNativeBrowserNotification({
            title,
            body,
            tag: payload?.data?.notifId ? `musf-notif-${payload.data.notifId}` : 'musf-union-push'
          });
        }
      }).then((unsub) => {
        if (cancelled) {
          if (typeof unsub === 'function') unsub();
        } else {
          unsubscribe = typeof unsub === 'function' ? unsub : () => {};
        }
      });
    };

    const timerId = setTimeout(() => {
      if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(startPushSetup, { timeout: 1000 });
      } else {
        startPushSetup();
      }
    }, 1500);

    return () => {
      cancelled = true;
      clearTimeout(timerId);
      unsubscribe();
    };
  }, [currentUserIdentityKey, currentUserRole]);

  const handleEnablePushFromPopup = async () => {
    setPushBusy(true);
    try {
      const res = await enablePushNotifications({ role: currentUser?.role });
      setPushPerm(res.permission || getNotificationPermissionState());
    } finally {
      setPushBusy(false);
    }
  };

  // As soon as genuinely unseen notifications arrive, queue them to show AND persist as seen in Firestore immediately
  useEffect(() => {
    if (!currentUser || !userNotifsLoaded || unseenPopupNotifs.length === 0) return;
    const newlyShownIds = unseenPopupNotifs
      .map(n => n.id)
      .filter(id => !recordedSeenInMountRef.current.has(id));

    if (newlyShownIds.length === 0) return;
    newlyShownIds.forEach(id => recordedSeenInMountRef.current.add(id));

    setQueuedPopupIds(prev => Array.from(new Set([...prev, ...newlyShownIds])));
    markNotificationsSeen?.(newlyShownIds, userIdentityKeys);

    // Trigger native browser/system notification for the newest genuinely unseen item
    const newestUnseen = unseenPopupNotifs[0];
    if (newestUnseen && getNotificationPermissionState() === 'granted') {
      showNativeBrowserNotification({
        title: newestUnseen.title || 'MUSF Union Notice',
        body: newestUnseen.message || '',
        tag: `musf-notif-${newestUnseen.id}`
      });
    }
  }, [currentUser, userNotifsLoaded, unseenPopupNotifs, markNotificationsSeen, userIdentityKeys]);

  const queuedNotifs = useMemo(
    () => relevantNotifs.filter(n => queuedPopupIds.includes(n.id)),
    [relevantNotifs, queuedPopupIds]
  );

  const activeList = forceOpen ? relevantNotifs : queuedNotifs;

  // Find index of targeted notification if selected manually
  useEffect(() => {
    if (selectedNotifId && activeList.length > 0) {
      const idx = activeList.findIndex(n => n.id === selectedNotifId);
      if (idx >= 0) setCurrentIndex(idx);
    }
  }, [selectedNotifId, activeList]);

  const currentNotif = activeList[currentIndex] || activeList[0] || null;

  const handleDismiss = (notifId) => {
    if (!notifId) {
      setForceOpen(false);
      return;
    }
    const myId = currentUser?.id || currentUser?.studentId || currentUser?.username || 'user';
    markNotificationsSeen?.([notifId], userIdentityKeys);
    markNotificationRead?.(notifId, myId);

    setQueuedPopupIds(prev => prev.filter(id => id !== notifId));

    if (forceOpen) {
      setForceOpen(false);
      setSelectedNotifId(null);
    } else if (currentIndex >= activeList.length - 1) {
      setCurrentIndex(0);
    }
  };

  const handleDismissAll = () => {
    const myId = currentUser?.id || currentUser?.studentId || currentUser?.username || 'user';
    const allIds = activeList.map(n => n.id).filter(Boolean);
    if (allIds.length > 0) {
      markNotificationsSeen?.(allIds, userIdentityKeys);
      allIds.forEach(id => markNotificationRead?.(id, myId));
    }
    setQueuedPopupIds(prev => prev.filter(id => !allIds.includes(id)));
    setForceOpen(false);
    setSelectedNotifId(null);
    setCurrentIndex(0);
  };

  const handleActionClick = (targetTab) => {
    if (targetTab && typeof setActiveTab === 'function') {
      setActiveTab(targetTab);
    }
    if (currentNotif) {
      handleDismiss(currentNotif.id);
    } else {
      setForceOpen(false);
    }
  };

  if (!currentNotif) return null;

  const wing = currentNotif.metadata?.wingId
    ? wings.find(w => w.id === currentNotif.metadata.wingId)
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5 bg-slate-950/65 animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-lg bg-white dark:bg-[#0F1B2B] rounded-3xl shadow-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden">
        {/* Top Accent Stripe */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#0E7C86] via-amber-400 to-[#0E7C86]" />

        <div className="p-5 sm:p-7 space-y-5">
          {/* Header Row: Badge & Dismiss Icon */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-tr from-[#0F2A4A] to-[#0E7C86] text-white flex items-center justify-center shadow-md shrink-0">
                <Bell className="w-5 h-5 animate-bounce" />
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-400 border-2 border-white dark:border-slate-900 animate-ping" />
              </div>
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-[11px] font-extrabold text-[#0E7C86] dark:text-teal-300 uppercase tracking-wider">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    <span>{tr('Official Union Notice', 'ഔദ്യോഗിക അറിയിപ്പ്')}</span>
                  </span>
                  {wing && (
                    <span
                      className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider text-white shadow-2xs"
                      style={{ backgroundColor: wing.color || '#0E7C86' }}
                    >
                      {wing.shortName || wing.name}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  <span>{new Date(currentNotif.timestamp).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  {currentNotif.timestamp && (
                    <span>• {new Date(currentNotif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {pushPerm === 'default' && (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={handleEnablePushFromPopup}
                  className="px-2.5 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-[11px] font-semibold text-[#0E7C86] dark:text-teal-300 inline-flex items-center gap-1 hover:bg-teal-100 transition cursor-pointer disabled:opacity-50"
                  title="Enable push notifications"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  <span>{pushBusy ? 'Enabling...' : 'Enable notifications'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleDismiss(currentNotif.id)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                title="Close announcement"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Animated Notification Content Area */}
          <div className="space-y-3 pt-1">
            {/* Animated Title Text with Radiant Shimmer */}
            <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-snug tracking-tight bg-gradient-to-r from-[#0F2A4A] via-[#0E7C86] to-cyan-500 dark:from-white dark:via-teal-200 dark:to-cyan-300 bg-clip-text text-transparent animate-gradient-x">
              {currentNotif.title}
            </h2>

            {/* Stylized Animated Message Card */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0E7C86] dark:text-teal-400">
                <Megaphone className="w-3.5 h-3.5 shrink-0" />
                <span>{tr('Announcement Message', 'സന്ദേശം')}</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed font-normal whitespace-pre-line">
                {currentNotif.message}
              </p>
            </div>

            {/* Pagination if multiple notices exist */}
            {activeList.length > 1 && (
              <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                <span>
                  Notice {currentIndex + 1} of {activeList.length}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={currentIndex === 0}
                    onClick={() => setCurrentIndex(prev => Math.max(0, prev - 1))}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-[11px] font-semibold cursor-pointer transition"
                  >
                    &larr; Prev
                  </button>
                  <button
                    type="button"
                    disabled={currentIndex >= activeList.length - 1}
                    onClick={() => setCurrentIndex(prev => Math.min(activeList.length - 1, prev + 1))}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-[11px] font-semibold cursor-pointer transition"
                  >
                    Next &rarr;
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2.5">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 self-start sm:self-center font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>
                {currentNotif.author
                  ? `${tr('Posted by', 'നൽകിയത്')}: ${currentNotif.author}${currentNotif.authorDesignation ? ` (${currentNotif.authorDesignation})` : ''}`
                  : tr('Verified Official Notice', 'ഔദ്യോഗിക അറിയിപ്പ്')}
              </span>
            </span>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              {currentNotif.metadata?.linkTab && (
                <button
                  type="button"
                  onClick={() => handleActionClick(currentNotif.metadata.linkTab)}
                  className="px-3.5 py-2.5 rounded-xl border border-[#0E7C86]/30 bg-teal-50/70 dark:bg-teal-950/40 text-[#0E7C86] dark:text-teal-300 text-xs font-bold flex items-center justify-center gap-1 transition hover:bg-teal-100 dark:hover:bg-teal-900/60 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{tr('Open Details', 'വിവരങ്ങൾ കാണുക')}</span>
                </button>
              )}

              {activeList.length > 1 && (
                <button
                  type="button"
                  onClick={handleDismissAll}
                  className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  {tr('Dismiss All', 'എല്ലാം ഒഴിവാക്കുക')}
                </button>
              )}

              <button
                type="button"
                onClick={() => handleDismiss(currentNotif.id)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0F2A4A] to-[#0E7C86] hover:from-[#163860] hover:to-[#128a95] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-teal-900/10 transition active:scale-95 cursor-pointer"
              >
                <CheckCheck className="w-4 h-4 text-emerald-300" />
                <span>{tr('I have read this', 'മനസ്സിലായി (Dismiss)')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
