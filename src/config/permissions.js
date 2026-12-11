/**
 * Role Permissions Matrix, Default Positions & Multi-Wing Resolution
 * Drives UI actions and aligns cleanly with Firestore security rules.
 */

export const DEFAULT_POSITIONS = [
  { id: 'admin', name: 'Admin', category: 'admin', isDefault: true, order: 1 },
  { id: 'chairman', name: 'Chairman', category: 'executive', isDefault: true, order: 2 },
  { id: 'general_secretary', name: 'General Secretary', category: 'executive', isDefault: true, order: 3 },
  { id: 'treasurer', name: 'Treasurer', category: 'executive', isDefault: true, order: 4 },
  { id: 'vice_chairman', name: 'Vice Chairman', category: 'executive', isDefault: true, order: 5 },
  { id: 'joint_secretary', name: 'Joint Secretary', category: 'executive', isDefault: true, order: 6 },
  { id: 'executive', name: 'Executive Member', category: 'executive', isDefault: true, order: 7 },
  { id: 'wing_convenor', name: 'Wing Convenor', category: 'wing', isDefault: true, order: 8 },
  { id: 'assistant_convenor', name: 'Assistant Convenor', category: 'wing', isDefault: true, order: 9 },
  { id: 'wing_member', name: 'Wing Member', category: 'wing', isDefault: true, order: 10 }
];

export const PERMISSION_DEFINITIONS = [
  { key: 'managePrograms', label: 'Add & edit wing programs' },
  { key: 'spotRegistration', label: 'Spot register participants' },
  { key: 'spotRegisterToggle', label: 'Open or close spot registration' },
  { key: 'markAttendance', label: 'Mark program attendance' },
  { key: 'overrideLockedAttendance', label: 'Edit locked attendance or override limits' },
  { key: 'enterResults', label: 'Enter & save draft results' },
  { key: 'publishResults', label: 'Publish official results' },
  { key: 'manageJoinRequests', label: 'Approve or decline wing join requests' },
  { key: 'postWingNotices', label: 'Post wing notices & circulars' },
  { key: 'editAllWings', label: 'Manage across all wings' },
  { key: 'recordPayments', label: 'Record cash / UPI / bank payments' },
  { key: 'viewPayments', label: 'View payment ledger & receipts' },
  { key: 'managePayments', label: 'Manage fees, assign dues & void payments' }
];

// Scopes: true (all / own scope), 'all', 'own_wing', 'own', false
export const DEFAULT_PERMISSIONS_MATRIX = {
  admin: {
    managePrograms: 'all',
    spotRegistration: 'all',
    spotRegisterToggle: 'all',
    markAttendance: 'all',
    overrideLockedAttendance: true,
    enterResults: 'all',
    publishResults: 'all',
    manageJoinRequests: 'all',
    postWingNotices: 'all',
    editAllWings: true,
    recordPayments: 'all',
    viewPayments: 'all',
    managePayments: 'all'
  },
  chairman: {
    managePrograms: 'all',
    spotRegistration: 'all',
    spotRegisterToggle: 'all',
    markAttendance: 'all',
    overrideLockedAttendance: true,
    enterResults: 'all',
    publishResults: 'all',
    manageJoinRequests: 'all',
    postWingNotices: 'all',
    editAllWings: true,
    recordPayments: false,
    viewPayments: 'all',
    managePayments: false
  },
  general_secretary: {
    managePrograms: 'all',
    spotRegistration: 'all',
    spotRegisterToggle: 'all',
    markAttendance: 'all',
    overrideLockedAttendance: true,
    enterResults: 'all',
    publishResults: 'all',
    manageJoinRequests: 'all',
    postWingNotices: 'all',
    editAllWings: true,
    recordPayments: false,
    viewPayments: 'all',
    managePayments: false
  },
  treasurer: {
    managePrograms: false,
    spotRegistration: false,
    spotRegisterToggle: false,
    markAttendance: false,
    overrideLockedAttendance: false,
    enterResults: false,
    publishResults: false,
    manageJoinRequests: false,
    postWingNotices: false,
    editAllWings: false,
    recordPayments: 'all',
    viewPayments: 'all',
    managePayments: false
  },
  vice_chairman: {
    managePrograms: 'all',
    spotRegistration: 'all',
    spotRegisterToggle: 'all',
    markAttendance: 'all',
    overrideLockedAttendance: false,
    enterResults: 'all',
    publishResults: false,
    manageJoinRequests: 'all',
    postWingNotices: 'all',
    editAllWings: false,
    recordPayments: false,
    viewPayments: 'all',
    managePayments: false
  },
  joint_secretary: {
    managePrograms: 'all',
    spotRegistration: 'all',
    spotRegisterToggle: 'all',
    markAttendance: 'all',
    overrideLockedAttendance: false,
    enterResults: 'all',
    publishResults: false,
    manageJoinRequests: 'all',
    postWingNotices: 'all',
    editAllWings: false,
    recordPayments: false,
    viewPayments: 'all',
    managePayments: false
  },
  wing_convenor: {
    managePrograms: 'own_wing',
    spotRegistration: 'own_wing',
    spotRegisterToggle: 'own_wing',
    markAttendance: 'own_wing',
    overrideLockedAttendance: false,
    enterResults: 'own_wing',
    publishResults: 'own_wing',
    manageJoinRequests: 'own_wing',
    postWingNotices: 'own_wing',
    editAllWings: false,
    recordPayments: 'own_wing',
    viewPayments: 'own_wing',
    managePayments: false
  },
  wing_member: {
    managePrograms: 'own_wing',
    spotRegistration: 'own_wing',
    spotRegisterToggle: false,
    markAttendance: 'own_wing',
    overrideLockedAttendance: false,
    enterResults: 'own_wing',
    publishResults: false,
    manageJoinRequests: false,
    postWingNotices: false,
    editAllWings: false,
    recordPayments: false,
    viewPayments: false,
    managePayments: false
  },
  student: {
    managePrograms: false,
    spotRegistration: false,
    spotRegisterToggle: false,
    markAttendance: false,
    overrideLockedAttendance: false,
    enterResults: false,
    publishResults: false,
    manageJoinRequests: false,
    postWingNotices: false,
    editAllWings: false,
    recordPayments: false,
    viewPayments: 'own',
    managePayments: false
  }
};

export function resolvePositionKey(user, unionOfficials = []) {
  if (!user) return 'student';
  if (user.role === 'admin' || user.username?.toLowerCase() === 'musf') return 'admin';

  const official = (unionOfficials || []).find(
    (o) =>
      o.id === user.officialId ||
      o.id === user.id ||
      (user.studentId && o.studentId === user.studentId) ||
      (user.cicNo && o.cicNo && String(o.cicNo).toLowerCase() === String(user.cicNo).toLowerCase()) ||
      (user.username && o.username && o.username.toLowerCase() === user.username.toLowerCase())
  );

  const desig = String(official?.designation || user.designation || user.unionOfficial?.designation || '').toLowerCase();
  const uname = String(user.username || '').toLowerCase();

  if (
    user.role === 'treasurer' ||
    user.positionId === 'treasurer' ||
    official?.positionId === 'treasurer' ||
    user.unionOfficial?.positionId === 'treasurer' ||
    desig.includes('treasur') ||
    desig.includes('finance') ||
    uname === 'treasurer'
  ) {
    return 'treasurer';
  }

  if (user.positionId && DEFAULT_PERMISSIONS_MATRIX[user.positionId]) {
    return user.positionId;
  }
  if (official?.positionId && DEFAULT_PERMISSIONS_MATRIX[official.positionId]) {
    return official.positionId;
  }

  if (desig.includes('vice chairman') || uname === 'vice_chairman') return 'vice_chairman';
  if (desig.includes('chairman') || uname === 'chairman') return 'chairman';
  if (desig.includes('joint secretary') || uname === 'joint_sec') return 'joint_secretary';
  if (desig.includes('general secretary') || desig.includes('secretary') || uname === 'gensec') {
    return 'general_secretary';
  }
  if (user.role === 'executive' || official?.category === 'executive') return 'chairman';
  if (desig.includes('member') && !desig.includes('executive') && !desig.includes('conven')) {
    return 'wing_member';
  }
  if (user.role === 'convener' || desig.includes('conven')) return 'wing_convenor';
  return user.role === 'student' ? 'student' : 'wing_member';
}

export function getEffectivePermissions(user, settings = {}, unionOfficials = []) {
  const posKey = resolvePositionKey(user, unionOfficials);
  const customMatrix = settings?.permissionsMatrix || {};
  const defaults = DEFAULT_PERMISSIONS_MATRIX[posKey] || DEFAULT_PERMISSIONS_MATRIX.wing_member;
  const overrides = customMatrix[posKey] || {};
  const userOverrides = user?.permissions || {};
  return { ...defaults, ...overrides, ...userOverrides };
}

export function isChairmanOrSecretary(user, unionOfficials = []) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const key = resolvePositionKey(user, unionOfficials);
  return ['chairman', 'general_secretary', 'vice_chairman', 'joint_secretary'].includes(key);
}

export function isTreasurerUser(user, unionOfficials = []) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return resolvePositionKey(user, unionOfficials) === 'treasurer';
}

export function getUserWingIds(user, wings = [], unionOfficials = []) {
  if (!user) return [];
  const matches = (unionOfficials || []).filter(
    (o) =>
      o.id === user.officialId ||
      o.id === user.id ||
      (user.studentId && o.studentId === user.studentId) ||
      (user.cicNo && o.cicNo && String(o.cicNo).toLowerCase() === String(user.cicNo).toLowerCase()) ||
      (user.username && o.username && o.username.toLowerCase() === user.username.toLowerCase())
  );

  const ids = new Set();
  const normalizeStr = (s) => String(s || '').toLowerCase().replace(/[-_\s]+/g, '');
  const pushWingId = (val) => {
    if (!val || val === 'all') return;
    if (Array.isArray(val)) {
      val.forEach(pushWingId);
      return;
    }
    const raw = String(val).trim();
    const norm = normalizeStr(raw);
    const matched = (wings || []).find(
      (w) =>
        w.id === raw ||
        normalizeStr(w.id) === norm ||
        (w.code && normalizeStr(w.code) === norm) ||
        (w.shortName && normalizeStr(w.shortName) === norm) ||
        (w.name && normalizeStr(w.name) === norm)
    );
    ids.add(matched ? matched.id : raw);
  };

  pushWingId(user.assignedWingIds);
  pushWingId(user.wingIds);
  pushWingId(user.assignedWingId);
  pushWingId(user.wingId);

  matches.forEach((m) => {
    pushWingId(m.assignedWingIds);
    pushWingId(m.wingIds);
    pushWingId(m.assignedWingId);
    pushWingId(m.wingId);
  });

  // Fallback keyword match from username/designation when official has no explicit wing ID
  if (ids.size === 0 && (user.role === 'convener' || matches.some((m) => m.category === 'convener'))) {
    const hint = `${user.username || ''} ${user.designation || ''} ${matches.map((m) => `${m.username || ''} ${m.designation || ''}`).join(' ')}`.toLowerCase();
    const fallbackWing = (wings || []).find(
      (w) =>
        ((hint.includes('fine') || hint.includes('art') || hint.includes('faw') || hint.includes('summit')) &&
          (w.isSummitModule || w.id === 'fine_arts' || w.id === 'fine-arts' || String(w.name || '').toLowerCase().includes('fine'))) ||
        ((hint.includes('sport') || hint.includes('sgw')) &&
          (w.id === 'sports' || w.id === 'sports-wing' || String(w.name || '').toLowerCase().includes('sport')))
    );
    if (fallbackWing) ids.add(fallbackWing.id);
    else if (hint.includes('fine') || hint.includes('art') || hint.includes('summit')) ids.add('fine_arts');
  }

  // Check wing member arrays stored on wing docs as well
  (wings || []).forEach((w) => {
    const members = Array.isArray(w.memberIds) ? w.memberIds : [];
    if (
      (user.studentId && members.includes(user.studentId)) ||
      (user.id && members.includes(user.id))
    ) {
      ids.add(w.id);
    }
  });

  return Array.from(ids);
}

export function hasPermission(user, permKey, { settings = {}, unionOfficials = [], wingId = null, wings = [] } = {}) {
  if (!user) return false;
  if (user.role === 'admin') return true;

  const perms = getEffectivePermissions(user, settings, unionOfficials);
  const val = perms[permKey];
  if (!val) return false;
  if (val === true || val === 'all') return true;
  if (val === 'own') return true;

  if (val === 'own_wing') {
    if (!wingId || wingId === 'all') {
      const userWings = getUserWingIds(user, wings, unionOfficials);
      return userWings.length > 0;
    }
    const userWings = getUserWingIds(user, wings, unionOfficials);
    return userWings.includes(wingId);
  }
  return false;
}
