import React, { createContext, useContext, useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  getDefaultSectionForClass,
  resolveClassSectionId,
  getEffectiveStudentSectionId,
  doesStudentMatchProgramSection
} from '../utils/classSection';
import {
  cleanTimeString,
  formatTimeTo12h,
  getSummitEventTime,
  getSummitLockState,
  normalizeFieldLocationsMap,
  resolveFieldLocationFromSummit,
  isGenericDefaultVenue,
  buildMissingSummitProgramsFromLibrary
} from '../utils/summitSchedule';
import {
  INITIAL_SECTIONS,
  INITIAL_CLASSES,
  INITIAL_TEAMS,
  INITIAL_FIELDS,
  INITIAL_PROGRAM_LIBRARY,
  INITIAL_SUMMITS,
  INITIAL_CATEGORIES,
  INITIAL_ADMINS,
  INITIAL_JUDGES,
  INITIAL_STUDENTS,
  INITIAL_PROGRAMS,
  INITIAL_ENTRIES,
  INITIAL_MARKS,
  INITIAL_ATTENDANCE,
  INITIAL_NOTICES,
  INITIAL_NOTIFICATIONS,
  INITIAL_AUDIT_LOGS,
  INITIAL_SETTINGS,
  INITIAL_CERTIFICATES,
  INITIAL_WINGS,
  INITIAL_UNION_OFFICIALS,
  INITIAL_WING_PROGRAMS,
  INITIAL_BANNERS,
  INITIAL_SPORTS_GROUPS,
  INITIAL_SPORTS_FIXTURES,
  HASHED_PASSWORDS
} from '../services/initialData';
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  arrayUnion,
  query,
  where,
  orderBy,
  limit
} from 'firebase/firestore';
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { db, auth, STORAGE_KEYS, COLLECTIONS, isEmulatorMode } from '../services/firebase';
import { DEFAULT_PERMISSIONS_MATRIX, DEFAULT_POSITIONS } from '../config/permissions';
import { formatReceiptNumber, getNextReceiptSequence } from '../services/paymentsService';
import { canStudentSelfRegister, canOfficialSpotRegister } from '../utils/wingProgramRules';
import {
  saveDoc,
  removeDoc,
  batchSaveDocs,
  batchRemoveDocs,
  setCurrentScreen,
  subscribeSyncStatus,
  getSyncStatus,
  getCloudUsage,
  retryPendingWrites,
  setBeforeCloudWriteHook
} from '../services/firestoreService';
import { migrateLocalDataToCloud } from '../services/migrationService';
import { touchSyncModule } from '../services/syncManager';
import { createAccountSecondary, createBulkAccounts, generateSecurePassword } from '../services/accountCreationService';
import { hashPassword } from '../utils/crypto';
import { getSummitRunningInfo, formatMonthLabel, computeComprehensiveReport } from '../utils/reportCalculations';
import { INITIAL_INSTAGRAM_POSTS } from '../services/instagramFeedService';
import { INITIAL_ACCOUNT_BOOK, INITIAL_SUBSCRIPTIONS } from '../services/fundService';

export const DEFAULT_MANDATORY_WINGS = [
  {
    id: 'fine_arts',
    name: 'Fine Arts Wing',
    shortName: 'Fine Arts',
    code: 'FAW',
    description: 'Arts, cultural summits, creative performances, master literary & stage competitions',
    icon: 'Palette',
    color: '#0E7C86',
    isSummitModule: true,
    isMandatory: true,
    order: 1
  },
  {
    id: 'sports',
    name: 'Sports & Games Wing',
    shortName: 'Sports',
    code: 'SGW',
    description: 'Annual athletic meets, football, cricket, badminton, volleyball, and physical wellness',
    icon: 'Trophy',
    color: '#D97706',
    isSummitModule: false,
    isMandatory: true,
    order: 4
  }
];

const AppContext = createContext();

export const AppProvider = ({ children }) => {
  // Structural config defaults (empty demo arrays in production; seeded only in emulator)
  const [sections, setSections] = useState(isEmulatorMode ? INITIAL_SECTIONS : []);
  const [classes, setClasses] = useState(isEmulatorMode ? INITIAL_CLASSES : []);
  const [teams, setTeams] = useState(isEmulatorMode ? INITIAL_TEAMS : []);
  const [fields, setFields] = useState(isEmulatorMode ? INITIAL_FIELDS : []);
  const [programLibrary, setProgramLibrary] = useState(isEmulatorMode ? INITIAL_PROGRAM_LIBRARY : []);
  const [categories, setCategories] = useState(isEmulatorMode ? INITIAL_CATEGORIES : []);
  const [settings, setSettings] = useState({
    ...INITIAL_SETTINGS,
    academicYear: INITIAL_SETTINGS?.academicYear || '2026–2027',
    permissionsMatrix: DEFAULT_PERMISSIONS_MATRIX,
    positions: DEFAULT_POSITIONS,
    receiptCounter: 0
  });

  const [authUid, setAuthUid] = useState(() => auth?.currentUser?.uid || '');
  const [authReady, setAuthReady] = useState(() => !auth || Boolean(auth?.currentUser));
  const lastSyncedRoleSigRef = useRef('');
  const syncRolePromiseRef = useRef(null);

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return undefined;
    }
    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        setAuthUid(fbUser.uid);
        setAuthReady(true);
      } else {
        try {
          const cred = await signInAnonymously(auth);
          setAuthUid(cred?.user?.uid || '');
        } catch (err) {
          console.warn('[Auth] Anonymous sign-in notice:', err?.message || err);
        } finally {
          setAuthReady(true);
        }
      }
    });
    return () => unsubAuth();
  }, []);

  // Collegiate Master Datasets (live Firestore onSnapshot; production starts empty)
  const [summits, setSummits] = useState(isEmulatorMode ? INITIAL_SUMMITS : []);
  const [students, setStudents] = useState(isEmulatorMode ? INITIAL_STUDENTS : []);
  const [studentsLoaded, setStudentsLoaded] = useState(isEmulatorMode);
  const [archivedStudents, setArchivedStudents] = useState([]);
  const [programs, setPrograms] = useState(isEmulatorMode ? INITIAL_PROGRAMS : []);
  const [entries, setEntries] = useState([]);
  const [marks, setMarks] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [notices, setNotices] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [seenNotificationIds, setSeenNotificationIds] = useState([]);
  const seenNotificationIdsRef = useRef([]);
  seenNotificationIdsRef.current = seenNotificationIds;
  const [lastSeenNotificationAt, setLastSeenNotificationAt] = useState(null);
  const [userNotifsLoaded, setUserNotifsLoaded] = useState(false);
  const [auditLogs, setAuditLogs] = useState([]);
  const [reportHistory, setReportHistory] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [judges, setJudges] = useState(isEmulatorMode ? INITIAL_JUDGES : []);

  // Multi-Wing Union Hierarchy & Finance State
  const [wings, setWings] = useState(isEmulatorMode ? DEFAULT_MANDATORY_WINGS : []);
  const [unionOfficials, setUnionOfficials] = useState(isEmulatorMode ? INITIAL_UNION_OFFICIALS : []);
  const [wingPrograms, setWingPrograms] = useState([]);
  const [executiveMinutes, setExecutiveMinutes] = useState([]);
  const [executiveMinutesEnabled, setExecutiveMinutesEnabled] = useState(false);
  const [wingJoinRequests, setWingJoinRequests] = useState([]);
  const [instagramPosts, setInstagramPosts] = useState([]);
  const [banners, setBanners] = useState([]);
  const [sportsGroups, setSportsGroups] = useState([]);
  const [sportsFixtures, setSportsFixtures] = useState([]);
  const [accountBook, setAccountBook] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [fees, setFees] = useState([]);
  const [dues, setDues] = useState([]);
  const [payments, setPayments] = useState([]);
  const [activityRequests, setActivityRequests] = useState([]);
  const [insightsSummary, setInsightsSummary] = useState(null);
  const [paymentLimit, setPaymentLimit] = useState(20);
  const [auditLimit, setAuditLimit] = useState(50);

  // User state for logged-in session (only session is stored in localStorage)
  const [activeUser, setActiveUser] = useState(() => {
    try {
      const s = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
      return s ? JSON.parse(s) : null;
    } catch {
      return null;
    }
  });

  const [activeScreen, setActiveScreen] = useState('dashboard');

  // Purge any stale shared collection keys from localStorage
  useEffect(() => {
    try {
      // Clear all shared keys so localStorage never overrides Firestore
      const keysToPurge = [
        STORAGE_KEYS.STUDENTS,
        STORAGE_KEYS.ARCHIVED_STUDENTS,
        STORAGE_KEYS.SUMMITS,
        STORAGE_KEYS.PROGRAMS,
        STORAGE_KEYS.ENTRIES,
        STORAGE_KEYS.MARKS,
        STORAGE_KEYS.ATTENDANCE,
        STORAGE_KEYS.NOTICES,
        STORAGE_KEYS.NOTIFICATIONS,
        STORAGE_KEYS.AUDIT_LOGS,
        STORAGE_KEYS.CERTIFICATES,
        STORAGE_KEYS.WINGS,
        STORAGE_KEYS.UNION_OFFICIALS,
        STORAGE_KEYS.WING_PROGRAMS,
        STORAGE_KEYS.SPORTS_GROUPS,
        STORAGE_KEYS.SPORTS_FIXTURES,
        STORAGE_KEYS.BANNERS,
        STORAGE_KEYS.INSTAGRAM_POSTS,
        STORAGE_KEYS.JUDGES,
        STORAGE_KEYS.CLASSES,
        STORAGE_KEYS.TEAMS,
        STORAGE_KEYS.SECTIONS,
        STORAGE_KEYS.FIELDS,
        STORAGE_KEYS.CATEGORIES,
        STORAGE_KEYS.PROGRAM_LIBRARY,
        'musf_official_v2026_11_117students',
        'musf_official_v2026_11',
        'musf_report_history'
      ];
      keysToPurge.forEach(k => {
        try { localStorage.removeItem(k); } catch (_) {}
      });
    } catch (_) {}
  }, []);

  // Real-Time Firestore Sync (Single Source of Truth across all devices)
  useEffect(() => {
    if (!db) {
      console.warn('[Firestore] Database instance not available, skipping realtime listeners.');
      return;
    }
    if (!authReady) {
      return;
    }

    const unsubs = [];

    // 0. Automatic Bootstrap Seeding for musf-union-app Firestore Database
    const seedFirestoreIfEmpty = async () => {
      try {
        // Wings
        const wingsCol = collection(db, COLLECTIONS.WINGS);
        const wingsSnap = await getDocs(wingsCol).catch(err => {
          console.error('[Firestore Error] Reading wings:', err);
          return null;
        });
        if (wingsSnap && wingsSnap.empty) {
          console.log('[Firestore] Initializing mandatory wings in musf-union-app...');
          for (const w of DEFAULT_MANDATORY_WINGS) {
            await setDoc(doc(db, COLLECTIONS.WINGS, w.id), w, { merge: true }).catch(err => {
              console.error('[Firestore Write Error] Failed to write wing:', w.id, err);
            });
          }
        }

        // Default Admin (users/admin)
        const adminDocRef = doc(db, COLLECTIONS.USERS, 'admin');
        const adminSnap = await getDoc(adminDocRef).catch(err => {
          console.error('[Firestore Error] Reading users/admin:', err);
          return null;
        });
        if (adminSnap && !adminSnap.exists()) {
          console.log('[Firestore] Initializing default admin in users/admin...');
          await setDoc(adminDocRef, {
            id: 'admin_general',
            username: 'MUSF',
            name: 'MUSF Admin',
            role: 'admin',
            designation: 'Central Administrator',
            email: 'admin@musf.app',
            updatedAt: new Date().toISOString()
          }, { merge: true }).catch(err => {
            console.error('[Firestore Write Error] Failed to write default admin:', err);
          });
        }

        // Students (117 collegiate students)
        const studentsCol = collection(db, COLLECTIONS.STUDENTS);
        const studentsSnap = await getDocs(studentsCol).catch(err => {
          console.error('[Firestore Error] Reading students:', err);
          return null;
        });
        if (studentsSnap && studentsSnap.empty && INITIAL_STUDENTS.length > 0) {
          console.log('[Firestore] Seeding 117 students to musf-union-app...');
          await batchSaveDocs(COLLECTIONS.STUDENTS, INITIAL_STUDENTS, 100).catch(err => {
            console.error('[Firestore Write Error] Batch writing students:', err);
          });
          console.log('[Firestore] 117 students successfully created in musf-union-app!');
        }

        // Classes (ensure all default classes c1..c5 exist in Firestore)
        const classesSnap = await getDocs(collection(db, COLLECTIONS.CLASSES)).catch(() => null);
        if (classesSnap && INITIAL_CLASSES.length > 0) {
          const existingClassIds = new Set(classesSnap.docs.map(d => d.id));
          const missingDefaultClasses = INITIAL_CLASSES.filter(ic => !existingClassIds.has(ic.id));
          if (missingDefaultClasses.length > 0) {
            await batchSaveDocs(COLLECTIONS.CLASSES, missingDefaultClasses, 50).catch(err => {
              console.error('[Firestore Write Error] Batch writing classes:', err);
            });
          }
        }

        // Teams
        const teamsSnap = await getDocs(collection(db, COLLECTIONS.TEAMS)).catch(() => null);
        if (teamsSnap && teamsSnap.empty && INITIAL_TEAMS.length > 0) {
          await batchSaveDocs(COLLECTIONS.TEAMS, INITIAL_TEAMS, 50).catch(err => {
            console.error('[Firestore Write Error] Batch writing teams:', err);
          });
        }

        // Summits
        const summitsSnap = await getDocs(collection(db, COLLECTIONS.SUMMITS)).catch(() => null);
        if (summitsSnap && summitsSnap.empty && INITIAL_SUMMITS.length > 0) {
          await batchSaveDocs(COLLECTIONS.SUMMITS, INITIAL_SUMMITS, 50).catch(err => {
            console.error('[Firestore Write Error] Batch writing summits:', err);
          });
        }

        // Sections (ensure default Thamheediyya & Aliya sections exist in Firestore)
        const sectionsSnap = await getDocs(collection(db, COLLECTIONS.SECTIONS)).catch(() => null);
        if (sectionsSnap && INITIAL_SECTIONS.length > 0) {
          const existingSecIds = new Set(sectionsSnap.docs.map(d => d.id));
          const missingDefaultSections = INITIAL_SECTIONS.filter(is => !existingSecIds.has(is.id));
          if (missingDefaultSections.length > 0) {
            await batchSaveDocs(COLLECTIONS.SECTIONS, missingDefaultSections, 50).catch(err => {
              console.error('[Firestore Write Error] Batch writing sections:', err);
            });
          }
        }

        // Fields
        const fieldsSnap = await getDocs(collection(db, COLLECTIONS.FIELDS)).catch(() => null);
        if (fieldsSnap && fieldsSnap.empty && INITIAL_FIELDS.length > 0) {
          await batchSaveDocs(COLLECTIONS.FIELDS, INITIAL_FIELDS, 50).catch(err => {
            console.error('[Firestore Write Error] Batch writing fields:', err);
          });
        }

        // Union Officials
        const officialsSnap = await getDocs(collection(db, COLLECTIONS.UNION_OFFICIALS)).catch(() => null);
        if (officialsSnap && officialsSnap.empty && INITIAL_UNION_OFFICIALS.length > 0) {
          await batchSaveDocs(COLLECTIONS.UNION_OFFICIALS, INITIAL_UNION_OFFICIALS, 50).catch(err => {
            console.error('[Firestore Write Error] Batch writing union officials:', err);
          });
        }

        // Settings
        const settingsSnap = await getDoc(doc(db, COLLECTIONS.SETTINGS, 'general')).catch(() => null);
        if (settingsSnap && !settingsSnap.exists()) {
          await setDoc(doc(db, COLLECTIONS.SETTINGS, 'general'), INITIAL_SETTINGS, { merge: true }).catch(err => {
            console.error('[Firestore Write Error] Writing settings/general:', err);
          });
        }
      } catch (seedErr) {
        console.error('[Firestore Bootstrap Error]:', seedErr);
      }
    };

    if (isEmulatorMode) {
      seedFirestoreIfEmpty();
    }

    const bindCollection = (colName, setter, fallbackDefault = null, transformFn = null, constraints = [], onFirstSnapshot = null) => {
      try {
        let settled = false;
        const markSettled = () => {
          if (!settled) {
            settled = true;
            if (typeof onFirstSnapshot === 'function') onFirstSnapshot();
          }
        };
        const colRef = collection(db, colName);
        const targetRef = Array.isArray(constraints) && constraints.length > 0 ? query(colRef, ...constraints) : colRef;
        const unsub = onSnapshot(targetRef, (snapshot) => {
          let docs = snapshot.docs.map(d => ({ ...d.data(), id: d.id }));
          if (typeof transformFn === 'function') {
            docs = transformFn(docs);
          }
          if (docs.length === 0 && isEmulatorMode && fallbackDefault && fallbackDefault.length > 0) {
            markSettled();
            return;
          }
          setter(prev => {
            if (Array.isArray(prev) && prev.length === docs.length) {
              const unchanged = prev.every((p, idx) =>
                p === docs[idx] ||
                (p && typeof p === 'object' && p.id === docs[idx]?.id && p.updatedAt === docs[idx]?.updatedAt)
              );
              if (unchanged) return prev;
            }
            return docs;
          });
          markSettled();
        }, (err) => {
          console.warn(`[Firestore Sync] Listener notice (${colName}):`, err?.message || err);
          markSettled();
        });
        unsubs.push(unsub);
      } catch (e) {
        console.warn(`[Firestore Sync] Setup notice (${colName}):`, e);
        if (typeof onFirstSnapshot === 'function') onFirstSnapshot();
      }
    };

    // 1. Wings (Real-time listener; seed default mandatory wings only in emulator mode)
    try {
      let wingsInitialized = false;
      const wingsColRef = collection(db, COLLECTIONS.WINGS);
      const unsubWings = onSnapshot(wingsColRef, (snapshot) => {
        let items = snapshot.docs.map(d => ({ ...d.data(), id: d.id }));

        if (isEmulatorMode && !wingsInitialized) {
          wingsInitialized = true;
          const hasFineArts = items.some(w => w.id === 'fine_arts' || w.id === 'fine-arts' || w.isSummitModule || w.name?.toLowerCase().includes('fine art'));
          const hasSports = items.some(w => w.id === 'sports' || w.id === 'sports-wing' || w.name?.toLowerCase().includes('sport'));
          if (!hasFineArts) {
            setDoc(doc(db, COLLECTIONS.WINGS, 'fine_arts'), DEFAULT_MANDATORY_WINGS[0], { merge: true }).catch(() => {});
          }
          if (!hasSports) {
            setDoc(doc(db, COLLECTIONS.WINGS, 'sports'), DEFAULT_MANDATORY_WINGS[1], { merge: true }).catch(() => {});
          }
        }

        const sanitizedWings = items.map(w => {
          if (w.id === 'fine_arts' || w.id === 'fine-arts' || w.isSummitModule || w.name?.toLowerCase().includes('fine art')) {
            return { ...w, isMandatory: true, isSummitModule: true };
          }
          if (w.id === 'sports' || w.id === 'sports-wing' || w.name?.toLowerCase().includes('sport')) {
            return { ...w, isMandatory: true };
          }
          return w;
        });

        setWings(sanitizedWings);
      }, (err) => {
        console.warn('[Firestore Sync] Wings listener notice:', err);
      });
      unsubs.push(unsubWings);
    } catch (e) {
      console.warn('[Firestore Sync] Wings setup notice:', e);
    }

    // 2. Bind critical Home/Auth collections immediately
    bindCollection(COLLECTIONS.STUDENTS, setStudents, INITIAL_STUDENTS, null, [], () => setStudentsLoaded(true));
    bindCollection(COLLECTIONS.UNION_OFFICIALS, setUnionOfficials, INITIAL_UNION_OFFICIALS);
    bindCollection(COLLECTIONS.SUMMITS, setSummits, INITIAL_SUMMITS);
    bindCollection(COLLECTIONS.PROGRAMS, setPrograms, INITIAL_PROGRAMS);
    bindCollection(COLLECTIONS.CLASSES, setClasses, INITIAL_CLASSES);
    bindCollection(COLLECTIONS.TEAMS, setTeams, INITIAL_TEAMS);
    bindCollection(COLLECTIONS.SECTIONS, setSections, INITIAL_SECTIONS);
    bindCollection(COLLECTIONS.FIELDS, setFields, INITIAL_FIELDS);
    bindCollection(COLLECTIONS.WING_PROGRAMS, setWingPrograms);
    bindCollection(COLLECTIONS.BANNERS, setBanners);
    bindCollection(COLLECTIONS.ENTRIES, setEntries);
    bindCollection(COLLECTIONS.NOTICES, setNotices, [], (docs) => {
      return (docs || []).filter(n =>
        n &&
        !n.id?.startsWith('notice_0') &&
        !n.id?.startsWith('notice_demo') &&
        !n.title?.includes('Fine Arts Summit 2026: 101 Master Events') &&
        !n.title?.includes('Inter-Squad Football Championship') &&
        !n.title?.includes('College Literary Journal')
      );
    }, [orderBy('timestamp', 'desc'), limit(40)]);
    bindCollection(COLLECTIONS.NOTIFICATIONS, setNotifications, null, (docs) => {
      return (docs || []).filter(n =>
        n &&
        !n.id?.startsWith('notif_demo') &&
        n.id !== 'notif-1' &&
        n.id !== 'notif-2' &&
        !n.title?.includes('October Summit 1 Calligraphy')
      );
    }, [orderBy('timestamp', 'desc'), limit(40)]);

    // 3. Defer non-critical background Firestore listeners (1.5s) so Home UI renders immediately
    let deferredCancelled = false;
    const deferredTimer = setTimeout(() => {
      if (deferredCancelled) return;
      const attachDeferred = () => {
        if (deferredCancelled) return;
        bindCollection(COLLECTIONS.PROGRAM_LIBRARY, setProgramLibrary, INITIAL_PROGRAM_LIBRARY);
        bindCollection(COLLECTIONS.JUDGES, setJudges, INITIAL_JUDGES);
        bindCollection(COLLECTIONS.FEES, setFees);
        bindCollection(COLLECTIONS.SPORTS_GROUPS, setSportsGroups);
        bindCollection(COLLECTIONS.SPORTS_FIXTURES, setSportsFixtures);
        bindCollection(COLLECTIONS.MARKS, setMarks);
        bindCollection(COLLECTIONS.ATTENDANCE, setAttendance);
        bindCollection(COLLECTIONS.CERTIFICATES, setCertificates);
        bindCollection(COLLECTIONS.CATEGORIES, setCategories, INITIAL_CATEGORIES, (docs) =>
          Array.isArray(docs) ? docs.map(c => (typeof c === 'string' ? c : c.name || c.id || c)) : []
        );
      };
      if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(attachDeferred, { timeout: 1000 });
      } else {
        attachDeferred();
      }
    }, 1500);
    unsubs.push(() => {
      deferredCancelled = true;
      clearTimeout(deferredTimer);
    });

    // 4. Settings Document ('settings/general')
    try {
      const settingsDocRef = doc(db, COLLECTIONS.SETTINGS, 'general');
      const unsubSettings = onSnapshot(settingsDocRef, (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setSettings(prev => ({
            ...prev,
            ...data,
            permissionsMatrix: data.permissionsMatrix || prev.permissionsMatrix || DEFAULT_PERMISSIONS_MATRIX,
            positions: Array.isArray(data.positions) && data.positions.length > 0 ? data.positions : (prev.positions || DEFAULT_POSITIONS)
          }));
        }
      }, (err) => {
        console.warn('[Firestore Sync] Settings listener notice:', err);
      });
      unsubs.push(unsubSettings);
    } catch (e) {
      console.warn('[Firestore Sync] Settings listener setup notice:', e);
    }

    return () => {
      unsubs.forEach(unsub => {
        try { if (typeof unsub === 'function') unsub(); } catch (_) {}
      });
    };
  }, [authUid, authReady]);

  // Subscribe to signed-in user's /users/{uid} seen notifications state in Firestore
  useEffect(() => {
    if (!db || isEmulatorMode) {
      setUserNotifsLoaded(true);
      return undefined;
    }
    if (!authReady || !authUid) {
      setSeenNotificationIds([]);
      setLastSeenNotificationAt(null);
      setUserNotifsLoaded(false);
      return undefined;
    }
    const userDocRef = doc(db, COLLECTIONS.USERS, authUid);
    const unsub = onSnapshot(
      userDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() || {};
          setSeenNotificationIds(
            Array.isArray(data.seenNotificationIds) ? data.seenNotificationIds : []
          );
          setLastSeenNotificationAt(data.lastSeenNotificationAt || null);
        } else {
          setSeenNotificationIds([]);
          setLastSeenNotificationAt(null);
        }
        setUserNotifsLoaded(true);
      },
      () => {
        setUserNotifsLoaded(true);
      }
    );
    return () => {
      try {
        unsub();
      } catch (_) {}
    };
  }, [authReady, authUid]);

  // Private Executive Meeting Minutes listener (active ONLY for Union Executives & Fine Arts Officials / Admin)
  useEffect(() => {
    if (!db || !authReady || !authUid || !executiveMinutesEnabled) {
      setExecutiveMinutes([]);
      return;
    }
    const colRef = collection(db, COLLECTIONS.EXECUTIVE_MINUTES);
    const unsub = onSnapshot(colRef, (snapshot) => {
      const docs = snapshot.docs.map(d => ({ ...d.data(), id: d.id }));
      setExecutiveMinutes(docs);
    }, (err) => {
      const msg = String(err?.message || err);
      if (err?.code !== 'permission-denied' && !msg.includes('Missing or insufficient permissions')) {
        console.warn('[Firestore Sync] Executive minutes listener notice:', msg);
      }
    });
    return () => {
      try { unsub(); } catch (_) {}
    };
  }, [authReady, authUid, executiveMinutesEnabled]);

  // Role-scoped listeners for Payments, Dues, Subscriptions, Account Book, Wing Join Requests, and Audit Logs
  useEffect(() => {
    if (!db || !authReady || !authUid || !activeUser) return;
    const unsubs = [];

    const isQuietPermErr = (err) =>
      err?.code === 'permission-denied' ||
      String(err?.message || '').includes('Missing or insufficient permissions');

    try {
      const isAdminOrExec = activeUser.role === 'admin' || activeUser.role === 'executive';
      const isDirectorRole = activeUser.role === 'director';
      const isTreasurerRole =
        activeUser.role === 'treasurer' ||
        activeUser.positionId === 'treasurer' ||
        activeUser.unionOfficial?.positionId === 'treasurer' ||
        String(activeUser.designation || activeUser.unionOfficial?.designation || '').toLowerCase().includes('treasur');
      const isConvenerRole = activeUser.role === 'convener';
      const sId = activeUser.studentId || (activeUser.role === 'student' ? activeUser.id : '');

      // 1. Payments
      if (isAdminOrExec || isTreasurerRole || isDirectorRole || sId) {
        const paymentsQuery = (isAdminOrExec || isTreasurerRole || isDirectorRole)
          ? query(collection(db, COLLECTIONS.PAYMENTS), orderBy('createdAt', 'desc'), limit(paymentLimit))
          : query(collection(db, COLLECTIONS.PAYMENTS), where('studentId', '==', sId), limit(paymentLimit));

        unsubs.push(onSnapshot(paymentsQuery, (snap) => {
          const docs = snap.docs
            .map(d => ({ ...d.data(), id: d.id }))
            .sort((a, b) => String(b.createdAt || b.date || '').localeCompare(String(a.createdAt || a.date || '')));
          setPayments(docs);
        }, (err) => {
          if (!isQuietPermErr(err)) console.warn('[Firestore Sync] Payments listener notice:', err?.message || err);
        }));
      } else {
        setPayments([]);
      }

      // 2. Dues
      if (isAdminOrExec || isTreasurerRole || isDirectorRole || sId) {
        const duesQuery = (isAdminOrExec || isTreasurerRole || isDirectorRole)
          ? collection(db, COLLECTIONS.DUES)
          : query(collection(db, COLLECTIONS.DUES), where('studentId', '==', sId));

        unsubs.push(onSnapshot(duesQuery, (snap) => {
          setDues(snap.docs.map(d => ({ ...d.data(), id: d.id })));
        }, (err) => {
          if (!isQuietPermErr(err)) console.warn('[Firestore Sync] Dues listener notice:', err?.message || err);
        }));
      } else {
        setDues([]);
      }

      // 3. Subscriptions
      if (isAdminOrExec || isTreasurerRole || isDirectorRole || sId) {
        const subsQuery = (isAdminOrExec || isTreasurerRole || isDirectorRole)
          ? collection(db, COLLECTIONS.SUBSCRIPTIONS)
          : query(collection(db, COLLECTIONS.SUBSCRIPTIONS), where('studentId', '==', sId));

        unsubs.push(onSnapshot(subsQuery, (snap) => {
          const docs = snap.docs
            .map(d => ({ ...d.data(), id: d.id }))
            .filter(sub => {
              if (!sub) return false;
              if (['rec_2601', 'rec_2602', 'rec_2603', 'rec_2604', 'rec_2605'].includes(sub.id)) return false;
              if (sub.id?.startsWith('demo') || sub.isDemo) return false;
              if (/demo|sample|test/i.test(sub.remarks || '')) return false;
              return true;
            });
          setSubscriptions(docs);
        }, (err) => {
          if (!isQuietPermErr(err)) console.warn('[Firestore Sync] Subscriptions listener notice:', err?.message || err);
        }));
      } else {
        setSubscriptions([]);
      }

      // 4. Account Book (Admin, Executive, Treasurer, Union Director)
      if (isAdminOrExec || isTreasurerRole || isDirectorRole) {
        unsubs.push(onSnapshot(collection(db, COLLECTIONS.ACCOUNT_BOOK), (snap) => {
          const docs = snap.docs
            .map(d => ({ ...d.data(), id: d.id }))
            .filter(item => {
              if (!item) return false;
              if (['ab_1', 'ab_2', 'ab_3', 'ab_4', 'ab_5', 'ab_6', 'ab_7', 'demo_1', 'demo_2'].includes(item.id)) return false;
              if (item.id?.startsWith('demo') || item.isDemo) return false;
              if (/demo|sample|dummy|test transaction/i.test(item.purpose || '')) return false;
              if (/demo|sample|dummy|test/i.test(item.remarks || '')) return false;
              return true;
            });
          setAccountBook(docs);
        }, (err) => {
          if (!isQuietPermErr(err)) console.warn('[Firestore Sync] AccountBook listener notice:', err?.message || err);
        }));
      } else {
        setAccountBook([]);
      }

      // 5. Wing Join Requests (Admin, Executive, Convener, or own student)
      if (isAdminOrExec || isConvenerRole || sId) {
        const joinQuery = (isAdminOrExec || isConvenerRole)
          ? collection(db, COLLECTIONS.JOIN_REQUESTS)
          : query(collection(db, COLLECTIONS.JOIN_REQUESTS), where('studentId', '==', sId));

        unsubs.push(onSnapshot(joinQuery, (snap) => {
          setWingJoinRequests(snap.docs.map(d => ({ ...d.data(), id: d.id })));
        }, (err) => {
          if (!isQuietPermErr(err)) console.warn('[Firestore Sync] WingJoinRequests listener notice:', err?.message || err);
        }));
      } else {
        setWingJoinRequests([]);
      }

      // 6. Audit Logs (Admin & Executive only)
      if (isAdminOrExec) {
        const auditQuery = query(collection(db, COLLECTIONS.AUDIT_LOGS), orderBy('timestamp', 'desc'), limit(auditLimit));
        unsubs.push(onSnapshot(auditQuery, (snap) => {
          setAuditLogs(snap.docs.map(d => ({ ...d.data(), id: d.id })));
        }, (err) => {
          if (!isQuietPermErr(err)) console.warn('[Firestore Sync] Audit listener notice:', err?.message || err);
        }));
      } else {
        setAuditLogs([]);
      }

      // 7. Compact Insights Summary Doc (single document read)
      unsubs.push(
        onSnapshot(
          doc(db, COLLECTIONS.INSIGHTS_SUMMARIES, 'overview'),
          (snap) => {
            if (snap.exists()) {
              setInsightsSummary({ ...snap.data(), id: snap.id });
            } else {
              setInsightsSummary(null);
            }
          },
          () => {}
        )
      );

      // 8. Co-curricular & Other Activity Requests (Director/Admin/Executive see all; Student sees own)
      if (isAdminOrExec || activeUser.role === 'director' || sId) {
        const actReqQuery = (isAdminOrExec || activeUser.role === 'director')
          ? collection(db, COLLECTIONS.ACTIVITY_REQUESTS)
          : query(collection(db, COLLECTIONS.ACTIVITY_REQUESTS), where('studentId', '==', sId));

        unsubs.push(
          onSnapshot(
            actReqQuery,
            (snap) => {
              const docs = snap.docs
                .map((d) => ({ ...d.data(), id: d.id }))
                .sort((a, b) =>
                  String(b.createdAt || b.date || '').localeCompare(String(a.createdAt || a.date || ''))
                );
              setActivityRequests(docs);
            },
            (err) => {
              if (!isQuietPermErr(err)) {
                console.warn('[Firestore Sync] ActivityRequests listener notice:', err?.message || err);
              }
            }
          )
        );
      } else {
        setActivityRequests([]);
      }
    } catch (e) {
      console.warn('[Firestore Sync] Scoped listeners notice:', e);
    }

    return () => {
      unsubs.forEach(u => {
        try { if (typeof u === 'function') u(); } catch (_) {}
      });
    };
  }, [authUid, authReady, activeUser?.id, activeUser?.role, activeUser?.positionId, activeUser?.studentId, paymentLimit, auditLimit]);


  // 1-Click Multi-Device Backup & Direct Sync Tools
  const exportFullAppData = () => {
    const data = {
      app: 'MUSF Students Union & Summit Register',
      college: 'Majlis Umariyya Wafy College',
      version: '7.0',
      exportedAt: new Date().toISOString(),
      summits,
      programs,
      programLibrary,
      students,
      entries,
      marks,
      attendance,
      judges,
      teams,
      classes,
      sections,
      fields,
      settings,
      notices,
      certificates,
      wings,
      unionOfficials,
      wingPrograms,
      sportsGroups,
      sportsFixtures,
      banners
    };
    return JSON.stringify(data, null, 2);
  };

  const importFullAppData = async (jsonString) => {
    try {
      const data = typeof jsonString === 'string' ? JSON.parse(jsonString) : jsonString;
      if (!data || typeof data !== 'object') throw new Error('Invalid backup file');
      if (Array.isArray(data.summits)) { setSummits(data.summits); await batchSaveDocs(COLLECTIONS.SUMMITS, data.summits); }
      if (Array.isArray(data.programs)) { setPrograms(data.programs); await batchSaveDocs(COLLECTIONS.PROGRAMS, data.programs); }
      if (Array.isArray(data.programLibrary)) { setProgramLibrary(data.programLibrary); await batchSaveDocs(COLLECTIONS.PROGRAM_LIBRARY, data.programLibrary); }
      if (Array.isArray(data.students)) { setStudents(data.students); await batchSaveDocs(COLLECTIONS.STUDENTS, data.students); }
      if (Array.isArray(data.entries)) { setEntries(data.entries); await batchSaveDocs(COLLECTIONS.ENTRIES, data.entries); }
      if (Array.isArray(data.marks)) { setMarks(data.marks); await batchSaveDocs(COLLECTIONS.MARKS, data.marks); }
      if (Array.isArray(data.attendance)) { setAttendance(data.attendance); await batchSaveDocs(COLLECTIONS.ATTENDANCE, data.attendance); }
      if (Array.isArray(data.judges)) { setJudges(data.judges); await batchSaveDocs(COLLECTIONS.JUDGES, data.judges); }
      if (Array.isArray(data.teams)) { setTeams(data.teams); await batchSaveDocs(COLLECTIONS.TEAMS, data.teams); }
      if (Array.isArray(data.classes)) { setClasses(data.classes); await batchSaveDocs(COLLECTIONS.CLASSES, data.classes); }
      if (Array.isArray(data.sections)) { setSections(data.sections); await batchSaveDocs(COLLECTIONS.SECTIONS, data.sections); }
      if (Array.isArray(data.fields)) { setFields(data.fields); await batchSaveDocs(COLLECTIONS.FIELDS, data.fields); }
      if (Array.isArray(data.wings)) { setWings(data.wings); await batchSaveDocs(COLLECTIONS.WINGS, data.wings); }
      if (Array.isArray(data.unionOfficials)) { setUnionOfficials(data.unionOfficials); await batchSaveDocs(COLLECTIONS.UNION_OFFICIALS, data.unionOfficials); }
      if (Array.isArray(data.wingPrograms)) { setWingPrograms(data.wingPrograms); await batchSaveDocs(COLLECTIONS.WING_PROGRAMS, data.wingPrograms); }
      if (Array.isArray(data.sportsGroups)) { setSportsGroups(data.sportsGroups); await batchSaveDocs(COLLECTIONS.SPORTS_GROUPS, data.sportsGroups); }
      if (Array.isArray(data.sportsFixtures)) { setSportsFixtures(data.sportsFixtures); await batchSaveDocs(COLLECTIONS.SPORTS_FIXTURES, data.sportsFixtures); }
      if (Array.isArray(data.banners)) { setBanners(data.banners); await batchSaveDocs(COLLECTIONS.BANNERS, data.banners); }
      if (data.settings && typeof data.settings === 'object') {
        setSettings(prev => ({ ...prev, ...data.settings }));
        await saveDoc(COLLECTIONS.SETTINGS, 'general', data.settings);
      }
      if (Array.isArray(data.notices)) { setNotices(data.notices); await batchSaveDocs(COLLECTIONS.NOTICES, data.notices); }
      if (Array.isArray(data.certificates)) { setCertificates(data.certificates); await batchSaveDocs(COLLECTIONS.CERTIFICATES, data.certificates); }

      return true;
    } catch (e) {
      console.error('Import error:', e);
      throw e;
    }
  };

  const [cloudSyncStatus, setCloudSyncStatus] = useState(() => {
    try {
      return typeof getSyncStatus === 'function' ? getSyncStatus() : { state: 'synced', isOffline: false, pendingWritesCount: 0 };
    } catch {
      return { state: 'synced', isOffline: false, pendingWritesCount: 0 };
    }
  });
  useEffect(() => {
    const unsub = subscribeSyncStatus((status) => {
      if (!status) return;
      setCloudSyncStatus(prev => {
        if (
          prev?.state === status.state &&
          prev?.isOffline === status.isOffline &&
          prev?.quotaExhausted === status.quotaExhausted &&
          prev?.pendingWritesCount === status.pendingWritesCount
        ) {
          return prev;
        }
        return status;
      });
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  const manualCloudSync = async () => {
    try {
      await retryPendingWrites();
      await migrateLocalDataToCloud();
      return true;
    } catch (e) {
      console.error('Manual sync failed:', e);
      return false;
    }
  };

  const resetAllDataToDefault = () => {
    Object.values(STORAGE_KEYS).forEach(k => {
      try { localStorage.removeItem(k); } catch { }
    });
    try { localStorage.removeItem('musf_admin_hash'); } catch { }
    try { localStorage.removeItem(STORAGE_KEYS.CURRENT_USER); } catch { }
    window.location.reload();
  };

  // Merged live Firestore + default/student-discovered Sections & Classes
  const effectiveSections = useMemo(() => {
    const map = new Map();
    INITIAL_SECTIONS.forEach((s) => map.set(s.id, s));
    (sections || []).forEach((s) => {
      if (s?.id) map.set(s.id, s);
    });
    return Array.from(map.values()).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  }, [sections]);

  const effectiveClasses = useMemo(() => {
    const map = new Map();
    INITIAL_CLASSES.forEach((c) => {
      map.set(c.id, { ...c, sectionId: resolveClassSectionId(c) });
    });
    (classes || []).forEach((c) => {
      if (!c?.id) return;
      map.set(c.id, { ...c, sectionId: resolveClassSectionId(c) });
    });
    (students || []).forEach((s) => {
      const cid = s?.classId;
      if (cid && !map.has(cid)) {
        map.set(cid, {
          id: cid,
          name: s.className || cid,
          sectionId: s.sectionId || getDefaultSectionForClass(s.className || cid) || 'thamheediyya'
        });
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      String(a.name || a.id).localeCompare(String(b.name || b.id), undefined, { numeric: true })
    );
  }, [classes, students]);

  // Lookup Maps
  const classesMap = useMemo(() => Object.fromEntries(effectiveClasses.map(c => [c.id, c])), [effectiveClasses]);
  const sectionsMap = useMemo(() => Object.fromEntries(effectiveSections.map(s => [s.id, s])), [effectiveSections]);

  // Automatic one-time startup migration: normalize stale student sectionId/section in Firestore
  // so Class 1-2 -> 'thamheediyya' and Class 3-5 -> 'aliya' (unless overridden in classes).
  const hasNormalizedSectionsRef = useRef(false);
  useEffect(() => {
    if (hasNormalizedSectionsRef.current) return;
    if (!students || students.length === 0 || !effectiveClasses || effectiveClasses.length === 0) return;

    const toFix = [];
    students.forEach((s) => {
      if (!s?.id) return;
      const expectedSecId = getEffectiveStudentSectionId(s, classesMap);
      if (s.sectionId !== expectedSecId) {
        toFix.push({ ...s, sectionId: expectedSecId });
      }
    });

    hasNormalizedSectionsRef.current = true;
    if (toFix.length > 0) {
      const fixMap = new Map(toFix.map((u) => [u.id, u]));
      setStudents((prev) => prev.map((s) => fixMap.get(s.id) || s));
      batchSaveDocs(COLLECTIONS.STUDENTS, toFix, 100).catch((err) => {
        console.warn('[AppContext] Student section normalization batch warning:', err);
      });
    }
  }, [students, effectiveClasses, classesMap]);
  const fieldsMap = useMemo(() => Object.fromEntries(fields.map(f => [f.id, f])), [fields]);
  const teamsMap = useMemo(() => Object.fromEntries(teams.map(t => [t.id, t])), [teams]);
  const summitsMap = useMemo(() => Object.fromEntries(summits.map(s => [s.id, s])), [summits]);

  // Audit Logging
  const addAuditLog = (actor, action, details) => {
    const newLog = {
      id: 'al-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      actor: actor || 'system',
      action,
      details,
      timestamp: new Date().toISOString()
    };
    saveDoc(COLLECTIONS.AUDIT_LOGS, newLog.id, newLog);
    setAuditLogs(prev => [newLog, ...prev.slice(0, 499)]);
  };

  // Notification Dispatcher (Explicitly Created by Admin, Chairman, or Wing Members)
  const sendNotification = (userId = 'all', title = 'Official Announcement', message = '', type = 'broadcast', metadata = {}, creatorInfo = null) => {
    const resolvedUserId = userId || 'all';
    const broadcastTargets = new Set(['all', 'students', 'leaders', 'judges', 'admin', 'convener', 'executive']);
    const isGeneral = resolvedUserId === 'all' || resolvedUserId === 'students';
    const isPersonal = !broadcastTargets.has(String(resolvedUserId).toLowerCase());

    const newNotif = {
      id: 'notif-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      userId: resolvedUserId,
      targetStudentId: metadata?.targetStudentId || (isPersonal ? resolvedUserId : null),
      recipientId: metadata?.recipientId || (isPersonal ? resolvedUserId : null),
      audience: metadata?.audience || (isGeneral ? 'all' : isPersonal ? 'student' : resolvedUserId),
      isGeneral: metadata?.isGeneral !== undefined ? Boolean(metadata.isGeneral) : isGeneral,
      title: title || 'Official Announcement',
      message: message || '',
      type: type || 'broadcast',
      read: false,
      readBy: [],
      author: creatorInfo?.name || creatorInfo?.author || 'Administration',
      authorRole: creatorInfo?.role || 'admin',
      authorDesignation: creatorInfo?.designation || '',
      wingId: creatorInfo?.wingId || metadata?.wingId || null,
      wingName: creatorInfo?.wingName || metadata?.wingName || null,
      metadata: metadata || {},
      timestamp: new Date().toISOString()
    };
    const canCloudWriteNotif = ['admin', 'executive', 'convener', 'director'].includes(activeUser?.role);
    if (canCloudWriteNotif) {
      saveDoc(COLLECTIONS.NOTIFICATIONS, newNotif.id, newNotif);
      touchSyncModule('notifications').catch(() => {});
    }
    setNotifications(prev => [newNotif, ...prev]);
    return newNotif;
  };

  const markNotificationsSeen = useCallback((notifIds = [], identityKeys = []) => {
    const cleanIds = Array.from(new Set((Array.isArray(notifIds) ? notifIds : [notifIds]).filter(Boolean)));
    if (cleanIds.length === 0) return;
    const nowIso = new Date().toISOString();
    const cleanKeys = Array.from(
      new Set([
        ...(Array.isArray(identityKeys) ? identityKeys : [identityKeys]),
        authUid,
        activeUser?.id,
        activeUser?.studentId,
        activeUser?.username,
        activeUser?.cicNo
      ].filter(Boolean))
    );

    const unseenForUid = cleanIds.filter((id) => !seenNotificationIdsRef.current.includes(id));

    if (unseenForUid.length > 0) {
      setSeenNotificationIds((prev) => Array.from(new Set([...prev, ...unseenForUid])));
      setLastSeenNotificationAt(nowIso);

      if (db && authUid) {
        setDoc(
          doc(db, COLLECTIONS.USERS, authUid),
          {
            uid: authUid,
            seenNotificationIds: arrayUnion(...unseenForUid),
            lastSeenNotificationAt: nowIso,
            updatedAt: nowIso
          },
          { merge: true }
        ).catch(() => {});
      }
    }

    if (cleanKeys.length > 0) {
      setNotifications((prev) =>
        prev.map((n) => {
          if (!cleanIds.includes(n.id)) return n;
          const existingSeenBy = Array.isArray(n.seenBy) ? n.seenBy : [];
          const nextSeenBy = Array.from(new Set([...existingSeenBy, ...cleanKeys]));
          if (nextSeenBy.length !== existingSeenBy.length && db) {
            setDoc(
              doc(db, COLLECTIONS.NOTIFICATIONS, n.id),
              { seenBy: arrayUnion(...cleanKeys) },
              { merge: true }
            ).catch(() => {});
          }
          return { ...n, seenBy: nextSeenBy };
        })
      );
    }
  }, [authUid, activeUser]);

  const markNotificationRead = (notifId, userId) => {
    markNotificationsSeen([notifId], userId ? [userId] : []);
    setNotifications(prev => {
      const updated = prev.map(n => {
        if (n.id === notifId) {
          const currentReadBy = Array.isArray(n.readBy) ? n.readBy : [];
          const nextReadBy = userId && !currentReadBy.includes(userId) ? [...currentReadBy, userId] : currentReadBy;
          const isBroadcast = !n.userId || n.userId === 'all' || n.userId === 'students' || n.userId === 'leaders' || n.userId === 'judges';
          const nextRead = isBroadcast ? Boolean(n.read) : true;
          const upd = {
            ...n,
            readBy: nextReadBy,
            read: nextRead
          };
          saveDoc(COLLECTIONS.NOTIFICATIONS, notifId, { readBy: nextReadBy, read: nextRead });
          return upd;
        }
        return n;
      });
      return updated;
    });
  };

  const markAllNotificationsRead = (userId) => {
    const allIds = (notifications || []).map((n) => n.id).filter(Boolean);
    if (allIds.length > 0) {
      markNotificationsSeen(allIds, userId ? [userId] : []);
    }
    setNotifications(prev => {
      const updated = prev.map(n => {
        const isBroadcast = !n.userId || n.userId === 'all' || n.userId === 'students' || n.userId === 'leaders' || n.userId === 'judges';
        const currentReadBy = Array.isArray(n.readBy) ? n.readBy : [];
        const nextReadBy = userId && !currentReadBy.includes(userId) ? [...currentReadBy, userId] : currentReadBy;
        const nextRead = isBroadcast ? n.read : (n.userId === userId ? true : n.read);
        if (nextReadBy.length !== currentReadBy.length || nextRead !== n.read) {
          saveDoc(COLLECTIONS.NOTIFICATIONS, n.id, { readBy: nextReadBy, read: nextRead });
        }
        return {
          ...n,
          readBy: nextReadBy,
          read: nextRead
        };
      });
      return updated;
    });
  };

  const deleteNotification = (notifId, actor = 'admin') => {
    setNotifications(prev => prev.filter(n => n.id !== notifId));
    if (['admin', 'executive', 'convener'].includes(activeUser?.role)) {
      removeDoc(COLLECTIONS.NOTIFICATIONS, notifId);
      touchSyncModule('notifications').catch(() => {});
    }
    addAuditLog(actor, 'DELETE_NOTIFICATION', `Deleted notification ID: ${notifId}`);
  };

  const clearAllNotifications = (userId = null, actor = 'admin') => {
    const canCloudDeleteNotif = ['admin', 'executive', 'convener'].includes(activeUser?.role);
    if (userId && userId !== 'all') {
      const toRemove = notifications.filter(n => n.userId === userId || n.userId === 'all');
      if (canCloudDeleteNotif) {
        toRemove.forEach(n => removeDoc(COLLECTIONS.NOTIFICATIONS, n.id));
      }
      setNotifications(prev => prev.filter(n => n.userId !== userId && n.userId !== 'all'));
    } else {
      if (canCloudDeleteNotif) {
        notifications.forEach(n => removeDoc(COLLECTIONS.NOTIFICATIONS, n.id));
      }
      setNotifications([]);
    }
    if (canCloudDeleteNotif) {
      touchSyncModule('notifications').catch(() => {});
    }
    addAuditLog(actor, 'CLEAR_NOTIFICATIONS', `Cleared ${userId ? `notifications for ${userId}` : 'all notifications'}`);
  };

    const deleteAuditLog = (logId) => {
      setAuditLogs(prev => prev.filter(l => l.id !== logId));
    };

    const clearAuditLogs = () => {
      setAuditLogs([]);
    };

    // Grade Calculator
    const calculateGrade = useCallback((finalMark) => {
      if (finalMark == null || isNaN(finalMark)) return '-';
      const ranges = settings?.gradeRanges || INITIAL_SETTINGS.gradeRanges;
      for (const r of ranges) {
        if (finalMark >= r.min && finalMark <= r.max) {
          return r.grade;
        }
      }
      return '-';
    }, [settings?.gradeRanges]);

    // Attendance rule evaluator
    const isConsideredPresent = useCallback((status) => {
      if (status === 'Present') return true;
      if (status === 'Late' && settings?.lateCountsAsPresent) return true;
      if (status === 'Excused' && settings?.excusedCountsAsPresent) return true;
      return false;
    }, [settings?.lateCountsAsPresent, settings?.excusedCountsAsPresent]);

    // ATTENDANCE STATS PER STUDENT
    const studentAttendanceMap = useMemo(() => {
      const map = {};
      students.forEach(st => {
        let totalSessions = 0;
        let presentSessions = 0;
        const summitStats = {};

        summits.forEach(sm => {
          summitStats[sm.id] = { total: 0, present: 0, percentage: 0 };
        });

        const stCic = st.cicNo ? String(st.cicNo).trim() : '';
        attendance.forEach(rec => {
          const rawStat = String(rec.status || '').trim().toLowerCase();
          if (!rawStat || rawStat === 'not marked') return;
          const matchesStudent =
            rec.studentId === st.id ||
            (stCic && rec.cicNo && String(rec.cicNo).trim() === stCic);
          if (matchesStudent) {
            totalSessions++;
            if (isConsideredPresent(rec.status)) {
              presentSessions++;
            }
            const rawSess = String(rec.session || '').trim().toUpperCase();
            const normSess =
              rawSess === '1ST' || rawSess === 'SESSION_1' || rawSess === 'TIER_1'
                ? 'START'
                : rawSess === '2ND' || rawSess === 'SESSION_2' || rawSess === 'TIER_2'
                  ? 'MID'
                  : rawSess === '3RD' || rawSess === 'SESSION_3' || rawSess === 'TIER_3'
                    ? 'END'
                    : rawSess;
            const isSummitSession = normSess === 'START' || normSess === 'MID' || normSess === 'END';
            if (rec.summitId && summitStats[rec.summitId] && (isSummitSession || !rec.programId)) {
              summitStats[rec.summitId].total++;
              if (isConsideredPresent(rec.status)) {
                summitStats[rec.summitId].present++;
              }
            }
          }
        });

        let markedSummitCount = 0;
        Object.keys(summitStats).forEach(sId => {
          const item = summitStats[sId];
          if (item.total > 0) {
            markedSummitCount++;
            const expectedInSummit = Math.max(3, item.total);
            item.percentage = (item.present / expectedInSummit) * 100;
          } else {
            item.percentage = 0;
          }
        });

        const expectedTotal =
          markedSummitCount > 0 ? Math.max(markedSummitCount * 3, totalSessions) : totalSessions;
        const percentage = expectedTotal > 0 ? (presentSessions / expectedTotal) * 100 : 0;
        const isLowAttendance = expectedTotal > 0 && percentage < (settings?.lowAttendanceThreshold || 75);

        map[st.id] = {
          totalSessions,
          presentSessions,
          percentage,
          isLowAttendance,
          summitStats
        };
      });

      return map;
    }, [students, attendance, summits, isConsideredPresent, settings?.lowAttendanceThreshold]);

    // PROGRAM RESULTS MAP
    // Evaluates every program's entries with multi-judge average or approved leader mark
    const programResultsMap = useMemo(() => {
      const map = {};

      programs.forEach(program => {
        const progEntries = entries.filter(e => e.programId === program.id);
        if (progEntries.length === 0) {
          map[program.id] = [];
          return;
        }

        const progSummit = summits.find(s => s.id === program.summitId);
        const isProgramOrSummitPublished = Boolean(
          program.status === 'published' ||
          program.resultsPublished === true ||
          program.isPublished === true ||
          progSummit?.status === 'published' ||
          progSummit?.resultsPublished === true ||
          progSummit?.isPublished === true
        );
        const evaluatedList = progEntries.map(entry => {
          const student = entry.studentId ? students.find(s => s.id === entry.studentId) : null;
          const firstMember = (!student && Array.isArray(entry.memberIds) && entry.memberIds[0])
            ? students.find(s => s.id === entry.memberIds[0])
            : null;
          const resolvedTeamId = entry.teamId || student?.teamId || firstMember?.teamId || '';
          const resolvedCic = entry.cicNo || entry.cic || student?.cicNo || '';
          const team = teams.find(t => t.id === resolvedTeamId);

          let participantName = '';
          if (entry.groupName) {
            participantName = entry.groupName;
          } else if (student) {
            participantName = student.name;
          } else {
            participantName = `Chest #${entry.chestNo}`;
          }

          const entryMarks = marks.filter(m =>
            m.programId === program.id &&
            (m.entryId === entry.id ||
              (entry.studentId && m.studentId === entry.studentId) ||
              (resolvedCic && m.cicNo && String(m.cicNo).trim() === String(resolvedCic).trim()) ||
              ((program.isGroup || program.type === 'group') && resolvedTeamId && m.teamId === resolvedTeamId)) &&
            m.status !== 'rejected' &&
            m.status !== 'draft'
          );

          const readMarkVal = (m) => {
            const v = m?.marks ?? m?.score ?? m?.finalMark ?? m?.mark;
            if (v != null && v !== '' && !Number.isNaN(Number(v))) return Number(v);
            if (m?.rawMark100 != null && m.rawMark100 !== '' && !Number.isNaN(Number(m.rawMark100))) {
              return Number((Number(m.rawMark100) / 10).toFixed(2));
            }
            return 0;
          };

          const isEntryAbsent = Boolean(
            entry.isAbsent ||
            String(entry.status || '').toUpperCase() === 'ABSENT' ||
            entryMarks.some(m => m.isAbsent || String(m.status || '').toUpperCase() === 'ABSENT')
          );

          let finalMark = null;
          let judgeBreakdown = [];

          if (isEntryAbsent) {
            finalMark = 0;
            judgeBreakdown = entryMarks.map(m => ({
              judgeId: m.enteredBy,
              judgeName: m.enteredByName || 'Judge',
              mark: 0,
              isAbsent: true
            }));
          } else if (entryMarks.length > 0) {
            if (program.allowLeaderMarkEntry) {
              const leaderMark = entryMarks.find(m => m.sourceRole === 'leader');
              if (leaderMark) {
                finalMark = readMarkVal(leaderMark);
                judgeBreakdown.push({
                  judgeId: leaderMark.enteredBy,
                  judgeName: leaderMark.enteredByName || 'Leader',
                  mark: finalMark
                });
              } else {
                finalMark = readMarkVal(entryMarks[0]);
              }
            } else {
              const sum = entryMarks.reduce((acc, curr) => acc + readMarkVal(curr), 0);
              finalMark = sum / entryMarks.length;
              judgeBreakdown = entryMarks.map(m => ({
                judgeId: m.enteredBy,
                judgeName: m.enteredByName || 'Judge',
                mark: readMarkVal(m)
              }));
            }
          } else if (entry.score != null && entry.score !== '') {
            finalMark = Number(entry.score);
          } else if (entry.finalMark != null && entry.finalMark !== '') {
            finalMark = Number(entry.finalMark);
          } else if (entry.rawMark100 != null && entry.rawMark100 !== '') {
            finalMark = Number((Number(entry.rawMark100) / 10).toFixed(2));
          }

          const maxMarks = program.maxMarks || 10;
          const percentage = isEntryAbsent ? 0 : (finalMark != null ? (finalMark / maxMarks) * 100 : 0);
          const grade = isEntryAbsent ? 'Absent' : (finalMark != null ? calculateGrade(finalMark) : '-');

          return {
            entryId: entry.id,
            studentId: entry.studentId,
            cicNo: resolvedCic,
            memberIds: entry.memberIds || [],
            teamId: resolvedTeamId,
            teamName: team?.name || '-',
            teamColor: team?.color || '#0E7C86',
            participantName,
            chestNo: entry.chestNo,
            finalMark,
            maxMarks,
            percentage,
            grade,
            isAbsent: isEntryAbsent,
            isPublished: isProgramOrSummitPublished,
            points: isEntryAbsent ? 0 : undefined,
            judgeBreakdown,
            hasMarks: finalMark != null
          };
        });

        // Rank participants who have marks desc
        evaluatedList.sort((a, b) => {
          if (a.finalMark == null && b.finalMark == null) return 0;
          if (a.finalMark == null) return 1;
          if (b.finalMark == null) return -1;
          return b.finalMark - a.finalMark;
        });

        // Compute ranks & positions with ties handling
        evaluatedList.forEach((item, idx) => {
          if (item.finalMark != null) {
            if (idx > 0 && evaluatedList[idx - 1].finalMark === item.finalMark) {
              item.rank = evaluatedList[idx - 1].rank;
              item.position = evaluatedList[idx - 1].position;
            } else {
              item.rank = idx + 1;
              if (item.rank === 1) item.position = '1st Place';
              else if (item.rank === 2) item.position = '2nd Place';
              else if (item.rank === 3) item.position = '3rd Place';
              else item.position = `${item.rank}th Place`;
            }
          } else {
            item.rank = null;
            item.position = '-';
          }
        });

        map[program.id] = evaluatedList;
      });

      return map;
    }, [programs, summits, entries, marks, students, teams, calculateGrade]);

    // STUDENT STANDINGS & RANKINGS (WITH SECTION-WISE RANKS)
    const studentStandings = useMemo(() => {
      const list = students.map(student => {
        let totalMarks = 0;
        let totalMaxMarks = 0;
        let programsAssignedCount = 0;
        let firstPlaces = 0;
        let secondPlaces = 0;
        let thirdPlaces = 0;

        const summitMarks = {};
        summits.forEach(sm => {
          summitMarks[sm.id] = { obtained: 0, max: 0, count: 0, percentage: 0 };
        });

        const monthMarks = {};

        Object.entries(programResultsMap).forEach(([progId, results]) => {
          const prog = programs.find(p => p.id === progId);
          const progSummit = summits.find(s => s.id === prog?.summitId);
          const isProgPublished = prog && (
            prog.status === 'published' ||
            prog.resultsPublished === true ||
            prog.isPublished === true ||
            progSummit?.status === 'published' ||
            progSummit?.resultsPublished === true ||
            progSummit?.isPublished === true
          );
          if (isProgPublished) {
            results.forEach(res => {
              const matchesStu =
                res.studentId === student.id ||
                (res.memberIds && res.memberIds.includes(student.id)) ||
                (student.cicNo && res.cicNo && String(res.cicNo).trim() === String(student.cicNo).trim());
              if (matchesStu && res.finalMark != null) {
                totalMarks += Number(res.finalMark);
                totalMaxMarks += Number(res.maxMarks || 10);
                programsAssignedCount++;

                if (res.rank === 1) firstPlaces++;
                else if (res.rank === 2) secondPlaces++;
                else if (res.rank === 3) thirdPlaces++;

                if (prog.summitId && summitMarks[prog.summitId]) {
                  summitMarks[prog.summitId].obtained += Number(res.finalMark);
                  summitMarks[prog.summitId].max += Number(res.maxMarks || 10);
                  summitMarks[prog.summitId].count++;
                }

                const mKey = (prog.date || progSummit?.date)?.slice(0, 7) || '2026-09';
                if (!monthMarks[mKey]) monthMarks[mKey] = { obtained: 0, max: 0, count: 0, percentage: 0 };
                monthMarks[mKey].obtained += Number(res.finalMark);
                monthMarks[mKey].max += Number(res.maxMarks || 10);
                monthMarks[mKey].count++;
              }
            });
          }
        });

        const marksPercentage = totalMaxMarks > 0 ? (totalMarks / totalMaxMarks) * 100 : 0;

        Object.keys(summitMarks).forEach(sId => {
          const sm = summitMarks[sId];
          sm.percentage = sm.max > 0 ? (sm.obtained / sm.max) * 100 : 0;
        });

        Object.keys(monthMarks).forEach(mKey => {
          const mm = monthMarks[mKey];
          mm.percentage = mm.max > 0 ? (mm.obtained / mm.max) * 100 : 0;
        });

        const team = teams.find(t => t.id === student.teamId);
        const cl = classes.find(c => c.id === student.classId);
        const studentSectionId = cl?.sectionId || student.sectionId || 'thamheediyya';
        const sectionObj = sections.find(s => s.id === studentSectionId);
        const attInfo = studentAttendanceMap[student.id] || { percentage: 0, isLowAttendance: false };

        const ops = settings.enableOverallPerformanceScore
          ? (marksPercentage * ((settings.overallMarksWeight || 80) / 100)) + (attInfo.percentage * ((settings.overallAttendanceWeight || 20) / 100))
          : marksPercentage;

        return {
          ...student,
          sectionId: studentSectionId,
          sectionName: sectionObj?.name || (studentSectionId === 'aliya' ? 'Aliya' : 'Thamheediyya'),
          teamName: team?.name || '-',
          teamColor: team?.color || '#0E7C86',
          className: cl?.name || '-',
          totalMarks,
          totalMaxMarks,
          marksPercentage,
          attendancePercentage: attInfo.percentage,
          isLowAttendance: attInfo.isLowAttendance,
          overallPerformanceScore: ops,
          programsAssignedCount,
          firstPlaces,
          secondPlaces,
          thirdPlaces,
          summitMarks,
          monthMarks
        };
      });

      // Sort desc by score
      list.sort((a, b) => settings.enableOverallPerformanceScore
        ? (b.overallPerformanceScore - a.overallPerformanceScore)
        : (b.totalMarks - a.totalMarks)
      );

      // Compute Overall Rank (Combined)
      list.forEach((s, idx) => {
        if (idx > 0) {
          const prev = list[idx - 1];
          const sameScore = settings.enableOverallPerformanceScore
            ? prev.overallPerformanceScore === s.overallPerformanceScore
            : prev.totalMarks === s.totalMarks;
          s.rank = sameScore ? prev.rank : idx + 1;
          s.overallRank = s.rank;
        } else {
          s.rank = 1;
          s.overallRank = 1;
        }
      });

      // Compute Section-Wise Rank (Thamheediyya vs Aliya)
      sections.forEach(sec => {
        const sectionStudents = list.filter(s => s.sectionId === sec.id);
        sectionStudents.forEach((ss, secIdx) => {
          if (secIdx > 0) {
            const prev = sectionStudents[secIdx - 1];
            const same = settings.enableOverallPerformanceScore
              ? prev.overallPerformanceScore === ss.overallPerformanceScore
              : prev.totalMarks === ss.totalMarks;
            ss.sectionRank = same ? prev.sectionRank : secIdx + 1;
          } else {
            ss.sectionRank = 1;
          }
        });
      });

      // Compute Class Rank
      classes.forEach(c => {
        const classStudents = list.filter(s => s.classId === c.id);
        classStudents.forEach((cs, cIdx) => {
          if (cIdx > 0) {
            const prev = classStudents[cIdx - 1];
            const same = settings.enableOverallPerformanceScore
              ? prev.overallPerformanceScore === cs.overallPerformanceScore
              : prev.totalMarks === cs.totalMarks;
            cs.classRank = same ? prev.classRank : cIdx + 1;
          } else {
            cs.classRank = 1;
          }
        });
      });

      // Compute Team Rank
      teams.forEach(t => {
        const teamStudents = list.filter(s => s.teamId === t.id);
        teamStudents.forEach((ts, tIdx) => {
          if (tIdx > 0) {
            const prev = teamStudents[tIdx - 1];
            const same = settings.enableOverallPerformanceScore
              ? prev.overallPerformanceScore === ts.overallPerformanceScore
              : prev.totalMarks === ts.totalMarks;
            ts.teamRank = same ? prev.teamRank : tIdx + 1;
          } else {
            ts.teamRank = 1;
          }
        });
      });

      return list;
    }, [students, teams, classes, sections, summits, programs, programResultsMap, studentAttendanceMap, settings.enableOverallPerformanceScore, settings.overallMarksWeight, settings.overallAttendanceWeight]);

    // TOP 10 RANKINGS: SECTION-WISE & COMBINED
    const top10Rankings = useMemo(() => {
      const top10Overall = studentStandings.slice(0, 10);
      const top10Thamheediyya = studentStandings.filter(s => s.sectionId === 'thamheediyya').slice(0, 10);
      const top10Aliya = studentStandings.filter(s => s.sectionId === 'aliya').slice(0, 10);
      return {
        overall: top10Overall,
        thamheediyya: top10Thamheediyya,
        aliya: top10Aliya
      };
    }, [studentStandings]);

    // TEAM STANDINGS & RANKINGS (SECTION-WISE & COMBINED)
    const teamStandings = useMemo(() => {
      return teams.map(team => {
        let totalPoints = 0;
        let totalMaxPoints = 0;
        let thamheediyyaPoints = 0;
        let aliyaPoints = 0;
        let firstPlaces = 0;
        let secondPlaces = 0;
        let thirdPlaces = 0;

        // Group marks counted once per entry (only published programs/summits)
        Object.entries(programResultsMap).forEach(([progId, results]) => {
          const prog = programs.find(p => p.id === progId);
          const progSummit = summits.find(s => s.id === prog?.summitId);
          const isProgPublished = prog && (
            prog.status === 'published' ||
            prog.resultsPublished === true ||
            prog.isPublished === true ||
            progSummit?.status === 'published' ||
            progSummit?.resultsPublished === true ||
            progSummit?.isPublished === true
          );
          if (isProgPublished) {
            results.forEach(res => {
              if (res.teamId === team.id && res.finalMark != null) {
                const pts = Number(res.finalMark) || 0;
                const maxM = Number(res.maxMarks) || 10;
                totalPoints += pts;
                totalMaxPoints += maxM;

                const normSec = String(prog.sectionId || '').toLowerCase();
                const refStu = res.studentId
                  ? students.find(s => s.id === res.studentId)
                  : (Array.isArray(res.memberIds) && res.memberIds[0] ? students.find(s => s.id === res.memberIds[0]) : null);
                const effSec = normSec.includes('thamheed')
                  ? 'thamheediyya'
                  : normSec.includes('aliya')
                    ? 'aliya'
                    : (refStu ? getEffectiveStudentSectionId(refStu, classesMap) : 'both');

                if (effSec === 'thamheediyya') {
                  thamheediyyaPoints += pts;
                } else if (effSec === 'aliya') {
                  aliyaPoints += pts;
                } else {
                  thamheediyyaPoints += (pts / 2);
                  aliyaPoints += (pts / 2);
                }

                if (res.rank === 1) firstPlaces++;
                else if (res.rank === 2) secondPlaces++;
                else if (res.rank === 3) thirdPlaces++;
              }
            });
          }
        });

        const memberStudents = studentStandings.filter(s => s.teamId === team.id);
        const memberCount = memberStudents.length;
        const leader = students.find(s => s.id === team.leaderId);

        const avgMarksPerStudent = memberCount > 0 ? totalPoints / memberCount : 0;
        const marksPercentage = totalMaxPoints > 0 ? (totalPoints / totalMaxPoints) * 100 : 0;

        const markedMembers = memberStudents.filter(s => (studentAttendanceMap[s.id]?.totalSessions || 0) > 0);
        const avgAttendancePct = markedMembers.length > 0
          ? markedMembers.reduce((sum, s) => sum + s.attendancePercentage, 0) / markedMembers.length
          : 0;

        return {
          ...team,
          leaderName: leader ? leader.name : 'Not Appointed',
          memberCount,
          totalPoints,
          totalMaxPoints,
          thamheediyyaPoints,
          aliyaPoints,
          avgMarksPerStudent,
          marksPercentage,
          avgAttendancePct,
          firstPlaces,
          secondPlaces,
          thirdPlaces
        };
      }).sort((a, b) => b.totalPoints - a.totalPoints).map((t, idx, arr) => {
        let rank = 1;
        if (idx > 0) {
          rank = arr[idx - 1].totalPoints === t.totalPoints ? arr[idx - 1].rank : idx + 1;
        }
        return { ...t, rank };
      });
    }, [teams, programs, programResultsMap, studentStandings, students]);

    // FIELD-WISE PERFORMANCE MAP
    // Structure: { [fieldId]: { [teamId]: { points, maxPoints, count } } }
    const fieldPerformanceMap = useMemo(() => {
      const map = {};
      fields.forEach(f => {
        map[f.id] = {};
        teams.forEach(t => {
          map[f.id][t.id] = { points: 0, maxPoints: 0, count: 0, percentage: 0 };
        });
      });

      Object.entries(programResultsMap).forEach(([progId, results]) => {
        const prog = programs.find(p => p.id === progId);
        const progSummit = summits.find(s => s.id === prog?.summitId);
        const isProgPublished = Boolean(
          prog &&
          (prog.status === 'published' ||
            prog.resultsPublished === true ||
            prog.isPublished === true ||
            progSummit?.status === 'published' ||
            progSummit?.resultsPublished === true ||
            progSummit?.isPublished === true)
        );
        if (prog && prog.fieldId && map[prog.fieldId] && isProgPublished) {
          results.forEach(res => {
            if (res.teamId && map[prog.fieldId][res.teamId] && res.finalMark != null) {
              map[prog.fieldId][res.teamId].points += Number(res.finalMark);
              map[prog.fieldId][res.teamId].maxPoints += Number(res.maxMarks || 10);
              map[prog.fieldId][res.teamId].count++;
            }
          });
        }
      });

      Object.keys(map).forEach(fId => {
        Object.keys(map[fId]).forEach(tId => {
          const item = map[fId][tId];
          item.percentage = item.maxPoints > 0 ? (item.points / item.maxPoints) * 100 : 0;
        });
      });

      return map;
    }, [fields, teams, programs, summits, programResultsMap]);

    // CLASS EVALUATIONS
    const classEvaluations = useMemo(() => {
      return classes.map(c => {
        const classStudents = studentStandings.filter(s => s.classId === c.id);
        const studentCount = classStudents.length;

        let totalMarks = 0;
        let totalAttendancePct = 0;
        let markedAttendanceCount = 0;

        classStudents.forEach(s => {
          totalMarks += s.totalMarks;
          if ((studentAttendanceMap[s.id]?.totalSessions || 0) > 0) {
            totalAttendancePct += s.attendancePercentage;
            markedAttendanceCount++;
          }
        });

        const avgMarks = studentCount > 0 ? totalMarks / studentCount : 0;
        const avgAttendance = markedAttendanceCount > 0 ? totalAttendancePct / markedAttendanceCount : 0;
        const section = sections.find(sec => sec.id === c.sectionId);

        return {
          ...c,
          sectionName: section?.name || (c.sectionId === 'aliya' ? 'Aliya' : 'Thamheediyya'),
          studentCount,
          totalMarks,
          avgMarks,
          avgAttendance
        };
      });
    }, [classes, sections, studentStandings]);

    // ================= ACTIONS ================= //

    // SECTIONS CRUD
    const updateSection = (id, updates, actor) => {
      let nextSec = null;
      setSections(prev => prev.map(s => {
        if (s.id === id) {
          nextSec = { ...s, ...updates };
          return nextSec;
        }
        return s;
      }));
      if (nextSec) {
        saveDoc(COLLECTIONS.SECTIONS, id, nextSec);
      }
      addAuditLog(actor, 'UPDATE_SECTION', `Updated section ${id}: ${Object.keys(updates).join(', ')}`);
    };

    const addSection = (secData, actor) => {
      const newSec = {
        id: secData.id || ('sec_' + Date.now()),
        name: secData.name,
        order: sections.length + 1,
        description: secData.description || ''
      };
      setSections(prev => [...prev, newSec]);
      saveDoc(COLLECTIONS.SECTIONS, newSec.id, newSec);
      addAuditLog(actor, 'ADD_SECTION', `Created new section: ${newSec.name}`);
      return newSec;
    };

    // CLASSES CRUD (including section assignment & moving)
    const addClass = (classData, actor) => {
      const newClass = {
        id: classData.id || ('cls_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4)),
        name: classData.name,
        sectionId: classData.sectionId || getDefaultSectionForClass(classData.name || classData.id) || 'thamheediyya',
        order: classes.length + 1
      };
      setClasses(prev => [...prev, newClass]);
      saveDoc(COLLECTIONS.CLASSES, newClass.id, newClass);
      addAuditLog(actor, 'ADD_CLASS', `Added academic class: ${newClass.name} (${newClass.sectionId})`);
      return newClass;
    };

    const updateClass = async (id, updates, actor) => {
      const existingClass =
        effectiveClasses.find(c => c.id === id) ||
        classes.find(c => c.id === id) ||
        { id, name: updates.name || id, sectionId: updates.sectionId || 'thamheediyya' };
      const updatedClass = { ...existingClass, ...updates };

      setClasses(prev => {
        const exists = prev.some(c => c.id === id);
        return exists ? prev.map(c => (c.id === id ? updatedClass : c)) : [...prev, updatedClass];
      });
      await saveDoc(COLLECTIONS.CLASSES, id, updatedClass);
      addAuditLog(actor, 'UPDATE_CLASS', `Updated class ${updatedClass.name} (${Object.keys(updates).join(', ')})`);

      // If section changed, batch-propagate across all students, certificates, and payments in Firestore
      if (updates.sectionId) {
        const nextSecId = updates.sectionId;
        const targetClassName = updatedClass.name;
        const matchedStudentIds = new Set();
        const studentsToSave = [];

        setStudents(prev => prev.map(s => {
          const belongsToClass =
            s.classId === id ||
            (targetClassName && s.className === targetClassName && (!s.classId || s.classId === id));
          if (belongsToClass) {
            matchedStudentIds.add(s.id);
            const updatedStudent = {
              ...s,
              classId: id,
              className: targetClassName || s.className,
              sectionId: nextSecId
            };
            studentsToSave.push(updatedStudent);
            return updatedStudent;
          }
          return s;
        }));

        if (studentsToSave.length > 0) {
          await batchSaveDocs(COLLECTIONS.STUDENTS, studentsToSave, 100);
        }

        const certsToSave = [];
        setCertificates(prev => prev.map(cert => {
          if (cert.classId === id || matchedStudentIds.has(cert.studentId)) {
            const updCert = { ...cert, sectionId: nextSecId };
            certsToSave.push(updCert);
            return updCert;
          }
          return cert;
        }));
        if (certsToSave.length > 0) {
          await batchSaveDocs(COLLECTIONS.CERTIFICATES, certsToSave, 100);
        }

        const paymentsToSave = [];
        setPayments(prev => prev.map(pay => {
          if (pay.classId === id || matchedStudentIds.has(pay.studentId)) {
            const updPay = { ...pay, sectionId: nextSecId };
            paymentsToSave.push(updPay);
            return updPay;
          }
          return pay;
        }));
        if (paymentsToSave.length > 0) {
          await batchSaveDocs(COLLECTIONS.PAYMENTS, paymentsToSave, 100);
        }
      }
    };

    const deleteClass = (id, targetMoveClassId, actor) => {
      if (targetMoveClassId) {
        setStudents(prev => prev.map(s => {
          if (s.classId === id) {
            const updatedStudent = { ...s, classId: targetMoveClassId };
            saveDoc(COLLECTIONS.STUDENTS, s.id, updatedStudent);
            return updatedStudent;
          }
          return s;
        }));
      }
      const c = classes.find(x => x.id === id);
      setClasses(prev => prev.filter(x => x.id !== id));
      removeDoc(COLLECTIONS.CLASSES, id);
      addAuditLog(actor, 'DELETE_CLASS', `Deleted class: ${c?.name || id}`);
    };

    // FIELDS CRUD
    const addField = (fieldData, actor) => {
      const newField = {
        id: fieldData.id || ('f_' + Date.now()),
        name: fieldData.name,
        sectionId: fieldData.sectionId || 'aliya',
        order: fields.length + 1,
        description: fieldData.description || ''
      };
      setFields(prev => [...prev, newField]);
      saveDoc(COLLECTIONS.FIELDS, newField.id, newField);
      addAuditLog(actor, 'ADD_FIELD', `Created field "${newField.name}" for section ${newField.sectionId}`);
      return newField;
    };

    const updateField = (id, updates, actor) => {
      let nextField = null;
      setFields(prev => prev.map(f => {
        if (f.id === id) {
          nextField = { ...f, ...updates };
          return nextField;
        }
        return f;
      }));
      if (nextField) {
        saveDoc(COLLECTIONS.FIELDS, id, nextField);
      }
      addAuditLog(actor, 'UPDATE_FIELD', `Updated field ${id}`);
    };

    const deleteField = (id, actor) => {
      const f = fields.find(x => x.id === id);
      setFields(prev => prev.filter(x => x.id !== id));
      removeDoc(COLLECTIONS.FIELDS, id);
      addAuditLog(actor, 'DELETE_FIELD', `Deleted field: ${f?.name || id}`);
    };

    const reorderFields = (newOrderList, actor) => {
      setFields(newOrderList);
      batchSaveDocs(COLLECTIONS.FIELDS, newOrderList);
      addAuditLog(actor, 'REORDER_FIELDS', 'Reordered program fields');
    };

    // MASTER PROGRAM LIBRARY CRUD
    const addLibraryProgram = (data, actor) => {
      const newProg = {
        id: data.id || ('lib_' + Date.now()),
        name: data.name,
        fieldId: data.fieldId || fields[0]?.id || 'f_communicative',
        sectionId: data.sectionId || 'aliya',
        type: data.type || 'individual',
        maxMarks: 10,
        defaultAllowedPerTeam: Number(data.defaultAllowedPerTeam) || 1,
        description: data.description || '',
        rules: data.rules || '',
        active: true
      };
      setProgramLibrary(prev => [...prev, newProg]);
      saveDoc(COLLECTIONS.PROGRAM_LIBRARY, newProg.id, newProg);
      addAuditLog(actor, 'ADD_LIBRARY_PROGRAM', `Added program to library: ${newProg.name} (${newProg.sectionId})`);
      return newProg;
    };

    const updateLibraryProgram = (id, updates, actor) => {
      let nextProg = null;
      setProgramLibrary(prev => prev.map(p => {
        if (p.id === id) {
          nextProg = { ...p, ...updates };
          return nextProg;
        }
        return p;
      }));
      if (nextProg) {
        saveDoc(COLLECTIONS.PROGRAM_LIBRARY, id, nextProg);
      }
      addAuditLog(actor, 'UPDATE_LIBRARY_PROGRAM', `Updated library program ${id}`);
    };

    const deleteLibraryProgram = (id, actor) => {
      const p = programLibrary.find(x => x.id === id);
      setProgramLibrary(prev => prev.filter(x => x.id !== id));
      removeDoc(COLLECTIONS.PROGRAM_LIBRARY, id);
      addAuditLog(actor, 'DELETE_LIBRARY_PROGRAM', `Deleted library program: ${p?.name}`);
    };

    const duplicateLibraryProgram = (id, actor) => {
      const p = programLibrary.find(x => x.id === id);
      if (!p) return;
      const duplicated = {
        ...p,
        id: 'lib_' + Date.now(),
        name: `${p.name} (Copy)`
      };
      setProgramLibrary(prev => [...prev, duplicated]);
      saveDoc(COLLECTIONS.PROGRAM_LIBRARY, duplicated.id, duplicated);
      addAuditLog(actor, 'DUPLICATE_LIBRARY_PROGRAM', `Duplicated library program: ${p.name}`);
    };

    const bulkImportLibraryPrograms = (programsList, actor = 'admin') => {
      if (!Array.isArray(programsList) || programsList.length === 0) return { count: 0 };
      const newItems = programsList.map((data, idx) => ({
        id: 'lib_' + Date.now() + '_' + idx + '_' + Math.random().toString(36).substring(2, 6),
        name: (data.name || '').trim(),
        fieldId: data.fieldId || fields[0]?.id || 'f_communicative',
        sectionId: data.sectionId || 'aliya',
        type: data.type || 'individual',
        maxMarks: Number(data.maxMarks) || 10,
        defaultAllowedPerTeam: Number(data.defaultAllowedPerTeam) || 1,
        description: data.description || '',
        rules: data.rules || '',
        active: true
      })).filter(p => p.name.length > 0);

      setProgramLibrary(prev => [...prev, ...newItems]);
      batchSaveDocs(COLLECTIONS.PROGRAM_LIBRARY, newItems);
      addAuditLog(actor, 'BULK_IMPORT_PROGRAMS', `Bulk imported ${newItems.length} programs to master library`);
      return { count: newItems.length };
    };

    const toggleLibraryProgramActive = (id, actor) => {
      setProgramLibrary(prev => prev.map(p => {
        if (p.id === id) {
          const next = !p.active;
          addAuditLog(actor, 'TOGGLE_LIBRARY_ACTIVE', `Set program ${p.name} active=${next}`);
          return { ...p, active: next };
        }
        return p;
      }));
    };

    // Shared helper: ensure /users/{uid} has active role before role-restricted Firestore writes (cached per role signature)
    const ensureAuthRoleDocSynced = async () => {
      if (!db || !auth || !activeUser) return;
      let fbUser = auth.currentUser;
      if (!fbUser) {
        try {
          const cred = await signInAnonymously(auth);
          fbUser = cred?.user || null;
        } catch (_) {}
      }
      if (!fbUser?.uid) return;
      const isTreasurerDesig = String(
        activeUser.designation || activeUser.unionOfficial?.designation || ''
      ).toLowerCase().includes('treasur');
      const effectivePositionId =
        activeUser.positionId ||
        activeUser.unionOfficial?.positionId ||
        (isTreasurerDesig ? 'treasurer' : null);
      const wingIdsArr = Array.isArray(activeUser.assignedWingIds)
        ? [...activeUser.assignedWingIds]
        : (activeUser.assignedWingId && activeUser.assignedWingId !== 'all' ? [activeUser.assignedWingId] : []);
      const isFineArtsWingObj = (w) =>
        w && (w.id === 'fine_arts' || w.id === 'fine-arts' || w.isSummitModule || String(w.name || '').toLowerCase().includes('fine art'));
      const activeIds = [activeUser.id, activeUser.studentId].filter(Boolean);
      const isFineArtsMember = (wings || []).some((w) => {
        if (!isFineArtsWingObj(w)) return false;
        const members = [
          w.leaderId,
          w.assistantLeaderId,
          ...(Array.isArray(w.memberIds) ? w.memberIds : []),
          ...(Array.isArray(w.officialIds) ? w.officialIds : [])
        ].filter(Boolean);
        return activeIds.some((aid) => members.includes(aid));
      });
      const hasFineArtsRef =
        isFineArtsMember ||
        String(activeUser.assignedWingId || '').toLowerCase().includes('fine') ||
        wingIdsArr.some(w => String(w || '').toLowerCase().includes('fine')) ||
        (wings || []).some(w => (w.id === activeUser.assignedWingId || wingIdsArr.includes(w.id)) && isFineArtsWingObj(w));
      if (hasFineArtsRef && !wingIdsArr.includes('fine_arts')) {
        wingIdsArr.push('fine_arts');
      }

      const sig = `${fbUser.uid}|${activeUser.role || 'student'}|${effectivePositionId || ''}|${activeUser.studentId || ''}|${activeUser.assignedWingId || ''}|${wingIdsArr.join(',')}`;
      if (lastSyncedRoleSigRef.current === sig) return;
      if (syncRolePromiseRef.current) {
        await syncRolePromiseRef.current;
        if (lastSyncedRoleSigRef.current === sig) return;
      }

      const promise = setDoc(
        doc(db, COLLECTIONS.USERS, fbUser.uid),
        {
          uid: fbUser.uid,
          id: activeUser.id || fbUser.uid,
          role: activeUser.role || 'student',
          positionId: effectivePositionId,
          studentId: activeUser.studentId || null,
          assignedWingId: activeUser.assignedWingId || null,
          assignedWingIds: wingIdsArr,
          username: activeUser.username || '',
          name: activeUser.name || '',
          updatedAt: new Date().toISOString()
        },
        { merge: true }
      )
        .then(() => {
          lastSyncedRoleSigRef.current = sig;
        })
        .catch(() => {})
        .finally(() => {
          syncRolePromiseRef.current = null;
        });
      syncRolePromiseRef.current = promise;
      await promise;
    };

    useEffect(() => {
      setBeforeCloudWriteHook(() => ensureAuthRoleDocSynced());
      return () => setBeforeCloudWriteHook(null);
    }, [activeUser?.id, activeUser?.role, activeUser?.positionId, activeUser?.studentId, activeUser?.assignedWingId, authUid, wings?.length]);

    // SUMMIT-WISE PROGRAM ASSIGNMENT & MATRIX
    const assignProgramToSummit = (summitId, programData, actor, options = {}) => {
      const isThamheediyya = programData.sectionId === 'thamheediyya';
      const allowed = Number(programData.defaultAllowedPerTeam) || 1;

      // Build team allocations
      // If teamAllocations explicitly provided, use it; otherwise assign to ALL teams
      let teamAllocations = programData.teamAllocations;
      if (!teamAllocations || Object.keys(teamAllocations).length === 0) {
        teamAllocations = {};
        teams.forEach(t => {
          teamAllocations[t.id] = {
            assigned: true,
            allowedCount: allowed
          };
        });
      }

      const targetSummitObj = summitsMap[summitId] || summits.find(s => s.id === summitId);
      const summitDefaultTime = getSummitEventTime(targetSummitObj);
      const rawProgramTime = cleanTimeString(formatTimeTo12h(programData.time || ''));
      const hasCustomTime =
        programData.hasCustomTime === true ||
        Boolean(
          rawProgramTime &&
          summitDefaultTime &&
          rawProgramTime !== summitDefaultTime &&
          rawProgramTime !== '10:00 AM'
        );
      const resolvedProgramTime = hasCustomTime
        ? rawProgramTime
        : summitDefaultTime || rawProgramTime || '';

      const fieldDefaultLoc = resolveFieldLocationFromSummit(programData, targetSummitObj, fields);
      const rawProgLoc = cleanTimeString(programData.location || programData.stage || programData.venue);
      const hasCustomLocation =
        programData.hasCustomLocation === true ||
        Boolean(
          rawProgLoc &&
          fieldDefaultLoc &&
          rawProgLoc !== fieldDefaultLoc &&
          !isGenericDefaultVenue(rawProgLoc, targetSummitObj)
        );
      const resolvedProgLoc = hasCustomLocation
        ? rawProgLoc
        : fieldDefaultLoc || rawProgLoc || cleanTimeString(targetSummitObj?.venue) || 'Auditorium';

      const newProg = {
        id: 'p_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
        summitId,
        libraryProgramId: programData.libraryProgramId || null,
        name: programData.name,
        fieldId: programData.fieldId || fields[0]?.id || 'f_foundation',
        sectionId: programData.sectionId || 'thamheediyya',
        type: programData.type || 'individual',
        stage: resolvedProgLoc,
        location: resolvedProgLoc,
        venue: resolvedProgLoc,
        hasCustomLocation: Boolean(hasCustomLocation),
        topic: String(programData.topic || '').trim(),
        date: programData.date || targetSummitObj?.date || targetSummitObj?.startDate || '',
        time: resolvedProgramTime,
        hasCustomTime: Boolean(hasCustomTime),
        maxMarks: 10,
        defaultAllowedPerTeam: allowed,
        teamAllocations,
        assignedJudges: programData.assignedJudges || [],
        allowLeaderMarkEntry: Boolean(programData.allowLeaderMarkEntry),
        registrationLocked: false,
        status: 'open'
      };

      setPrograms(prev => [...prev, newProg]);
      (async () => {
        await ensureAuthRoleDocSynced();
        await saveDoc(COLLECTIONS.PROGRAMS, newProg.id, newProg);
      })();
      if (newProg.assignedJudges && newProg.assignedJudges.length > 0) {
        setJudges(prev => prev.map(j => {
          if (newProg.assignedJudges.includes(j.id)) {
            const current = j.assignedPrograms || [];
            if (!current.includes(newProg.id)) {
              return { ...j, assignedPrograms: [...current, newProg.id] };
            }
          }
          return j;
        }));
      }
      addAuditLog(actor, 'ASSIGN_PROGRAM_TO_SUMMIT', `Assigned "${newProg.name}" to Summit ${summitId} (${newProg.sectionId})`);

      // Dispatch broadcast notification ONLY when explicitly confirmed by user
      if (options?.notifyAll === true) {
        try {
          const summitObj = summitsMap[summitId] || summits.find(s => s.id === summitId);
          const sectionLabel = newProg.sectionId === 'both' ? 'All Sections' : (newProg.sectionId === 'aliya' ? 'Aliya' : 'Thamheediyya');
          sendNotification(
            'all',
            `🎨 [Fine Arts / Summit] New Program: ${newProg.name}`,
            `New competition "${newProg.name}" (${sectionLabel}) added to ${summitObj?.name || 'Summit Register'}. Student nominations are now open!`,
            'broadcast',
            { summitId, programId: newProg.id, wingId: 'fine_arts', linkTab: 'programs', audience: 'all', isGeneral: true }
          );
        } catch (e) {
          console.warn('Summit program notification dispatch skipped:', e);
        }
      }

      return newProg;
    };

    const updateSummitProgramAllocation = async (programId, teamId, { assigned, allowedCount }, actor) => {
      const targetProg = (programs || []).find(p => p.id === programId);
      const progName = targetProg?.name || '';
      const finalAssigned = assigned != null ? assigned : targetProg?.teamAllocations?.[teamId]?.assigned ?? false;
      const finalAllowed = allowedCount != null ? Number(allowedCount) : targetProg?.teamAllocations?.[teamId]?.allowedCount ?? (targetProg?.defaultAllowedPerTeam || 1);

      if (targetProg) {
        const updatedAllocations = {
          ...(targetProg.teamAllocations || {}),
          [teamId]: {
            assigned: finalAssigned,
            allowedCount: finalAllowed
          }
        };
        const updatedProgDoc = { ...targetProg, teamAllocations: updatedAllocations };
        setPrograms(prev => prev.map(p => (p.id === programId ? updatedProgDoc : p)));
        await ensureAuthRoleDocSynced();
        await saveDoc(COLLECTIONS.PROGRAMS, targetProg.id, updatedProgDoc);
        addAuditLog(actor, 'UPDATE_SUMMIT_ALLOCATION', `Updated allocation for Program ${targetProg.name}, Team ${teamId}: assigned=${finalAssigned}, count=${finalAllowed}`);
      }

      // Notify both leaders of this team
      const teamLeaders = students.filter(s => s.teamId === teamId && s.isLeader);
      teamLeaders.forEach(ldr => {
        sendNotification(
          ldr.id,
          'Program Quota Updated',
          `Your team's allocation for "${progName}" was updated: ${finalAssigned ? `${finalAllowed} slot(s) allowed` : 'Program unassigned'}.`,
          'assignment'
        );
      });
    };

    const bulkAssignSummitProgramToAllTeams = async (programId, allowedCount, actor) => {
      const targetProg = (programs || []).find(p => p.id === programId);
      const progName = targetProg?.name || '';
      const count = allowedCount != null ? Number(allowedCount) : 1;
      if (targetProg) {
        const newAllocations = {};
        teams.forEach(t => {
          newAllocations[t.id] = { assigned: true, allowedCount: count };
        });
        const updatedProgDoc = { ...targetProg, teamAllocations: newAllocations };
        setPrograms(prev => prev.map(p => (p.id === programId ? updatedProgDoc : p)));
        await ensureAuthRoleDocSynced();
        await saveDoc(COLLECTIONS.PROGRAMS, targetProg.id, updatedProgDoc);
        addAuditLog(actor, 'ASSIGN_TO_ALL_TEAMS', `Assigned Program "${targetProg.name}" to all teams with ${count} slots`);
      }

      // Notify leaders of all teams
      const allLeaders = students.filter(s => s.isLeader);
      allLeaders.forEach(ldr => {
        sendNotification(
          ldr.id,
          'Program Assigned to All Teams',
          `"${progName}" has been assigned to all teams with ${count} participant slot(s).`,
          'assignment'
        );
      });
    };

    const copyTeamAllocationsToOtherTeams = (programId, sourceTeamId, actor) => {
      setPrograms(prev => prev.map(p => {
        if (p.id === programId) {
          const src = p.teamAllocations?.[sourceTeamId] || { assigned: true, allowedCount: p.defaultAllowedPerTeam || 1 };
          const newAllocations = {};
          teams.forEach(t => {
            newAllocations[t.id] = { ...src };
          });
          addAuditLog(actor, 'COPY_TEAM_ALLOCATION', `Copied Team ${sourceTeamId} allocation across all teams for "${p.name}"`);
          return { ...p, teamAllocations: newAllocations };
        }
        return p;
      }));
    };

    const copySummitSetup = (sourceSummitId, targetSummitId, actor) => {
      const sourcePrograms = programs.filter(p => p.summitId === sourceSummitId);
      if (sourcePrograms.length === 0) return 0;

      const targetSummit = summitsMap[targetSummitId];
      const cloned = sourcePrograms.map((src, idx) => ({
        ...src,
        id: 'p_' + Date.now() + '_' + idx,
        summitId: targetSummitId,
        date: targetSummit?.date || src.date,
        status: 'open',
        registrationLocked: false
      }));

      setPrograms(prev => [...prev, ...cloned]);
      addAuditLog(actor, 'COPY_SUMMIT_SETUP', `Copied ${cloned.length} programs from Summit ${sourceSummitId} to ${targetSummitId}`);
      return cloned.length;
    };

    const toggleSummitRegistrationLock = async (summitId, lockedOrActor, maybeActor) => {
      const summit = summitsMap[summitId] || summits.find(s => s.id === summitId);
      if (!summit) return;
      const currentLockState = getSummitLockState(summit);
      const isBoolArg = typeof lockedOrActor === 'boolean';
      const finalLocked = isBoolArg ? lockedOrActor : !currentLockState.isLocked;
      const actor = isBoolArg ? maybeActor : lockedOrActor;

      const updatedSummit = {
        ...summit,
        registrationLocked: finalLocked,
        reopenedAfterDeadline: finalLocked ? false : Boolean(currentLockState.deadlinePassed)
      };

      setSummits(prev => prev.map(s => (s.id === summitId ? updatedSummit : s)));
      const affectedProgs = [];
      setPrograms(prev =>
        prev.map(p => {
          if (p.summitId === summitId) {
            const nextP = {
              ...p,
              registrationLocked: finalLocked,
              reopenedAfterDeadline: finalLocked ? false : Boolean(currentLockState.deadlinePassed)
            };
            affectedProgs.push(nextP);
            return nextP;
          }
          return p;
        })
      );

      await ensureAuthRoleDocSynced();
      await saveDoc(COLLECTIONS.SUMMITS, summitId, updatedSummit);
      if (affectedProgs.length > 0) {
        await batchSaveDocs(COLLECTIONS.PROGRAMS, affectedProgs, 50).catch(() => {});
      }
      addAuditLog(actor, finalLocked ? 'LOCK_REGISTRATION' : 'UNLOCK_REGISTRATION', `Set registration lock=${finalLocked} for Summit ${summitId}`);

      // Notify all team leaders
      const allLeaders = students.filter(s => s.isLeader);
      allLeaders.forEach(ldr => {
        sendNotification(
          ldr.id,
          finalLocked ? 'Registration Locked' : 'Registration Re-Opened',
          `Student nomination & registration for "${summit?.name || 'Summit'}" is now ${finalLocked ? 'LOCKED' : 'OPEN'}.`,
          'alert'
        );
      });
    };

    // STUDENT NOMINATION / REGISTRATION (WITH SECTION, SLOT LIMIT & 2-LEADER ENFORCEMENT)
    const nominateStudentForProgram = ({ programId, studentId, memberIds, teamId, groupName, topic }, actor, actorUserId, actorTitle) => {
      const prog = programs.find(p => p.id === programId);
      if (!prog) return { success: false, error: 'Program not found.' };

      const isAdmin =
        ['admin', 'executive', 'convener'].includes(activeUser?.role) ||
        actor === 'admin' ||
        actor?.role === 'admin' ||
        actor?.includes?.('admin') ||
        actor?.includes?.('convener') ||
        actor?.role === 'convener' ||
        actor?.includes?.('secretary') ||
        actor?.includes?.('chairman') ||
        actor?.role === 'executive';
      const summit = summitsMap[prog.summitId];
      const lockState = getSummitLockState(summit, prog);
      if (lockState.isLocked && !isAdmin) {
        return {
          success: false,
          error: lockState.isDeadlineLocked
            ? 'Registration deadline has passed and nominations are automatically locked for this summit.'
            : 'Registration is locked for this summit/program. Only administrators can make modifications.'
        };
      }

      const team = teamsMap[teamId] || teams.find(t => t.id === teamId) || teams[0];
      const alloc = prog.teamAllocations?.[teamId];

      // Check if team is assigned
      if (alloc && alloc.assigned === false) {
        return { success: false, error: `This program is not assigned to ${team.name}.` };
      }

      // Role check: Leaders can ONLY assign their own team members
      const actorLeader = students.find(s => s.id === actorUserId || s.leaderUsername === actor || (s.isLeader && s.name === actor));
      if (!isAdmin && actorLeader) {
        if (teamId !== actorLeader.teamId) {
          return { success: false, error: `Unauthorized: Team leaders can only nominate members of their own team (${teamsMap[actorLeader.teamId]?.name}).` };
        }
        // Section restriction for leaders
        if (actorLeader.leaderSectionRestriction && actorLeader.leaderSectionRestriction !== 'all') {
          if (prog.sectionId !== 'both' && prog.sectionId !== actorLeader.leaderSectionRestriction) {
            return {
              success: false,
              error: `Your leader assignment is restricted to the "${actorLeader.leaderSectionRestriction === 'aliya' ? 'Aliya' : 'Thamheediyya'}" section.`
            };
          }
        }
      }

      const allowedSlotCount = alloc ? alloc.allowedCount : (prog.defaultAllowedPerTeam || 1);
      const existingTeamEntries = entries.filter(e => e.programId === programId && e.teamId === teamId);
      const displayActor = actorTitle || (isAdmin ? 'Admin' : (actorLeader ? `${actorLeader.name} (${actorLeader.leaderRole === 'leader2' ? 'Leader 2' : 'Leader 1'})` : actor));

      // Group vs Individual
      if (prog.type === 'group') {
        if (!memberIds || memberIds.length === 0) {
          return { success: false, error: 'Please select group members.' };
        }

        // Check section and team of every member
        for (const mid of memberIds) {
          const mem = students.find(s => s.id === mid);
          if (!mem) return { success: false, error: 'Selected member not found.' };

          // Own team verification
          if (mem.teamId !== teamId) {
            return { success: false, error: `${mem.name} belongs to ${teamsMap[mem.teamId]?.name || 'another team'}, not ${team.name}.` };
          }

          const memSection = getEffectiveStudentSectionId(mem, classesMap);

          if (!doesStudentMatchProgramSection(mem, prog.sectionId, classesMap)) {
            return {
              success: false,
              error: `${mem?.name || 'Selected student'} belongs to section "${memSection}", but this program requires "${prog.sectionId}".`
            };
          }
        }

        // Check team slot limit (Per team limit, not program-wide!)
        if (existingTeamEntries.length >= allowedSlotCount && !isAdmin) {
          return {
            success: false,
            error: `Participant slot limit reached for ${team.name} in this program (Allowed: ${allowedSlotCount} group(s), Registered: ${existingTeamEntries.length}). Only admin can increase or override this limit.`
          };
        }

        const chestNo = 'G-' + (200 + entries.length + 1);
        const resolvedMemberNames = (memberIds || [])
          .map(id => students.find(s => s.id === id)?.name)
          .filter(Boolean);
        const newEntry = {
          id: 'e_' + Date.now(),
          programId,
          summitId: prog.summitId || summits[0]?.id || 'summit1',
          groupName: (groupName && !/ensemble/i.test(groupName)) ? groupName : (resolvedMemberNames.join(', ') || team.name),
          memberIds,
          teamId,
          chestNo,
          topic: String(topic || '').trim(),
          nominatedBy: displayActor,
          nominatedByUsername: actor,
          nominatedAt: new Date().toISOString()
        };

        setEntries(prev => [...prev, newEntry]);
        (async () => {
          await ensureAuthRoleDocSynced();
          await saveDoc(COLLECTIONS.ENTRIES, newEntry.id, newEntry);
        })();
        memberIds.forEach(mid => {
          sendNotification(mid, 'Program Nomination', `You were registered for group event in "${prog.name}" by ${displayActor}`, 'assignment');
        });

        // Synchronize & notify Co-Leader & Admin
        if (!isAdmin) {
          const otherLeader = students.find(s => s.teamId === teamId && s.isLeader && s.id !== actorLeader?.id && s.id !== actorUserId);
          if (otherLeader) {
            sendNotification(otherLeader.id, 'Team Nomination Update', `${displayActor} nominated group "${newEntry.groupName}" for "${prog.name}"`, 'nomination');
          }
          sendNotification('admin', 'Team Nomination Update', `[${team.name}] ${displayActor} nominated group "${newEntry.groupName}" for "${prog.name}"`, 'nomination');
        }

        addAuditLog(actor, 'NOMINATE_GROUP', `[${displayActor}] Registered group "${newEntry.groupName}" for ${prog.name}`);
        return { success: true, entry: newEntry };
      } else {
        // Individual
        const st = students.find(s => s.id === studentId);
        if (!st) return { success: false, error: 'Student not found.' };

        // Own team verification
        if (st.teamId !== teamId) {
          return { success: false, error: `${st.name} belongs to ${teamsMap[st.teamId]?.name || 'another team'}, not ${team.name}.` };
        }

        // Section Check
        const stSection = getEffectiveStudentSectionId(st, classesMap);
        if (!doesStudentMatchProgramSection(st, prog.sectionId, classesMap)) {
          return {
            success: false,
            error: `${st.name} belongs to ${stSection === 'aliya' ? 'Aliya' : 'Thamheediyya'}, but this program is for ${prog.sectionId === 'aliya' ? 'Aliya' : 'Thamheediyya'}.`
          };
        }

        // Check duplicate
        const alreadyInProg = entries.some(e => e.programId === programId && (e.studentId === studentId || e.memberIds?.includes(studentId)));
        if (alreadyInProg) {
          return { success: false, error: `${st.name} is already registered in this program.` };
        }

        // Check team slot limit (Per team limit, not program-wide!)
        if (existingTeamEntries.length >= allowedSlotCount && !isAdmin) {
          return {
            success: false,
            error: `Participant slot limit reached for ${team.name} in this program (Allowed: ${allowedSlotCount}, Registered: ${existingTeamEntries.length}). Only admin can increase or override this limit.`
          };
        }

        // Check max programs per student setting
        if (settings.maxProgramsPerStudent > 0 && !isAdmin) {
          const studentSummitCount = entries.filter(e => {
            const p = programs.find(x => x.id === e.programId);
            return p && p.summitId === prog.summitId && (e.studentId === studentId || e.memberIds?.includes(studentId));
          }).length;

          if (studentSummitCount >= settings.maxProgramsPerStudent) {
            return {
              success: false,
              error: `${st.name} has reached the maximum summit limit of ${settings.maxProgramsPerStudent} programs.`
            };
          }
        }

        const newEntry = {
          id: 'e_' + Date.now(),
          programId,
          summitId: prog.summitId || summits[0]?.id || 'summit1',
          studentId,
          teamId: st.teamId,
          chestNo: st.chestNo || `C-${100 + entries.length + 1}`,
          topic: String(topic || '').trim(),
          nominatedBy: displayActor,
          nominatedByUsername: actor,
          nominatedAt: new Date().toISOString()
        };

        setEntries(prev => [...prev, newEntry]);
        (async () => {
          await ensureAuthRoleDocSynced();
          await saveDoc(COLLECTIONS.ENTRIES, newEntry.id, newEntry);
        })();
        sendNotification(studentId, 'Program Nomination', `You were nominated for "${prog.name}" by ${displayActor}`, 'assignment');

        // Synchronize & notify Co-Leader & Admin
        if (!isAdmin) {
          const otherLeader = students.find(s => s.teamId === teamId && s.isLeader && s.id !== actorLeader?.id && s.id !== actorUserId);
          if (otherLeader) {
            sendNotification(otherLeader.id, 'Team Nomination Update', `${displayActor} nominated ${st.name} for "${prog.name}"`, 'nomination');
          }
          sendNotification('admin', 'Team Nomination Update', `[${team.name}] ${displayActor} nominated ${st.name} for "${prog.name}"`, 'nomination');
        }

        addAuditLog(actor, 'NOMINATE_STUDENT', `[${displayActor}] Nominated ${st.name} for ${prog.name}`);
        return { success: true, entry: newEntry };
      }
    };

    const removeStudentEntry = (entryId, actor, actorUserId, actorTitle) => {
      const entry = entries.find(e => e.id === entryId);
      if (!entry) return { success: false, error: 'Entry not found.' };

      const prog = programs.find(p => p.id === entry.programId);
      const summit = summitsMap[prog?.summitId];
      const isAdmin =
        ['admin', 'executive', 'convener'].includes(activeUser?.role) ||
        actor === 'admin' ||
        actor?.role === 'admin' ||
        actor?.includes?.('admin') ||
        actor?.includes?.('convener') ||
        actor?.role === 'convener' ||
        actor?.includes?.('secretary') ||
        actor?.includes?.('chairman') ||
        actor?.role === 'executive';

      const lockState = getSummitLockState(summit, prog);
      if (lockState.isLocked && !isAdmin) {
        return {
          success: false,
          error: lockState.isDeadlineLocked
            ? 'Registration deadline has passed and entries are automatically locked.'
            : 'Registration is locked for this summit. Only administrators can remove entries.'
        };
      }

      const st = students.find(s => s.id === entry.studentId);
      const team = teamsMap[entry.teamId];
      const displayActor = actorTitle || (isAdmin ? 'Admin' : actor);

      removeDoc(COLLECTIONS.ENTRIES, entryId);
      setEntries(prev => prev.filter(e => e.id !== entryId));
      setMarks(prev => prev.filter(m => m.entryId !== entryId));

      if (!isAdmin) {
        const otherLeader = students.find(s => s.teamId === entry.teamId && s.isLeader && s.id !== actorUserId);
        if (otherLeader) {
          sendNotification(otherLeader.id, 'Nomination Removed', `${displayActor} removed nomination of ${st?.name || 'student'} from "${prog?.name}"`, 'nomination');
        }
        sendNotification('admin', 'Nomination Removed', `[${team?.name}] ${displayActor} removed nomination of ${st?.name || 'student'} from "${prog?.name}"`, 'nomination');
      }

      addAuditLog(actor, 'REMOVE_ENTRY', `[${displayActor}] Removed nomination entry for ${st?.name || 'group'} in ${prog?.name}`);
      return { success: true };
    };

    const updateEntryTopic = async (entryId, topic, actor = 'fine_arts') => {
      if (!entryId) return false;
      const nowIso = new Date().toISOString();
      const cleanTopic = String(topic || '').trim();
      const existingEntry = (entries || []).find(e => e.id === entryId);
      if (!existingEntry) return false;
      const updatedDoc = {
        ...existingEntry,
        topic: cleanTopic,
        updatedAt: nowIso
      };
      setEntries(prev => prev.map(e => (e.id === entryId ? updatedDoc : e)));
      await ensureAuthRoleDocSynced();
      const ok = await saveDoc(COLLECTIONS.ENTRIES, entryId, updatedDoc);
      addAuditLog(actor, 'UPDATE_ENTRY_TOPIC', `Updated topic for entry ${entryId} to "${cleanTopic}"`);
      return ok;
    };

    const updateEntrySubmission = async (entryId, submissionData, actor = 'student') => {
      if (!entryId) return false;
      const nowIso = new Date().toISOString();
      const existingEntry = entries.find(e => e.id === entryId) || {};
      const scopedSubmission = submissionData
        ? {
            ...submissionData,
            entryId,
            programId: submissionData.programId || existingEntry.programId || '',
            studentId: submissionData.studentId || existingEntry.studentId || '',
            teamId: submissionData.teamId || existingEntry.teamId || '',
            summitId: submissionData.summitId || existingEntry.summitId || ''
          }
        : null;

      setEntries(prev => prev.map(e => (
        e.id === entryId
          ? { ...e, driveSubmission: scopedSubmission, updatedAt: nowIso }
          : e
      )));

      const targetDoc = {
        ...existingEntry,
        id: entryId,
        driveSubmission: scopedSubmission,
        updatedAt: nowIso
      };
      const ok = await saveDoc(COLLECTIONS.ENTRIES, entryId, targetDoc);
      addAuditLog(actor, 'UPLOAD_DRIVE_SUBMISSION', `Updated Drive submission for entry ${entryId}`);
      return ok;
    };

    // STUDENTS CRUD
    const deleteStudent = (id, actor = 'admin') => {
      const target = students.find(s => s.id === id);
      setStudents(prev => prev.filter(s => s.id !== id));
      removeDoc(COLLECTIONS.STUDENTS, id);
      if (target) {
        addAuditLog(actor, 'DELETE_STUDENT', `Deleted student: ${target.name} (${target.cicNo || id})`);
      }
    };

    const addStudent = async (studentData, actor) => {
      const newId = 's_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
      const password = studentData.password || studentData.cicNo || 'student123';
      const passwordHash = await hashPassword(password);
      const chestNo = studentData.chestNo || `C-${100 + students.length + 1}`;

      const cl = classesMap[studentData.classId];
      const studentSectionId =
        studentData.sectionId ||
        resolveClassSectionId(cl, getDefaultSectionForClass(studentData.classId || studentData.className) || 'thamheediyya');

      const resolvedFieldId =
        studentData.fieldId !== undefined
          ? studentData.fieldId
          : (studentSectionId === 'aliya' ? (fields.find(f => f.sectionId === 'aliya')?.id || '') : 'f_foundation');
      const resolvedFieldName =
        studentData.field ||
        (resolvedFieldId ? (fields.find(f => f.id === resolvedFieldId)?.name || '') : '');

      const newStudent = {
        id: newId,
        name: studentData.name,
        cicNo: studentData.cicNo,
        classId: studentData.classId,
        className: cl?.name || studentData.className || 'Class 1',
        teamId: studentData.teamId || '',
        sectionId: studentSectionId,
        fieldId: resolvedFieldId,
        field: resolvedFieldName,
        username: studentData.username || studentData.cicNo,
        initialPassword: password,
        passwordHash,
        chestNo,
        phone: studentData.phone || '',
        place: studentData.place || '',
        address: studentData.address || '',
        dob: studentData.dob || '',
        bloodGroup: studentData.bloodGroup || '',
        photoUrl: studentData.photoUrl || '',
        isLeader: false
      };

      saveDoc(COLLECTIONS.STUDENTS, newStudent.id, newStudent);
      setStudents(prev => [newStudent, ...prev]);
      addAuditLog(actor, 'ADD_STUDENT', `Added student ${newStudent.name} (${newStudent.cicNo})`);
      return newStudent;
    };

    const updateStudent = async (id, updates, actor) => {
      const existing = students.find(s => s.id === id);
      if (!existing) return;

      const updated = { ...existing, ...updates };
      if (updates.cicNo) {
        if (!existing.username || existing.username === existing.cicNo) {
          updated.username = updates.cicNo;
        }
      }
      if (updates.classId && classesMap[updates.classId]) {
        updated.className = classesMap[updates.classId].name;
        if (updates.sectionId !== undefined && updates.sectionId !== '') {
          updated.sectionId = updates.sectionId;
        } else if (updates.classId !== existing.classId) {
          updated.sectionId = resolveClassSectionId(classesMap[updates.classId]);
        }
      }
      if (updates.fieldId !== undefined || updates.field !== undefined) {
        const nextFieldId = updates.fieldId !== undefined ? updates.fieldId : existing.fieldId;
        updated.fieldId = nextFieldId || '';
        updated.field =
          updates.field !== undefined
            ? updates.field
            : (nextFieldId ? (fields.find(f => f.id === nextFieldId)?.name || '') : '');
      }

      setStudents(prev => prev.map(s => (s.id === id ? updated : s)));
      await saveDoc(COLLECTIONS.STUDENTS, id, updated);
      addAuditLog(actor, 'UPDATE_STUDENT', `Updated student ${updated.name} (${updated.cicNo})`);

      if (updated.sectionId && updated.sectionId !== existing.sectionId) {
        const certsToSave = [];
        setCertificates(prev => prev.map(cert => {
          if (cert.studentId === id) {
            const updCert = { ...cert, sectionId: updated.sectionId };
            certsToSave.push(updCert);
            return updCert;
          }
          return cert;
        }));
        if (certsToSave.length > 0) {
          await batchSaveDocs(COLLECTIONS.CERTIFICATES, certsToSave, 100);
        }

        const paymentsToSave = [];
        setPayments(prev => prev.map(pay => {
          if (pay.studentId === id) {
            const updPay = { ...pay, sectionId: updated.sectionId };
            paymentsToSave.push(updPay);
            return updPay;
          }
          return pay;
        }));
        if (paymentsToSave.length > 0) {
          await batchSaveDocs(COLLECTIONS.PAYMENTS, paymentsToSave, 100);
        }
      }
    };

    const removeStudent = (id, actor) => {
      const st = students.find(s => s.id === id) || archivedStudents.find(s => s.id === id);
      if (!st) return;
      removeDoc(COLLECTIONS.STUDENTS, id);
      setStudents(prev => prev.filter(s => s.id !== id));
      setArchivedStudents(prev => prev.filter(s => s.id !== id));
      setEntries(prev => prev.filter(e => e.studentId !== id && (!e.memberIds || !e.memberIds.includes(id))));
      setMarks(prev => prev.filter(m => m.studentId !== id));
      setCertificates(prev => prev.filter(c => c.studentId !== id));
      addAuditLog(actor, 'DELETE_STUDENT_PERMANENTLY', `Permanently deleted student ${st.name} (${st.cicNo})`);
    };

    const restoreStudent = (id, actor) => {
      const st = archivedStudents.find(s => s.id === id);
      if (!st) return;
      setArchivedStudents(prev => prev.filter(s => s.id !== id));
      const { archivedAt, ...rest } = st;
      setStudents(prev => [...prev, rest]);
      addAuditLog(actor, 'RESTORE_STUDENT', `Restored student ${st.name} from archive`);
    };

    const bulkImportStudents = async (list, actor) => {
      if (!Array.isArray(list) || list.length === 0) return { addedCount: 0, updatedCount: 0, total: 0 };

      const toSaveInFirestore = [];
      let addedCount = 0;
      let updatedCount = 0;

      const existingByCic = new Map((students || []).map(s => [String(s?.cicNo || '').toLowerCase().trim(), s]));
      const existingById = new Map((students || []).map(s => [s.id, s]));
      const processedList = [];

      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        const cicKey = String(item.cicNo || '').toLowerCase().trim();
        const existing = (item.id && existingById.get(item.id)) || existingByCic.get(cicKey);
        const cl = classesMap[item.classId];
        const studentPass = item.password || item.cicNo || 'student123';

        if (existing) {
          // Update existing student record without blocking
          updatedCount++;
          const updatedStudent = {
            ...existing,
            name: item.name || existing.name,
            classId: item.classId || existing.classId,
            className: cl?.name || item.className || existing.className || 'Class 1',
            sectionId: resolveClassSectionId(cl, item.sectionId || existing.sectionId || getDefaultSectionForClass(item.classId || item.className) || 'thamheediyya'),
            teamId: item.teamId !== undefined ? item.teamId : existing.teamId,
            fieldId: item.fieldId !== undefined ? item.fieldId : existing.fieldId,
            phone: item.phone || existing.phone || '',
            place: item.place || existing.place || '',
            address: item.address || existing.address || '',
            dob: item.dob || existing.dob || '',
            bloodGroup: item.bloodGroup || existing.bloodGroup || '',
            photoUrl: item.photoUrl || existing.photoUrl || '',
            updatedAt: new Date().toISOString()
          };
          processedList.push(updatedStudent);
          toSaveInFirestore.push(updatedStudent);
        } else {
          // Create new student
          addedCount++;
          const newId = item.id || ('s_' + Date.now() + '_' + i + '_' + Math.floor(Math.random() * 1000));
          const passwordHash = await hashPassword(studentPass);
          const chestNo = item.chestNo || `C-${100 + (students || []).length + addedCount}`;

          const newStudent = {
            id: newId,
            name: item.name,
            cicNo: item.cicNo,
            classId: item.classId,
            className: cl?.name || item.className || 'Class 1',
            teamId: item.teamId || '',
            sectionId: resolveClassSectionId(cl, item.sectionId || getDefaultSectionForClass(item.classId || item.className) || 'thamheediyya'),
            fieldId: item.fieldId || (resolveClassSectionId(cl, item.sectionId) === 'aliya' ? (fields.find(f => f.sectionId === 'aliya')?.id || '') : 'f_foundation'),
            username: item.username || item.cicNo,
            initialPassword: studentPass,
            passwordHash,
            chestNo,
            phone: item.phone || '',
            place: item.place || '',
            address: item.address || '',
            dob: item.dob || '',
            bloodGroup: item.bloodGroup || '',
            photoUrl: item.photoUrl || '',
            isLeader: false,
            createdAt: new Date().toISOString()
          };
          processedList.push(newStudent);
          toSaveInFirestore.push(newStudent);
        }
      }

      setStudents(prev => {
        const map = new Map((prev || []).map(s => [String(s.cicNo || '').toLowerCase().trim(), s]));
        for (const p of processedList) {
          map.set(String(p.cicNo || '').toLowerCase().trim(), p);
        }
        const combined = Array.from(map.values());
        return combined;
      });

      try {
        await batchSaveDocs(COLLECTIONS.STUDENTS, toSaveInFirestore);
      } catch (e) {
        console.warn('[Students] Batch save notice:', e);
      }

      addAuditLog(actor, 'BULK_IMPORT_STUDENTS', `Processed ${list.length} students (${addedCount} added, ${updatedCount} updated) via import`);
      return { addedCount, updatedCount, total: list.length };
    };

    const restoreDefaultStudents = async (actor = 'admin') => {
      setStudents(INITIAL_STUDENTS);
      try {
        await batchSaveDocs(COLLECTIONS.STUDENTS, INITIAL_STUDENTS);
      } catch (e) {
        console.warn('[Students] Restore batch save notice:', e);
      }
      addAuditLog(actor, 'RESTORE_DEFAULT_STUDENTS', `Restored ${INITIAL_STUDENTS.length} official collegiate students to directory`);
      return INITIAL_STUDENTS.length;
    };

    const autoGenerateAllCredentials = async (actor, onProgress) => {
      const updated = [];
      const credentialsSheet = [];
      const accountsToCreate = [];

      for (const s of students) {
        const genUsername = s.cicNo ? s.cicNo.toLowerCase().replace(/[^a-z0-9]/g, '') : `student_${s.id}`;
        const genPassword = generateSecurePassword('Wafy');

        updated.push({
          ...s,
          username: genUsername,
          hasAccount: true
        });

        accountsToCreate.push({
          username: genUsername,
          password: genPassword,
          role: 'student',
          name: s.name,
          teamId: s.teamId,
          section: s.sectionId,
          studentId: s.id,
          classId: s.classId,
          cicNo: s.cicNo
        });

        credentialsSheet.push({
          name: s.name,
          cicNo: s.cicNo,
          className: classesMap[s.classId]?.name || s.classId,
          teamName: teamsMap[s.teamId]?.name || s.teamId,
          username: genUsername,
          password: genPassword,
          chestNo: s.chestNo
        });
      }

      setStudents(updated);

      // Create Firebase Auth accounts asynchronously via secondary auth
      try {
        await createBulkAccounts(accountsToCreate, onProgress);
      } catch (e) {
        console.warn('[autoGenerateAllCredentials] Bulk creation notice:', e);
      }

      addAuditLog(actor, 'GENERATE_CREDENTIALS', `Auto-generated credentials for ${students.length} students`);
      return credentialsSheet;
    };

    const autoGenerateChestNumbers = (actor) => {
      const updated = students.map((s, idx) => ({
        ...s,
        chestNo: `C-${101 + idx}`
      }));
      setStudents(updated);
      addAuditLog(actor, 'GENERATE_CHEST_NUMBERS', `Generated chest numbers for ${students.length} students`);
    };

    // TEAMS CRUD
    const addTeam = (teamData, actor) => {
      const newTeam = {
        id: teamData.id || ('t_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4)),
        name: teamData.name,
        color: teamData.color || '#0E7C86',
        leaderId: null,
        leader1Id: null,
        leader2Id: null
      };
      setTeams(prev => [...prev, newTeam]);
      saveDoc(COLLECTIONS.TEAMS, newTeam.id, newTeam);
      addAuditLog(actor, 'ADD_TEAM', `Created house team: ${newTeam.name}`);
      return newTeam;
    };

    const updateTeam = (id, updates, actor) => {
      let nextTeam = null;
      setTeams(prev => prev.map(t => {
        if (t.id === id) {
          nextTeam = { ...t, ...updates };
          return nextTeam;
        }
        return t;
      }));
      if (nextTeam) {
        saveDoc(COLLECTIONS.TEAMS, id, nextTeam);
      }
      if (updates.name) {
        setStudents(prev => prev.map(s => {
          if (s.teamId === id) {
            const upd = { ...s, teamName: updates.name };
            saveDoc(COLLECTIONS.STUDENTS, s.id, upd);
            return upd;
          }
          return s;
        }));
      }
      addAuditLog(actor, 'UPDATE_TEAM', `Updated team ${id}: ${Object.keys(updates).join(', ')}`);
    };

    const deleteTeam = (id, targetMoveTeamId, actor) => {
      const targetTeam = teams.find(t => t.id === targetMoveTeamId);
      if (targetMoveTeamId && targetTeam) {
        setStudents(prev => prev.map(s => {
          if (s.teamId === id) {
            const upd = { ...s, teamId: targetMoveTeamId, teamName: targetTeam.name };
            saveDoc(COLLECTIONS.STUDENTS, s.id, upd);
            return upd;
          }
          return s;
        }));
      } else {
        setStudents(prev => prev.map(s => {
          if (s.teamId === id) {
            const upd = { ...s, teamId: null, teamName: null, isLeader: false, leaderRole: null };
            saveDoc(COLLECTIONS.STUDENTS, s.id, upd);
            return upd;
          }
          return s;
        }));
      }
      const t = teams.find(x => x.id === id);
      setTeams(prev => prev.filter(x => x.id !== id));
      removeDoc(COLLECTIONS.TEAMS, id);
      addAuditLog(actor, 'DELETE_TEAM', `Deleted team ${t?.name || id}`);
    };

    const bulkAssignTeams = (assignments, actor) => {
      const updated = [];
      setStudents(prev => prev.map(s => {
        if (assignments[s.id] !== undefined) {
          const upd = { ...s, teamId: assignments[s.id] };
          updated.push(upd);
          return upd;
        }
        return s;
      }));
      if (updated.length > 0) {
        batchSaveDocs(COLLECTIONS.STUDENTS, updated);
      }
      addAuditLog(actor, 'BULK_ASSIGN_TEAMS', `Reassigned teams for ${Object.keys(assignments).length} students`);
    };

    const bulkChangeStudentClass = (studentIds, targetClassId, targetFieldId = null, actor = 'admin') => {
      const targetClass = classesMap[targetClassId] || (classes || []).find(c => c.id === targetClassId || c.name === targetClassId) || { id: targetClassId, name: targetClassId };
      if (!targetClass || !Array.isArray(studentIds) || studentIds.length === 0) return 0;

      const targetSectionId = resolveClassSectionId(targetClass, getDefaultSectionForClass(targetClassId) || 'aliya');
      const isTargetAliya = targetSectionId === 'aliya';

      const updatedStudents = [];
      setStudents(prev => prev.map(s => {
        if (studentIds.includes(s.id)) {
          const upd = {
            ...s,
            classId: targetClass.id,
            className: targetClass.name,
            sectionId: targetSectionId
          };
          if (isTargetAliya) {
            if (targetFieldId) {
              upd.fieldId = targetFieldId;
            } else if (!s.fieldId || s.fieldId === 'f_foundation' || s.fieldId === 'f_general') {
              upd.fieldId = fields.find(f => f.sectionId === 'aliya')?.id || 'f_communicative';
            }
          } else {
            upd.fieldId = 'f_foundation';
          }
          updatedStudents.push(upd);
          return upd;
        }
        return s;
      }));

      if (updatedStudents.length > 0) {
        batchSaveDocs(COLLECTIONS.STUDENTS, updatedStudents);
      }
      addAuditLog(actor, 'BULK_CHANGE_CLASS', `Bulk transferred ${updatedStudents.length} students to ${targetClass.name}`);
      return updatedStudents.length;
    };

    // TWO LEADERS PER TEAM CRUD & SWAP
    const appointTeamLeader = async ({ teamId, leaderRole = 'leader1', studentId, leaderUsername, leaderPassword, sectionRestriction = 'all' }, actor) => {
      const passwordHash = await hashPassword(leaderPassword || 'leader123');
      const team = teams.find(t => t.id === teamId);
      const targetStudent = students.find(s => s.id === studentId);

      // Update Team leaders (leader1Id & leader2Id)
      let updatedTeam = null;
      setTeams(prev => prev.map(t => {
        if (t.id === teamId) {
          if (leaderRole === 'leader2') {
            updatedTeam = { ...t, leader2Id: studentId };
          } else {
            updatedTeam = { ...t, leader1Id: studentId, leaderId: studentId };
          }
          return updatedTeam;
        }
        return t;
      }));
      if (updatedTeam) {
        saveDoc(COLLECTIONS.TEAMS, teamId, updatedTeam);
      }

      // Update Students:
      // Any existing student holding this leaderRole in this team reverts to normal member
      setStudents(prev => prev.map(s => {
        if (s.teamId === teamId) {
          if (s.id === studentId) {
            const upd = {
              ...s,
              isLeader: true,
              leaderRole,
              leaderUsername: leaderUsername || `leader_${s.username}`,
              leaderPassword: leaderPassword || 'leader123',
              leaderPasswordHash: passwordHash,
              leaderSectionRestriction: sectionRestriction || 'all'
            };
            saveDoc(COLLECTIONS.STUDENTS, s.id, upd);
            return upd;
          } else if (s.isLeader && s.leaderRole === leaderRole) {
            // Replaced leader becomes a normal member
            const upd = {
              ...s,
              isLeader: false,
              leaderRole: null,
              leaderUsername: null,
              leaderPassword: null,
              leaderPasswordHash: null,
              leaderSectionRestriction: null
            };
            saveDoc(COLLECTIONS.STUDENTS, s.id, upd);
            return upd;
          }
        }
        return s;
      }));

      // Create Secondary Auth Account for Leader (without logging out admin)
      try {
        await createAccountSecondary({
          username: leaderUsername || `leader_${targetStudent?.username || studentId}`,
          password: leaderPassword || 'leader123',
          role: 'leader',
          name: targetStudent?.name || 'Leader',
          teamId,
          section: sectionRestriction || 'all',
          studentId
        });
      } catch (authErr) {
        console.warn('[appointTeamLeader] Secondary Auth creation notice:', authErr);
      }

      addAuditLog(actor, 'APPOINT_LEADER', `Appointed ${targetStudent?.name || studentId} as ${leaderRole === 'leader2' ? 'Leader 2' : 'Leader 1'} of ${team?.name || teamId} (${sectionRestriction === 'all' ? 'Full Team' : sectionRestriction})`);
      sendNotification(studentId, 'Leadership Appointment', `You have been appointed as ${leaderRole === 'leader2' ? 'Leader 2' : 'Leader 1'} for ${team?.name || 'your team'}.`, 'assignment');
    };

    const swapTeamLeaders = (teamId, actor) => {
      const team = teams.find(t => t.id === teamId);
      if (!team) return;

      const leader1 = students.find(s => s.teamId === teamId && s.isLeader && (s.leaderRole === 'leader1' || s.id === team.leader1Id));
      const leader2 = students.find(s => s.teamId === teamId && s.isLeader && (s.leaderRole === 'leader2' || s.id === team.leader2Id));

      if (!leader1 || !leader2) {
        throw new Error("Both Leader 1 and Leader 2 must be appointed before swapping.");
      }

      let updatedTeam = null;
      setTeams(prev => prev.map(t => {
        if (t.id === teamId) {
          updatedTeam = {
            ...t,
            leader1Id: leader2.id,
            leader2Id: leader1.id,
            leaderId: leader2.id
          };
          return updatedTeam;
        }
        return t;
      }));
      if (updatedTeam) {
        saveDoc(COLLECTIONS.TEAMS, teamId, updatedTeam);
      }

      setStudents(prev => prev.map(s => {
        if (s.id === leader1.id) {
          const upd = { ...s, leaderRole: 'leader2' };
          saveDoc(COLLECTIONS.STUDENTS, s.id, upd);
          return upd;
        }
        if (s.id === leader2.id) {
          const upd = { ...s, leaderRole: 'leader1' };
          saveDoc(COLLECTIONS.STUDENTS, s.id, upd);
          return upd;
        }
        return s;
      }));

      addAuditLog(actor, 'SWAP_LEADERS', `Swapped Leader 1 and Leader 2 for ${team.name}`);
    };

    const appointLeader = async (teamId, studentId, leaderUsername, leaderPassword, actor) => {
      return appointTeamLeader({ teamId, leaderRole: 'leader1', studentId, leaderUsername, leaderPassword }, actor);
    };

    // CHECK REGISTRATION DEADLINES & NOTIFY UNFILLED SLOTS
    const checkSummitRegistrationDeadlines = (summitId) => {
      const summit = summits.find(s => s.id === summitId);
      if (!summit) return { alertsGenerated: 0, alerts: [] };

      const summitPrograms = programs.filter(p => p.summitId === summitId);
      let alerts = [];

      teams.forEach(team => {
        let unfilledCount = 0;
        let totalAllowed = 0;
        let totalRegistered = 0;

        summitPrograms.forEach(prog => {
          const alloc = prog.teamAllocations?.[team.id];
          const isAssigned = prog.sectionId === 'thamheediyya' ? true : (alloc ? alloc.assigned : false);
          if (isAssigned) {
            const allowed = alloc ? alloc.allowedCount : (prog.defaultAllowedPerTeam || 1);
            const reg = entries.filter(e => e.programId === prog.id && e.teamId === team.id).length;
            totalAllowed += allowed;
            totalRegistered += reg;
            if (reg < allowed) {
              unfilledCount += (allowed - reg);
            }
          }
        });

        if (unfilledCount > 0) {
          alerts.push({ team, unfilledCount, totalAllowed, totalRegistered });
          // Notify both leaders of this team
          const teamLeaders = students.filter(s => s.teamId === team.id && s.isLeader);
          teamLeaders.forEach(ldr => {
            sendNotification(
              ldr.id,
              'Registration Deadline Alert',
              `Your team has ${unfilledCount} unfilled participant slot(s) for "${summit.name}". Please complete student nominations before registration locks.`,
              'alert'
            );
          });
        }
      });

      // Notify Admin
      if (alerts.length > 0) {
        const summaryMsg = alerts.map(a => `${a.team.name}: ${a.unfilledCount} unfilled`).join(', ');
        sendNotification(
          'admin',
          'Unfilled Slots Alert',
          `Summit "${summit.name}" has unfilled team slots: ${summaryMsg}.`,
          'alert'
        );
        addAuditLog('system', 'DEADLINE_ALERT', `Unfilled slot alert dispatched for "${summit.name}" (${summaryMsg})`);
        addAuditLog('system', 'DEADLINE_ALERT', `Unfilled slot alert noted for "${summit.name}" (${summaryMsg})`);
      }

      return { alertsGenerated: alerts.length, alerts };
    };

    // JUDGES CRUD
    const addJudge = async (judgeData, actor) => {
      const passwordHash = await hashPassword(judgeData.password || 'judge123');
      const newId = `j_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newJudge = {
        id: newId,
        name: judgeData.name,
        username: judgeData.username,
        password: judgeData.password || 'judge123',
        passwordHash,
        role: 'judge',
        unrestricted: Boolean(judgeData.unrestricted),
        allowMarkEditing: judgeData.allowMarkEditing !== false,
        photoUrl: judgeData.photoUrl || '',
        assignedSummits: judgeData.assignedSummits || [],
        assignedPrograms: judgeData.assignedPrograms || []
      };
      setJudges(prev => [...prev, newJudge]);
      saveDoc(COLLECTIONS.JUDGES, newJudge.id, newJudge);

      // Bidirectional sync: link judge to selected programs and persist to Firestore
      if (newJudge.assignedPrograms && newJudge.assignedPrograms.length > 0) {
        const changedProgs = [];
        const nextPrograms = (programs || []).map(p => {
          if (newJudge.assignedPrograms.includes(p.id)) {
            const currentJudges = p.assignedJudges || [];
            const currentJudgeIds = p.assignedJudgeIds || [];
            const nextJudges = currentJudges.includes(newId) ? currentJudges : [...currentJudges, newId];
            const nextJudgeIds = currentJudgeIds.includes(newId) ? currentJudgeIds : [...currentJudgeIds, newId];
            const updatedProg = { ...p, assignedJudges: nextJudges, assignedJudgeIds: nextJudgeIds };
            changedProgs.push(updatedProg);
            return updatedProg;
          }
          return p;
        });
        setPrograms(nextPrograms);
        if (changedProgs.length > 0) {
          batchSaveDocs(COLLECTIONS.PROGRAMS, changedProgs);
        }
      }

      // Create Secondary Auth Account for Judge (without logging out admin)
      try {
        await createAccountSecondary({
          username: judgeData.username,
          password: judgeData.password || 'judge123',
          role: 'judge',
          name: judgeData.name,
          judgeId: newId
        });
      } catch (authErr) {
        console.warn('[addJudge] Secondary Auth creation notice:', authErr);
      }

      addAuditLog(actor, 'ADD_JUDGE', `Added judge: ${newJudge.name}${newJudge.unrestricted ? ' (Unrestricted)' : ''}`);
      return newJudge;
    };

    const updateJudge = async (id, updates, actor) => {
      let finalUpdates = { ...updates };
      if (updates.password) {
        finalUpdates.password = updates.password;
        finalUpdates.passwordHash = await hashPassword(updates.password);
      }
      const existingJudge = (judges || []).find(j => j.id === id);
      const updatedJudge = existingJudge ? { ...existingJudge, ...finalUpdates } : { id, ...finalUpdates };
      setJudges(prev => prev.map(j => (j.id === id ? { ...j, ...finalUpdates } : j)));
      await saveDoc(COLLECTIONS.JUDGES, id, updatedJudge);

      // Bidirectional sync with programs and persist to Firestore
      if (updates.assignedPrograms !== undefined) {
        const assigned = updates.assignedPrograms || [];
        const changedProgs = [];
        const nextPrograms = (programs || []).map(p => {
          const curJudges = p.assignedJudges || [];
          const curJudgeIds = p.assignedJudgeIds || [];
          const isAssigned = assigned.includes(p.id);
          const hasJudge = curJudges.includes(id) || curJudgeIds.includes(id);

          if (isAssigned && !hasJudge) {
            const updatedProg = {
              ...p,
              assignedJudges: curJudges.includes(id) ? curJudges : [...curJudges, id],
              assignedJudgeIds: curJudgeIds.includes(id) ? curJudgeIds : [...curJudgeIds, id]
            };
            changedProgs.push(updatedProg);
            return updatedProg;
          } else if (!isAssigned && hasJudge) {
            const updatedProg = {
              ...p,
              assignedJudges: curJudges.filter(jId => jId !== id),
              assignedJudgeIds: curJudgeIds.filter(jId => jId !== id)
            };
            changedProgs.push(updatedProg);
            return updatedProg;
          }
          return p;
        });
        setPrograms(nextPrograms);
        if (changedProgs.length > 0) {
          await batchSaveDocs(COLLECTIONS.PROGRAMS, changedProgs);
        }
      }

      addAuditLog(actor, 'UPDATE_JUDGE', `Updated judge ${id}`);
    };

    const toggleJudgeRestrictions = (id, actor = 'admin') => {
      const targetJudge = judges.find(j => j.id === id);
      if (!targetJudge) return;
      const nextVal = !targetJudge.unrestricted;
      updateJudge(id, { unrestricted: nextVal }, actor);
      addAuditLog(actor, 'TOGGLE_JUDGE_RESTRICTION', `${nextVal ? 'Removed restrictions from' : 'Restricted'} judge ${targetJudge.name}`);
    };

    const deleteJudge = (id, actor) => {
      const j = judges.find(x => x.id === id);
      setJudges(prev => prev.filter(x => x.id !== id));
      removeDoc(COLLECTIONS.JUDGES, id);
      setPrograms(prev => prev.map(p => {
        if (p.assignedJudges?.includes(id)) {
          return { ...p, assignedJudges: p.assignedJudges.filter(jId => jId !== id) };
        }
        return p;
      }));
      addAuditLog(actor, 'DELETE_JUDGE', `Deleted judge: ${j?.name || id}`);
    };

    // SUMMITS CRUD
    const addSummit = (data, actor) => {
      const summitDate = data.date || new Date().toISOString().slice(0, 10);
      const monthKey = data.month || summitDate.slice(0, 7);
      const countInMonth = summits.filter(s => (s.month || s.date?.slice(0, 7)) === monthKey).length;
      const autoName = `${formatMonthLabel(monthKey)} - Summit ${countInMonth + 1}`;
      const normalizedEventTime = cleanTimeString(formatTimeTo12h(data.eventTime ?? data.time ?? '')) || '10:00 AM';
      const normalizedDeadline = String(data.registrationDeadline || data.deadline || `${summitDate}T18:00`).trim();

      const newSummit = {
        id: 'summit_' + Date.now(),
        name: data.name || autoName,
        month: monthKey,
        date: summitDate,
        eventTime: normalizedEventTime,
        time: normalizedEventTime,
        venue: cleanTimeString(data.venue),
        fieldLocations: normalizeFieldLocationsMap(data.fieldLocations),
        registrationDeadline: normalizedDeadline,
        deadline: normalizedDeadline,
        registrationLocked: Boolean(data.registrationLocked),
        reopenedAfterDeadline: false,
        status: data.status || 'open'
      };

      const snapshotPrograms = buildMissingSummitProgramsFromLibrary({
        summit: newSummit,
        programLibrary,
        existingSummitProgs: [],
        teams,
        fields
      });

      setSummits(prev => [...prev, newSummit]);
      if (snapshotPrograms.length > 0) {
        setPrograms(prev => [...prev, ...snapshotPrograms]);
      }

      (async () => {
        await ensureAuthRoleDocSynced();
        await saveDoc(COLLECTIONS.SUMMITS, newSummit.id, newSummit);
        if (snapshotPrograms.length > 0) {
          await batchSaveDocs(COLLECTIONS.PROGRAMS, snapshotPrograms, 100);
        }
      })();
      addAuditLog(actor, 'ADD_SUMMIT', `Created summit: ${newSummit.name} (${snapshotPrograms.length} library programs auto-loaded)`);
      return newSummit;
    };

    const syncSummitFromLibrary = async (summitId, actor) => {
      const targetSummit = summitsMap[summitId] || summits.find((s) => s.id === summitId);
      if (!targetSummit) return { addedCount: 0, added: [] };
      const existingForSummit = (programs || []).filter((p) => p.summitId === summitId);
      const added = buildMissingSummitProgramsFromLibrary({
        summit: targetSummit,
        programLibrary,
        existingSummitProgs: existingForSummit,
        teams,
        fields
      });
      if (added.length === 0) return { addedCount: 0, added: [] };
      setPrograms((prev) => [...prev, ...added]);
      await ensureAuthRoleDocSynced();
      await batchSaveDocs(COLLECTIONS.PROGRAMS, added, 100);
      addAuditLog(actor, 'SYNC_SUMMIT_LIBRARY', `Added ${added.length} missing library program(s) to "${targetSummit.name}"`);
      return { addedCount: added.length, added };
    };

    const batchUpdateSummitPrograms = async (updatedProgramsList = [], actor) => {
      if (!Array.isArray(updatedProgramsList) || updatedProgramsList.length === 0) return false;
      await ensureAuthRoleDocSynced();
      await batchSaveDocs(COLLECTIONS.PROGRAMS, updatedProgramsList, 100);
      const updateMap = new Map(updatedProgramsList.map((p) => [p.id, p]));
      setPrograms((prev) => prev.map((p) => updateMap.get(p.id) || p));
      addAuditLog(actor, 'BATCH_UPDATE_PROGRAMS', `Batch updated ${updatedProgramsList.length} summit program(s)`);
      return true;
    };

    const bulkCreateWeeklySummits = ({ month, dayOfWeek = 5, venue = 'Wafy Central Auditorium', baseTitle = '' }, actor = 'admin') => {
      if (!month) return [];
      const [yearStr, monthStr] = month.split('-');
      const year = parseInt(yearStr, 10);
      const mIndex = parseInt(monthStr, 10) - 1;

      const dates = [];
      const d = new Date(year, mIndex, 1);
      while (d.getMonth() === mIndex) {
        if (d.getDay() === Number(dayOfWeek)) {
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          dates.push(`${y}-${m}-${day}`);
        }
        d.setDate(d.getDate() + 1);
      }

      if (dates.length === 0) return [];

      const monthLabel = formatMonthLabel(month);
      const newSummits = dates.map((dStr, idx) => {
        const runningNo = idx + 1;
        const title = baseTitle ? `${monthLabel} - Summit ${runningNo}: ${baseTitle}` : `${monthLabel} - Summit ${runningNo}`;
        return {
          id: `summit_${month.replace('-', '_')}_${runningNo}_${Date.now()}_${idx}`,
          name: title,
          month,
          date: dStr,
          venue,
          registrationDeadline: `${dStr}T18:00`,
          registrationLocked: false,
          status: 'open'
        };
      });

      const bulkProgs = newSummits.flatMap((sm) =>
        buildMissingSummitProgramsFromLibrary({
          summit: sm,
          programLibrary,
          existingSummitProgs: [],
          teams,
          fields
        })
      );

      batchSaveDocs(COLLECTIONS.SUMMITS, newSummits, 400);
      if (bulkProgs.length > 0) {
        batchSaveDocs(COLLECTIONS.PROGRAMS, bulkProgs, 100);
        setPrograms(prev => [...prev, ...bulkProgs]);
      }
      setSummits(prev => [...prev, ...newSummits]);
      addAuditLog(actor, 'BULK_CREATE_SUMMITS', `Bulk-created ${newSummits.length} weekly summits for month ${month}`);
      return newSummits;
    };

    const bulkCreateAcademicYearSummits = ({ startYear = 2026, startMonth = 6, dayOfWeek = 5, venue = 'Wafy Central Auditorium', baseTitle = '' }, actor = 'admin') => {
      let allNewSummits = [];
      let curYear = Number(startYear);
      let curMonth = Number(startMonth);

      for (let i = 0; i < 12; i++) {
        const monthStr = `${curYear}-${String(curMonth).padStart(2, '0')}`;
        const monthLabel = formatMonthLabel(monthStr);

        const dates = [];
        const mIndex = curMonth - 1;
        const d = new Date(curYear, mIndex, 1);
        while (d.getMonth() === mIndex) {
          if (d.getDay() === Number(dayOfWeek)) {
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            dates.push(`${y}-${m}-${day}`);
          }
          d.setDate(d.getDate() + 1);
        }

        // Take first 4 dates (4 weekly summits per month)
        const targetDates = dates.slice(0, 4);
        targetDates.forEach((dStr, idx) => {
          const runningNo = idx + 1;
          const title = baseTitle ? `${monthLabel} - Summit ${runningNo}: ${baseTitle}` : `${monthLabel} - Summit ${runningNo}`;
          allNewSummits.push({
            id: `summit_${monthStr.replace('-', '_')}_${runningNo}`,
            name: title,
            month: monthStr,
            date: dStr,
            venue,
            registrationDeadline: `${dStr}T18:00`,
            registrationLocked: false,
            status: 'planned'
          });
        });

        curMonth++;
        if (curMonth > 12) {
          curMonth = 1;
          curYear++;
        }
      }

      setSummits(prev => {
        const existingIds = new Set(prev.map(s => s.id));
        const filtered = allNewSummits.filter(s => !existingIds.has(s.id));
        return [...prev, ...filtered];
      });

      addAuditLog(actor, 'BULK_CREATE_ACADEMIC_YEAR', `Generated 12-month academic calendar with 4 weekly summits per month (${allNewSummits.length} total)`);
      return allNewSummits;
    };

    const addReportHistory = (report) => {
      const entry = {
        id: 'rep_' + Date.now(),
        name: report.name || 'Academic Report',
        reportType: report.reportType || 'monthly',
        months: report.months || [],
        generatedDate: new Date().toISOString(),
        generatedBy: report.generatedBy || 'admin',
        sectionFilter: report.sectionFilter || 'all',
        itemCount: report.itemCount || 0
      };
      setReportHistory(prev => [entry, ...prev.slice(0, 19)]);
      return entry;
    };

    const updateSummit = async (id, updates, actor) => {
      const existing = summits.find(s => s.id === id);
      if (!existing) {
        throw new Error(`Summit "${id}" not found.`);
      }

      const forceSyncAll = Boolean(updates.syncAllProgramsToDefaults);
      const normalizedUpdates = { ...updates };
      delete normalizedUpdates.syncAllProgramsToDefaults;

      if (updates.date !== undefined || updates.startDate !== undefined) {
        const cleanDateVal = cleanTimeString(updates.date ?? updates.startDate ?? '');
        if (cleanDateVal) {
          normalizedUpdates.date = cleanDateVal;
          if (existing.startDate !== undefined || updates.startDate !== undefined) {
            normalizedUpdates.startDate = cleanDateVal;
          }
          if (/^\d{4}-\d{2}-\d{2}/.test(cleanDateVal)) {
            normalizedUpdates.month = cleanDateVal.slice(0, 7);
          }
        }
      }
      if (updates.fieldLocations !== undefined) {
        normalizedUpdates.fieldLocations = normalizeFieldLocationsMap(updates.fieldLocations);
      }
      if (updates.eventTime !== undefined || updates.time !== undefined) {
        const nextEventTime = cleanTimeString(formatTimeTo12h(updates.eventTime ?? updates.time ?? ''));
        normalizedUpdates.eventTime = nextEventTime;
        normalizedUpdates.time = nextEventTime;
      }
      if (updates.registrationDeadline !== undefined || updates.deadline !== undefined) {
        const nextDeadline = String(updates.registrationDeadline ?? updates.deadline ?? '').trim();
        normalizedUpdates.registrationDeadline = nextDeadline;
        normalizedUpdates.deadline = nextDeadline;
        if (nextDeadline !== (existing.registrationDeadline || existing.deadline || '')) {
          normalizedUpdates.reopenedAfterDeadline = false;
        }
      }
      if (updates.registrationLocked === false && existing.registrationLocked === true) {
        const lockInfo = getSummitLockState({ ...existing, ...normalizedUpdates });
        if (lockInfo.deadlinePassed) {
          normalizedUpdates.reopenedAfterDeadline = true;
        }
      } else if (updates.registrationLocked === true) {
        normalizedUpdates.reopenedAfterDeadline = false;
      }

      const rawNextSummit = { ...existing, ...normalizedUpdates, updatedAt: new Date().toISOString() };
      const nextSummit = Object.fromEntries(
        Object.entries(rawNextSummit).filter(([, v]) => v !== undefined)
      );

      // 1. Persist the summit document first and surface any Firestore error clearly
      await ensureAuthRoleDocSynced();
      const saved = await saveDoc(COLLECTIONS.SUMMITS, id, nextSummit);
      if (saved === false) {
        throw new Error('Failed to save summit to Firestore. Please check your Firebase sign-in permissions or quota.');
      }
      setSummits(prev => prev.map(s => (s.id === id ? nextSummit : s)));

      // 2. Decoupled: propagate default time/date/location to non-custom programs without blocking summit save
      const nextEventTime = getSummitEventTime(nextSummit);
      const hasTimeUpdate = Boolean(
        (updates.eventTime !== undefined || updates.time !== undefined || forceSyncAll) &&
        nextEventTime
      );
      const locConfigChanged = Boolean(
        updates.fieldLocations !== undefined || updates.venue !== undefined || forceSyncAll
      );
      const nextSummitDate = cleanTimeString(nextSummit?.date || nextSummit?.startDate);
      const dateConfigChanged = Boolean(
        (updates.date !== undefined || updates.startDate !== undefined || forceSyncAll) &&
        nextSummitDate
      );

      const updatedProgs = [];
      if (hasTimeUpdate || locConfigChanged || dateConfigChanged) {
        setPrograms(prev =>
          prev.map(p => {
            if (p.summitId !== id) return p;
            let changed = false;
            let nextProg = p;

            if (hasTimeUpdate && (forceSyncAll || p.hasCustomTime !== true)) {
              const pTime = cleanTimeString(formatTimeTo12h(p.time || ''));
              if (pTime !== nextEventTime || (forceSyncAll && p.hasCustomTime)) {
                nextProg = { ...nextProg, time: nextEventTime, hasCustomTime: false };
                changed = true;
              }
            }

            if (dateConfigChanged && (forceSyncAll || p.hasCustomDate !== true)) {
              const pDate = cleanTimeString(p.date || '');
              if (pDate !== nextSummitDate || (forceSyncAll && p.hasCustomDate)) {
                nextProg = { ...nextProg, date: nextSummitDate, hasCustomDate: false };
                changed = true;
              }
            }

            if (locConfigChanged && (forceSyncAll || p.hasCustomLocation !== true)) {
              const fieldLocOnly = resolveFieldLocationFromSummit(p, nextSummit, fields);
              const targetLoc = fieldLocOnly || cleanTimeString(nextSummit?.venue);
              const pLoc = cleanTimeString(p.location || p.stage || p.venue);
              if (targetLoc && (pLoc !== targetLoc || (forceSyncAll && p.hasCustomLocation))) {
                nextProg = {
                  ...nextProg,
                  stage: targetLoc,
                  location: targetLoc,
                  venue: targetLoc,
                  hasCustomLocation: false
                };
                changed = true;
              }
            }

            if (changed) updatedProgs.push(nextProg);
            return nextProg;
          })
        );
      }

      let programSyncWarning = '';
      if (updatedProgs.length > 0) {
        try {
          await batchSaveDocs(COLLECTIONS.PROGRAMS, updatedProgs, 50);
        } catch (syncErr) {
          console.warn('[updateSummit] Summit saved, but program sync failed:', syncErr);
          programSyncWarning = syncErr?.message || 'Program sync failed';
        }
      }

      addAuditLog(actor, 'UPDATE_SUMMIT', `Updated summit ${id}`);
      return { ok: true, summit: nextSummit, programSyncWarning };
    };

    const deleteSummit = (id, actor) => {
      const s = summits.find(x => x.id === id);
      removeDoc(COLLECTIONS.SUMMITS, id);
      setSummits(prev => prev.filter(x => x.id !== id));
      addAuditLog(actor, 'DELETE_SUMMIT', `Deleted summit: ${s?.name || id}`);
    };

    const purgeEmptyPlannedSummits = (actor) => {
      setSummits(prev => {
        const remaining = prev.filter(s => {
          const hasPrograms = programs.some(p => p.summitId === s.id);
          const isDemo = s.id?.startsWith('summit_jun_') ||
            s.id?.startsWith('summit_jul_') ||
            s.id?.startsWith('summit_aug_') ||
            s.id?.startsWith('summit_sep_') ||
            s.id?.startsWith('summit_oct_') ||
            s.id?.startsWith('summit_nov_') ||
            s.id?.startsWith('summit_dec_') ||
            s.id?.startsWith('summit_jan_') ||
            s.id?.startsWith('summit_feb_') ||
            s.id?.startsWith('summit_mar_') ||
            s.id?.startsWith('summit_apr_') ||
            s.id?.startsWith('summit_may_');
          return hasPrograms && !isDemo;
        });
        return remaining;
      });
      addAuditLog(actor, 'PURGE_SUMMITS', 'Removed empty planned summits');
    };

    const addCategory = (name, actor) => {
      if (!categories.includes(name)) {
        setCategories(prev => [...prev, name]);
        addAuditLog(actor, 'ADD_CATEGORY', `Added category: ${name}`);
      }
    };

    // LEGACY/DIRECT PROGRAM CRUD
    const addProgram = (data, actor) => {
      return assignProgramToSummit(data.summitId || summits[0]?.id, data, actor);
    };

    const updateProgram = async (id, updates, actor) => {
      const enrichedUpdates = { ...updates };
      if (updates.assignedJudges !== undefined) {
        enrichedUpdates.assignedJudgeIds = updates.assignedJudges || [];
      }

      const existingProg = (programs || []).find(p => p.id === id);
      const nextProg = existingProg ? { ...existingProg, ...enrichedUpdates } : { id, ...enrichedUpdates };
      await ensureAuthRoleDocSynced();
      const saved = await saveDoc(COLLECTIONS.PROGRAMS, id, nextProg);
      if (saved === false) {
        return false;
      }
      setPrograms(prev => prev.map(p => (p.id === id ? { ...p, ...enrichedUpdates } : p)));
      addAuditLog(actor, 'UPDATE_PROGRAM', `Updated program: ${existingProg?.name || id}`);

      if (updates.assignedJudges !== undefined) {
        const assignedJudgeIds = updates.assignedJudges || [];
        const changedJudges = [];
        const nextJudges = (judges || []).map(j => {
          const isAssigned = assignedJudgeIds.includes(j.id);
          const curProgs = Array.isArray(j.assignedPrograms) ? j.assignedPrograms : [];
          const hasProg = curProgs.includes(id);
          if (isAssigned && !hasProg) {
            const updatedJ = { ...j, assignedPrograms: [...curProgs, id] };
            changedJudges.push(updatedJ);
            return updatedJ;
          } else if (!isAssigned && hasProg) {
            const updatedJ = { ...j, assignedPrograms: curProgs.filter(pId => pId !== id) };
            changedJudges.push(updatedJ);
            return updatedJ;
          }
          return j;
        });
        setJudges(nextJudges);
        if (changedJudges.length > 0) {
          await batchSaveDocs(COLLECTIONS.JUDGES, changedJudges);
        }
      }
      return true;
    };

    const duplicateProgram = (id, actor) => {
      const original = programs.find(p => p.id === id);
      if (!original) return;
      const duplicated = {
        ...original,
        id: 'p_' + Date.now(),
        name: original.name + ' (Copy)',
        status: 'draft'
      };
      setPrograms(prev => [...prev, duplicated]);
      addAuditLog(actor, 'DUPLICATE_PROGRAM', `Duplicated program: ${original.name}`);
    };

    const cancelProgram = async (id, actor) => {
      const prog = programs.find(p => p.id === id);
      setPrograms(prev => prev.filter(p => p.id !== id));
      await ensureAuthRoleDocSynced();
      await removeDoc(COLLECTIONS.PROGRAMS, id);
      addAuditLog(actor, 'CANCEL_PROGRAM', `Cancelled program ${prog?.name}`);
      const progEntries = entries.filter(e => e.programId === id);
      progEntries.forEach(e => {
        if (e.studentId) sendNotification(e.studentId, 'Program Cancelled', `The program "${prog?.name}" has been cancelled by administration.`, 'cancellation');
      });
    };

    const toggleProgramStatus = async (id, nextStatus, actor) => {
      const isPub = nextStatus === 'published';
      const nowIso = new Date().toISOString();
      const existingProg = (programs || []).find(p => p.id === id);
      const updatedProg = existingProg
        ? {
            ...existingProg,
            status: nextStatus,
            resultsPublished: isPub,
            isPublished: isPub,
            updatedAt: nowIso
          }
        : {
            id,
            status: nextStatus,
            resultsPublished: isPub,
            isPublished: isPub,
            updatedAt: nowIso
          };
      setPrograms(prev => prev.map(p => (p.id === id ? updatedProg : p)));
      await ensureAuthRoleDocSynced();
      await saveDoc(COLLECTIONS.PROGRAMS, id, updatedProg);
      addAuditLog(actor, 'CHANGE_PROGRAM_STATUS', `Changed status of program ${id} to ${nextStatus}`);
    };

    const assignParticipantsToProgram = (programId, studentIds, isGroup = false, groupName = '', actor) => {
      if (isGroup) {
        return nominateStudentForProgram({
          programId,
          memberIds: studentIds,
          teamId: students.find(s => s.id === studentIds[0])?.teamId || 't1',
          groupName
        }, actor);
      } else {
        let lastRes = null;
        for (const sid of studentIds) {
          const st = students.find(s => s.id === sid);
          lastRes = nominateStudentForProgram({
            programId,
            studentId: sid,
            teamId: st?.teamId || 't1'
          }, actor);
        }
        return lastRes;
      }
    };

    // MARKS
    const submitJudgeMark = async (programId, entryId, studentId, judgeId, judgeName, markVal, actor, extra = {}) => {
      const isAbsent = Boolean(extra?.isAbsent);
      const hasRaw100 = !isAbsent && extra && extra.rawMark100 != null && !Number.isNaN(Number(extra.rawMark100));
      const raw100 = isAbsent
        ? 0
        : hasRaw100
          ? Math.min(100, Math.max(0, Number(Number(extra.rawMark100).toFixed(2))))
          : Math.min(100, Math.max(0, Number(((parseFloat(markVal) || 0) * 10).toFixed(2))));
      const num = isAbsent
        ? 0
        : hasRaw100
          ? Number((raw100 / 10).toFixed(2))
          : Math.min(10, Math.max(0, Number((parseFloat(markVal) || 0).toFixed(2))));
      const nowIso = new Date().toISOString();
      const deterministicId = `m_${programId}_${entryId}_${judgeId}`;

      const markRecord = {
        id: deterministicId,
        programId,
        entryId,
        ...(studentId ? { studentId } : {}),
        enteredBy: judgeId,
        enteredByName: judgeName,
        judgeId,
        sourceRole: 'judge',
        rawMark100: raw100,
        marks: num,
        score: num,
        isAbsent,
        status: isAbsent ? 'ABSENT' : 'scored',
        judgedAt: nowIso,
        timestamp: nowIso
      };

      setMarks(prev => {
        const idx = prev.findIndex(
          m =>
            m.id === deterministicId ||
            (m.programId === programId &&
              m.enteredBy === judgeId &&
              ((entryId && m.entryId === entryId) || (studentId && m.studentId === studentId)))
        );
        if (idx >= 0) {
          const updated = { ...prev[idx], ...markRecord, id: prev[idx].id };
          saveDoc(COLLECTIONS.MARKS, updated.id, updated);
          return prev.map((m, i) => (i === idx ? updated : m));
        }
        saveDoc(COLLECTIONS.MARKS, markRecord.id, markRecord);
        return [...prev, markRecord];
      });

      // Also sync unified score metadata onto the matching entry record(s) in Firestore
      const targetEntry = (entries || []).find(e => e.id === entryId);
      if (targetEntry) {
        const entryUpdates = {
          score: num,
          rawMark100: raw100,
          isAbsent,
          judgeId,
          judgedAt: nowIso,
          status: isAbsent ? 'ABSENT' : 'scored'
        };
        const prog = (programs || []).find(p => p.id === programId);
        const isGroupProg = prog?.type === 'group' || prog?.isGroup;
        const matchingEntries = isGroupProg && targetEntry.teamId
          ? (entries || []).filter(e => e.programId === programId && e.teamId === targetEntry.teamId)
          : [targetEntry];

        const updatedEntries = matchingEntries.map(e => ({ ...e, ...entryUpdates }));
        setEntries(prev =>
          prev.map(e => {
            const upd = updatedEntries.find(u => u.id === e.id);
            return upd || e;
          })
        );
        if (updatedEntries.length === 1) {
          await saveDoc(COLLECTIONS.ENTRIES, updatedEntries[0].id, updatedEntries[0]);
        } else if (updatedEntries.length > 1) {
          await batchSaveDocs(COLLECTIONS.ENTRIES, updatedEntries);
        }
      }

      addAuditLog(actor, 'JUDGE_ENTER_MARK', `Judge ${judgeName} saved score ${num} for entry ${entryId}`);
      refreshInsightsSummaryDoc();
    };

    const submitLeaderMarksBatch = (programId, leaderId, leaderName, marksPayload, actor) => {
      const newMarks = marksPayload.map(item => ({
        id: 'm_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
        programId,
        entryId: item.entryId,
        studentId: item.studentId,
        enteredBy: leaderId,
        enteredByName: leaderName,
        sourceRole: 'leader',
        marks: Math.min(10, Math.max(0, parseFloat(item.mark) || 0)),
        status: 'submitted',
        timestamp: new Date().toISOString()
      }));

      batchSaveDocs(COLLECTIONS.MARKS, newMarks, 400);
      setMarks(prev => [...prev, ...newMarks]);
      addAuditLog(actor, 'LEADER_UPLOAD_MARKS', `Leader ${leaderName} uploaded marks for ${newMarks.length} team members`);

      INITIAL_ADMINS.forEach(a => {
        sendNotification(a.id, 'Leader Marks Uploaded', `Team Leader ${leaderName} uploaded marks for program ${programId}. Awaiting review.`, 'submission');
      });
    };

    const adminApproveOrEditMark = (markId, newMarkVal, status = 'approved', actor) => {
      let updatedMark = null;
      setMarks(prev => prev.map(m => {
        if (m.id === markId) {
          const oldVal = m.marks;
          const updated = {
            ...m,
            marks: newMarkVal != null ? Math.min(10, Math.max(0, parseFloat(newMarkVal))) : m.marks,
            status: status === 'approved' ? (newMarkVal != null && newMarkVal !== oldVal ? 'edited_by_admin' : 'approved') : status,
            adminEditedAt: new Date().toISOString()
          };
          updatedMark = updated;
          addAuditLog(actor, 'ADMIN_EDIT_MARK', `Admin approved/edited mark ID ${markId} from ${oldVal} to ${updated.marks} (${status})`);
          return updated;
        }
        return m;
      }));
      if (updatedMark) {
        saveDoc(COLLECTIONS.MARKS, markId, updatedMark);
      }
    };

    const deleteMark = (markId, actor) => {
      removeDoc(COLLECTIONS.MARKS, markId);
      setMarks(prev => prev.filter(m => m.id !== markId));
      addAuditLog(actor, 'DELETE_MARK', `Deleted mark ID: ${markId}`);
    };

    // ATTENDANCE
    const recordAttendance = (summitId, session, studentId, status, actor) => {
      const sm = (summits || []).find(s => s.id === summitId);
      const isLeaderActor = activeUser?.role === 'leader';
      if (isLeaderActor) {
        const isLockedByAdmin = Boolean(sm?.attendanceLocked || sm?.attendanceLocks?.[session]);
        const existingRec = (attendance || []).find(a => a.summitId === summitId && a.session === session && a.studentId === studentId);
        if (isLockedByAdmin || existingRec?.locked || existingRec?.leaderSubmitted) {
          return false;
        }
      }
      let savedItem = null;
      const nowIso = new Date().toISOString();
      setAttendance(prev => {
        const idx = prev.findIndex(a => a.summitId === summitId && a.session === session && a.studentId === studentId);
        if (idx >= 0) {
          const updated = { ...prev[idx], status, markedBy: actor, timestamp: nowIso };
          savedItem = updated;
          return prev.map((item, i) => i === idx ? updated : item);
        } else {
          const stu = (students || []).find(s => s.id === studentId);
          const newItem = {
            id: `att_${summitId}_${session}_${studentId}`,
            summitId,
            session,
            studentId,
            teamId: stu?.teamId || '',
            status,
            markedBy: actor,
            locked: false,
            leaderSubmitted: false,
            timestamp: nowIso
          };
          savedItem = newItem;
          return [...prev, newItem];
        }
      });
      if (savedItem) {
        saveDoc(COLLECTIONS.ATTENDANCE, savedItem.id, savedItem);
      }
      addAuditLog(actor, 'MARK_ATTENDANCE', `Marked attendance ${status} for student ${studentId} in session ${session}`);
      refreshInsightsSummaryDoc();
      return true;
    };

    const bulkRecordAttendance = async (summitId, session, studentStatuses, actor, options = {}) => {
      const lockOnSave = Boolean(options?.lockOnSave);
      const submitByLeader = Boolean(options?.submitByLeader || lockOnSave);
      const teamId = options?.teamId || activeUser?.teamId || null;
      const sm = (summits || []).find(s => s.id === summitId);
      const isLeaderActor = activeUser?.role === 'leader' || submitByLeader;
      if (activeUser?.role === 'leader') {
        const isLockedByAdmin = Boolean(sm?.attendanceLocked || sm?.attendanceLocks?.[session]);
        const subKey = `${session}_${teamId || 'all'}`;
        const alreadySubmitted = Boolean(sm?.attendanceSubmissions?.[subKey]?.submitted);
        if (isLockedByAdmin || alreadySubmitted) {
          return { ok: false, reason: isLockedByAdmin ? 'locked_by_admin' : 'already_submitted' };
        }
      }
      const nowIso = new Date().toISOString();
      const itemsToSave = [];
      const currentAtt = Array.isArray(attendance) ? attendance : [];
      const nextAtt = [...currentAtt];
      Object.entries(studentStatuses).forEach(([sId, stat]) => {
        const stu = (students || []).find(s => s.id === sId);
        const existingIdx = nextAtt.findIndex(a => a.summitId === summitId && a.session === session && a.studentId === sId);
        if (existingIdx >= 0) {
          const upd = {
            ...nextAtt[existingIdx],
            status: stat,
            teamId: nextAtt[existingIdx].teamId || stu?.teamId || teamId || '',
            markedBy: actor,
            locked: submitByLeader ? true : Boolean(nextAtt[existingIdx].locked),
            ...(submitByLeader
              ? { leaderSubmitted: true, leaderSubmittedAt: nowIso, leaderSubmittedBy: actor }
              : {}),
            timestamp: nowIso
          };
          nextAtt[existingIdx] = upd;
          itemsToSave.push(upd);
        } else {
          const newItem = {
            id: `att_${summitId}_${session}_${sId}`,
            summitId,
            session,
            studentId: sId,
            teamId: stu?.teamId || teamId || '',
            status: stat,
            markedBy: actor,
            locked: submitByLeader,
            leaderSubmitted: submitByLeader,
            ...(submitByLeader ? { leaderSubmittedAt: nowIso, leaderSubmittedBy: actor } : {}),
            timestamp: nowIso
          };
          nextAtt.push(newItem);
          itemsToSave.push(newItem);
        }
      });

      setAttendance(prev => {
        const base = Array.isArray(prev) ? [...prev] : [];
        itemsToSave.forEach(item => {
          const idx = base.findIndex(a => a.id === item.id || (a.summitId === item.summitId && a.session === item.session && a.studentId === item.studentId));
          if (idx >= 0) base[idx] = item;
          else base.push(item);
        });
        return base;
      });
      if (itemsToSave.length > 0) {
        const writtenCount = await batchSaveDocs(COLLECTIONS.ATTENDANCE, itemsToSave);
        if (writtenCount === 0) {
          return { ok: false, reason: 'write_failed' };
        }
      }
      if (submitByLeader && summitId && isLeaderActor) {
        const subKey = `${session}_${teamId || 'all'}`;
        const subInfo = {
          submitted: true,
          submittedAt: nowIso,
          submittedBy: actor,
          teamId: teamId || 'all',
          session
        };
        const targetSm = (summits || []).find(s => s.id === summitId);
        const updatedSummit = targetSm
          ? {
              ...targetSm,
              attendanceSubmissions: {
                ...(targetSm.attendanceSubmissions || {}),
                [subKey]: subInfo
              }
            }
          : null;
        setSummits(prev => prev.map(s => (s.id === summitId && updatedSummit ? updatedSummit : s)));
        if (updatedSummit) {
          saveDoc(COLLECTIONS.SUMMITS, summitId, updatedSummit);
        }
      }
      addAuditLog(actor, submitByLeader ? 'SUBMIT_LEADER_ATTENDANCE' : 'BULK_ATTENDANCE', `${submitByLeader ? 'Submitted' : 'Saved'} attendance for session ${session} (${Object.keys(studentStatuses).length} students)`);
      return { ok: true, submittedAt: nowIso };
    };

    const toggleAttendanceSessionLock = (summitId, session, lockStatus, actor) => {
      if (!summitId) return;
      const isWholeSummit = !session || session === 'ALL';
      const nowIso = new Date().toISOString();
      let updatedSummit = null;
      setSummits(prev => prev.map(s => {
        if (s.id === summitId) {
          if (isWholeSummit) {
            updatedSummit = {
              ...s,
              attendanceLocked: Boolean(lockStatus),
              attendanceLockedAt: nowIso,
              attendanceLockedBy: actor || ''
            };
          } else {
            updatedSummit = {
              ...s,
              attendanceLocks: {
                ...(s.attendanceLocks || {}),
                [session]: Boolean(lockStatus)
              }
            };
          }
          return updatedSummit;
        }
        return s;
      }));
      if (updatedSummit) {
        saveDoc(COLLECTIONS.SUMMITS, summitId, updatedSummit);
      }

      const modifiedAtt = [];
      setAttendance(prev => prev.map(a => {
        if (a.summitId === summitId && (isWholeSummit || a.session === session)) {
          const upd = { ...a, locked: Boolean(lockStatus) };
          modifiedAtt.push(upd);
          return upd;
        }
        return a;
      }));
      if (modifiedAtt.length > 0) {
        batchSaveDocs(COLLECTIONS.ATTENDANCE, modifiedAtt);
      }
      addAuditLog(actor, lockStatus ? 'LOCK_SESSION' : 'UNLOCK_SESSION', `Set lock=${lockStatus} for Summit ${summitId} (${isWholeSummit ? 'ALL' : session})`);
    };

    const reopenLeaderAttendanceSubmission = (summitId, session, teamId = null, actor = '') => {
      if (!summitId || !session) return;
      const nowIso = new Date().toISOString();
      const targetTeamIds = teamId && teamId !== 'all'
        ? new Set((students || []).filter(s => s.teamId === teamId).map(s => s.id))
        : null;

      let updatedSummit = null;
      setSummits(prev => prev.map(s => {
        if (s.id === summitId) {
          const nextSubs = { ...(s.attendanceSubmissions || {}) };
          if (teamId && teamId !== 'all') {
            delete nextSubs[`${session}_${teamId}`];
          } else {
            Object.keys(nextSubs).forEach(k => {
              if (k.startsWith(`${session}_`)) delete nextSubs[k];
            });
          }
          const nextLocks = { ...(s.attendanceLocks || {}) };
          if (nextLocks[session]) nextLocks[session] = false;
          updatedSummit = {
            ...s,
            attendanceLocked: false,
            attendanceLocks: nextLocks,
            attendanceSubmissions: nextSubs
          };
          return updatedSummit;
        }
        return s;
      }));
      if (updatedSummit) {
        saveDoc(COLLECTIONS.SUMMITS, summitId, updatedSummit);
      }

      const modifiedAtt = [];
      setAttendance(prev => prev.map(a => {
        if (a.summitId === summitId && a.session === session) {
          if (targetTeamIds && !targetTeamIds.has(a.studentId)) return a;
          const upd = {
            ...a,
            locked: false,
            leaderSubmitted: false,
            reopenedAt: nowIso,
            reopenedBy: actor
          };
          modifiedAtt.push(upd);
          return upd;
        }
        return a;
      }));
      if (modifiedAtt.length > 0) {
        batchSaveDocs(COLLECTIONS.ATTENDANCE, modifiedAtt);
      }
      addAuditLog(actor, 'REOPEN_ATTENDANCE_FOR_LEADER', `Reopened ${session} attendance for ${teamId && teamId !== 'all' ? teamId : 'all teams'} in summit ${summitId}`);
    };

    const deleteAttendanceRecord = async (summitId, session, studentId, actor) => {
      if (!summitId || !session || !studentId) return;
      const matches = attendance.filter(
        a => a.summitId === summitId && a.session === session && a.studentId === studentId
      );
      const idsToDelete = matches.length > 0
        ? matches.map(m => m.id)
        : [`att_${summitId}_${session}_${studentId}`];

      setAttendance(prev => prev.filter(
        a => !(a.summitId === summitId && a.session === session && a.studentId === studentId)
      ));

      if (idsToDelete.length === 1) {
        await removeDoc(COLLECTIONS.ATTENDANCE, idsToDelete[0]);
      } else if (idsToDelete.length > 1) {
        await batchRemoveDocs(COLLECTIONS.ATTENDANCE, idsToDelete);
      }
      addAuditLog(actor, 'DELETE_ATTENDANCE', `Removed attendance for student ${studentId} in summit ${summitId} session ${session}`);
    };

    const deleteAttendanceSession = async (summitId, session, actor, studentIds = null) => {
      if (!summitId || !session) return 0;
      const targetIdSet = Array.isArray(studentIds) ? new Set(studentIds) : null;
      const matches = attendance.filter(a => {
        if (a.summitId !== summitId || a.session !== session) return false;
        if (targetIdSet && !targetIdSet.has(a.studentId)) return false;
        return true;
      });
      if (matches.length === 0) return 0;

      const matchIds = matches.map(m => m.id);
      const matchIdSet = new Set(matchIds);
      setAttendance(prev => prev.filter(a => !matchIdSet.has(a.id)));

      await batchRemoveDocs(COLLECTIONS.ATTENDANCE, matchIds);
      addAuditLog(actor, 'DELETE_ATTENDANCE_SESSION', `Deleted ${matches.length} attendance records for summit ${summitId} session ${session}`);
      return matches.length;
    };

    // NOTICES
    const addNotice = (data, actor, options = {}) => {
      const newNotice = {
        id: data.id || ('n_' + Date.now()),
        title: data.title,
        message: data.message,
        audience: data.audience || 'all',
        author: data.author || 'College Administration',
        date: new Date().toISOString().slice(0, 10),
        publishTime: data.publishTime || new Date().toISOString(),
        status: data.status || 'published',
        pinned: Boolean(data.pinned),
        attachment: data.attachment || null,
        readBy: []
      };
      setNotices(prev => [newNotice, ...prev]);
      saveDoc(COLLECTIONS.NOTICES, newNotice.id, newNotice);
      addAuditLog(actor, 'CREATE_NOTICE', `Created announcement: "${newNotice.title}" (${newNotice.status})`);

      // Dispatch notification ONLY when explicitly confirmed by user
      if (options?.notifyAll === true) {
        try {
          sendNotification(
            newNotice.audience || 'all',
            `📢 Notice: ${newNotice.title}`,
            newNotice.message,
            'broadcast',
            { noticeId: newNotice.id, audience: newNotice.audience || 'all', isGeneral: (newNotice.audience || 'all') === 'all', linkTab: 'notices' }
          );
        } catch (e) {
          console.warn('Notice notification dispatch skipped:', e);
        }
      }

      return newNotice;
    };

    const updateNotice = (id, updates, actor) => {
      let nextNotice = null;
      setNotices(prev => prev.map(n => {
        if (n.id === id) {
          nextNotice = { ...n, ...updates };
          return nextNotice;
        }
        return n;
      }));
      if (nextNotice) {
        saveDoc(COLLECTIONS.NOTICES, id, nextNotice);
      }
      addAuditLog(actor, 'UPDATE_NOTICE', `Updated notice ${id}`);
    };

    const deleteNotice = (id, actor) => {
      setNotices(prev => prev.filter(n => n.id !== id));
      removeDoc(COLLECTIONS.NOTICES, id);
      addAuditLog(actor, 'DELETE_NOTICE', `Deleted notice ${id}`);
    };

    const markNoticeRead = (noticeId, userId) => {
      setNotices(prev => prev.map(n => {
        if (n.id === noticeId && !n.readBy.includes(userId)) {
          return { ...n, readBy: [...n.readBy, userId] };
        }
        return n;
      }));
    };

    // CERTIFICATES CRUD & AUTO-ALLOCATION (Top Performers of Month and Class-wise Toppers)
    const addCertificate = (certData, actor = 'admin') => {
      const newCert = {
        id: certData.id || ('cert_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4)),
        createdAt: new Date().toISOString(),
        isPublished: Boolean(certData.isPublished),
        publishedAt: certData.isPublished ? new Date().toISOString() : null,
        ...certData
      };
      setCertificates(prev => [newCert, ...prev]);
      saveDoc(COLLECTIONS.CERTIFICATES, newCert.id, newCert);
      addAuditLog(actor, 'ADD_CERTIFICATE', `Allocated certificate to ${newCert.studentName}: ${newCert.awardTitle}`);
      return newCert;
    };

    const updateCertificate = (id, updates, actor = 'admin') => {
      let nextCert = null;
      setCertificates(prev => prev.map(c => {
        if (c.id === id) {
          const next = { ...c, ...updates };
          if (updates.isPublished === true && !c.isPublished) {
            next.publishedAt = new Date().toISOString();
          }
          nextCert = next;
          return next;
        }
        return c;
      }));
      if (nextCert) {
        saveDoc(COLLECTIONS.CERTIFICATES, id, nextCert);
      }
      addAuditLog(actor, 'UPDATE_CERTIFICATE', `Updated certificate ${id}`);
    };

    const deleteCertificate = (id, actor = 'admin') => {
      const cert = certificates.find(c => c.id === id);
      setCertificates(prev => prev.filter(c => c.id !== id));
      removeDoc(COLLECTIONS.CERTIFICATES, id);
      addAuditLog(actor, 'DELETE_CERTIFICATE', `Deleted certificate of ${cert?.studentName || id}`);
    };

    const togglePublishCertificate = (id, actor = 'admin') => {
      const cert = certificates.find(c => c.id === id);
      if (!cert) return;
      const nextVal = !cert.isPublished;
      updateCertificate(id, {
        isPublished: nextVal,
        publishedAt: nextVal ? new Date().toISOString() : null
      }, actor);
      addAuditLog(actor, nextVal ? 'PUBLISH_CERTIFICATE' : 'UNPUBLISH_CERTIFICATE', `${nextVal ? 'Published' : 'Unpublished'} certificate for ${cert.studentName}`);
    };

    const publishAllMonthCertificates = (month, actor = 'admin') => {
      const nowIso = new Date().toISOString();
      let count = 0;
      setCertificates(prev => prev.map(c => {
        if ((!month || month === 'all' || c.month === month) && !c.isPublished) {
          count++;
          return { ...c, isPublished: true, publishedAt: nowIso };
        }
        return c;
      }));
      addAuditLog(actor, 'PUBLISH_ALL_CERTIFICATES', `Published ${count} certificates${month ? ` for ${month}` : ''}`);
      return count;
    };

    const autoAllocateTopPerformerCertificates = ({ month, topMonthCount = 3, classTopperCount = 1 }, actor = 'admin') => {
      const report = computeComprehensiveReport({
        summits,
        programs,
        entries,
        marks,
        attendance,
        students,
        classes,
        teams,
        fields,
        settings,
        periodMonths: month && month !== 'all' ? [month] : [],
        sectionFilter: 'all',
        classFilter: 'all',
        teamFilter: 'all'
      });

      const mLabel = month && month !== 'all' ? formatMonthLabel(month) : 'Academic Year 2026';
      const newAllocated = [];

      // 1. Top Performers of the Month (Overall Top 3)
      const topPerformers = (report.top10Overall || []).slice(0, topMonthCount);
      topPerformers.forEach((st, idx) => {
        const rankNum = idx + 1;
        const rankSuffix = rankNum === 1 ? '1st Rank' : rankNum === 2 ? '2nd Rank' : `${rankNum}rd Rank`;
        const title = `Top Performer of the Month (${rankSuffix} - Overall)`;

        newAllocated.push({
          id: `cert_${month || 'all'}_top_${st.id}_${rankNum}`,
          month: month || '2026-11',
          monthLabel: mLabel,
          studentId: st.id,
          studentName: st.name,
          cicNo: st.cicNo,
          classId: st.classId,
          className: st.className,
          teamId: st.teamId,
          teamName: st.teamName,
          sectionId: st.sectionId,
          category: 'TOP_PERFORMER_MONTH',
          rank: rankNum,
          awardTitle: title,
          citation: `Conferred with apex distinction for securing ${rankSuffix} among all collegiate participants in the ${mLabel} summits.`,
          marksObtained: st.totalMarksObtained,
          maxMarks: st.totalMaxMarks,
          marksPercentage: st.overallMarksPercentage,
          attendancePercentage: st.overallAttendancePercentage,
          grade: st.overallGrade,
          issueDate: new Date().toISOString().slice(0, 10),
          isPublished: false,
          publishedAt: null
        });
      });

      // 2. Class-Wise Top Performers (Top 1 or Top N for each of the 5 classes)
      classes.forEach(cl => {
        const clReport = (report.classReports || []).find(cr => cr.classId === cl.id);
        const clToppers = (clReport?.top3 || []).slice(0, classTopperCount);

        clToppers.forEach((topper, tIdx) => {
          const topperRank = tIdx + 1;
          const rankSuffix = topperRank === 1 ? '1st Rank' : topperRank === 2 ? '2nd Rank' : `${topperRank}rd Rank`;
          const title = `Class Topper (${rankSuffix} - ${cl.name})`;

          const existingId = `cert_${month || 'all'}_class_${cl.id}_${topper.id}_${topperRank}`;
          newAllocated.push({
            id: existingId,
            month: month || '2026-11',
            monthLabel: mLabel,
            studentId: topper.id,
            studentName: topper.name,
            cicNo: topper.cicNo,
            classId: cl.id,
            className: cl.name,
            teamId: topper.teamId,
            teamName: topper.teamName,
            sectionId: topper.sectionId || cl.sectionId || 'thamheediyya',
            category: 'CLASS_TOPPER',
            rank: topperRank,
            awardTitle: title,
            citation: `Awarded for scholastic distinction and attaining ${rankSuffix} in ${cl.name} during the ${mLabel} academic summits.`,
            marksObtained: topper.totalMarksObtained,
            maxMarks: topper.totalMaxMarks,
            marksPercentage: topper.overallMarksPercentage,
            attendancePercentage: topper.overallAttendancePercentage,
            grade: topper.overallGrade,
            issueDate: new Date().toISOString().slice(0, 10),
            isPublished: false,
            publishedAt: null
          });
        });
      });

      // Merge into existing certificates: replace if existing by ID, or append
      setCertificates(prev => {
        const map = new Map(prev.map(c => [c.id, c]));
        newAllocated.forEach(newC => {
          if (!map.has(newC.id)) {
            map.set(newC.id, newC);
          } else {
            const current = map.get(newC.id);
            if (!current.isPublished) {
              map.set(newC.id, { ...current, ...newC, awardTitle: current.awardTitle, citation: current.citation });
            }
          }
        });
        return Array.from(map.values());
      });

      addAuditLog(actor, 'AUTO_ALLOCATE_CERTIFICATES', `Auto-allocated ${newAllocated.length} certificates for ${mLabel}`);
      return newAllocated.length;
    };

    // SETTINGS
    const updateSettings = async (updates, actor) => {
      const next = { ...settings, ...updates };
      setSettings(next);
      if (['admin', 'executive', 'convener', 'treasurer'].includes(activeUser?.role)) {
        await ensureAuthRoleDocSynced();
        await saveDoc(COLLECTIONS.SETTINGS, 'general', next);
      }
      addAuditLog(actor, 'UPDATE_SETTINGS', `Updated settings: ${Object.keys(updates).join(', ')}`);
    };

    // ==========================================
    // MULTI-WING UNION HIERARCHY OPERATIONS
    // ==========================================

    // WINGS CRUD
    const addWing = (wingData, actor = 'admin') => {
      const newWing = {
        id: wingData.id || `wing_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name: wingData.name,
        shortName: wingData.shortName || wingData.name,
        code: (wingData.code || wingData.name.substring(0, 3)).toUpperCase(),
        description: wingData.description || '',
        icon: wingData.icon || 'Folder',
        color: wingData.color || '#0E7C86',
        isSummitModule: Boolean(wingData.isSummitModule),
        order: wings.length + 1
      };
      setWings(prev => [...prev, newWing]);
      saveDoc(COLLECTIONS.WINGS, newWing.id, newWing);
      addAuditLog(actor, 'ADD_WING', `Created Union Wing: ${newWing.name}`);
      return newWing;
    };

    const updateWing = (id, updates, actor = 'admin') => {
      setWings(prev => prev.map(w => {
        if (w.id === id) {
          const isCoreFineArts = w.id === 'fine_arts' || w.id === 'fine-arts' || w.isSummitModule;
          const isCoreSports = w.id === 'sports' || w.id === 'sports-wing';
          const isMandatory = w.isMandatory || isCoreFineArts || isCoreSports;
          const upd = {
            ...w,
            ...updates,
            id: w.id, // Never mutate core wing ID
            isMandatory: isMandatory ? true : Boolean(updates.isMandatory),
            isSummitModule: isCoreFineArts ? true : Boolean(updates.isSummitModule)
          };
          saveDoc(COLLECTIONS.WINGS, id, upd);
          addAuditLog(actor, 'UPDATE_WING', `Updated Union Wing: ${upd.name}`);
          return upd;
        }
        return w;
      }));
    };

    const deleteWing = (id, actor = 'admin') => {
      const w = wings.find(x => x.id === id);
      setWings(prev => prev.filter(x => x.id !== id));
      removeDoc(COLLECTIONS.WINGS, id);
      addAuditLog(actor, 'DELETE_WING', `Deleted Union Wing: ${w?.name || id}`);
    };

    // UNION OFFICE BEARERS / EXECUTIVE COMMITTEE
    const appointUnionOfficial = async (officialData, actor = 'admin') => {
      const pass = officialData.password || officialData.initialPassword || 'union123';
      const passHash = await hashPassword(pass);
      const wingSlotNum = officialData.wingSlot ? Number(officialData.wingSlot) : (officialData.designation?.toLowerCase().includes('joint') ? 2 : 1);

      // Compute unique username to prevent overwriting or collision
      let baseUsername = (officialData.username || officialData.name?.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'official').trim().toLowerCase();
      if (!baseUsername) baseUsername = 'official';
      let finalUsername = baseUsername;
      let counter = 1;
      while (unionOfficials.some(o => o.id !== officialData.id && o.username === finalUsername)) {
        finalUsername = `${baseUsername}_${counter}`;
        counter++;
      }

      const normalizedRoles = Array.isArray(officialData.roles) && officialData.roles.length > 0
        ? Array.from(new Set(officialData.roles))
        : [];
      const isDirector =
        officialData.category === 'director' ||
        officialData.role === 'director' ||
        (normalizedRoles.includes('director') && !normalizedRoles.includes('executive'));
      const isExecutive =
        !isDirector &&
        (officialData.category === 'executive' ||
          officialData.role === 'executive' ||
          normalizedRoles.includes('executive') ||
          normalizedRoles.includes('chairman') ||
          officialData.assignedWingId === 'all' ||
          ['Chairman', 'General Secretary', 'Vice Chairman', 'Joint Secretary', 'Treasurer', 'Executive Member'].some(d => officialData.designation?.includes(d)));
      const primaryRole = officialData.role || (isDirector ? 'director' : isExecutive ? 'executive' : (normalizedRoles[0] || 'convener'));
      const primaryCategory = officialData.category || (isDirector ? 'director' : isExecutive ? 'executive' : 'convener');

      const newOffId = officialData.id || `off_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const hasJudgeRole = normalizedRoles.includes('judge') || primaryRole === 'judge';
      const linkedJudgeId = hasJudgeRole
        ? (officialData.judgeId || (judges || []).find(j => j.officialId === newOffId || (j.username && j.username.toLowerCase() === finalUsername))?.id || `judge_${newOffId}`)
        : (officialData.judgeId || null);

      const newOfficial = {
        id: newOffId,
        userId: officialData.userId || finalUsername,
        studentId: officialData.isStaff ? null : (officialData.studentId || null),
        isStaff: Boolean(officialData.isStaff || isDirector),
        name: officialData.name?.trim() || 'Union Official',
        cicNo: officialData.isStaff ? '' : (officialData.cicNo || ''),
        classId: officialData.isStaff ? '' : (officialData.classId || ''),
        className: officialData.isStaff ? '' : (officialData.className || ''),
        teamId: officialData.isStaff ? '' : (officialData.teamId || ''),
        positionId: officialData.positionId || (isDirector ? 'director' : isExecutive ? 'executive' : 'wing_convenor'),
        designation: officialData.designation?.trim() || (isDirector ? 'Union Director' : isExecutive ? 'Executive Member' : 'Wing Convener'),
        wingSlot: !isExecutive && !isDirector && officialData.assignedWingId && officialData.assignedWingId !== 'all' ? wingSlotNum : null,
        category: primaryCategory,
        role: primaryRole,
        roles: normalizedRoles.length > 0 ? normalizedRoles : [primaryRole],
        judgeId: linkedJudgeId,
        assignedWingId: isDirector ? 'all' : isExecutive ? 'all' : (officialData.assignedWingId || (Array.isArray(officialData.assignedWingIds) ? officialData.assignedWingIds[0] : '') || ''),
        assignedWingIds: Array.isArray(officialData.assignedWingIds) ? officialData.assignedWingIds : (officialData.assignedWingId && officialData.assignedWingId !== 'all' ? [officialData.assignedWingId] : []),
        username: finalUsername,
        initialPassword: pass,
        passwordHash: passHash,
        phone: officialData.phone || '',
        photo: officialData.photoUrl || officialData.photo || null,
        photoUrl: officialData.photoUrl || officialData.photo || '',
        order: unionOfficials.length + 1
      };

      setUnionOfficials(prev => {
        const filtered = prev.filter(o => {
          if (o.id === newOfficial.id) return false;
          // Only replace singleton executive posts (Chairman, General Secretary) if explicitly re-appointed
          const isSingletonRole = ['Chairman', 'General Secretary', 'Treasurer'].includes(newOfficial.designation);
          if (isSingletonRole && o.designation === newOfficial.designation) return false;

          // If appointing to a specific wing and slot, replace existing occupant of that specific slot in that wing
          if (
            !isExecutive &&
            !isDirector &&
            primaryCategory === 'convener' &&
            newOfficial.assignedWingId &&
            newOfficial.assignedWingId !== 'all' &&
            newOfficial.wingSlot &&
            o.assignedWingId === newOfficial.assignedWingId &&
            (o.wingSlot === newOfficial.wingSlot || (newOfficial.wingSlot === 2 && o.designation?.toLowerCase().includes('joint')) || (newOfficial.wingSlot === 1 && !o.designation?.toLowerCase().includes('joint') && o.wingSlot !== 2))
          ) {
            return false;
          }
          return true;
        });
        return [...filtered, newOfficial];
      });
      await ensureAuthRoleDocSynced();
      await saveDoc(COLLECTIONS.UNION_OFFICIALS, newOfficial.id, newOfficial);

      if (hasJudgeRole && linkedJudgeId) {
        const existingJ = (judges || []).find(j => j.id === linkedJudgeId);
        const judgeDoc = {
          ...(existingJ || {}),
          id: linkedJudgeId,
          officialId: newOfficial.id,
          name: newOfficial.name,
          username: newOfficial.username,
          passwordHash: passHash,
          initialPassword: pass,
          photoUrl: newOfficial.photoUrl || '',
          role: 'judge',
          unrestricted: existingJ?.unrestricted ?? false,
          allowMarkEditing: existingJ?.allowMarkEditing ?? true,
          assignedPrograms: existingJ?.assignedPrograms || [],
          assignedSummits: existingJ?.assignedSummits || []
        };
        setJudges(prev => prev.some(j => j.id === linkedJudgeId)
          ? prev.map(j => (j.id === linkedJudgeId ? judgeDoc : j))
          : [...prev, judgeDoc]);
        await saveDoc(COLLECTIONS.JUDGES, linkedJudgeId, judgeDoc);
      }

      addAuditLog(actor, 'APPOINT_OFFICIAL', `Appointed ${newOfficial.name} as ${newOfficial.designation} (Username: ${newOfficial.username})`);
      return newOfficial;
    };

    const updateUnionOfficial = async (id, updates, actor = 'admin') => {
      let finalUpdates = { ...updates };
      if (updates.password && String(updates.password).trim()) {
        finalUpdates.passwordHash = await hashPassword(updates.password);
        finalUpdates.initialPassword = updates.password;
      } else {
        delete finalUpdates.password;
      }
      if (updates.username) {
        finalUpdates.username = updates.username.trim().toLowerCase();
        finalUpdates.userId = finalUpdates.userId || finalUpdates.username;
      }
      if (updates.photoUrl !== undefined) {
        finalUpdates.photoUrl = updates.photoUrl;
        finalUpdates.photo = updates.photoUrl;
      } else if (updates.photo !== undefined) {
        finalUpdates.photoUrl = updates.photo;
        finalUpdates.photo = updates.photo;
      }
      const existingOff = unionOfficials.find(o => o.id === id);
      const updatedOff = existingOff ? { ...existingOff, ...finalUpdates } : null;
      if (updatedOff) {
        const rolesArr = Array.isArray(updatedOff.roles) ? updatedOff.roles : (updatedOff.role ? [updatedOff.role] : []);
        const wantsJudge = rolesArr.includes('judge') || updatedOff.role === 'judge';
        if (wantsJudge && !updatedOff.judgeId) {
          updatedOff.judgeId = `judge_${id}`;
        }
        setUnionOfficials(prev => prev.map(o => (o.id === id ? updatedOff : o)));
        await ensureAuthRoleDocSynced();
        await saveDoc(COLLECTIONS.UNION_OFFICIALS, id, updatedOff);

        if (wantsJudge && updatedOff.judgeId) {
          const existingJ = (judges || []).find(j => j.id === updatedOff.judgeId || j.officialId === id);
          const judgeDoc = {
            ...(existingJ || {}),
            id: existingJ?.id || updatedOff.judgeId,
            officialId: id,
            name: updatedOff.name,
            username: updatedOff.username,
            passwordHash: updatedOff.passwordHash,
            initialPassword: updatedOff.initialPassword,
            photoUrl: updatedOff.photoUrl || existingJ?.photoUrl || '',
            role: 'judge',
            unrestricted: existingJ?.unrestricted ?? false,
            allowMarkEditing: existingJ?.allowMarkEditing ?? true,
            assignedPrograms: existingJ?.assignedPrograms || [],
            assignedSummits: existingJ?.assignedSummits || []
          };
          setJudges(prev => prev.some(j => j.id === judgeDoc.id)
            ? prev.map(j => (j.id === judgeDoc.id ? judgeDoc : j))
            : [...prev, judgeDoc]);
          await saveDoc(COLLECTIONS.JUDGES, judgeDoc.id, judgeDoc);
        }
        addAuditLog(actor, 'UPDATE_OFFICIAL', `Updated official ${updatedOff.name} (${updatedOff.designation})`);
      }
    };

    const removeUnionOfficial = async (id, actor = 'admin') => {
      const off = unionOfficials.find(o => o.id === id);
      setUnionOfficials(prev => prev.filter(o => o.id !== id));
      await ensureAuthRoleDocSynced();
      await removeDoc(COLLECTIONS.UNION_OFFICIALS, id);
      addAuditLog(actor, 'REMOVE_OFFICIAL', `Removed official: ${off?.name} (${off?.designation})`);
    };

    // WING PROGRAMS & COMPETITIONS (with Spot Registration, Attendance Lock & Result Draft/Publish + Ties)
    const addWingProgram = (progData, actor = 'Convener', options = {}) => {
      const newProg = {
        id: `wp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        wingId: progData.wingId,
        title: progData.title,
        date: progData.date || new Date().toISOString().split('T')[0],
        time: progData.time || (progData.startTime ? `${progData.startTime}${progData.endTime ? ` - ${progData.endTime}` : ''}` : '10:00 AM'),
        startTime: progData.startTime || '',
        endTime: progData.endTime || '',
        participantCount: progData.participantCount !== undefined ? Number(progData.participantCount) : undefined,
        notes: progData.notes || '',
        type: progData.type || 'activity', // 'activity' | 'competition' | 'meeting'
        venue: progData.venue || '',
        status: progData.status || (progData.type === 'meeting' ? 'completed' : 'upcoming'),
        description: progData.description || progData.agenda || '',
        report: progData.report || progData.decisions || '',
        agenda: progData.agenda || progData.description || '',
        decisions: progData.decisions || progData.report || '',
        attendees: Array.isArray(progData.attendees) ? progData.attendees : [],
        attendeesText: progData.attendeesText || (Array.isArray(progData.attendees) ? progData.attendees.join(', ') : ''),
        isConfidential: progData.isConfidential !== undefined ? Boolean(progData.isConfidential) : true,
        winners: progData.winners || null,
        winnersDraft: progData.winnersDraft || null,
        resultsPublished: Boolean(progData.resultsPublished),
        isRegistrationOpen: progData.type === 'meeting' ? false : (progData.isRegistrationOpen !== undefined ? Boolean(progData.isRegistrationOpen) : true),
        spotRegistrationOpen: progData.type === 'meeting' ? false : Boolean(progData.spotRegistrationOpen),
        attendanceLocked: Boolean(progData.attendanceLocked),
        allowedSections: Array.isArray(progData.allowedSections) ? progData.allowedSections : [],
        maxRegistrations: Number(progData.maxRegistrations) || 0,
        maxPerWing: Number(progData.maxPerWing) || 0,
        entryFee: Number(progData.entryFee) || 0,
        registeredStudents: Array.isArray(progData.registeredStudents) ? progData.registeredStudents : [],
        createdBy: actor,
        createdAt: new Date().toISOString()
      };
      setWingPrograms(prev => [newProg, ...prev]);
      saveDoc(COLLECTIONS.WING_PROGRAMS, newProg.id, newProg);
      const targetWing = wings.find(w => w.id === newProg.wingId);
      const wingName = targetWing?.name || targetWing?.shortName || 'Union Wing';
      addAuditLog(actor, 'ADD_WING_PROGRAM', `Added ${newProg.type} "${newProg.title}" under ${wingName}`);

      if (newProg.type !== 'meeting' && (options?.notifyAll === true || progData?.notifyAll === true)) {
        try {
          const typeLabel = newProg.type === 'competition' ? 'Competition' : 'Program';
          sendNotification(
            'all',
            `[${wingName}] New ${typeLabel}: ${newProg.title}`,
            `${newProg.title} organized by ${wingName} is scheduled on ${newProg.date} at ${newProg.venue || 'Campus Auditorium'}. ${newProg.isRegistrationOpen ? 'Registration is now open on your dashboard!' : ''}`,
            'broadcast',
            { wingId: newProg.wingId, programId: newProg.id, type: newProg.type, linkTab: 'programs', audience: 'all', isGeneral: true }
          );
        } catch (e) {
          console.warn('Wing program notification dispatch skipped:', e);
        }
      }

      return newProg;
    };

    const updateWingProgram = (id, updates, actor = 'Convener') => {
      setWingPrograms(prev => prev.map(p => {
        if (p.id === id) {
          const nextStatus = updates.status ?? p.status;
          const autoCloseSpot = nextStatus === 'completed' || nextStatus === 'locked';
          const upd = {
            ...p,
            ...updates,
            ...(autoCloseSpot ? { spotRegistrationOpen: false } : {}),
            updatedAt: new Date().toISOString()
          };
          saveDoc(COLLECTIONS.WING_PROGRAMS, id, upd);
          addAuditLog(actor, 'UPDATE_WING_PROGRAM', `Updated program "${upd.title}"`);
          refreshInsightsSummaryDoc();
          return upd;
        }
        return p;
      }));
    };

    const deleteWingProgram = (id, actor = 'Convener') => {
      const p = wingPrograms.find(x => x.id === id);
      setWingPrograms(prev => prev.filter(x => x.id !== id));
      removeDoc(COLLECTIONS.WING_PROGRAMS, id);
      addAuditLog(actor, 'DELETE_WING_PROGRAM', `Deleted program "${p?.title}"`);
    };

    const toggleProgramRegistration = (programId, actor = 'Admin') => {
      setWingPrograms(prev => prev.map(p => {
        if (p.id === programId) {
          const nextState = !p.isRegistrationOpen;
          const upd = { ...p, isRegistrationOpen: nextState, updatedAt: new Date().toISOString() };
          saveDoc(COLLECTIONS.WING_PROGRAMS, programId, upd);
          addAuditLog(actor, 'TOGGLE_REGISTRATION', `Turned registration ${nextState ? 'ON' : 'OFF'} for "${p.title}"`);
          return upd;
        }
        return p;
      }));
    };

    const toggleSpotRegistration = (programId, nextOpen, actor = 'Convener') => {
      setWingPrograms(prev => prev.map(p => {
        if (p.id === programId) {
          if (nextOpen && (p.status === 'completed' || p.status === 'locked')) {
            return p;
          }
          const upd = { ...p, spotRegistrationOpen: Boolean(nextOpen), updatedAt: new Date().toISOString() };
          saveDoc(COLLECTIONS.WING_PROGRAMS, programId, upd);
          addAuditLog(actor, 'TOGGLE_SPOT_REGISTRATION', `Spot registration ${nextOpen ? 'OPENED' : 'CLOSED'} for "${p.title}"`);
          return upd;
        }
        return p;
      }));
    };

    const registerForWingProgram = (programId, studentInfo) => {
      let updatedProgram = null;
      setWingPrograms(prev => prev.map(p => {
        if (p.id === programId) {
          if (!canStudentSelfRegister(p).ok) {
            return p;
          }
          const currentList = Array.isArray(p.registeredStudents) ? p.registeredStudents : [];
          if (currentList.some(s => s.studentId === studentInfo.id || (studentInfo.cicNo && s.cicNo === studentInfo.cicNo))) {
            return p;
          }
          const newReg = {
            studentId: studentInfo.id,
            cicNo: studentInfo.cicNo,
            name: studentInfo.name,
            classId: studentInfo.classId || '',
            className: studentInfo.className || '',
            teamId: studentInfo.teamId || '',
            source: 'online',
            registeredAt: new Date().toISOString(),
            attended: null
          };
          const updatedList = [...currentList, newReg];
          updatedProgram = { ...p, registeredStudents: updatedList, updatedAt: new Date().toISOString() };
          saveDoc(COLLECTIONS.WING_PROGRAMS, programId, updatedProgram);
          addAuditLog(studentInfo.name || 'Student', 'REGISTER_WING_PROGRAM', `Registered for program "${p.title}"`);
          return updatedProgram;
        }
        return p;
      }));
      return updatedProgram;
    };

    const spotRegisterStudent = async (
      programId,
      studentInfo,
      {
        actor = 'Convener',
        collectNow = false,
        paymentMode = 'cash',
        paymentReference = '',
        overrideLimit = false,
        markPresentAlso = false,
        autoEnableSpot = false
      } = {}
    ) => {
      const prog = wingPrograms.find(p => p.id === programId);
      const spotCheck = canOfficialSpotRegister(prog, { autoEnableSpot });
      if (!spotCheck.ok) {
        throw new Error(spotCheck.reason);
      }

      const studentClassObj = classes.find(c => c.id === studentInfo.classId);
      const studentSectionId = studentInfo.sectionId || studentClassObj?.sectionId || '';
      if (Array.isArray(prog.allowedSections) && prog.allowedSections.length > 0) {
        if (!studentSectionId || !prog.allowedSections.includes(studentSectionId)) {
          throw new Error('This student belongs to a section not allowed for this program.');
        }
      }

      const currentList = Array.isArray(prog.registeredStudents) ? prog.registeredStudents : [];
      if (currentList.some(r => r.studentId === studentInfo.id || (studentInfo.cicNo && r.cicNo === studentInfo.cicNo))) {
        throw new Error('Student is already registered for this program.');
      }

      const cap = Number(prog.maxRegistrations) || 0;
      const wingCap = Number(prog.maxPerWing) || 0;
      const overProgCap = cap > 0 && currentList.length >= cap;
      const studentWingCount = currentList.filter(r => r.wingId === prog.wingId || !r.wingId).length;
      const overWingCap = wingCap > 0 && studentWingCount >= wingCap;

      if ((overProgCap || overWingCap) && !overrideLimit) {
        throw new Error(overProgCap ? 'Program participant limit reached.' : 'Per-wing limit reached.');
      }

      const feeAmount = Number(prog.entryFee) || 0;
      const nowIso = new Date().toISOString();
      let createdPayment = null;
      let createdDue = null;

      if (feeAmount > 0) {
        if (collectNow) {
          createdPayment = await recordPayment({
            studentId: studentInfo.id,
            studentName: studentInfo.name,
            cicNo: studentInfo.cicNo || '',
            className: studentClassObj?.name || studentInfo.className || '',
            purpose: `${prog.title} entry fee`,
            amount: feeAmount,
            wingId: prog.wingId || '',
            programId: prog.id,
            mode: paymentMode || 'cash',
            reference: paymentReference || '',
            date: nowIso.split('T')[0],
            actor
          });
        } else {
          const dueId = `due_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
          createdDue = {
            id: dueId,
            feeId: `prog_${prog.id}`,
            feeName: `${prog.title} entry fee`,
            studentId: studentInfo.id,
            studentName: studentInfo.name,
            cicNo: studentInfo.cicNo || '',
            wingId: prog.wingId || '',
            programId: prog.id,
            amount: feeAmount,
            status: 'pending',
            dueDate: prog.date || nowIso.split('T')[0],
            createdBy: actor,
            createdAt: nowIso
          };
          setDues(prev => [createdDue, ...prev]);
          await saveDoc(COLLECTIONS.DUES, dueId, createdDue);
        }
      }

      const newReg = {
        studentId: studentInfo.id,
        cicNo: studentInfo.cicNo || '',
        name: studentInfo.name,
        classId: studentInfo.classId || '',
        className: studentClassObj?.name || studentInfo.className || '',
        sectionId: studentSectionId,
        teamId: studentInfo.teamId || '',
        wingId: prog.wingId || '',
        source: 'spot',
        registeredBy: actor,
        registeredAt: nowIso,
        attended: markPresentAlso ? true : null,
        markedAt: markPresentAlso ? nowIso : null,
        markedBy: markPresentAlso ? actor : null,
        entryFee: feeAmount,
        paymentId: createdPayment?.id || null,
        dueId: createdDue?.id || null
      };

      const updatedList = [...currentList, newReg];
      const updatedProgram = {
        ...prog,
        spotRegistrationOpen: spotCheck.shouldEnableSpot ? true : Boolean(prog.spotRegistrationOpen),
        registeredStudents: updatedList,
        updatedAt: nowIso
      };
      setWingPrograms(prev => prev.map(p => (p.id === programId ? updatedProgram : p)));
      await saveDoc(COLLECTIONS.WING_PROGRAMS, programId, updatedProgram);
      if (spotCheck.shouldEnableSpot) {
        addAuditLog(actor, 'TOGGLE_SPOT_REGISTRATION', `Spot registration OPENED for "${prog.title}" during spot entry`);
      }

      if (overProgCap || overWingCap) {
        addAuditLog(actor, 'SPOT_LIMIT_OVERRIDE', `Overrode participant limit to spot register ${studentInfo.name} (${studentInfo.cicNo}) in "${prog.title}"`);
      } else {
        addAuditLog(actor, 'SPOT_REGISTER', `Spot registered ${studentInfo.name} (${studentInfo.cicNo}) for "${prog.title}"${markPresentAlso ? ' + marked present' : ''}`);
      }

      try {
        sendNotification(
          studentInfo.id,
          `Spot Registration Confirmed: ${prog.title}`,
          `You were registered for ${prog.title}${prog.date ? ` (${prog.date})` : ''}${feeAmount > 0 ? (collectNow ? ` • Fee ₹${feeAmount} paid` : ` • Fee ₹${feeAmount} added to dues`) : ''}.`,
          'notification',
          { wingId: prog.wingId, programId: prog.id, linkTab: 'programs' }
        );
      } catch (_) {}

      return { entry: newReg, payment: createdPayment, due: createdDue };
    };

    const undoSpotRegistration = async (programId, studentId, actor = 'Convener') => {
      const prog = wingPrograms.find(p => p.id === programId);
      if (!prog) throw new Error('Program not found.');
      const currentList = Array.isArray(prog.registeredStudents) ? prog.registeredStudents : [];
      const target = currentList.find(r => (r.studentId === studentId || r.cicNo === studentId) && r.source === 'spot');
      if (!target) throw new Error('Spot entry not found.');

      const elapsedMs = Date.now() - new Date(target.registeredAt || 0).getTime();
      if (elapsedMs > 5 * 60 * 1000) {
        throw new Error('Undo window expired (allowed for 5 minutes after registration).');
      }

      if (target.paymentId) {
        await voidPayment(target.paymentId, 'Spot registration undone within 5 minutes', actor);
      }
      if (target.dueId) {
        setDues(prev => prev.map(d => d.id === target.dueId ? { ...d, status: 'cancelled' } : d));
        const dObj = dues.find(d => d.id === target.dueId);
        if (dObj) await saveDoc(COLLECTIONS.DUES, target.dueId, { ...dObj, status: 'cancelled' });
      }

      const updatedList = currentList.filter(r => r.studentId !== target.studentId);
      const upd = { ...prog, registeredStudents: updatedList, updatedAt: new Date().toISOString() };
      setWingPrograms(prev => prev.map(p => (p.id === programId ? upd : p)));
      await saveDoc(COLLECTIONS.WING_PROGRAMS, programId, upd);
      addAuditLog(actor, 'UNDO_SPOT_REGISTER', `Undid spot registration for ${target.name} (${target.cicNo}) in "${prog.title}"`);
    };

    const cancelWingProgramRegistration = (programId, studentId) => {
      setWingPrograms(prev => prev.map(p => {
        if (p.id === programId) {
          const currentList = Array.isArray(p.registeredStudents) ? p.registeredStudents : [];
          const updatedList = currentList.filter(s => s.studentId !== studentId && s.cicNo !== studentId);
          const upd = { ...p, registeredStudents: updatedList, updatedAt: new Date().toISOString() };
          saveDoc(COLLECTIONS.WING_PROGRAMS, programId, upd);
          addAuditLog('Student', 'CANCEL_WING_REGISTRATION', `Cancelled registration for "${p.title}"`);
          return upd;
        }
        return p;
      }));
    };

    const markWingProgramAttendance = (programId, studentId, attendedStatus, actor = 'Convener', { isOverride = false } = {}) => {
      setWingPrograms(prev => prev.map(p => {
        if (p.id === programId) {
          if (p.attendanceLocked && !isOverride) {
            return p;
          }
          const currentList = Array.isArray(p.registeredStudents) ? p.registeredStudents : [];
          let oldVal = null;
          let targetName = studentId;
          const updatedList = currentList.map(s => {
            if (s.studentId === studentId || s.cicNo === studentId) {
              oldVal = s.attended;
              targetName = s.name || studentId;
              return {
                ...s,
                attended: attendedStatus,
                markedAt: new Date().toISOString(),
                markedBy: actor
              };
            }
            return s;
          });
          const upd = { ...p, registeredStudents: updatedList, updatedAt: new Date().toISOString() };
          saveDoc(COLLECTIONS.WING_PROGRAMS, programId, upd);
          const label = (val) => (val === true ? 'Present' : val === false ? 'Absent' : 'Not marked');
          addAuditLog(
            actor,
            p.attendanceLocked ? 'OVERRIDE_LOCKED_ATTENDANCE' : 'MARK_WING_ATTENDANCE',
            `${p.attendanceLocked ? '[LOCKED EDIT] ' : ''}Attendance in "${p.title}" for ${targetName}: ${label(oldVal)} -> ${label(attendedStatus)}`
          );
          return upd;
        }
        return p;
      }));
    };

    const toggleProgramAttendanceLock = (programId, nextLocked, actor = 'Convener') => {
      setWingPrograms(prev => prev.map(p => {
        if (p.id === programId) {
          const upd = {
            ...p,
            attendanceLocked: Boolean(nextLocked),
            ...(nextLocked ? { spotRegistrationOpen: false } : {}),
            updatedAt: new Date().toISOString()
          };
          saveDoc(COLLECTIONS.WING_PROGRAMS, programId, upd);
          addAuditLog(actor, 'TOGGLE_ATTENDANCE_LOCK', `${nextLocked ? 'Locked' : 'Unlocked'} attendance for "${p.title}"`);
          return upd;
        }
        return p;
      }));
    };

    const markAllWingProgramAttendance = (programId, attendedStatus, actor = 'Convener') => {
      setWingPrograms(prev => prev.map(p => {
        if (p.id === programId) {
          if (p.attendanceLocked) return p;
          const currentList = Array.isArray(p.registeredStudents) ? p.registeredStudents : [];
          const updatedList = currentList.map(s => ({
            ...s,
            attended: attendedStatus,
            markedAt: new Date().toISOString(),
            markedBy: actor
          }));
          const upd = { ...p, registeredStudents: updatedList, updatedAt: new Date().toISOString() };
          saveDoc(COLLECTIONS.WING_PROGRAMS, programId, upd);
          addAuditLog(actor, 'MARK_ALL_WING_ATTENDANCE', `Marked all (${updatedList.length}) students in "${p.title}" as ${attendedStatus ? 'Present' : 'Absent'}`);
          return upd;
        }
        return p;
      }));
    };

    const saveCompetitionResults = (programId, winnersData, actor = 'Convener', { isDraft = false } = {}) => {
      let resolvedProg = null;
      const firstArr = Array.isArray(winnersData?.firstPlaces)
        ? winnersData.firstPlaces
        : winnersData?.firstPlace
          ? [winnersData.firstPlace]
          : [];
      const secondArr = Array.isArray(winnersData?.secondPlaces)
        ? winnersData.secondPlaces
        : winnersData?.secondPlace
          ? [winnersData.secondPlace]
          : [];
      const thirdArr = Array.isArray(winnersData?.thirdPlaces)
        ? winnersData.thirdPlaces
        : winnersData?.thirdPlace
          ? [winnersData.thirdPlace]
          : [];
      const juryArr = Array.isArray(winnersData?.juryPlaces)
        ? winnersData.juryPlaces
        : [];

      const normalizedWinners = {
        ...winnersData,
        firstPlaces: firstArr,
        secondPlaces: secondArr,
        thirdPlaces: thirdArr,
        juryPlaces: juryArr,
        firstPlace: firstArr[0] || null,
        secondPlace: secondArr[0] || null,
        thirdPlace: thirdArr[0] || null
      };

      setWingPrograms(prev => prev.map(p => {
        if (p.id === programId) {
          resolvedProg = p;
          const upd = isDraft
            ? {
                ...p,
                winnersDraft: normalizedWinners,
                updatedAt: new Date().toISOString()
              }
            : {
                ...p,
                winners: normalizedWinners,
                winnersDraft: null,
                resultsPublished: true,
                status: 'completed',
                spotRegistrationOpen: false,
                publishedAt: new Date().toISOString(),
                publishedBy: actor,
                updatedAt: new Date().toISOString()
              };
          saveDoc(COLLECTIONS.WING_PROGRAMS, programId, upd);
          addAuditLog(
            actor,
            isDraft ? 'SAVE_RESULTS_DRAFT' : 'PUBLISH_COMPETITION_RESULTS',
            `${isDraft ? 'Saved draft results' : 'Published official results'} for "${p.title}"`
          );
          return upd;
        }
        return p;
      }));

      if (resolvedProg && !isDraft && options?.notifyAll === true) {
        try {
          const targetWing = wings.find(w => w.id === resolvedProg.wingId);
          const wingName = targetWing?.name || targetWing?.shortName || 'Union Wing';
          const firstNames = firstArr.map(x => x.name || x.studentName).filter(Boolean).join(', ');
          sendNotification(
            'all',
            `Results Published: ${resolvedProg.title}`,
            `Official results declared for ${resolvedProg.title} (${wingName}).${firstNames ? ` 1st Prize: ${firstNames}.` : ''}`,
            'result',
            { wingId: resolvedProg.wingId, programId: resolvedProg.id, linkTab: 'prizes' }
          );
        } catch (e) {
          console.warn('Competition result notification dispatch skipped:', e);
        }
      }
    };

    // WING JOIN REQUESTS & WING MEMBERSHIP
    const requestJoinWing = async (wingId, studentInfo, note = '') => {
      if (!wingId || !studentInfo?.id) return null;
      const existing = wingJoinRequests.find(
        r => r.wingId === wingId && r.studentId === studentInfo.id && r.status === 'pending'
      );
      if (existing) return existing;
      const reqDoc = {
        id: `jr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        wingId,
        studentId: studentInfo.id,
        studentName: studentInfo.name || 'Student',
        cicNo: studentInfo.cicNo || '',
        className: classesMap[studentInfo.classId]?.name || studentInfo.className || '',
        note: note || '',
        status: 'pending',
        createdAt: new Date().toISOString()
      };
      setWingJoinRequests(prev => [reqDoc, ...prev]);
      await saveDoc(COLLECTIONS.JOIN_REQUESTS, reqDoc.id, reqDoc);
      addAuditLog(studentInfo.name || 'Student', 'REQUEST_JOIN_WING', `Requested to join wing ${wingId}`);
      return reqDoc;
    };

    const approveWingJoinRequest = async (reqId, actor = 'Convener') => {
      const req = wingJoinRequests.find(r => r.id === reqId);
      if (!req) return;
      const nowIso = new Date().toISOString();
      const updatedReq = { ...req, status: 'approved', reviewedBy: actor, reviewedAt: nowIso };
      setWingJoinRequests(prev => prev.map(r => (r.id === reqId ? updatedReq : r)));
      await saveDoc(COLLECTIONS.JOIN_REQUESTS, reqId, updatedReq);

      setWings(prev => prev.map(w => {
        if (w.id === req.wingId) {
          const members = Array.isArray(w.memberIds) ? w.memberIds : [];
          if (!members.includes(req.studentId)) {
            const upd = { ...w, memberIds: [...members, req.studentId], updatedAt: nowIso };
            saveDoc(COLLECTIONS.WINGS, w.id, upd);
            return upd;
          }
        }
        return w;
      }));

      addAuditLog(actor, 'APPROVE_JOIN_REQUEST', `Approved ${req.studentName} (${req.cicNo}) for wing ${req.wingId}`);
      try {
        const wName = wings.find(w => w.id === req.wingId)?.name || 'Union Wing';
        sendNotification(
          req.studentId,
          `Wing Membership Approved: ${wName}`,
          `Your request to join ${wName} has been approved by ${actor}.`,
          'notification',
          { wingId: req.wingId, linkTab: 'wings' }
        );
      } catch (_) {}
    };

    const declineWingJoinRequest = async (reqId, reason = '', actor = 'Convener') => {
      const req = wingJoinRequests.find(r => r.id === reqId);
      if (!req) return;
      const nowIso = new Date().toISOString();
      const updatedReq = { ...req, status: 'declined', declineReason: reason, reviewedBy: actor, reviewedAt: nowIso };
      setWingJoinRequests(prev => prev.map(r => (r.id === reqId ? updatedReq : r)));
      await saveDoc(COLLECTIONS.JOIN_REQUESTS, reqId, updatedReq);
      addAuditLog(actor, 'DECLINE_JOIN_REQUEST', `Declined ${req.studentName} (${req.cicNo}) for wing ${req.wingId}`);
    };

    const addWingMember = async (wingId, studentId, actor = 'Convener') => {
      const nowIso = new Date().toISOString();
      setWings(prev => prev.map(w => {
        if (w.id === wingId) {
          const members = Array.isArray(w.memberIds) ? w.memberIds : [];
          if (members.includes(studentId)) return w;
          const upd = { ...w, memberIds: [...members, studentId], updatedAt: nowIso };
          saveDoc(COLLECTIONS.WINGS, wingId, upd);
          addAuditLog(actor, 'ADD_WING_MEMBER', `Added member ${studentId} to wing ${w.name}`);
          return upd;
        }
        return w;
      }));
    };

    const removeWingMember = async (wingId, studentId, actor = 'Convener') => {
      const nowIso = new Date().toISOString();
      setWings(prev => prev.map(w => {
        if (w.id === wingId) {
          const members = Array.isArray(w.memberIds) ? w.memberIds : [];
          const upd = { ...w, memberIds: members.filter(id => id !== studentId), updatedAt: nowIso };
          saveDoc(COLLECTIONS.WINGS, wingId, upd);
          addAuditLog(actor, 'REMOVE_WING_MEMBER', `Removed member ${studentId} from wing ${w.name}`);
          return upd;
        }
        return w;
      }));
    };

    // PRIVATE EXECUTIVE MEETING MINUTES (dedicated `executive_minutes` collection with safe fallback)
    const addExecutiveMinute = async (minuteData, actor = 'Official') => {
      const newMinute = {
        ...minuteData,
        id: minuteData.id || ('em_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
        type: 'meeting',
        isConfidential: true,
        isPrivateExecutiveMinute: true,
        createdBy: actor,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      setExecutiveMinutes(prev => [newMinute, ...prev]);
      const ok = await saveDoc(COLLECTIONS.EXECUTIVE_MINUTES, newMinute.id, newMinute);
      if (!ok) {
        // Fallback to wingPrograms (strictly hidden from Students/Leaders/Judges) if executive_minutes rule is not yet deployed
        setWingPrograms(prev => [newMinute, ...prev]);
        await saveDoc(COLLECTIONS.WING_PROGRAMS, newMinute.id, newMinute);
      }
      addAuditLog(actor, 'ADD_EXECUTIVE_MINUTE', `Recorded private meeting minutes: ${newMinute.title}`);
      return newMinute;
    };

    const updateExecutiveMinute = async (id, updates, actor = 'Official') => {
      let updatedDoc = null;
      setExecutiveMinutes(prev => prev.map(m => {
        if (m.id === id) {
          updatedDoc = { ...m, ...updates, updatedAt: new Date().toISOString() };
          return updatedDoc;
        }
        return m;
      }));
      const payload = updatedDoc || { ...updates, id, updatedAt: new Date().toISOString() };
      const ok = await saveDoc(COLLECTIONS.EXECUTIVE_MINUTES, id, payload);
      if (!ok) {
        setWingPrograms(prev => prev.map(p => (p.id === id ? { ...p, ...payload } : p)));
        await saveDoc(COLLECTIONS.WING_PROGRAMS, id, payload);
      }
      addAuditLog(actor, 'UPDATE_EXECUTIVE_MINUTE', `Updated private meeting minutes ${id}`);
    };

    const deleteExecutiveMinute = async (id, actor = 'Official') => {
      setExecutiveMinutes(prev => prev.filter(m => m.id !== id));
      setWingPrograms(prev => prev.filter(p => p.id !== id));
      const ok = await removeDoc(COLLECTIONS.EXECUTIVE_MINUTES, id);
      if (!ok) {
        await removeDoc(COLLECTIONS.WING_PROGRAMS, id);
      }
      addAuditLog(actor, 'DELETE_EXECUTIVE_MINUTE', `Deleted private meeting minutes ${id}`);
    };

    // SPORTS GROUPS & SQUADS CRUD
    const addSportsGroup = (groupData, actor = 'Sports Convener') => {
      const newGroup = {
        id: `sg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name: groupData.name || 'New Sports Squad',
        sport: groupData.sport || 'General Sports',
        category: groupData.category || 'Team Sport',
        leaderId: groupData.leaderId || null,
        leaderName: groupData.leaderName || '',
        leaderUsername: groupData.leaderUsername || `leader_${(groupData.sport || 'sports').toLowerCase().replace(/[^a-z0-9]/g, '')}`,
        color: groupData.color || '#047857',
        icon: groupData.icon || 'Trophy',
        memberIds: Array.isArray(groupData.memberIds) ? groupData.memberIds : [],
        createdAt: new Date().toISOString()
      };
      setSportsGroups(prev => [newGroup, ...prev]);
      saveDoc(COLLECTIONS.SPORTS_GROUPS, newGroup.id, newGroup);
      addAuditLog(actor, 'ADD_SPORTS_GROUP', `Created sports squad "${newGroup.name}" (${newGroup.sport})`);
      return newGroup;
    };

    const updateSportsGroup = (id, updates, actor = 'Sports Convener') => {
      setSportsGroups(prev => prev.map(sg => {
        if (sg.id === id) {
          const upd = { ...sg, ...updates, updatedAt: new Date().toISOString() };
          saveDoc(COLLECTIONS.SPORTS_GROUPS, id, upd);
          addAuditLog(actor, 'UPDATE_SPORTS_GROUP', `Updated sports squad "${upd.name}"`);
          return upd;
        }
        return sg;
      }));
    };

    const deleteSportsGroup = (id, actor = 'Sports Convener') => {
      const target = sportsGroups.find(sg => sg.id === id);
      setSportsGroups(prev => prev.filter(sg => sg.id !== id));
      removeDoc(COLLECTIONS.SPORTS_GROUPS, id);
      addAuditLog(actor, 'DELETE_SPORTS_GROUP', `Deleted sports squad "${target?.name || id}"`);
    };

    const addStudentToSportsGroup = (groupId, studentId, actor = 'Sports Convener') => {
      setSportsGroups(prev => prev.map(sg => {
        if (sg.id === groupId) {
          const curMembers = Array.isArray(sg.memberIds) ? sg.memberIds : [];
          if (curMembers.includes(studentId)) return sg;
          const upd = { ...sg, memberIds: [...curMembers, studentId], updatedAt: new Date().toISOString() };
          saveDoc(COLLECTIONS.SPORTS_GROUPS, groupId, upd);
          const st = students.find(s => s.id === studentId);
          addAuditLog(actor, 'ADD_STUDENT_SPORTS_GROUP', `Added student ${st?.name || studentId} to ${sg.name}`);
          return upd;
        }
        return sg;
      }));
    };

    const removeStudentFromSportsGroup = (groupId, studentId, actor = 'Sports Convener') => {
      setSportsGroups(prev => prev.map(sg => {
        if (sg.id === groupId) {
          const curMembers = Array.isArray(sg.memberIds) ? sg.memberIds : [];
          const upd = { ...sg, memberIds: curMembers.filter(mId => mId !== studentId), updatedAt: new Date().toISOString() };
          saveDoc(COLLECTIONS.SPORTS_GROUPS, groupId, upd);
          const st = students.find(s => s.id === studentId);
          addAuditLog(actor, 'REMOVE_STUDENT_SPORTS_GROUP', `Removed student ${st?.name || studentId} from ${sg.name}`);
          return upd;
        }
        return sg;
      }));
    };

    const assignSportsGroupLeader = (groupId, studentId, leaderTitle = '', actor = 'Sports Convener') => {
      const student = students.find(s => s.id === studentId);
      if (!student) return;
      setSportsGroups(prev => prev.map(sg => {
        if (sg.id === groupId) {
          const sportTag = (sg.sport || 'sports').toLowerCase().replace(/[^a-z0-9]/g, '');
          const upd = {
            ...sg,
            leaderId: student.id,
            leaderName: student.name,
            leaderUsername: `leader_${sportTag}`,
            updatedAt: new Date().toISOString()
          };
          saveDoc(COLLECTIONS.SPORTS_GROUPS, groupId, upd);
          addAuditLog(actor, 'ASSIGN_SPORTS_LEADER', `Assigned ${student.name} as Team Leader for ${sg.name}`);
          return upd;
        }
        return sg;
      }));
    };

    const assignSportsGroupManager = (groupId, studentId, managerTitle = 'Team Manager', actor = 'Sports Convener') => {
      const student = students.find(s => s.id === studentId);
      if (!student) return;
      setSportsGroups(prev => prev.map(sg => {
        if (sg.id === groupId) {
          const sportTag = (sg.sport || 'sports').toLowerCase().replace(/[^a-z0-9]/g, '');
          const upd = {
            ...sg,
            managerId: student.id,
            managerName: student.name,
            managerUsername: `manager_${sportTag}`,
            updatedAt: new Date().toISOString()
          };
          saveDoc(COLLECTIONS.SPORTS_GROUPS, groupId, upd);
          addAuditLog(actor, 'ASSIGN_SPORTS_MANAGER', `Assigned ${student.name} as Team Manager for ${sg.name}`);
          return upd;
        }
        return sg;
      }));
    };

    // SPORTS FIXTURES & MARKS RECORDING
    const addSportsFixture = (fixtureData, actor = 'Sports Convener', options = {}) => {
      const newFix = {
        id: `fix_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        title: fixtureData.title || 'Sports Event',
        sport: fixtureData.sport || 'Sports',
        group1Id: fixtureData.group1Id || '',
        group1Name: fixtureData.group1Name || 'Squad 1',
        group2Id: fixtureData.group2Id || '',
        group2Name: fixtureData.group2Name || 'Squad 2',
        date: fixtureData.date || new Date().toISOString().split('T')[0],
        time: fixtureData.time || '04:00 PM',
        venue: fixtureData.venue || 'College Ground',
        status: fixtureData.status || 'scheduled',
        score1: Number(fixtureData.score1) || 0,
        score2: Number(fixtureData.score2) || 0,
        winnerGroupId: fixtureData.winnerGroupId || null,
        pointsAwarded: fixtureData.pointsAwarded || {},
        studentMarks: fixtureData.studentMarks || {},
        teamPoints: fixtureData.teamPoints || {},
        createdAt: new Date().toISOString()
      };
      setSportsFixtures(prev => [newFix, ...prev]);
      saveDoc(COLLECTIONS.SPORTS_FIXTURES, newFix.id, newFix);
      addAuditLog(actor, 'ADD_SPORTS_FIXTURE', `Scheduled match: ${newFix.title} (${newFix.group1Name} vs ${newFix.group2Name})`);

      // Dispatch sports announcement only when explicitly requested
      if (options?.notifyAll === true) {
        try {
          sendNotification(
            'all',
            `⚽ [Sports Wing] New Fixture: ${newFix.title}`,
            `${newFix.group1Name} vs ${newFix.group2Name} in ${newFix.sport} scheduled on ${newFix.date} at ${newFix.time} (${newFix.venue}). All students are invited to cheer!`,
            'broadcast',
            { linkTab: 'sports', audience: 'all', isGeneral: true }
          );
        } catch (e) {
          console.warn('Sports fixture notification dispatch skipped:', e);
        }
      }

      return newFix;
    };

    const bulkAddSportsFixtures = (fixturesArray, actor = 'Sports Convener', options = {}) => {
      if (!Array.isArray(fixturesArray) || fixturesArray.length === 0) return [];
      const newItems = fixturesArray.map((fixtureData, idx) => ({
        id: `fix_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 6)}`,
        title: fixtureData.title || 'Sports Event',
        sport: fixtureData.sport || 'Sports',
        group1Id: fixtureData.group1Id || '',
        group1Name: fixtureData.group1Name || 'Squad 1',
        group2Id: fixtureData.group2Id || '',
        group2Name: fixtureData.group2Name || 'Squad 2',
        date: fixtureData.date || new Date().toISOString().split('T')[0],
        time: fixtureData.time || '04:00 PM',
        venue: fixtureData.venue || 'College Ground',
        status: fixtureData.status || 'scheduled',
        score1: Number(fixtureData.score1) || 0,
        score2: Number(fixtureData.score2) || 0,
        winnerGroupId: fixtureData.winnerGroupId || null,
        pointsAwarded: fixtureData.pointsAwarded || {},
        studentMarks: fixtureData.studentMarks || {},
        teamPoints: fixtureData.teamPoints || {},
        createdAt: new Date().toISOString()
      }));

      setSportsFixtures(prev => [...newItems, ...prev]);
      batchSaveDocs(COLLECTIONS.SPORTS_FIXTURES, newItems);
      addAuditLog(actor, 'BULK_ADD_SPORTS_FIXTURES', `Installed/created ${newItems.length} sports events in bulk`);

      if (options?.notifyAll === true) {
        try {
          sendNotification(
            'all',
            `⚽ [Sports Wing] ${newItems.length} Sports Events Installed`,
            `New sports events & tournament fixtures have been added to the College Sports calendar!`,
            'broadcast',
            { linkTab: 'sports', audience: 'all', isGeneral: true }
          );
        } catch (_) { }
      }

      return newItems;
    };

    const updateSportsFixture = (id, updates, actor = 'Sports Convener') => {
      setSportsFixtures(prev => prev.map(f => {
        if (f.id === id) {
          const upd = { ...f, ...updates, updatedAt: new Date().toISOString() };
          saveDoc(COLLECTIONS.SPORTS_FIXTURES, id, upd);
          addAuditLog(actor, 'UPDATE_SPORTS_FIXTURE', `Updated match: ${upd.title}`);
          return upd;
        }
        return f;
      }));
    };

    const deleteSportsFixture = (id, actor = 'Sports Convener') => {
      const target = sportsFixtures.find(f => f.id === id);
      setSportsFixtures(prev => prev.filter(f => f.id !== id));
      removeDoc(COLLECTIONS.SPORTS_FIXTURES, id);
      addAuditLog(actor, 'DELETE_SPORTS_FIXTURE', `Deleted match: ${target?.title || id}`);
    };

    const recordSportsMarks = (fixtureId, { score1, score2, winnerGroupId, pointsAwarded, studentMarks, teamPoints, status = 'completed', isResultPublished }, actor = 'Sports Convener') => {
      setSportsFixtures(prev => prev.map(f => {
        if (f.id === fixtureId) {
          const shouldPublish = isResultPublished !== undefined ? Boolean(isResultPublished) : Boolean(f.isResultPublished);
          const upd = {
            ...f,
            score1: Number(score1) || 0,
            score2: Number(score2) || 0,
            winnerGroupId: winnerGroupId || null,
            pointsAwarded: pointsAwarded || f.pointsAwarded || {},
            studentMarks: studentMarks || f.studentMarks || {},
            teamPoints: teamPoints || f.teamPoints || {},
            status,
            isResultPublished: shouldPublish,
            publishedAt: shouldPublish ? (f.publishedAt || new Date().toISOString()) : null,
            updatedAt: new Date().toISOString()
          };
          saveDoc(COLLECTIONS.SPORTS_FIXTURES, fixtureId, upd);
          addAuditLog(actor, 'RECORD_SPORTS_MARKS', `Recorded score & points for ${upd.title} (${upd.score1} - ${upd.score2}) [Published: ${shouldPublish}]`);

          // Only dispatch broadcast notification if explicitly confirmed!
          if (shouldPublish && options?.notifyAll === true) {
            try {
              sendNotification(
                'all',
                `🏆 [Sports Result Published] ${upd.title}`,
                `Official match results declared for ${upd.title}! ${upd.group1Name} (${upd.score1}) - ${upd.group2Name} (${upd.score2}). Check the sports standings!`,
                'result',
                { linkTab: 'sports', fixtureId: upd.id }
              );
            } catch (e) {
              console.warn('Sports result notification dispatch skipped:', e);
            }
          }

          return upd;
        }
        return f;
      }));
    };

    const togglePublishSportsFixture = (fixtureId, actor = 'Sports Convener', options = {}) => {
      setSportsFixtures(prev => prev.map(f => {
        if (f.id === fixtureId) {
          const nextPublished = !f.isResultPublished;
          const upd = {
            ...f,
            isResultPublished: nextPublished,
            publishedAt: nextPublished ? new Date().toISOString() : null,
            updatedAt: new Date().toISOString()
          };
          saveDoc(COLLECTIONS.SPORTS_FIXTURES, fixtureId, upd);
          addAuditLog(actor, nextPublished ? 'PUBLISH_SPORTS_RESULT' : 'UNPUBLISH_SPORTS_RESULT', `${nextPublished ? 'Published' : 'Unpublished'} match results for "${upd.title}"`);

          if (nextPublished && options?.notifyAll === true) {
            try {
              sendNotification(
                'all',
                `🏆 [Sports Result Published] ${upd.title}`,
                `Official match results declared for ${upd.title}! ${upd.group1Name} (${upd.score1}) - ${upd.group2Name} (${upd.score2}). Check the updated sports leaderboard!`,
                'result',
                { linkTab: 'sports', fixtureId: upd.id }
              );
            } catch (e) {
              console.warn('Sports result notification dispatch skipped:', e);
            }
          }

          return upd;
        }
        return f;
      }));
    };

    // BANNER SLIDES FOR HOME SCREEN CAROUSEL
    const addBanner = (slideData, actor = 'admin') => {
      const newBanner = {
        id: `banner_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        badge: slideData.badge || '📌 Program',
        tag: slideData.tag || 'Union Program',
        title: slideData.title,
        subtitle: slideData.subtitle || '',
        imageUrl: slideData.imageUrl || '',
        bgGradient: slideData.bgGradient || 'from-[#0F2A4A] via-[#1E3A5F] to-[#0E7C86]',
        wingId: slideData.wingId || 'fine_arts',
        actionText: slideData.actionText || 'View Details',
        actionTab: slideData.actionTab || 'wings',
        linkUrl: slideData.linkUrl || '',
        isPinned: Boolean(slideData.isPinned),
        createdBy: actor,
        createdAt: new Date().toISOString()
      };
      setBanners(prev => [newBanner, ...prev]);
      saveDoc(COLLECTIONS.BANNERS, newBanner.id, newBanner);
      addAuditLog(actor, 'ADD_BANNER_SLIDE', `Added Home banner slide "${newBanner.title}"`);
      return newBanner;
    };

    const updateBanner = (id, updates, actor = 'admin') => {
      setBanners(prev => prev.map(b => {
        if (b.id === id) {
          const upd = { ...b, ...updates, updatedAt: new Date().toISOString() };
          saveDoc(COLLECTIONS.BANNERS, id, upd);
          addAuditLog(actor, 'UPDATE_BANNER_SLIDE', `Updated Home banner "${upd.title}"`);
          return upd;
        }
        return b;
      }));
    };

    const deleteBanner = (id, actor = 'admin') => {
      setBanners(prev => prev.filter(b => b.id !== id));
      removeDoc(COLLECTIONS.BANNERS, id);
      addAuditLog(actor, 'DELETE_BANNER_SLIDE', `Deleted Home banner slide ID ${id}`);
    };

    // PASSWORD CHANGES
    const updateAdminPassword = async (username, newPassword, actor = 'admin') => {
      const newHash = await hashPassword(newPassword);
      setSettings(prev => {
        const hashes = prev.adminPasswordHashes || {};
        hashes[username] = newHash;
        const next = { ...prev, adminPasswordHashes: hashes };
        saveDoc(COLLECTIONS.SETTINGS, 'general', next);
        return next;
      });
      addAuditLog(actor, 'CHANGE_ADMIN_PASSWORD', `Changed password for administrator ${username}`);
    };

    const updateStudentPassword = async (studentId, newPassword, actor = 'student') => {
      const newHash = await hashPassword(newPassword);
      setStudents(prev => prev.map(s => {
        if (s.id === studentId || s.cicNo === studentId) {
          const upd = { ...s, passwordHash: newHash, initialPassword: newPassword };
          saveDoc(COLLECTIONS.STUDENTS, s.id, upd);
          addAuditLog(actor, 'CHANGE_STUDENT_PASSWORD', `Updated password for student ${s.name} (${s.cicNo})`);
          return upd;
        }
        return s;
      }));
    };

    // =========================================================================
    // UNION FUND, ACCOUNT BOOK & STUDENT SUBSCRIPTION ENGINE
    // =========================================================================
    const addAccountBookTransaction = async (txnData, actor = 'Treasurer') => {
      const newTxn = {
        id: `ab_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        date: txnData.date || new Date().toISOString().split('T')[0],
        subcommittee: txnData.subcommittee || 'General',
        purpose: txnData.purpose || 'Union Expenditure',
        type: txnData.type || 'INCOME',
        incomeAmount: Number(txnData.incomeAmount || 0),
        expenseAmount: Number(txnData.expenseAmount || 0),
        paymentMethod: txnData.paymentMethod || 'Cash',
        referenceNo: txnData.referenceNo || `REF-${Date.now().toString().slice(-4)}`,
        remarks: txnData.remarks || '',
        recordedBy: txnData.recordedBy || actor,
        timestamp: txnData.timestamp || Date.now(),
        createdAt: new Date().toISOString()
      };
      setAccountBook(prev => [newTxn, ...prev]);
      await saveDoc(COLLECTIONS.ACCOUNT_BOOK, newTxn.id, newTxn);
      addAuditLog(actor, 'ADD_ACCOUNT_BOOK_ENTRY', `Recorded ${newTxn.type} of ₹${newTxn.incomeAmount || newTxn.expenseAmount} for "${newTxn.purpose}" [${newTxn.subcommittee}]`);
      return newTxn;
    };

    const updateAccountBookTransaction = async (id, updates, actor = 'Treasurer') => {
      let updatedTxn = null;
      setAccountBook(prev => prev.map(t => {
        if (t.id === id) {
          updatedTxn = {
            ...t,
            ...updates,
            incomeAmount: updates.incomeAmount !== undefined ? Number(updates.incomeAmount) : t.incomeAmount,
            expenseAmount: updates.expenseAmount !== undefined ? Number(updates.expenseAmount) : t.expenseAmount,
            updatedAt: new Date().toISOString()
          };
          saveDoc(COLLECTIONS.ACCOUNT_BOOK, id, updatedTxn);
          addAuditLog(actor, 'UPDATE_ACCOUNT_BOOK_ENTRY', `Updated transaction #${id}: ${updatedTxn.purpose}`);
          return updatedTxn;
        }
        return t;
      }));
      return updatedTxn;
    };

    const deleteAccountBookTransaction = async (id, actor = 'Treasurer') => {
      const target = accountBook.find(t => t.id === id);
      setAccountBook(prev => prev.filter(t => t.id !== id));
      await removeDoc(COLLECTIONS.ACCOUNT_BOOK, id);
      addAuditLog(actor, 'DELETE_ACCOUNT_BOOK_ENTRY', `Deleted transaction #${id} (${target?.purpose || 'Entry'})`);
    };

    const recordStudentSubscription = async ({ studentId, cicNo, studentName, studentClass, amount, months, paymentMethod = 'Cash', remarks = '', treasurerName = 'Treasurer' }, actor = 'Treasurer') => {
      const numAmount = Number(amount || 1000);
      const receiptNo = `MUSF-REC-${Date.now().toString().slice(-4)}`;
      const monthsList = Array.isArray(months) ? months : [months || 'Current Month'];
      const monthsStr = monthsList.join(', ');

      const newReceipt = {
        id: `rec_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        receiptNo,
        studentId: studentId || '',
        studentCic: cicNo || '',
        studentName: studentName || 'Student',
        studentClass: studentClass || 'Wafy College',
        amount: numAmount,
        months: monthsList,
        month: monthsStr,
        date: new Date().toISOString().split('T')[0],
        paymentMethod,
        issuedBy: treasurerName,
        unlocked: true,
        remarks: remarks || `Subscription payment for ${monthsStr}`,
        timestamp: Date.now(),
        createdAt: new Date().toISOString()
      };

      // 1. Save Receipt to subscriptions collection
      setSubscriptions(prev => [newReceipt, ...prev]);
      await saveDoc(COLLECTIONS.SUBSCRIPTIONS, newReceipt.id, newReceipt);

      // 2. Automatically save corresponding INCOME transaction in Account Book!
      const autoTxn = {
        id: `ab_sub_${newReceipt.id}`,
        date: newReceipt.date,
        subcommittee: 'Student Subscription',
        purpose: `Monthly Subscription - ${studentName} (${cicNo}) - [${monthsStr}]`,
        type: 'INCOME',
        incomeAmount: numAmount,
        expenseAmount: 0,
        paymentMethod,
        referenceNo: receiptNo,
        remarks: `Auto-credited via Receipt #${receiptNo} issued by ${treasurerName}`,
        recordedBy: treasurerName,
        receiptId: newReceipt.id,
        studentId,
        timestamp: Date.now(),
        createdAt: new Date().toISOString()
      };

      setAccountBook(prev => [autoTxn, ...prev]);
      await saveDoc(COLLECTIONS.ACCOUNT_BOOK, autoTxn.id, autoTxn);

      addAuditLog(actor, 'RECORD_STUDENT_SUBSCRIPTION', `Recorded ₹${numAmount} subscription payment for ${studentName} (${cicNo}) - Receipt #${receiptNo} unlocked`);

      // 3. Dispatch in-app notification to student
      try {
        sendNotification(
          studentId,
          `🧾 Subscription Receipt Issued: #${receiptNo}`,
          `Assalamu Alaikum ${studentName}, your subscription payment of ₹${numAmount} for ${monthsStr} has been recorded by the Union Treasurer. Your official receipt is unlocked on your dashboard.`,
          'notification',
          { receiptId: newReceipt.id, linkTab: 'subscription' }
        );
      } catch (notifErr) {
        console.warn('Subscription notification dispatch notice:', notifErr);
      }

      return newReceipt;
    };

    const updateStudentSubscription = async (receiptId, updates, actor = 'Treasurer') => {
      const numAmount = updates.amount != null ? Number(updates.amount) : undefined;
      const updatedReceipts = subscriptions.map(r => {
        if (r.id === receiptId) {
          const upd = { ...r, ...updates, ...(numAmount != null ? { amount: numAmount } : {}) };
          saveDoc(COLLECTIONS.SUBSCRIPTIONS, receiptId, upd);
          return upd;
        }
        return r;
      });
      setSubscriptions(updatedReceipts);

      // Sync with corresponding Account Book transaction
      const autoTxnId = `ab_sub_${receiptId}`;
      const targetTxn = accountBook.find(t => t.id === autoTxnId || t.receiptId === receiptId);
      if (targetTxn) {
        const updatedTxn = {
          ...targetTxn,
          ...(updates.date ? { date: updates.date } : {}),
          ...(updates.paymentMethod ? { paymentMethod: updates.paymentMethod } : {}),
          ...(numAmount != null ? { incomeAmount: numAmount } : {}),
          ...(updates.remarks ? { remarks: updates.remarks } : {})
        };
        setAccountBook(prev => prev.map(t => (t.id === targetTxn.id ? updatedTxn : t)));
        saveDoc(COLLECTIONS.ACCOUNT_BOOK, targetTxn.id, updatedTxn);
      }

      addAuditLog(actor, 'UPDATE_STUDENT_SUBSCRIPTION', `Updated subscription receipt #${updates.receiptNo || receiptId}`);
    };

    const deleteSubscriptionReceipt = async (receiptId, actor = 'Treasurer') => {
      const target = subscriptions.find(r => r.id === receiptId);
      setSubscriptions(prev => prev.filter(r => r.id !== receiptId));
      await removeDoc(COLLECTIONS.SUBSCRIPTIONS, receiptId);

      const autoTxnId = `ab_sub_${receiptId}`;
      setAccountBook(prev => prev.filter(t => t.id !== autoTxnId && t.receiptId !== receiptId));
      await removeDoc(COLLECTIONS.ACCOUNT_BOOK, autoTxnId);

      addAuditLog(actor, 'DELETE_SUBSCRIPTION_RECEIPT', `Revoked receipt #${target?.receiptNo || receiptId}`);
    };

    const designateTreasurer = async (officialIdOrStudentId, actor = 'admin') => {
      const updatedOfficials = unionOfficials.map(o => {
        if (o.id === officialIdOrStudentId || o.studentId === officialIdOrStudentId) {
          const upd = { ...o, designation: 'Treasurer', positionId: 'treasurer', role: 'executive', category: 'executive' };
          saveDoc(COLLECTIONS.UNION_OFFICIALS, o.id, upd);
          return upd;
        } else if (o.designation?.toLowerCase() === 'treasurer') {
          const upd = { ...o, designation: 'Executive Member', positionId: 'executive_member' };
          saveDoc(COLLECTIONS.UNION_OFFICIALS, o.id, upd);
          return upd;
        }
        return o;
      });
      setUnionOfficials(updatedOfficials);
      addAuditLog(actor, 'DESIGNATE_TREASURER', `Designated official ${officialIdOrStudentId} as Central Union Treasurer`);
    };

    // =========================================================================
    // RECORD-KEEPING PAYMENTS, DUES & FEES ENGINE (R-0001 sequential receipts)
    // =========================================================================
    const recordPayment = async ({
      studentId,
      studentName = 'Student',
      cicNo = '',
      className = '',
      feeId = '',
      dueId = '',
      purpose = 'Union fee',
      amount,
      wingId = '',
      programId = '',
      summitId = '',
      mode = 'cash',
      reference = '',
      date = '',
      actor = 'Treasurer'
    }) => {
      const numAmount = Number(amount) || 0;
      if (!studentId) throw new Error('Student is required to record a payment.');
      if (numAmount <= 0) throw new Error('Payment amount must be greater than zero.');

      const nextSeq = getNextReceiptSequence(payments, settings?.receiptCounter || 0);
      const receiptNo = formatReceiptNumber(nextSeq);
      const nowIso = new Date().toISOString();
      const payDate = date || nowIso.split('T')[0];

      const paymentDoc = {
        id: `pay_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        receiptNo,
        studentId,
        studentName,
        cicNo: cicNo || '',
        className: className || '',
        feeId: feeId || '',
        dueId: dueId || '',
        purpose,
        amount: numAmount,
        wingId: wingId || '',
        programId: programId || '',
        summitId: summitId || '',
        mode,
        reference: reference || '',
        date: payDate,
        collectedBy: actor,
        status: 'paid',
        voidReason: '',
        voidedBy: '',
        createdAt: nowIso
      };

      setPayments(prev => [paymentDoc, ...prev]);
      await saveDoc(COLLECTIONS.PAYMENTS, paymentDoc.id, paymentDoc);

      // Update receiptCounter monotonically in settings
      setSettings(prev => {
        const next = { ...prev, receiptCounter: Math.max(Number(prev?.receiptCounter) || 0, nextSeq) };
        saveDoc(COLLECTIONS.SETTINGS, 'general', next);
        return next;
      });

      // Settle matching due if present
      const matchedDue = dueId
        ? dues.find(d => d.id === dueId)
        : feeId
          ? dues.find(d => d.feeId === feeId && d.studentId === studentId && d.status === 'pending')
          : null;

      if (matchedDue) {
        const paidDue = {
          ...matchedDue,
          status: 'paid',
          paymentId: paymentDoc.id,
          receiptNo,
          paidAt: nowIso
        };
        setDues(prev => prev.map(d => (d.id === matchedDue.id ? paidDue : d)));
        await saveDoc(COLLECTIONS.DUES, matchedDue.id, paidDue);
      }

      addAuditLog(actor, 'RECORD_PAYMENT', `Recorded ${mode.toUpperCase()} payment ₹${numAmount} (${receiptNo}) from ${studentName} (${cicNo}) for ${purpose}`);

      try {
        sendNotification(
          studentId,
          `Payment Receipt ${receiptNo}`,
          `Received ₹${numAmount.toLocaleString('en-IN')} (${mode}) for ${purpose} on ${payDate}.`,
          'notification',
          { paymentId: paymentDoc.id, receiptNo, linkTab: 'payments' }
        );
      } catch (_) {}

      return paymentDoc;
    };

    const bulkRecordPaymentsByClass = async ({
      studentIds = [],
      feeId = '',
      purpose = 'Union fee',
      amount = 0,
      wingId = '',
      mode = 'cash',
      date = '',
      actor = 'Treasurer'
    }) => {
      const results = [];
      let seq = getNextReceiptSequence(payments, settings?.receiptCounter || 0);
      const nowIso = new Date().toISOString();
      const payDate = date || nowIso.split('T')[0];
      const numAmount = Number(amount) || 0;

      for (const sId of studentIds) {
        const st = students.find(s => s.id === sId);
        if (!st) continue;
        const receiptNo = formatReceiptNumber(seq++);
        const matchedDue = feeId
          ? dues.find(d => d.feeId === feeId && d.studentId === sId && d.status === 'pending')
          : null;

        const docObj = {
          id: `pay_${Date.now()}_${seq}_${Math.random().toString(36).substring(2, 5)}`,
          receiptNo,
          studentId: st.id,
          studentName: st.name,
          cicNo: st.cicNo || '',
          className: classesMap[st.classId]?.name || '',
          feeId: feeId || '',
          dueId: matchedDue?.id || '',
          purpose,
          amount: numAmount,
          wingId: wingId || '',
          programId: '',
          summitId: '',
          mode,
          reference: '',
          date: payDate,
          collectedBy: actor,
          status: 'paid',
          voidReason: '',
          voidedBy: '',
          createdAt: nowIso
        };
        results.push(docObj);
        await saveDoc(COLLECTIONS.PAYMENTS, docObj.id, docObj);

        if (matchedDue) {
          const paidDue = { ...matchedDue, status: 'paid', paymentId: docObj.id, receiptNo, paidAt: nowIso };
          setDues(prev => prev.map(d => (d.id === matchedDue.id ? paidDue : d)));
          await saveDoc(COLLECTIONS.DUES, matchedDue.id, paidDue);
        }
      }

      if (results.length > 0) {
        setPayments(prev => [...results.reverse(), ...prev]);
        setSettings(prev => {
          const next = { ...prev, receiptCounter: seq - 1 };
          saveDoc(COLLECTIONS.SETTINGS, 'general', next);
          return next;
        });
        addAuditLog(actor, 'BULK_RECORD_PAYMENTS', `Recorded ${results.length} payments for "${purpose}" (₹${numAmount} each)`);
      }

      return results;
    };

    const voidPayment = async (paymentId, reason, actor = 'Admin', { replacementData = null } = {}) => {
      if (!reason || !String(reason).trim()) {
        throw new Error('A reason is required to void a payment record.');
      }
      const target = payments.find(p => p.id === paymentId);
      if (!target) throw new Error('Payment record not found.');
      if (target.status === 'void') throw new Error('Payment is already void.');

      const nowIso = new Date().toISOString();
      const voided = {
        ...target,
        status: 'void',
        voidReason: String(reason).trim(),
        voidedBy: actor,
        voidedAt: nowIso
      };

      setPayments(prev => prev.map(p => (p.id === paymentId ? voided : p)));
      await saveDoc(COLLECTIONS.PAYMENTS, paymentId, voided);

      if (target.dueId) {
        const linkedDue = dues.find(d => d.id === target.dueId);
        if (linkedDue && !replacementData) {
          const restoredDue = { ...linkedDue, status: 'pending', paymentId: '', receiptNo: '' };
          setDues(prev => prev.map(d => (d.id === linkedDue.id ? restoredDue : d)));
          await saveDoc(COLLECTIONS.DUES, linkedDue.id, restoredDue);
        }
      }

      addAuditLog(actor, 'VOID_PAYMENT', `Voided payment ${target.receiptNo} (₹${target.amount}) for ${target.studentName}: ${reason}`);

      let replacement = null;
      if (replacementData) {
        replacement = await recordPayment({
          ...replacementData,
          studentId: replacementData.studentId || target.studentId,
          studentName: replacementData.studentName || target.studentName,
          cicNo: replacementData.cicNo || target.cicNo,
          dueId: replacementData.dueId || target.dueId,
          feeId: replacementData.feeId || target.feeId,
          actor
        });
      }

      return { voided, replacement };
    };

    const createFee = async (feeData, targetStudentIds = [], actor = 'Admin') => {
      const nowIso = new Date().toISOString();
      const feeObj = {
        id: `fee_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name: feeData.name?.trim() || 'Union Fee',
        amount: Number(feeData.amount) || 0,
        scope: feeData.scope || 'union', // 'union' | 'wing' | 'program' | 'summit' | 'class'
        wingId: feeData.wingId || '',
        programId: feeData.programId || '',
        summitId: feeData.summitId || '',
        classId: feeData.classId || '',
        dueDate: feeData.dueDate || '',
        active: feeData.active !== false,
        createdBy: actor,
        createdAt: nowIso
      };
      setFees(prev => [feeObj, ...prev]);
      await saveDoc(COLLECTIONS.FEES, feeObj.id, feeObj);
      addAuditLog(actor, 'CREATE_FEE', `Created fee "${feeObj.name}" (₹${feeObj.amount}, scope: ${feeObj.scope})`);

      if (Array.isArray(targetStudentIds) && targetStudentIds.length > 0) {
        await assignFeeDues(feeObj, targetStudentIds, actor);
      }
      return feeObj;
    };

    const updateFee = async (feeId, updates, actor = 'Admin') => {
      const target = fees.find(f => f.id === feeId);
      if (!target) return;
      const upd = { ...target, ...updates, updatedAt: new Date().toISOString() };
      setFees(prev => prev.map(f => (f.id === feeId ? upd : f)));
      await saveDoc(COLLECTIONS.FEES, feeId, upd);
      addAuditLog(actor, 'UPDATE_FEE', `Updated fee "${upd.name}"`);
    };

    const assignFeeDues = async (feeObj, targetStudentIds = [], actor = 'Admin') => {
      const nowIso = new Date().toISOString();
      const created = [];
      for (const sId of targetStudentIds) {
        const already = dues.some(d => d.feeId === feeObj.id && d.studentId === sId && d.status !== 'cancelled');
        if (already) continue;
        const st = students.find(s => s.id === sId);
        if (!st) continue;
        const dueDoc = {
          id: `due_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          feeId: feeObj.id,
          feeName: feeObj.name,
          studentId: st.id,
          studentName: st.name,
          cicNo: st.cicNo || '',
          classId: st.classId || '',
          wingId: feeObj.wingId || '',
          programId: feeObj.programId || '',
          amount: Number(feeObj.amount) || 0,
          status: 'pending',
          dueDate: feeObj.dueDate || '',
          createdBy: actor,
          createdAt: nowIso
        };
        created.push(dueDoc);
        await saveDoc(COLLECTIONS.DUES, dueDoc.id, dueDoc);
      }
      if (created.length > 0) {
        setDues(prev => [...created, ...prev]);
        addAuditLog(actor, 'ASSIGN_FEE_DUES', `Assigned "${feeObj.name}" dues to ${created.length} students`);
      }
      return created;
    };

    const sendDueReminder = (due, actor = 'Treasurer') => {
      if (!due?.studentId) return;
      sendNotification(
        due.studentId,
        `Fee Due Reminder: ${due.feeName || 'Union Fee'}`,
        `A fee of ₹${Number(due.amount || 0).toLocaleString('en-IN')} for ${due.feeName || 'Union Fee'}${due.dueDate ? ` (due ${due.dueDate})` : ''} is pending. Kindly remit to the authorized collector.`,
        'notification',
        { dueId: due.id, linkTab: 'payments' }
      );
      addAuditLog(actor, 'SEND_DUE_REMINDER', `Sent fee due reminder to ${due.studentName} (₹${due.amount})`);
    };

    const updatePermissionsMatrix = (nextMatrix, actor = 'admin') => {
      updateSettings({ permissionsMatrix: nextMatrix }, actor);
    };

    const updatePositions = (nextPositions, actor = 'admin') => {
      updateSettings({ positions: nextPositions }, actor);
    };

    const loadMorePayments = () => setPaymentLimit(prev => prev + 20);
    const loadMoreAuditLogs = () => setAuditLimit(prev => prev + 50);

    // Compact summary document updated incrementally on marks, attendance, wing programs, or activity requests
    const refreshInsightsSummaryDoc = (overrides = {}) => {
      try {
        const reqPool = overrides.activityRequests || activityRequests;
        const progPool = overrides.wingPrograms || wingPrograms;
        const stuPool = overrides.students || students;
        const todayStr = new Date().toISOString().slice(0, 10);

        const approvedPts = (reqPool || [])
          .filter((r) => r && r.status === 'approved')
          .reduce((sum, r) => sum + (Number(r.points) || 0), 0);
        const studentPtsSum = (stuPool || []).reduce(
          (sum, s) => sum + (Number(s?.activityPoints) || 0),
          0
        );
        const totalWingConducted = (progPool || []).filter(
          (wp) =>
            wp &&
            wp.status !== 'cancelled' &&
            wp.type !== 'meeting' &&
            (wp.status === 'completed' || (wp.date && wp.date < todayStr && wp.status !== 'upcoming'))
        ).length;

        const nextSummary = {
          id: 'overview',
          totalActivityPointsGiven:
            overrides.totalActivityPointsGiven !== undefined
              ? overrides.totalActivityPointsGiven
              : Math.max(approvedPts, studentPtsSum),
          approvedRequestsCount: (reqPool || []).filter((r) => r?.status === 'approved').length,
          pendingRequestsCount: (reqPool || []).filter((r) => r?.status === 'pending').length,
          totalWingProgramsConducted: totalWingConducted,
          updatedAt: new Date().toISOString()
        };
        setInsightsSummary(nextSummary);
        saveDoc(COLLECTIONS.INSIGHTS_SUMMARIES, 'overview', nextSummary);
        return nextSummary;
      } catch {
        return null;
      }
    };

    // CO-CURRICULAR & OTHER STUDENT ACTIVITY REQUESTS
    const submitActivityRequest = async (reqData, actor = 'Student') => {
      const targetStudent =
        (students || []).find(
          (s) =>
            s.id === (reqData.studentId || activeUser?.studentId || activeUser?.id) ||
            (reqData.studentCicNo && s.cicNo === reqData.studentCicNo)
        ) || null;
      const sId = reqData.studentId || targetStudent?.id || activeUser?.studentId || activeUser?.id || '';
      const clObj = targetStudent?.classId ? classesMap?.[targetStudent.classId] : null;
      const nowIso = new Date().toISOString();
      const newReq = {
        id: `act_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        studentId: sId,
        studentName: reqData.studentName || targetStudent?.name || activeUser?.name || 'Student',
        studentCicNo: reqData.studentCicNo || targetStudent?.cicNo || activeUser?.cicNo || '',
        classId: reqData.classId || targetStudent?.classId || '',
        className: reqData.className || clObj?.name || targetStudent?.className || '',
        teamId: reqData.teamId || targetStudent?.teamId || '',
        title: String(reqData.title || '').trim(),
        category: reqData.category || 'Academic',
        level: reqData.level || 'College',
        date: reqData.date || nowIso.slice(0, 10),
        details: String(reqData.details || '').trim(),
        proofUrl: String(reqData.proofUrl || '').trim(),
        status: 'pending',
        points: 0,
        verifierNote: '',
        rejectionReason: '',
        verifiedByUid: null,
        verifiedByName: null,
        verifiedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso
      };
      const nextList = [newReq, ...activityRequests];
      setActivityRequests(nextList);
      await saveDoc(COLLECTIONS.ACTIVITY_REQUESTS, newReq.id, newReq);
      refreshInsightsSummaryDoc({ activityRequests: nextList });
      addAuditLog(actor, 'SUBMIT_ACTIVITY_REQUEST', `Submitted activity "${newReq.title}" (${newReq.level})`);
      return newReq;
    };

    const updatePendingActivityRequest = async (reqId, updates, actor = 'Student') => {
      const target = (activityRequests || []).find((r) => r.id === reqId);
      if (!target || target.status !== 'pending') return null;
      const nowIso = new Date().toISOString();
      const updated = {
        ...target,
        title: updates.title !== undefined ? String(updates.title).trim() : target.title,
        category: updates.category ?? target.category,
        level: updates.level ?? target.level,
        date: updates.date ?? target.date,
        details: updates.details !== undefined ? String(updates.details).trim() : target.details,
        proofUrl: updates.proofUrl !== undefined ? String(updates.proofUrl).trim() : target.proofUrl,
        status: 'pending',
        points: 0,
        updatedAt: nowIso
      };
      setActivityRequests((prev) => prev.map((r) => (r.id === reqId ? updated : r)));
      await saveDoc(COLLECTIONS.ACTIVITY_REQUESTS, reqId, updated);
      addAuditLog(actor, 'UPDATE_ACTIVITY_REQUEST', `Updated pending activity "${updated.title}"`);
      return updated;
    };

    const deletePendingActivityRequest = async (reqId, actor = 'Student') => {
      const target = (activityRequests || []).find((r) => r.id === reqId);
      if (!target || target.status !== 'pending') return false;
      const nextList = activityRequests.filter((r) => r.id !== reqId);
      setActivityRequests(nextList);
      await removeDoc(COLLECTIONS.ACTIVITY_REQUESTS, reqId);
      refreshInsightsSummaryDoc({ activityRequests: nextList });
      addAuditLog(actor, 'DELETE_ACTIVITY_REQUEST', `Deleted pending activity "${target.title}"`);
      return true;
    };

    const deleteActivityRequest = async (reqId, actor = 'Union director') => {
      const target = (activityRequests || []).find((r) => r.id === reqId);
      if (!target) return false;
      const nowIso = new Date().toISOString();
      const nextList = activityRequests.filter((r) => r.id !== reqId);
      setActivityRequests(nextList);

      let nextStudents = students;
      if (target.status === 'approved' && target.studentId && Number(target.points) > 0) {
        const stObj = (students || []).find((s) => s.id === target.studentId);
        if (stObj) {
          const nextStudentPts = Math.max(0, (Number(stObj.activityPoints) || 0) - Number(target.points));
          const updatedStu = {
            ...stObj,
            activityPoints: nextStudentPts,
            updatedAt: nowIso
          };
          nextStudents = students.map((s) => (s.id === stObj.id ? updatedStu : s));
          setStudents(nextStudents);
          await saveDoc(COLLECTIONS.STUDENTS, stObj.id, {
            activityPoints: nextStudentPts,
            updatedAt: nowIso
          });
        }
      }

      await removeDoc(COLLECTIONS.ACTIVITY_REQUESTS, reqId);
      refreshInsightsSummaryDoc({ activityRequests: nextList, students: nextStudents });
      addAuditLog(
        actor,
        'DELETE_ACTIVITY_REQUEST',
        `Deleted ${target.status || 'activity'} request "${target.title}"${target.status === 'approved' && target.points ? ` (reversed -${target.points} pts)` : ''}`
      );
      return true;
    };

    const reviewActivityRequest = async (reqId, { decision, points = 0, note = '', reason = '' }, reviewer = {}) => {
      const target = (activityRequests || []).find((r) => r.id === reqId);
      if (!target) throw new Error('Activity request not found.');
      const cleanDecision = decision === 'approved' ? 'approved' : 'rejected';
      const cleanNote = String(note || '').trim();
      const cleanReason = String(reason || '').trim();
      if (cleanDecision === 'rejected' && !cleanReason) {
        throw new Error('Please enter a reason before rejecting this request.');
      }
      const awardedPoints = cleanDecision === 'approved' ? Math.max(0, Number(points) || 0) : 0;
      const nowIso = new Date().toISOString();
      const reviewerName = reviewer?.name || activeUser?.name || 'Union director';
      const reviewerUid = reviewer?.uid || auth?.currentUser?.uid || activeUser?.id || 'director';

      const prevPoints = target.status === 'approved' ? (Number(target.points) || 0) : 0;
      const pointsDelta = awardedPoints - prevPoints;

      const updatedReq = {
        ...target,
        status: cleanDecision,
        points: awardedPoints,
        verifierNote: cleanNote,
        rejectionReason: cleanDecision === 'rejected' ? cleanReason : '',
        verifiedByUid: reviewerUid,
        verifiedByName: reviewerName,
        verifiedAt: nowIso,
        updatedAt: nowIso
      };

      const nextReqs = activityRequests.map((r) => (r.id === reqId ? updatedReq : r));
      setActivityRequests(nextReqs);
      await saveDoc(COLLECTIONS.ACTIVITY_REQUESTS, reqId, updatedReq);

      let nextStudents = students;
      if (pointsDelta !== 0 && target.studentId) {
        const stObj = (students || []).find((s) => s.id === target.studentId);
        if (stObj) {
          const nextStudentPts = Math.max(0, (Number(stObj.activityPoints) || 0) + pointsDelta);
          const updatedStu = {
            ...stObj,
            activityPoints: nextStudentPts,
            updatedAt: nowIso
          };
          nextStudents = students.map((s) => (s.id === stObj.id ? updatedStu : s));
          setStudents(nextStudents);
          await saveDoc(COLLECTIONS.STUDENTS, stObj.id, {
            ...stObj,
            activityPoints: nextStudentPts,
            updatedAt: nowIso
          });
        }
      }

      refreshInsightsSummaryDoc({ activityRequests: nextReqs, students: nextStudents });

      if (target.studentId) {
        try {
          sendNotification(
            target.studentId,
            cleanDecision === 'approved'
              ? `Activity verified (+${awardedPoints} points)`
              : 'Activity request rejected',
            cleanDecision === 'approved'
              ? `Your activity "${target.title}" was approved for ${awardedPoints} activity points.${cleanNote ? ` Note: ${cleanNote}` : ''}`
              : `Your activity "${target.title}" was rejected: ${cleanReason}`,
            'activity_verification',
            { targetStudentId: target.studentId, linkTab: 'activity', audience: 'student' },
            { name: reviewerName, role: activeUser?.role || 'director', designation: 'Union director' }
          );
        } catch {
          // ignore notification error
        }
      }

      addAuditLog(
        reviewerName,
        cleanDecision === 'approved' ? 'APPROVE_ACTIVITY_REQUEST' : 'REJECT_ACTIVITY_REQUEST',
        `${cleanDecision === 'approved' ? `Approved "${target.title}" (+${awardedPoints} pts)` : `Rejected "${target.title}": ${cleanReason}`}`
      );
      return updatedReq;
    };

    return (
      <AppContext.Provider value={{
        sections: effectiveSections,
        classes: effectiveClasses,
        teams,
        fields,
        programLibrary,
        summits,
        categories,
        judges,
        students,
        studentsLoaded,
        profileLoading: !authReady || !studentsLoaded,
        archivedStudents,
        programs,
        entries,
        marks,
        attendance,
        notices,
        notifications,
        seenNotificationIds,
        lastSeenNotificationAt,
        userNotifsLoaded,
        auditLogs,
        settings,
        classesMap,
        sectionsMap,
        fieldsMap,
        teamsMap,
        summitsMap,
        studentAttendanceMap,
        programResultsMap,
        studentStandings,
        top10Rankings,
        teamStandings,
        fieldPerformanceMap,
        classEvaluations,
        calculateGrade,
        isConsideredPresent,
        updateSection,
        addSection,
        addClass,
        updateClass,
        deleteClass,
        addField,
        updateField,
        deleteField,
        reorderFields,
        addLibraryProgram,
        updateLibraryProgram,
        deleteLibraryProgram,
        duplicateLibraryProgram,
        bulkImportLibraryPrograms,
        toggleLibraryProgramActive,
        assignProgramToSummit,
        updateSummitProgramAllocation,
        bulkAssignSummitProgramToAllTeams,
        copyTeamAllocationsToOtherTeams,
        copySummitSetup,
        toggleSummitRegistrationLock,
        nominateStudentForProgram,
        removeStudentEntry,
        addStudent,
        deleteStudent,
        updateStudent,
        removeStudent,
        restoreStudent,
        restoreDefaultStudents,
        bulkImportStudents,
        autoGenerateAllCredentials,
        autoGenerateChestNumbers,
        addTeam,
        updateTeam,
        deleteTeam,
        bulkAssignTeams,
        bulkChangeStudentClass,
        appointLeader,
        appointTeamLeader,
        swapTeamLeaders,
        checkSummitRegistrationDeadlines,
        addJudge,
        updateJudge,
        deleteJudge,
        toggleJudgeRestrictions,
        addSummit,
        syncSummitFromLibrary,
        batchUpdateSummitPrograms,
        bulkCreateWeeklySummits,
        bulkCreateAcademicYearSummits,
        updateSummit,
        deleteSummit,
        purgeEmptyPlannedSummits,
        getSummitRunningInfo,
        formatMonthLabel,
        computeComprehensiveReport,
        reportHistory,
        addReportHistory,
        addCategory,
        addProgram,
        updateProgram,
        duplicateProgram,
        cancelProgram,
        toggleProgramStatus,
        assignParticipantsToProgram,
        submitJudgeMark,
        submitLeaderMarksBatch,
        adminApproveOrEditMark,
        deleteMark,
        recordAttendance,
        bulkRecordAttendance,
        toggleAttendanceSessionLock,
        reopenLeaderAttendanceSubmission,
        deleteAttendanceRecord,
        deleteAttendanceSession,
        updateEntryTopic,
        updateEntrySubmission,
        addNotice,
        updateNotice,
        deleteNotice,
        markNoticeRead,
        sendNotification,
        markNotificationsSeen,
        markNotificationRead,
        markAllNotificationsRead,
        deleteNotification,
        clearAllNotifications,
        deleteAuditLog,
        clearAuditLogs,
        certificates,
        addCertificate,
        updateCertificate,
        deleteCertificate,
        togglePublishCertificate,
        publishAllMonthCertificates,
        autoAllocateTopPerformerCertificates,
        wings,
        setWings,
        addWing,
        updateWing,
        deleteWing,
        unionOfficials,
        setUnionOfficials,
        appointUnionOfficial,
        updateUnionOfficial,
        removeUnionOfficial,
        wingPrograms,
        setWingPrograms,
        instagramPosts,
        setInstagramPosts,
        banners,
        setBanners,
        addBanner,
        updateBanner,
        deleteBanner,
        addWingProgram,
        updateWingProgram,
        deleteWingProgram,
        toggleProgramRegistration,
        registerForWingProgram,
        cancelWingProgramRegistration,
        markWingProgramAttendance,
        markAllWingProgramAttendance,
        saveCompetitionResults,
        sportsGroups,
        setSportsGroups,
        addSportsGroup,
        updateSportsGroup,
        deleteSportsGroup,
        addStudentToSportsGroup,
        removeStudentFromSportsGroup,
        assignSportsGroupLeader,
        assignSportsGroupManager,
        sportsFixtures,
        setSportsFixtures,
        addSportsFixture,
        bulkAddSportsFixtures,
        updateSportsFixture,
        deleteSportsFixture,
        recordSportsMarks,
        togglePublishSportsFixture,
        updateAdminPassword,
        updateStudentPassword,
        updateSettings,
        addAuditLog,
        resetAllDataToDefault,
        setActiveUser,
        activeUser,
        activeScreen,
        setActiveScreen,
        exportFullAppData,
        importFullAppData,
        cloudSyncStatus,
        manualCloudSync,
        accountBook,
        setAccountBook,
        subscriptions,
        setSubscriptions,
        addAccountBookTransaction,
        updateAccountBookTransaction,
        deleteAccountBookTransaction,
        recordStudentSubscription,
        updateStudentSubscription,
        deleteSubscriptionReceipt,
        designateTreasurer,
        wingJoinRequests,
        requestJoinWing,
        approveWingJoinRequest,
        declineWingJoinRequest,
        addWingMember,
        removeWingMember,
        toggleSpotRegistration,
        spotRegisterStudent,
        undoSpotRegistration,
        toggleProgramAttendanceLock,
        fees,
        dues,
        payments,
        recordPayment,
        bulkRecordPaymentsByClass,
        voidPayment,
        createFee,
        updateFee,
        assignFeeDues,
        sendDueReminder,
        loadMorePayments,
        loadMoreAuditLogs,
        activityRequests,
        insightsSummary,
        refreshInsightsSummaryDoc,
        submitActivityRequest,
        updatePendingActivityRequest,
        deletePendingActivityRequest,
        deleteActivityRequest,
        reviewActivityRequest,
        updatePermissionsMatrix,
        updatePositions,
        executiveMinutes,
        setExecutiveMinutesEnabled,
        addExecutiveMinute,
        updateExecutiveMinute,
        deleteExecutiveMinute
      }}>
        {children}
      </AppContext.Provider>
    );
};

export const useApp = () => useContext(AppContext);
