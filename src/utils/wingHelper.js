/**
 * Wing Identification & Dashboard Routing Helper
 * Majlis Umariyya Wafy College - MUSF Students' Union
 */

export const resolveConvenerWing = (user, wings = [], unionOfficials = []) => {
  if (!user) return null;

  // 1. Find matching official record from unionOfficials list
  const matchingOfficial = (unionOfficials || []).find(o =>
    (o.username && o.username.toLowerCase() === user.username?.toLowerCase()) ||
    (o.id && o.id === user.id) ||
    (o.studentId && (o.studentId === user.id || o.studentId === user.studentId)) ||
    (o.cicNo && (o.cicNo === user.cicNo || o.cicNo === user.username))
  );

  const rawCandidates = [
    user.assignedWingId,
    ...(Array.isArray(user.assignedWingIds) ? user.assignedWingIds : []),
    user.wingId,
    user.wing,
    user.wingName,
    matchingOfficial?.assignedWingId,
    ...(Array.isArray(matchingOfficial?.assignedWingIds) ? matchingOfficial.assignedWingIds : []),
    matchingOfficial?.wingId,
    user.designation,
    matchingOfficial?.designation,
    user.username
  ].filter(Boolean).map(s => String(s).toLowerCase().trim());

  const matchesKeyword = (kw) => rawCandidates.some(c => c.includes(kw.toLowerCase()));

  // 2. Direct exact Wing ID match against available wings
  if (Array.isArray(wings) && wings.length > 0) {
    for (const w of wings) {
      if (rawCandidates.some(c =>
        c === w.id.toLowerCase() ||
        c === w.name.toLowerCase() ||
        c === w.shortName?.toLowerCase() ||
        c === w.code?.toLowerCase()
      )) {
        return w;
      }
    }
  }

  // 3. Keyword / substring based matching
  if (matchesKeyword('sport') || matchesKeyword('sgw')) {
    return wings.find(w => w.id === 'sports') || {
      id: 'sports',
      name: 'Sports & Games Wing',
      shortName: 'Sports',
      color: '#D97706',
      icon: 'Trophy',
      description: 'Annual athletic meets, football, cricket, badminton, volleyball, and physical wellness'
    };
  }

  if (matchesKeyword('fine') || matchesKeyword('art') || matchesKeyword('faw') || matchesKeyword('summit')) {
    return wings.find(isFineArtsWing) || {
      id: 'fine_arts',
      name: 'Fine Arts Wing',
      shortName: 'Fine Arts',
      color: '#0E7C86',
      icon: 'Palette',
      isSummitModule: true,
      description: 'Arts, cultural summits, creative performances, master literary & stage competitions'
    };
  }

  if (matchesKeyword('lit') || matchesKeyword('publicat') || matchesKeyword('lpw')) {
    return wings.find(w => w.id === 'literary') || {
      id: 'literary',
      name: 'Literary & Publication Wing',
      shortName: 'Literary',
      color: '#334E73',
      icon: 'BookOpen',
      description: 'College magazines, journals, debates, speeches, and creative writing colloquiums'
    };
  }

  if (matchesKeyword('dawah') || matchesKeyword('social') || matchesKeyword('ssdw')) {
    return wings.find(w => w.id === 'dawah') || {
      id: 'dawah',
      name: "Social Service & Da'wah Wing",
      shortName: "Da'wah & Social",
      color: '#10B981',
      icon: 'HeartHandshake',
      description: "Community outreach, charity missions, social service camps, and ethical da'wah drives"
    };
  }

  if (matchesKeyword('acad') || matchesKeyword('research') || matchesKeyword('arw')) {
    return wings.find(w => w.id === 'academic') || {
      id: 'academic',
      name: 'Academic & Research Wing',
      shortName: 'Academic',
      color: '#6366F1',
      icon: 'GraduationCap',
      description: 'Scholarly paper presentations, intellectual symposiums, research circles, and seminars'
    };
  }

  if (matchesKeyword('media') || matchesKeyword('it') || matchesKeyword('mitw')) {
    return wings.find(w => w.id === 'media') || {
      id: 'media',
      name: 'Media & IT Wing',
      shortName: 'Media & IT',
      color: '#8B5CF6',
      icon: 'Camera',
      description: 'Campus multimedia, web management, event photography, graphic design & digital broadcasting'
    };
  }

  // 4. Default fallback: generic unprivileged wing (never default to wings[0] as that granted Fine Arts permissions to everyone)
  return {
    id: 'general',
    name: 'Union Wing',
    shortName: 'Wing',
    color: '#0E7C86',
    icon: 'Folder',
    description: 'Autonomous Wing Programs & Co-curricular Operations'
  };
};

export const isMandatoryWing = (wing) => {
  if (!wing) return false;
  const id = String(wing.id || '').toLowerCase().trim();
  const name = String(wing.name || '').toLowerCase().trim();
  const code = String(wing.code || '').toLowerCase().trim();
  return (
    wing.isMandatory === true ||
    wing.isSummitModule === true ||
    id === 'fine_arts' ||
    id === 'fine-arts' ||
    id === 'sports' ||
    id === 'sports-wing' ||
    code === 'faw' ||
    code === 'sgw' ||
    name.includes('fine art') ||
    name.includes('sport')
  );
};

export const isSportsWingConvener = (user, wings = [], unionOfficials = []) => {
  if (!user) return false;
  if (user.role === 'admin') return true;

  const wId = String(user.wingId || user.assignedWingId || '').toLowerCase().trim();
  const wIds = Array.isArray(user.wingIds) ? user.wingIds.map((id) => String(id).toLowerCase().trim()) : [];
  if (wId === 'sports' || wId === 'sports-wing' || wIds.includes('sports')) return true;

  const desig = String(user.designation || '').toLowerCase();
  if (desig.includes('sport') || desig.includes('sgw')) return true;

  const matchingOfficial = (unionOfficials || []).find(
    (o) =>
      (o.username && o.username.toLowerCase() === user.username?.toLowerCase()) ||
      (o.id && o.id === user.id) ||
      (o.studentId && (o.studentId === user.id || o.studentId === user.studentId)) ||
      (o.cicNo && (o.cicNo === user.cicNo || o.cicNo === user.username))
  );
  if (matchingOfficial) {
    const offWId = String(matchingOfficial.wingId || matchingOfficial.assignedWingId || '').toLowerCase().trim();
    if (offWId === 'sports' || offWId === 'sports-wing') return true;
    const offDesig = String(matchingOfficial.designation || '').toLowerCase();
    if (offDesig.includes('sport') || offDesig.includes('sgw')) return true;
  }

  return false;
};

export const isFineArtsWing = (wing) => {
  if (!wing) return false;
  const id = String(wing.id || '').toLowerCase().trim();
  const name = String(wing.name || '').toLowerCase().trim();
  const shortName = String(wing.shortName || '').toLowerCase().trim();
  const code = String(wing.code || '').toLowerCase().trim();
  return (
    wing.isSummitModule === true ||
    id === 'fine_arts' ||
    id === 'fine-arts' ||
    id.includes('fine') ||
    id.includes('art') ||
    id.includes('summit') ||
    code === 'faw' ||
    shortName.includes('fine') ||
    shortName.includes('art') ||
    name.includes('fine') ||
    name.includes('art') ||
    name.includes('summit') ||
    name.includes('കല') ||
    name.includes('ഫൈൻ') ||
    name.includes('ആർട്സ്')
  );
};

export const isFineArtsWingConvener = (user, wings = [], unionOfficials = []) => {
  if (!user) return false;
  // Admin always has oversight authority
  if (user.role === 'admin') return true;

  // 1. Check direct wing association on user
  const wId = String(user.wingId || user.assignedWingId || '').toLowerCase().trim();
  const wIds = Array.isArray(user.wingIds)
    ? user.wingIds.map((id) => String(id).toLowerCase().trim())
    : [];
  const assignedWIds = Array.isArray(user.assignedWingIds)
    ? user.assignedWingIds.map((id) => String(id).toLowerCase().trim())
    : [];

  if (
    wId === 'fine_arts' ||
    wId === 'fine-arts' ||
    wIds.includes('fine_arts') ||
    wIds.includes('fine-arts') ||
    assignedWIds.includes('fine_arts') ||
    assignedWIds.includes('fine-arts')
  ) {
    return true;
  }

  // 2. Check user.wings array (e.g. enrolled student or member)
  if (Array.isArray(user.wings) && user.wings.some(isFineArtsWing)) {
    return true;
  }

  // 3. Match official record from unionOfficials
  const matchingOfficial = (unionOfficials || []).find(
    (o) =>
      (o.username && o.username.toLowerCase() === user.username?.toLowerCase()) ||
      (o.id && o.id === user.id) ||
      (o.studentId && (o.studentId === user.id || o.studentId === user.studentId)) ||
      (o.cicNo && (o.cicNo === user.cicNo || o.cicNo === user.username))
  );

  if (matchingOfficial) {
    const offWId = String(matchingOfficial.wingId || matchingOfficial.assignedWingId || '').toLowerCase().trim();
    const offWIds = Array.isArray(matchingOfficial.assignedWingIds)
      ? matchingOfficial.assignedWingIds.map((id) => String(id).toLowerCase().trim())
      : [];
    if (
      offWId === 'fine_arts' ||
      offWId === 'fine-arts' ||
      offWIds.includes('fine_arts') ||
      offWIds.includes('fine-arts')
    ) {
      return true;
    }

    const offDesig = String(matchingOfficial.designation || '').toLowerCase();
    if (offDesig.includes('fine') || offDesig.includes('art') || offDesig.includes('summit')) {
      return true;
    }
  }

  // 4. Keyword checks on designation and username
  const desig = String(user.designation || '').toLowerCase();
  const username = String(user.username || '').toLowerCase();
  if (
    desig.includes('fine art') ||
    desig.includes('summit') ||
    username.includes('fine_art') ||
    username.includes('finearts')
  ) {
    return true;
  }

  return false;
};

/**
 * Universal meeting wing matcher.
 * Accurately determines if a meeting's wingId matches the targeted wing or is union-wide.
 */
export const matchesMeetingWing = (meetingWingId, targetWingId, wingsMap = {}) => {
  if (!targetWingId || targetWingId === 'all') return true;
  const pWing = String(meetingWingId || '').toLowerCase().trim();
  const selWing = String(targetWingId || '').toLowerCase().trim();
  // Union-wide or unassigned minutes are visible across all wings
  if (!pWing || pWing === 'all' || pWing === 'union' || pWing === 'general') return true;
  if (pWing === selWing) return true;
  const normP = pWing.replace(/[-_\s]+/g, '');
  const normSel = selWing.replace(/[-_\s]+/g, '');
  if (normP === normSel) return true;
  if ((normP.includes('fineart') || normP.includes('summit')) && (normSel.includes('fineart') || normSel.includes('summit'))) return true;
  if (normP.includes('sport') && normSel.includes('sport')) return true;

  const currentWing = wingsMap[targetWingId] || Object.values(wingsMap).find(w => String(w.id || '').toLowerCase() === selWing);
  const meetingWing = wingsMap[meetingWingId] || Object.values(wingsMap).find(w => String(w.id || '').toLowerCase() === pWing);

  if (currentWing && meetingWing && currentWing.id === meetingWing.id) return true;

  if (currentWing) {
    const wCode = String(currentWing.code || '').toLowerCase().trim();
    const wName = String(currentWing.name || '').toLowerCase().trim();
    const wShort = String(currentWing.shortName || '').toLowerCase().trim();
    if (wCode && (pWing === wCode || normP === wCode.replace(/[-_\s]+/g, ''))) return true;
    if (wShort && normP === wShort.replace(/[-_\s]+/g, '')) return true;
    if (wName && normP === wName.replace(/[-_\s]+/g, '')) return true;
  }

  if (meetingWing) {
    const mCode = String(meetingWing.code || '').toLowerCase().trim();
    const mName = String(meetingWing.name || '').toLowerCase().trim();
    const mShort = String(meetingWing.shortName || '').toLowerCase().trim();
    if (mCode && (selWing === mCode || normSel === mCode.replace(/[-_\s]+/g, ''))) return true;
    if (mShort && normSel === mShort.replace(/[-_\s]+/g, '')) return true;
    if (mName && normSel === mName.replace(/[-_\s]+/g, '')) return true;
  }

  return false;
};
