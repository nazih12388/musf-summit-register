import React, { useEffect, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  enablePushNotifications,
  getNotificationPermissionState,
  isPushSupported
} from '../../services/fcmService';

export const PushPermissionPill = () => {
  const { currentUser } = useAuth();
  const [supported, setSupported] = useState(false);
  const [permission, setPermission] = useState(() => getNotificationPermissionState());
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);

  const userKey = currentUser?.id || currentUser?.username || '';
  useEffect(() => {
    if (!userKey) return;
    let mounted = true;
    const timer = setTimeout(() => {
      isPushSupported().then((ok) => {
        if (mounted) {
          setSupported(ok);
          setPermission(getNotificationPermissionState());
        }
      });
    }, 1500);
    return () => {
      mounted = false;
      clearTimeout(timer);
    };
  }, [userKey]);

  if (!currentUser || !supported || dismissed || permission !== 'default') {
    return null;
  }

  const handleEnable = async () => {
    setBusy(true);
    try {
      const res = await enablePushNotifications({ role: currentUser?.role });
      setPermission(res.permission || getNotificationPermissionState());
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed bottom-20 md:bottom-5 right-3 sm:right-5 z-40 max-w-[calc(100vw-24px)] animate-in fade-in slide-in-from-bottom-2">
      <div className="flex items-center gap-2.5 pl-3 pr-2 py-2 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-[#0E7C86]/30 shadow-lg">
        <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-[#0E7C86] dark:text-teal-300 flex items-center justify-center shrink-0">
          <BellRing className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-bold text-[#0F2A4A] dark:text-white leading-tight">
            Enable push notifications
          </div>
          <div className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-tight">
            Get union alerts on this device
          </div>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={handleEnable}
          className="px-3 py-1.5 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-50"
        >
          {busy ? 'Enabling...' : 'Allow'}
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer shrink-0"
          aria-label="Dismiss notification prompt"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
