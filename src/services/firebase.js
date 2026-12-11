/**
 * Backend Storage and Firebase Config for MUSF Summit Register
 * Majlis Umariyya Wafy College
 */
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  initializeFirestore,
  getFirestore,
  connectFirestoreEmulator,
  persistentLocalCache,
  persistentMultipleTabManager
} from 'firebase/firestore';
import { getAuth, connectAuthEmulator } from 'firebase/auth';

export const firebaseConfig = {
  apiKey: "AIzaSyBmnBkjqOHO65RdMP3RmARuoTlySqZsDO0",
  authDomain: "musf-wafy-union.firebaseapp.com",
  projectId: "musf-wafy-union",
  storageBucket: "musf-wafy-union.firebasestorage.app",
  messagingSenderId: "445889651347",
  appId: "1:445889651347:web:60695ca24786faf790e366",
  measurementId: "G-6N1SMDDJSK"
};

// Safe initialization of Primary Firebase App
let primaryApp;
try {
  primaryApp = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
} catch (appErr) {
  console.error('[Firebase] Primary App initialization error:', appErr);
  try {
    primaryApp = getApp();
  } catch {
    primaryApp = null;
  }
}

export const app = primaryApp;

// Safe initialization of Firestore with multi-tab persistent cache fallback
let firestoreDb = null;
if (app) {
  try {
    firestoreDb = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager()
      })
    });
  } catch {
    try {
      firestoreDb = getFirestore(app);
    } catch {
      firestoreDb = null;
    }
  }
}

export const db = firestoreDb;

// Check if explicitly running against local Firebase Emulators (never true in production)
export const isEmulatorMode = import.meta.env?.VITE_USE_EMULATORS === 'true';

// Check if running in local preview mode
export const isLocalPreview = typeof window !== 'undefined' && (
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1' ||
  Boolean(import.meta.env?.DEV)
);

if (firestoreDb && isEmulatorMode && typeof window !== 'undefined') {
  try {
    connectFirestoreEmulator(firestoreDb, '127.0.0.1', 8080);
  } catch { }
}

// Enable remote Firebase Auth in emulator mode or when explicitly enabled via env
export const isFirebaseAuthEnabled = isEmulatorMode || (!isLocalPreview && import.meta.env?.VITE_ENABLE_FIREBASE_AUTH === 'true');

// Safe initialization of Primary Auth
let primaryAuth = null;
let authInitError = null;

if (app && isFirebaseAuthEnabled) {
  try {
    primaryAuth = getAuth(app);
    if (isEmulatorMode && typeof window !== 'undefined') {
      try {
        connectAuthEmulator(primaryAuth, 'http://127.0.0.1:9099', { disableWarnings: true });
      } catch { }
    }
  } catch (err) {
    console.error('[Firebase] Auth initialization failed:', err);
    authInitError = err;
    primaryAuth = null;
  }
} else if (isLocalPreview) {
  // In local preview without emulators, avoid Identity Toolkit HTTP 400 errors
  primaryAuth = null;
  authInitError = null;
}

export const auth = primaryAuth;
export const getAuthInitError = () => authInitError;

/**
 * Secondary Auth App Instance:
 * Used for creating new accounts (leaders, judges, students) WITHOUT logging out the current admin!
 */
export const getSecondaryAuth = () => {
  if (!isFirebaseAuthEnabled || (isLocalPreview && !isEmulatorMode)) return null;
  const secondaryAppName = 'MUSFSecondaryAuthApp';
  let secondaryApp = getApps().find(a => a.name === secondaryAppName);
  if (!secondaryApp) {
    secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
  }
  const secAuth = getAuth(secondaryApp);
  if (isEmulatorMode && typeof window !== 'undefined') {
    try {
      connectAuthEmulator(secAuth, 'http://127.0.0.1:9099', { disableWarnings: true });
    } catch { }
  }
  return secAuth;
};

export const isFirebaseConfigured = () => {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
};

// Collections: each entity is its OWN first-class Firestore collection
export const COLLECTIONS = {
  USERS: 'users',
  STUDENTS: 'students',
  CLASSES: 'classes',
  TEAMS: 'teams',
  SUMMITS: 'summits',
  PROGRAMS: 'programs',
  PROGRAM_LIBRARY: 'programLibrary',
  ENTRIES: 'entries',
  MARKS: 'marks',
  ATTENDANCE: 'attendance',
  NOTICES: 'notices',
  NOTIFICATIONS: 'notifications',
  AUDIT_LOGS: 'auditLogs',
  SETTINGS: 'settings',
  JUDGES: 'judges',
  SECTIONS: 'sections',
  FIELDS: 'fields',
  CATEGORIES: 'categories',
  CERTIFICATES: 'certificates',
  REPORT_HISTORY: 'reportHistory',
  WINGS: 'wings',
  UNION_OFFICIALS: 'unionOfficials',
  WING_PROGRAMS: 'wingPrograms',
  INSTAGRAM_POSTS: 'instagramPosts',
  BANNERS: 'banners',
  SPORTS_GROUPS: 'sportsGroups',
  SPORTS_FIXTURES: 'sportsFixtures',
  ACCOUNT_BOOK: 'accountBook',
  SUBSCRIPTIONS: 'subscriptions',
  FEES: 'fees',
  DUES: 'dues',
  PAYMENTS: 'payments',
  JOIN_REQUESTS: 'wingJoinRequests',
  POSITIONS: 'positions',
  EXECUTIVE_MINUTES: 'executive_minutes'
};

// Legacy storage keys retained strictly for backward migration & direct backup
export const STORAGE_KEYS = {
  SECTIONS: 'musf_summit_sections_v6',
  FIELDS: 'musf_summit_fields_v6',
  PROGRAM_LIBRARY: 'musf_summit_program_library_v6',
  SUMMITS: 'musf_summit_summits_v6',
  PROGRAMS: 'musf_summit_programs_v6',
  CATEGORIES: 'musf_summit_categories_v6',
  ATTENDANCE: 'musf_summit_attendance_v6',
  MARKS: 'musf_summit_marks_v6',
  ENTRIES: 'musf_summit_entries_v6',
  STUDENTS: 'musf_summit_students_v6',
  ARCHIVED_STUDENTS: 'musf_summit_archived_students_v6',
  CLASSES: 'musf_summit_classes_v6',
  TEAMS: 'musf_summit_teams_v6',
  JUDGES: 'musf_summit_judges_v6',
  NOTICES: 'musf_summit_notices_v6',
  NOTIFICATIONS: 'musf_summit_notifications_v6',
  AUDIT_LOGS: 'musf_summit_audit_logs_v6',
  SETTINGS: 'musf_summit_settings_v6',
  CERTIFICATES: 'musf_summit_certificates_v6',
  CURRENT_USER: 'musf_summit_current_user_v6',
  WINGS: 'musf_union_wings_v1',
  UNION_OFFICIALS: 'musf_union_officials_v1',
  WING_PROGRAMS: 'musf_union_wing_programs_v1',
  INSTAGRAM_POSTS: 'musf_instagram_posts_v1',
  BANNERS: 'musf_banner_slides_v1',
  SPORTS_GROUPS: 'musf_sports_groups_v1',
  SPORTS_FIXTURES: 'musf_sports_fixtures_v1'
};
