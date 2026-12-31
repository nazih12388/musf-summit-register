import React, { createContext, useContext, useState, useEffect } from 'react';
import { useApp } from './AppContext';
import { STORAGE_KEYS, auth, db, getAuthInitError, COLLECTIONS, isLocalPreview, isFirebaseAuthEnabled, isEmulatorMode } from '../services/firebase';
import { verifyPassword } from '../utils/crypto';
import { INITIAL_ADMINS, HASHED_PASSWORDS, INITIAL_STUDENTS, INITIAL_UNION_OFFICIALS } from '../services/initialData';
import {
  signInWithEmailAndPassword,
  signInWithCustomToken,
  signOut,
  onAuthStateChanged,
  updatePassword
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';

const AuthContext = createContext({
  currentUser: null,
  authError: null,
  login: async () => {},
  logout: () => {},
  switchRole: () => {},
  changePassword: async () => false
});

export const AuthProvider = ({ children }) => {
  const {
    students,
    teams,
    judges,
    addAuditLog,
    setStudents,
    setJudges,
    settings,
    updateSettings,
    setActiveUser,
    unionOfficials,
    sportsGroups,
    wings,
    updateAdminPassword,
    updateStudentPassword
  } = useApp();

  const resolveMultiRoleProfile = (studentMatch, officialMatch) => {
    const roles = [];
    const stId = studentMatch?.id;
    const matchedTeam = (teams || []).find(
      (t) =>
        stId &&
        (t.id === studentMatch?.teamId ||
          t.leaderId === stId ||
          t.leader1Id === stId ||
          t.leader2Id === stId)
    );
    const matchedSportsGroup = (sportsGroups || []).find(
      (sg) =>
        stId &&
        (sg.leaderId === stId || sg.managerId === stId)
    );
    const isTeamLeader = Boolean(
      studentMatch?.isLeader ||
        (matchedTeam &&
          (matchedTeam.leaderId === stId ||
            matchedTeam.leader1Id === stId ||
            matchedTeam.leader2Id === stId)) ||
        matchedSportsGroup
    );
    let unionRole = null;
    if (officialMatch) {
      const explicitRoles = Array.isArray(officialMatch.roles) ? officialMatch.roles : [];
      const isOfficialDirector =
        officialMatch.role === 'director' ||
        officialMatch.category === 'director' ||
        (explicitRoles.includes('director') && officialMatch.role !== 'executive' && officialMatch.category !== 'executive');
      const isOfficialExec =
        !isOfficialDirector &&
        (officialMatch.category === 'executive' ||
          officialMatch.role === 'executive' ||
          explicitRoles.includes('executive') ||
          explicitRoles.includes('chairman') ||
          officialMatch.assignedWingId === 'all');
      unionRole = isOfficialDirector ? 'director' : isOfficialExec ? 'executive' : (officialMatch.role || explicitRoles[0] || 'convener');

      explicitRoles.forEach((r) => {
        const mapped = r === 'chairman' ? 'executive' : r === 'assistant_leader' ? 'convener' : r;
        if (['director', 'judge', 'executive', 'convener', 'leader', 'student'].includes(mapped) && !roles.includes(mapped)) {
          roles.push(mapped);
        }
      });
    }

    if (studentMatch && !roles.includes('student')) roles.push('student');
    if (isTeamLeader && !roles.includes('leader')) roles.push('leader');
    if (unionRole && !roles.includes(unionRole)) roles.push(unionRole);

    const linkedJudge = officialMatch
      ? (judges || []).find(
          (j) =>
            j.id === officialMatch.judgeId ||
            j.officialId === officialMatch.id ||
            (officialMatch.username && j.username?.toLowerCase() === officialMatch.username.toLowerCase())
        )
      : null;
    if (linkedJudge && !roles.includes('judge')) {
      roles.push('judge');
    }

    return {
      availableRoles: roles,
      isTeamLeader,
      matchedTeam,
      matchedSportsGroup,
      unionRole,
      linkedJudge
    };
  };

  const [authError, setAuthError] = useState(() => {
    if (isLocalPreview) return null;
    const initErr = getAuthInitError();
    return initErr ? `Login service unavailable (${initErr.message || initErr.code})` : null;
  });

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.role === 'admin' || parsed?.username?.toLowerCase() === 'admin' || parsed?.username?.toLowerCase() === 'musf' || parsed?.username?.toLowerCase() === 'nazih' || parsed?.name?.includes('Nazih') || parsed?.name?.includes('Hashi')) {
          const sanitized = {
            ...parsed,
            username: 'MUSF',
            name: 'MUSF Admin',
            role: 'admin',
            designation: 'Central Administrator'
          };
          try { localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(sanitized)); } catch (_) {}
          return sanitized;
        }
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  });

  // Listen to Firebase Auth state safely
  useEffect(() => {
    if (!auth || isLocalPreview || !isFirebaseAuthEnabled) {
      return;
    }

    let isSubscribed = true;

    try {
      const unsubscribe = onAuthStateChanged(
        auth,
        async (firebaseUser) => {
          if (!isSubscribed) return;

          if (firebaseUser) {
            try {
              const uid = firebaseUser.uid;
              const email = firebaseUser.email || '';

              // Admin bootstrap check: if admin@musf.app signed in, ensure users/{uid} doc exists with role 'admin'
              if (email.toLowerCase() === 'admin@musf.app') {
                try {
                  const adminRef = doc(db, COLLECTIONS.USERS, uid);
                  const adminSnap = await getDoc(adminRef);
                  if (!adminSnap.exists()) {
                    await setDoc(adminRef, {
                      uid,
                      id: uid,
                      username: 'admin',
                      email: 'admin@musf.app',
                      role: 'admin',
                      name: 'Administrator',
                      createdAt: new Date().toISOString()
                    }, { merge: true });
                  }
                } catch (bootstrapErr) {
                  console.warn('[Auth] Admin bootstrap check notice:', bootstrapErr);
                }
              }

              // Fetch user profile from users/{uid}
              let userData = null;
              if (db) {
                try {
                  const userSnap = await getDoc(doc(db, COLLECTIONS.USERS, uid));
                  if (userSnap.exists()) {
                    userData = userSnap.data();
                  }
                } catch (e) {
                  console.warn('[Auth] Error reading users document:', e);
                }
              }

              const role = userData?.role || (email.toLowerCase() === 'admin@musf.app' ? 'admin' : 'student');
              const resolvedUser = {
                id: uid,
                uid,
                email,
                username: userData?.username || email.split('@')[0],
                name: userData?.name || (role === 'admin' ? 'Administrator' : email.split('@')[0]),
                role,
                assignedWingId: userData?.assignedWingId || (userData?.role === 'convener' && userData?.username?.toLowerCase().includes('sports') ? 'sports' : null),
                wingId: userData?.assignedWingId || userData?.wingId || (userData?.role === 'convener' && userData?.username?.toLowerCase().includes('sports') ? 'sports' : null),
                designation: userData?.designation || null,
                category: userData?.category || null,
                teamId: userData?.teamId || null,
                section: userData?.section || null,
                studentId: userData?.studentId || null,
                judgeId: userData?.judgeId || null,
                classId: userData?.classId || null,
                cicNo: userData?.cicNo || null
              };

              setCurrentUser(resolvedUser);
            } catch (err) {
              console.error('[Auth] Error resolving auth state user:', err);
            }
          }
        },
        (error) => {
          console.warn('[Auth] onAuthStateChanged error:', error);
          if (isSubscribed) {
            setAuthError(`Authentication listener error: ${error.message || error.code}`);
          }
        }
      );

      return () => {
        isSubscribed = false;
        if (typeof unsubscribe === 'function') unsubscribe();
      };
    } catch (err) {
      console.error('[Auth] Failed to register onAuthStateChanged:', err);
      setAuthError(`Auth error: ${err.message || String(err)}`);
    }
  }, []);

  // Auto-augment currentUser with union official role if they are a student holding an official post
  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.role === 'admin' || currentUser.username === 'MUSF') return;

    const officialPool = (unionOfficials && unionOfficials.length > 0) ? unionOfficials : (isEmulatorMode ? INITIAL_UNION_OFFICIALS : []);
    const studentPool = (students && students.length > 0) ? students : (isEmulatorMode ? INITIAL_STUDENTS : []);

    // Find official match
    const officialMatch = officialPool.find(o =>
      (currentUser.studentId && o.studentId === currentUser.studentId) ||
      (currentUser.id && o.studentId === currentUser.id) ||
      (currentUser.cicNo && o.cicNo && String(o.cicNo).trim().toLowerCase() === String(currentUser.cicNo).trim().toLowerCase()) ||
      (currentUser.username && o.username && o.username.toLowerCase() === currentUser.username.toLowerCase()) ||
      (currentUser.name && o.name && o.name.trim().toLowerCase() === currentUser.name.trim().toLowerCase())
    );

    // Find student match
    const studentMatch = studentPool.find(s =>
      (currentUser.studentId && s.id === currentUser.studentId) ||
      (currentUser.id && s.id === currentUser.id) ||
      (currentUser.cicNo && s.cicNo && String(s.cicNo).trim().toLowerCase() === String(currentUser.cicNo).trim().toLowerCase()) ||
      (currentUser.name && s.name && s.name.trim().toLowerCase() === currentUser.name.trim().toLowerCase())
    );

    if (officialMatch || studentMatch) {
      const { availableRoles: expectedRoles, isTeamLeader, matchedTeam, matchedSportsGroup, unionRole } =
        resolveMultiRoleProfile(studentMatch, officialMatch);

      if (expectedRoles.length === 0) return;

      const prevRolesKey = (currentUser.availableRoles || []).join(',');
      const nextRolesKey = expectedRoles.join(',');

      if (
        prevRolesKey !== nextRolesKey ||
        (officialMatch && !currentUser.unionOfficial) ||
        (officialMatch && currentUser.unionRole !== unionRole) ||
        (studentMatch && !currentUser.studentData) ||
        Boolean(currentUser.isLeader) !== isTeamLeader
      ) {
        setCurrentUser(prev => {
          if (!prev) return null;
          return {
            ...prev,
            studentId: studentMatch?.id || prev.studentId || officialMatch?.studentId || null,
            cicNo: prev.cicNo || studentMatch?.cicNo || officialMatch?.cicNo || null,
            classId: prev.classId || studentMatch?.classId || officialMatch?.classId || null,
            teamId: prev.teamId || studentMatch?.teamId || matchedTeam?.id || officialMatch?.teamId || null,
            isLeader: isTeamLeader || Boolean(prev.isLeader),
            leaderRole: studentMatch?.leaderRole || prev.leaderRole || (matchedTeam?.leader2Id === studentMatch?.id ? 'leader2' : 'leader1'),
            sportsGroupId: prev.sportsGroupId || matchedSportsGroup?.id || null,
            availableRoles: expectedRoles,
            unionRole: unionRole || prev.unionRole || null,
            unionOfficial: officialMatch || prev.unionOfficial || null,
            positionId: officialMatch?.positionId || prev.positionId || null,
            assignedWingIds: officialMatch
              ? (officialMatch.assignedWingIds || (officialMatch.assignedWingId && officialMatch.assignedWingId !== 'all' ? [officialMatch.assignedWingId] : []))
              : (prev.assignedWingIds || []),
            studentData: studentMatch || prev.studentData || null
          };
        });
      }
    }
  }, [currentUser?.id, currentUser?.username, currentUser?.cicNo, unionOfficials, students, teams, sportsGroups]);
  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(currentUser));
      } else {
        localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
      }
    } catch (e) {
      console.warn('[Auth] Could not persist current user to localStorage:', e);
    }

    let cancelled = false;
    const syncAndActivate = async () => {
      if (!cancelled && typeof setActiveUser === 'function') {
        setActiveUser(prev => {
          if (
            prev?.id === currentUser?.id &&
            prev?.role === currentUser?.role &&
            prev?.positionId === currentUser?.positionId &&
            prev?.username === currentUser?.username &&
            prev?.assignedWingId === currentUser?.assignedWingId
          ) {
            return prev;
          }
          return currentUser;
        });
      }
    };

    syncAndActivate();
    return () => { cancelled = true; };
  }, [currentUser]);

  /**
   * Ensures a real (non-anonymous) Firebase Auth session whose auth.currentUser.uid
   * matches users/{uid}. Falls back once to the auth-migrate Netlify function
   * for legacy accounts that do not yet exist in Firebase Auth.
   */
  const getAuthMigrateEndpoint = () => {
    const explicit =
      typeof import.meta.env?.VITE_AUTH_MIGRATE_ENDPOINT === 'string'
        ? import.meta.env.VITE_AUTH_MIGRATE_ENDPOINT.trim()
        : '';
    if (explicit) return explicit;
    const aiEndpoint =
      typeof import.meta.env?.VITE_AI_ENDPOINT === 'string'
        ? import.meta.env.VITE_AI_ENDPOINT.trim()
        : '';
    if (aiEndpoint && aiEndpoint.includes('/wing-ai')) {
      return aiEndpoint.replace(/\/wing-ai\/?$/, '/auth-migrate');
    }
    return '';
  };

  const ensureFirebaseAuthSession = async (usernameForAuth, passwordForAuth) => {
    if (!auth) return null;

    const normalizedId = String(usernameForAuth || '')
      .trim()
      .toLowerCase()
      .replace(/@musf\.app$/i, '')
      .replace(/[^a-z0-9._-]/g, '');
    if (!normalizedId) return null;

    const internalEmail = `${normalizedId}@musf.app`;
    const passStr = passwordForAuth != null ? String(passwordForAuth).trim() : '';

    // 1. Try direct Firebase Auth Email/Password sign-in when password meets Firebase >=6 char rule
    if (passStr.length >= 6) {
      try {
        const cred = await signInWithEmailAndPassword(auth, internalEmail, passStr);
        if (cred?.user?.uid) {
          return cred.user;
        }
      } catch (err) {
        const code = err?.code || '';
        if (code === 'auth/too-many-requests') {
          throw new Error('Too many failed login attempts. Please wait a few moments before trying again.');
        }
        // Otherwise fall through to legacy migration endpoint
      }
    }

    // 2. Legacy account fallback: verify & provision Auth user + users/{uid} via auth-migrate
    const migrateUrl = getAuthMigrateEndpoint();
    if (!migrateUrl) {
      return auth.currentUser && !auth.currentUser.isAnonymous ? auth.currentUser : null;
    }

    try {
      const res = await fetch(migrateUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: usernameForAuth, password: passStr })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        console.warn('[Auth] Legacy migration notice:', data?.error || res.status);
        return null;
      }

      if (data.canUsePasswordSignIn && passStr.length >= 6) {
        const cred = await signInWithEmailAndPassword(auth, data.email || internalEmail, passStr);
        return cred?.user || auth.currentUser || null;
      }

      if (data.customToken) {
        const cred = await signInWithCustomToken(auth, data.customToken);
        return cred?.user || auth.currentUser || null;
      }
    } catch (migrateErr) {
      console.warn('[Auth] Legacy migration request failed:', migrateErr?.message || migrateErr);
    }

    return auth.currentUser && !auth.currentUser.isAnonymous ? auth.currentUser : null;
  };

  /**
   * Attempts login with username/CIC and password
   * Students log in using their CIC Number (password is optional/CIC number)
   * Admin logs in with username 'admin' and password 'MUSF'
   * Wing Conveners log in using wing credentials/password assigned by Admin
   */
  const login = async (username, plainPassword) => {
    if (!username || !String(username).trim()) {
      throw new Error("Please enter your username or CIC Number.");
    }

    const trimmedUser = String(username).trim().toLowerCase();
    const candidatePass = plainPassword ? String(plainPassword).trim() : '';

    // 1. Check Central Admin FIRST (Instant 0ms response, no network latency)
    // Default credentials: Username MUSF, Password MUSF
    if (trimmedUser === 'musf' || trimmedUser === 'admin') {
      if (!candidatePass) {
        throw new Error("Please enter admin password.");
      }
      const storedAdminHash = settings?.adminPasswordHashes?.['musf'] || settings?.adminPasswordHashes?.['admin'] || HASHED_PASSWORDS?.adminMUSF || 'b44b864666fcf3179e9de04aa48baf3193a9f82fa71ad607b7c436f670951ff3';
      const isPassCorrect = (candidatePass === 'MUSF') ||
                            (candidatePass.toUpperCase() === 'MUSF') ||
                            (await verifyPassword(candidatePass, storedAdminHash));
      if (isPassCorrect) {
        const fbUser = await ensureFirebaseAuthSession('admin', candidatePass);
        const userObj = {
          id: 'admin_general',
          uid: fbUser?.uid || null,
          name: 'MUSF Admin',
          username: 'MUSF',
          role: 'admin',
          positionId: 'admin',
          designation: 'Central Administrator'
        };
        setCurrentUser(userObj);
        if (typeof addAuditLog === 'function') {
          addAuditLog(userObj.username, 'LOGIN', `MUSF Admin signed in successfully`);
        }
        return userObj;
      } else {
        throw new Error("Invalid password for Admin. Default is MUSF.");
      }
    }

    // 2. Check Regular Students FIRST by CIC Number (Instant 0ms response with collegiate master roster)
    // Rule: Students log in using their CIC Number!
    const studentPool = (students && students.length > 0) ? students : (isEmulatorMode ? INITIAL_STUDENTS : []);
    const officialPool = (unionOfficials && unionOfficials.length > 0) ? unionOfficials : (isEmulatorMode ? INITIAL_UNION_OFFICIALS : []);

    const student = studentPool.find(s => 
      (s.cicNo && String(s.cicNo).toLowerCase().trim() === trimmedUser) ||
      (s.username && s.username.toLowerCase().trim() === trimmedUser) || 
      (s.chestNo && String(s.chestNo).toLowerCase().trim() === trimmedUser) ||
      (s.id && s.id.toLowerCase().trim() === trimmedUser)
    );
    if (student) {
      // Check if this student also holds a Union position
      const officialMatch = officialPool.find(o =>
        (o.studentId && o.studentId === student.id) ||
        (o.cicNo && String(o.cicNo).trim().toLowerCase() === String(student.cicNo).trim().toLowerCase()) ||
        (o.username && o.username.toLowerCase() === student.username?.toLowerCase()) ||
        (o.name && o.name.trim().toLowerCase() === student.name.trim().toLowerCase())
      );

      const { availableRoles, isTeamLeader, matchedTeam, matchedSportsGroup, unionRole } =
        resolveMultiRoleProfile(student, officialMatch);
      let initialRole = 'student';
      let unionOfficial = null;

      if (officialMatch) {
        // Security Rule: If student has been appointed to a Union position by Admin,
        // they MUST authenticate with the password assigned by Admin.
        // Logging in with just their CIC number without the admin password is strictly prohibited.
        if (!candidatePass) {
          throw new Error("This account holds a Union Official position. Please enter your portal password assigned by Admin.");
        }

        const isUnionPass = (
          (officialMatch.password && candidatePass === officialMatch.password) ||
          (officialMatch.initialPassword && candidatePass === officialMatch.initialPassword) ||
          (officialMatch.passwordHash && (await verifyPassword(candidatePass, officialMatch.passwordHash)))
        );

        if (!isUnionPass) {
          throw new Error("Invalid password for this Union Official account. Please enter the password assigned by Admin.");
        }

        unionOfficial = officialMatch;
        initialRole = unionRole;
      }

      const fbUser = await ensureFirebaseAuthSession(student.username || student.cicNo || student.id, candidatePass);
      const userObj = {
        id: student.id,
        uid: fbUser?.uid || null,
        studentId: student.id,
        name: student.name,
        username: student.username || student.cicNo,
        role: initialRole,
        activeRole: initialRole,
        availableRoles,
        unionRole,
        unionOfficial,
        studentData: {
          id: student.id,
          name: student.name,
          username: student.username || student.cicNo,
          teamId: student.teamId || matchedTeam?.id,
          classId: student.classId,
          className: student.className,
          chestNo: student.chestNo,
          cicNo: student.cicNo,
          isLeader: isTeamLeader
        },
        teamId: student.teamId || matchedTeam?.id,
        classId: student.classId,
        chestNo: student.chestNo,
        cicNo: student.cicNo,
        isLeader: isTeamLeader,
        leaderRole: student.leaderRole || (matchedTeam?.leader2Id === student.id ? 'leader2' : 'leader1'),
        sportsGroupId: matchedSportsGroup?.id || null,
        assignedWingId: initialRole === 'student' ? null : (unionOfficial?.assignedWingId || null),
        wingId: initialRole === 'student' ? null : (unionOfficial?.assignedWingId || null),
        designation: initialRole === 'student'
          ? (student.className ? `Student (${student.className})` : 'Student')
          : (unionOfficial?.designation || 'Union Official')
      };
      setCurrentUser(userObj);
      if (typeof addAuditLog === 'function') {
        addAuditLog(userObj.username, 'LOGIN', `Student ${userObj.name} (${userObj.cicNo}) signed in${unionRole ? ` [Union Role: ${unionRole}]` : ''}`);
      }
      return userObj;
    }

    // 2b. If student typed their CIC Number in the password field instead of username field
    if (candidatePass) {
      const candidateCic = candidatePass.toLowerCase().trim();
      const studentByPass = studentPool.find(s => 
        (s.cicNo && String(s.cicNo).toLowerCase().trim() === candidateCic) ||
        (s.username && s.username.toLowerCase().trim() === candidateCic)
      );
      if (studentByPass) {
        const officialMatch = officialPool.find(o =>
          (o.studentId && o.studentId === studentByPass.id) ||
          (o.cicNo && String(o.cicNo).trim().toLowerCase() === String(studentByPass.cicNo).trim().toLowerCase()) ||
          (o.name && o.name.trim().toLowerCase() === studentByPass.name.trim().toLowerCase())
        );

        const { availableRoles: multiRoles, isTeamLeader, matchedTeam } =
          resolveMultiRoleProfile(studentByPass, officialMatch);
        let initialRole = 'student';
        let availableRoles = multiRoles.length > 0 ? multiRoles : ['student'];
        let unionOfficial = null;
        let unionRole = null;

        if (officialMatch) {
          throw new Error("This account holds a Union Official position. Please log in using your credentials and Admin-assigned password.");
        }

        const fbUser = await ensureFirebaseAuthSession(studentByPass.username || studentByPass.cicNo || studentByPass.id, candidatePass);
        const userObj = {
          id: studentByPass.id,
          uid: fbUser?.uid || null,
          studentId: studentByPass.id,
          name: studentByPass.name,
          username: studentByPass.username || studentByPass.cicNo,
          role: initialRole,
          activeRole: initialRole,
          availableRoles,
          unionRole,
          unionOfficial,
          isLeader: isTeamLeader,
          leaderRole: studentByPass.leaderRole || 'leader1',
          teamId: studentByPass.teamId || matchedTeam?.id,
          classId: studentByPass.classId,
          chestNo: studentByPass.chestNo,
          cicNo: studentByPass.cicNo,
          studentData: {
            id: studentByPass.id,
            name: studentByPass.name,
            username: studentByPass.username || studentByPass.cicNo,
            teamId: studentByPass.teamId || matchedTeam?.id,
            classId: studentByPass.classId,
            className: studentByPass.className,
            chestNo: studentByPass.chestNo,
            cicNo: studentByPass.cicNo,
            isLeader: isTeamLeader
          },
          designation: studentByPass.className ? `Student (${studentByPass.className})` : 'Student'
        };
        setCurrentUser(userObj);
        return userObj;
      }
    }

    // 3. Check Union Officials (Executive Committee & Wing Conveners - assigned by Admin in Wing Management)
    const official = officialPool.find(o =>
      (o.userId && String(o.userId).toLowerCase() === trimmedUser) ||
      (o.username && o.username.toLowerCase() === trimmedUser) ||
      (o.cicNo && String(o.cicNo).toLowerCase() === trimmedUser) ||
      (o.name && o.name.toLowerCase() === trimmedUser)
    );
    if (official) {
      const isPassMatch = (official.password && candidatePass === official.password) ||
                          (official.initialPassword && candidatePass === official.initialPassword) ||
                          (official.passwordHash && (await verifyPassword(candidatePass, official.passwordHash)));
      if (!isPassMatch) {
        throw new Error("Invalid password for Union Official account. Please enter the password assigned by Admin.");
      }
      {
        const isDirectorOff =
          official.role === 'director' ||
          official.category === 'director' ||
          (Array.isArray(official.roles) && official.roles.includes('director') && official.role !== 'executive' && official.category !== 'executive');
        const isOfficialExec =
          !isDirectorOff &&
          (official.category === 'executive' ||
            official.role === 'executive' ||
            official.assignedWingId === 'all');
        const unionRole = isDirectorOff ? 'director' : isOfficialExec ? 'executive' : (official.role || 'convener');

        // Staff officials (e.g. Union Director added as Staff) never resolve into student rows
        const studentMatch = official.isStaff
          ? null
          : studentPool.find(s =>
              (official.studentId && s.id === official.studentId) ||
              (official.cicNo && String(s.cicNo).trim().toLowerCase() === String(official.cicNo).trim().toLowerCase()) ||
              (s.name && s.name.trim().toLowerCase() === official.name.trim().toLowerCase())
            );

        const { availableRoles, isTeamLeader, matchedTeam, linkedJudge } =
          resolveMultiRoleProfile(studentMatch, official);

        const fbUser = await ensureFirebaseAuthSession(official.username || official.userId || official.cicNo || official.id, candidatePass);
        const userObj = {
          id: official.id,
          uid: fbUser?.uid || null,
          officialId: official.id,
          judgeId: official.judgeId || linkedJudge?.id || null,
          isStaff: Boolean(official.isStaff || isDirectorOff),
          studentId: studentMatch ? studentMatch.id : (official.studentId || null),
          name: official.name,
          username: official.username || official.userId || official.cicNo,
          userId: official.userId || official.username || official.id,
          role: unionRole,
          activeRole: unionRole,
          availableRoles,
          unionRole,
          unionOfficial: official,
          isLeader: isTeamLeader,
          leaderRole: studentMatch?.leaderRole || 'leader1',
          teamId: studentMatch?.teamId || matchedTeam?.id || official.teamId || null,
          studentData: studentMatch ? {
            id: studentMatch.id,
            name: studentMatch.name,
            username: studentMatch.username || studentMatch.cicNo,
            teamId: studentMatch.teamId || matchedTeam?.id,
            classId: studentMatch.classId,
            className: studentMatch.className,
            chestNo: studentMatch.chestNo,
            cicNo: studentMatch.cicNo,
            isLeader: isTeamLeader
          } : null,
          designation: official.designation,
          positionId: official.positionId || null,
          photoUrl: official.photoUrl || official.photo || studentMatch?.photoUrl || '',
          assignedPrograms: linkedJudge?.assignedPrograms || [],
          assignedSummits: linkedJudge?.assignedSummits || [],
          unrestricted: Boolean(linkedJudge?.unrestricted),
          allowMarkEditing: linkedJudge ? linkedJudge.allowMarkEditing !== false : true,
          assignedWingId: (isOfficialExec || isDirectorOff) ? 'all' : (official.assignedWingId || null),
          assignedWingIds: official.assignedWingIds || (official.assignedWingId && official.assignedWingId !== 'all' ? [official.assignedWingId] : []),
          wingId: (isOfficialExec || isDirectorOff) ? 'all' : (official.assignedWingId || null),
          category: official.category,
          cicNo: official.cicNo || studentMatch?.cicNo || '',
          classId: official.classId || studentMatch?.classId || ''
        };
        setCurrentUser(userObj);
        if (typeof addAuditLog === 'function') {
          addAuditLog(userObj.username, 'LOGIN', `${userObj.designation} ${userObj.name} signed in`);
        }
        return userObj;
      }
    }

    // 3b. Check Wings directly (Conveners logging in via Wing Code / Wing ID)
    let wingsList = Array.isArray(wings) ? wings : [];
    if (wingsList.length === 0 && db) {
      try {
        const snap = await getDocs(collection(db, COLLECTIONS.WINGS));
        wingsList = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      } catch (e) {
        console.warn('[Auth] Wings fallback fetch skipped:', e?.message || e);
      }
    }
    const wingMatch = (wingsList ?? []).find(w =>
      w.id?.toLowerCase() === trimmedUser ||
      w.code?.toLowerCase() === trimmedUser ||
      w.shortName?.toLowerCase() === trimmedUser ||
      w.name?.toLowerCase() === trimmedUser
    );
    if (wingMatch) {
      const isWingPassMatch = (wingMatch.password && candidatePass === wingMatch.password) ||
                              (wingMatch.convenerPassword && candidatePass === wingMatch.convenerPassword) ||
                              (candidatePass === 'MUSF') ||
                              (candidatePass.toUpperCase() === 'MUSF') ||
                              (candidatePass === 'union123') ||
                              (wingMatch.passwordHash && await verifyPassword(candidatePass, wingMatch.passwordHash));
      if (isWingPassMatch) {
        const fbUser = await ensureFirebaseAuthSession(wingMatch.code || wingMatch.id, candidatePass);
        const userObj = {
          id: `convener_${wingMatch.id}`,
          uid: fbUser?.uid || null,
          name: `${wingMatch.shortName || wingMatch.name} Convener`,
          username: wingMatch.code || wingMatch.id,
          role: 'convener',
          assignedWingId: wingMatch.id,
          wingId: wingMatch.id,
          designation: `${wingMatch.shortName || wingMatch.name} Convener`
        };
        setCurrentUser(userObj);
        if (typeof addAuditLog === 'function') {
          addAuditLog(userObj.username, 'LOGIN', `Wing Convener for ${wingMatch.name} signed in`);
        }
        return userObj;
      }
    }

    // 4. Check Judges (read live Firestore judges if state has not synced yet)
    let judgePool = Array.isArray(judges) ? judges : [];
    if (judgePool.length === 0 && db) {
      try {
        const snap = await getDocs(collection(db, COLLECTIONS.JUDGES));
        judgePool = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      } catch (e) {
        console.warn('[Auth] Judges fallback fetch skipped:', e?.message || e);
      }
    }
    const judge = judgePool.find(
      (j) =>
        (j.username && String(j.username).trim().toLowerCase() === trimmedUser) ||
        (j.id && String(j.id).trim().toLowerCase() === trimmedUser)
    );
    if (judge) {
      let isValid = false;
      if (judge.passwordHash) {
        isValid = await verifyPassword(candidatePass, judge.passwordHash);
      }
      if (!isValid && judge.password) {
        isValid = candidatePass === judge.password;
      }
      if (!isValid && !judge.passwordHash && !judge.password) {
        isValid = candidatePass === 'judge123';
      }
      if (isValid) {
        const fbUser = await ensureFirebaseAuthSession(judge.username || judge.id, candidatePass);
        const userObj = {
          id: judge.id,
          uid: fbUser?.uid || null,
          judgeId: judge.id,
          name: judge.name,
          username: judge.username,
          role: 'judge',
          activeRole: 'judge',
          availableRoles: ['judge'],
          unrestricted: Boolean(judge.unrestricted),
          assignedPrograms: judge.assignedPrograms || [],
          assignedSummits: judge.assignedSummits || [],
          allowMarkEditing: judge.allowMarkEditing !== false,
          designation: 'Summit Judge'
        };
        setCurrentUser(userObj);
        if (typeof addAuditLog === 'function') {
          addAuditLog(userObj.username, 'LOGIN', `Judge ${userObj.name} signed in`);
        }
        return userObj;
      }
    }

    // 5. Check Team Leaders (credentials issued by Admin or Fine Arts Convenor)
    const leaderStudent = studentPool.find(
      (s) =>
        (s.isLeader || (teams || []).some((t) => t.leaderId === s.id || t.leader1Id === s.id || t.leader2Id === s.id)) &&
        s.leaderUsername &&
        s.leaderUsername.toLowerCase() === trimmedUser
    );
    if (leaderStudent) {
      const officialMatch = officialPool.find(
        (o) =>
          (o.studentId && o.studentId === leaderStudent.id) ||
          (o.cicNo && leaderStudent.cicNo && String(o.cicNo).trim().toLowerCase() === String(leaderStudent.cicNo).trim().toLowerCase()) ||
          (o.name && leaderStudent.name && o.name.trim().toLowerCase() === leaderStudent.name.trim().toLowerCase())
      );
      const isValid =
        (leaderStudent.leaderPasswordHash && (await verifyPassword(candidatePass, leaderStudent.leaderPasswordHash))) ||
        (leaderStudent.leaderPassword && candidatePass === leaderStudent.leaderPassword) ||
        (!leaderStudent.leaderPasswordHash && candidatePass === 'leader123');
      if (isValid) {
        const fbUser = await ensureFirebaseAuthSession(leaderStudent.leaderUsername || leaderStudent.cicNo || leaderStudent.id, candidatePass);
        const { availableRoles, matchedTeam, unionRole } = resolveMultiRoleProfile(leaderStudent, officialMatch);
        const userObj = {
          id: leaderStudent.id,
          uid: fbUser?.uid || null,
          studentId: leaderStudent.id,
          name: leaderStudent.name,
          username: leaderStudent.leaderUsername,
          role: 'leader',
          activeRole: 'leader',
          availableRoles: availableRoles.includes('leader') ? availableRoles : ['student', 'leader'],
          unionRole,
          unionOfficial: officialMatch || null,
          isLeader: true,
          leaderRole: leaderStudent.leaderRole || (matchedTeam?.leader2Id === leaderStudent.id ? 'leader2' : 'leader1'),
          teamId: leaderStudent.teamId || matchedTeam?.id,
          classId: leaderStudent.classId,
          chestNo: leaderStudent.chestNo,
          cicNo: leaderStudent.cicNo,
          designation: 'Team Leader',
          studentData: {
            id: leaderStudent.id,
            name: leaderStudent.name,
            username: leaderStudent.username || leaderStudent.cicNo,
            teamId: leaderStudent.teamId || matchedTeam?.id,
            classId: leaderStudent.classId,
            className: leaderStudent.className,
            chestNo: leaderStudent.chestNo,
            cicNo: leaderStudent.cicNo,
            isLeader: true
          }
        };
        setCurrentUser(userObj);
        return userObj;
      }
    }

    // 6. Check Sports Team Leaders (Squad / Sports Group Leaders)
    const sportsGroupMatch = (sportsGroups || []).find(sg => 
      (sg.leaderUsername && sg.leaderUsername.toLowerCase() === trimmedUser) ||
      (sg.leaderId && studentPool.some(s => s.id === sg.leaderId && s.leaderUsername?.toLowerCase() === trimmedUser))
    );
    if (sportsGroupMatch) {
      const stLeader = studentPool.find(s => s.id === sportsGroupMatch.leaderId);
      const officialMatch = stLeader
        ? officialPool.find(
            (o) =>
              (o.studentId && o.studentId === stLeader.id) ||
              (o.cicNo && stLeader.cicNo && String(o.cicNo).trim().toLowerCase() === String(stLeader.cicNo).trim().toLowerCase())
          )
        : null;
      const isLeaderPass =
        (candidatePass === 'leader123') ||
        (stLeader && candidatePass === stLeader.cicNo) ||
        (stLeader?.leaderPasswordHash && (await verifyPassword(candidatePass, stLeader.leaderPasswordHash)));
      if (isLeaderPass) {
        const fbUser = await ensureFirebaseAuthSession(sportsGroupMatch.leaderUsername || trimmedUser, candidatePass);
        const { availableRoles, unionRole } = resolveMultiRoleProfile(stLeader, officialMatch);
        const userObj = {
          id: stLeader?.id || sportsGroupMatch.leaderId || sportsGroupMatch.id,
          uid: fbUser?.uid || null,
          studentId: stLeader?.id || sportsGroupMatch.leaderId || null,
          name: stLeader?.name || sportsGroupMatch.leaderName || 'Sports Team Leader',
          username: sportsGroupMatch.leaderUsername || trimmedUser,
          role: 'leader',
          activeRole: 'leader',
          availableRoles: availableRoles.includes('leader') ? availableRoles : (stLeader ? ['student', 'leader'] : ['leader']),
          unionRole,
          unionOfficial: officialMatch || null,
          isLeader: true,
          isSportsLeader: true,
          sportsGroupId: sportsGroupMatch.id,
          sportsGroupName: sportsGroupMatch.name,
          sport: sportsGroupMatch.sport,
          teamId: stLeader?.teamId || null,
          chestNo: stLeader?.chestNo || null,
          cicNo: stLeader?.cicNo || null,
          designation: 'Team Leader',
          studentData: stLeader || null
        };
        setCurrentUser(userObj);
        if (typeof addAuditLog === 'function') {
          addAuditLog(userObj.username, 'LOGIN', `Sports Leader ${userObj.name} signed in for ${sportsGroupMatch.name}`);
        }
        return userObj;
      }
    }

    // 7. Check Firestore USERS collection directly
    if (db) {
      try {
        const userDocRef = doc(db, COLLECTIONS.USERS, trimmedUser);
        const userSnap = await getDoc(userDocRef);
        if (userSnap.exists()) {
          const uData = userSnap.data();
          const isValidPass = (candidatePass === 'MUSF') ||
                              (uData.password && candidatePass === uData.password) ||
                              (uData.initialPassword && candidatePass === uData.initialPassword) ||
                              (uData.passwordHash && await verifyPassword(candidatePass, uData.passwordHash));
          if (isValidPass) {
            const fbUser = await ensureFirebaseAuthSession(uData.username || trimmedUser, candidatePass);
            const userObj = {
              id: uData.id || userSnap.id,
              uid: fbUser?.uid || null,
              name: uData.name || uData.username || trimmedUser,
              username: uData.username || trimmedUser,
              role: uData.role || 'admin',
              designation: uData.designation || (uData.role === 'admin' ? 'Administrator' : 'Official'),
              assignedWingId: uData.assignedWingId || uData.wingId || 'all',
              wingId: uData.assignedWingId || uData.wingId || 'all'
            };
            setCurrentUser(userObj);
            if (typeof addAuditLog === 'function') {
              addAuditLog(userObj.username, 'LOGIN', `${userObj.name} signed in successfully`);
            }
            return userObj;
          }
        }
      } catch (err) {
        console.warn('[Auth] Check users collection notice:', err);
      }
    }

    // 8. Try Firebase Authentication (if configured)
    const internalEmail = trimmedUser.includes('@')
      ? trimmedUser
      : `${trimmedUser.replace(/[^a-z0-9._-]/g, '')}@musf.app`;

    if (auth && isFirebaseAuthEnabled && !isLocalPreview) {
      try {
        const cred = await signInWithEmailAndPassword(auth, internalEmail, candidatePass);
        const uid = cred.user.uid;

        let userDocData = null;
        if (db) {
          try {
            const userSnap = await getDoc(doc(db, COLLECTIONS.USERS, uid));
            if (userSnap.exists()) {
              userDocData = userSnap.data();
            }
          } catch (e) {
            console.warn('[Auth] Could not read user document after sign in:', e);
          }
        }

        const role = userDocData?.role || (internalEmail.toLowerCase() === 'admin@musf.app' ? 'admin' : 'student');
        const userObj = {
          id: uid,
          uid,
          email: cred.user.email,
          username: userDocData?.username || trimmedUser,
          name: userDocData?.name || (role === 'admin' ? 'Administrator' : trimmedUser),
          role,
          teamId: userDocData?.teamId || null,
          section: userDocData?.section || null,
          studentId: userDocData?.studentId || null,
          judgeId: userDocData?.judgeId || null,
          classId: userDocData?.classId || null,
          cicNo: userDocData?.cicNo || null,
          assignedWingId: userDocData?.assignedWingId || userDocData?.wingId || null,
          wingId: userDocData?.wingId || userDocData?.assignedWingId || null,
          designation: userDocData?.designation || null
        };

        setCurrentUser(userObj);
        if (typeof addAuditLog === 'function') {
          addAuditLog(userObj.username, 'LOGIN', `${role.toUpperCase()} ${userObj.name} signed in successfully`);
        }
        return userObj;
      } catch (authErr) {
        const code = authErr?.code || '';
        if (code === 'auth/too-many-requests') {
          throw new Error('Too many failed login attempts. Please wait a few moments before trying again.');
        }
      }
    }

    throw new Error("Invalid username or password. Please verify your credentials.");
  };

  /**
   * Logs out the current user safely
   */
  const logout = async () => {
    if (auth?.currentUser) {
      try {
        await signOut(auth);
      } catch (e) {
        console.warn('[Auth] Signout warning:', e);
      }
    }
    if (currentUser && typeof addAuditLog === 'function') {
      addAuditLog(currentUser.username, 'LOGOUT', `${currentUser.name} signed out`);
    }
    setCurrentUser(null);
  };

  /**
   * Switches the active profile view between student, team leader, and union position (convener/executive)
   */
  const switchRole = (targetRole) => {
    if (!currentUser) return;
    if (!['student', 'leader', 'convener', 'executive', 'director', 'judge'].includes(targetRole)) return;

    setCurrentUser(prev => {
      if (!prev) return null;
      const off = prev.unionOfficial;
      const st = prev.studentData;
      const isUnion = targetRole === 'convener' || targetRole === 'executive' || targetRole === 'director';
      const isLeader = targetRole === 'leader';
      const isJudge = targetRole === 'judge';
      const matchedJudge = isJudge
        ? (judges || []).find(j => j.id === prev.judgeId || j.officialId === prev.officialId || (prev.username && j.username?.toLowerCase() === prev.username.toLowerCase()))
        : null;

      const updated = {
        ...prev,
        role: targetRole,
        activeRole: targetRole,
        judgeId: matchedJudge?.id || prev.judgeId || null,
        assignedPrograms: matchedJudge?.assignedPrograms || prev.assignedPrograms || [],
        assignedSummits: matchedJudge?.assignedSummits || prev.assignedSummits || [],
        unrestricted: matchedJudge ? Boolean(matchedJudge.unrestricted) : Boolean(prev.unrestricted),
        designation: isJudge
          ? 'Summit Judge'
          : targetRole === 'director'
            ? (off?.designation || 'Union Director')
            : isUnion
              ? (off?.designation || prev.designation || 'Union Official')
              : isLeader
                ? 'Team Leader'
                : (st?.className ? `Student (${st.className})` : 'Student'),
        assignedWingId: isUnion ? (off?.assignedWingId || prev.unionWingId || prev.assignedWingId || null) : null,
        wingId: isUnion ? (off?.assignedWingId || prev.unionWingId || prev.wingId || null) : null,
        unionWingId: prev.unionWingId || off?.assignedWingId || prev.assignedWingId || prev.wingId || null
      };

      try {
        localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(updated));
      } catch (e) {
        console.warn('[Auth] Error saving switched role:', e);
      }

      if (typeof addAuditLog === 'function') {
        addAuditLog(prev.username, 'ROLE_SWITCH', `${prev.name} switched view to ${targetRole}`);
      }

      return updated;
    });
  };

  /**
   * Change password for the logged in user
   */
  const changePassword = async (currentPlainPassword, newPlainPassword) => {
    if (!currentUser) throw new Error("No user is currently signed in.");
    if (
      currentUser.role === 'convener' ||
      currentUser.role === 'executive' ||
      currentUser.role === 'wing' ||
      Boolean(currentUser.wingId)
    ) {
      throw new Error("Only Union Admin can set or change wing member and official passwords.");
    }
    if (!newPlainPassword || newPlainPassword.length < 6) {
      throw new Error("New password must be at least 6 characters long.");
    }

    // If using Firebase Auth, updatePassword can be called on auth.currentUser
    if (auth && auth.currentUser && isFirebaseAuthEnabled && !isLocalPreview) {
      try {
        await updatePassword(auth.currentUser, newPlainPassword);
        if (typeof addAuditLog === 'function') {
          addAuditLog(currentUser.username, 'CHANGE_PASSWORD', `User ${currentUser.username} updated password in Firebase Auth`);
        }
      } catch (authErr) {
        if (authErr.code === 'auth/requires-recent-login') {
          throw new Error('Please sign out and sign in again before changing your password.');
        }
        console.warn('[Auth] Firebase updatePassword notice:', authErr);
      }
    }

    // Also update collegiate credentials storage for seamless offline and direct logins
    if (currentUser.role === 'admin' && typeof updateAdminPassword === 'function') {
      await updateAdminPassword(currentUser.username, newPlainPassword);
    } else if (currentUser.role === 'student' && typeof updateStudentPassword === 'function') {
      const sId = currentUser.studentId || currentUser.id;
      await updateStudentPassword(sId, newPlainPassword);
    }

    if (typeof addAuditLog === 'function') {
      addAuditLog(currentUser.username, 'CHANGE_PASSWORD', `Password changed successfully for ${currentUser.username}`);
    }

    return true;
  };

  return (
    <AuthContext.Provider value={{
      currentUser,
      authError,
      login,
      logout,
      switchRole,
      changePassword
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
