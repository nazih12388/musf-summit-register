import {
  computeComprehensiveReport,
  extractMonthKey,
  formatMonthLabel,
  normalizeAttendanceSession
} from './reportCalculations';
import { formatWingDisplayName, toSentenceCase, toTitleCase } from './format';
import { resolveDriveImageUrl, getDriveImageFallbackUrl } from '../services/driveUploadService';

export const ACTIVITY_CATEGORIES = [
  'Academic',
  'Sports',
  'Arts',
  'Social service',
  'Other'
];

export const ACTIVITY_LEVELS = [
  'College',
  'District',
  'State',
  'National'
];

export const DEFAULT_ACTIVITY_POINTS_SCALE = {
  College: 5,
  District: 10,
  State: 15,
  National: 20,
  Other: 5
};

export function getActivityPointsScale(settings = {}) {
  const custom = settings?.activityPointsScale || {};
  return {
    College: Number(custom.College ?? DEFAULT_ACTIVITY_POINTS_SCALE.College),
    District: Number(custom.District ?? DEFAULT_ACTIVITY_POINTS_SCALE.District),
    State: Number(custom.State ?? DEFAULT_ACTIVITY_POINTS_SCALE.State),
    National: Number(custom.National ?? DEFAULT_ACTIVITY_POINTS_SCALE.National),
    Other: Number(custom.Other ?? DEFAULT_ACTIVITY_POINTS_SCALE.Other)
  };
}

export function getSuggestedActivityPoints(level, category, settings = {}) {
  const scale = getActivityPointsScale(settings);
  if (level && scale[level] !== undefined && !Number.isNaN(scale[level])) {
    return Number(scale[level]);
  }
  if (category === 'Other') return Number(scale.Other ?? 5);
  return 5;
}

/**
 * Collects all uploaded posters across wings (`banners` collection) sorted newest first.
 */
export function collectAllWingPosters(banners = [], wings = []) {
  const wingsMap = Object.fromEntries((wings || []).map((w) => [w.id, w]));
  return (banners || [])
    .filter((b) => b && (b.imageUrl || b.title))
    .map((b, idx) => {
      const w = b.wingId && b.wingId !== 'all' ? wingsMap[b.wingId] : null;
      const rawUrl = b.imageUrl || '';
      const resolvedUrl = resolveDriveImageUrl(rawUrl);
      const fallbackUrl = getDriveImageFallbackUrl(rawUrl);
      const dateStr = String(b.date || b.createdAt || '').slice(0, 10);
      return {
        ...b,
        id: b.id || `poster_${idx}`,
        wingId: b.wingId || 'all',
        wingName: w ? formatWingDisplayName(w.shortName || w.name) : 'MUSF Union',
        wingColor: w?.color || '#0E7C86',
        title: b.title || b.badge || 'Union poster',
        date: dateStr,
        sortKey: String(b.createdAt || b.updatedAt || b.date || ''),
        imageUrl: resolvedUrl,
        fallbackImageUrl: fallbackUrl,
        rawImageUrl: rawUrl
      };
    })
    .sort((a, b) => b.sortKey.localeCompare(a.sortKey));
}

function getScopedSummitIds(summitId, summits = []) {
  if (!summitId || summitId === 'all') {
    return new Set((summits || []).map((s) => s.id));
  }
  return new Set([summitId]);
}

function getStudentEntryIdsForSummit({ summitId, programs = [], entries = [], summits = [] }) {
  const scopedIds = getScopedSummitIds(summitId, summits);
  const progSummitMap = {};
  (programs || []).forEach((p) => {
    if (p?.id) progSummitMap[p.id] = p.summitId;
  });

  const participatedStudents = new Set();
  const programCountByStudent = {};

  (entries || []).forEach((e) => {
    const sId = e?.summitId || progSummitMap[e?.programId];
    if (summitId !== 'all' && !scopedIds.has(sId)) return;

    const addSid = (sid) => {
      if (!sid) return;
      participatedStudents.add(sid);
      programCountByStudent[sid] = (programCountByStudent[sid] || 0) + 1;
    };

    if (e.studentId) addSid(e.studentId);
    if (Array.isArray(e.memberIds)) e.memberIds.forEach(addSid);
    if (Array.isArray(e.members)) {
      e.members.forEach((m) => addSid(typeof m === 'string' ? m : m?.id || m?.studentId));
    }
  });

  return { participatedStudents, programCountByStudent };
}

/**
 * Classes Insights using the EXACT same reportCalculations single source of truth as Reports.
 */
export function computeDirectorClassesInsights({
  summitId = 'all',
  students = [],
  classes = [],
  teams = [],
  summits = [],
  programs = [],
  entries = [],
  marks = [],
  attendance = [],
  settings = {}
}) {
  const scopedSummits =
    summitId === 'all' ? summits : (summits || []).filter((s) => s.id === summitId);
  const activeStudents = (students || []).filter((s) => !s.isArchived);

  const report = computeComprehensiveReport({
    summits: scopedSummits,
    programs,
    entries,
    marks,
    attendance,
    students: activeStudents,
    classes,
    teams,
    fields: [],
    settings,
    periodMonths: []
  });

  const { participatedStudents, programCountByStudent } = getStudentEntryIdsForSummit({
    summitId,
    programs,
    entries,
    summits: scopedSummits
  });

  const studentReportById = Object.fromEntries(
    (report.studentReports || []).map((sr) => [sr.id, sr])
  );

  const classRows = (classes || []).map((cl) => {
    const clStudents = activeStudents.filter((s) => s.classId === cl.id);
    const totalCount = clStudents.length;
    const participatingCount = clStudents.filter((s) => participatedStudents.has(s.id)).length;
    const participationPct =
      totalCount > 0 ? Math.round((participatingCount / totalCount) * 100) : 0;

    const clRep = (report.classReports || []).find((cr) => cr.classId === cl.id);
    const totalMarks = clRep?.totalMarks || 0;
    const avgMarksPerStudent = totalCount > 0 ? Number((totalMarks / totalCount).toFixed(2)) : 0;

    const totalProgsInClass = clStudents.reduce(
      (sum, s) => sum + (programCountByStudent[s.id] || 0),
      0
    );
    const avgProgramsPerStudent =
      totalCount > 0 ? Number((totalProgsInClass / totalCount).toFixed(2)) : 0;

    const hasAttendance = Boolean(clRep?.hasMarkedAttendance);
    const attendancePct = hasAttendance
      ? Math.round(clRep?.attendancePercentage || 0)
      : null;

    return {
      classId: cl.id,
      className: toSentenceCase(cl.name || cl.id),
      studentCount: totalCount,
      participatingCount,
      participationPct,
      avgMarksPerStudent,
      totalMarks: Number(totalMarks.toFixed(1)),
      avgProgramsPerStudent,
      attendancePct: attendancePct ?? 0,
      hasAttendance
    };
  });

  // Top 3 lists for selected summit
  const enrichedStudents = activeStudents.map((st) => {
    const sr = studentReportById[st.id];
    const cl = (classes || []).find((c) => c.id === st.classId);
    const progCount = programCountByStudent[st.id] || 0;
    return {
      studentId: st.id,
      name: toTitleCase(st.name || 'Student'),
      className: cl?.name || st.className || 'Class',
      marksTotal: Number((sr?.totalMarksObtained || 0).toFixed(1)),
      programCount: progCount,
      hasAttendance: Boolean(sr?.overallHasMarkedAttendance),
      attendancePct: sr?.overallHasMarkedAttendance
        ? Math.round(sr.overallAttendancePercentage || 0)
        : 0
    };
  });

  const topMarks = [...enrichedStudents]
    .filter((s) => s.marksTotal > 0)
    .sort((a, b) => b.marksTotal - a.marksTotal)
    .slice(0, 3);

  const topPrograms = [...enrichedStudents]
    .filter((s) => s.programCount > 0)
    .sort((a, b) => b.programCount - a.programCount || b.marksTotal - a.marksTotal)
    .slice(0, 3);

  const topAttendance = [...enrichedStudents]
    .filter((s) => s.hasAttendance && s.attendancePct > 0)
    .sort((a, b) => b.attendancePct - a.attendancePct || b.marksTotal - a.marksTotal)
    .slice(0, 3);

  return {
    classRows,
    topMarks,
    topPrograms,
    topAttendance,
    report
  };
}

/**
 * Union Insights: Participation %, Average attendance, Wing programs conducted (strictly separated),
 * Activity points given, Monthly wing-program chart, and House teams participation.
 */
export function computeDirectorUnionInsights({
  summitId = 'all',
  monthKey = 'all',
  selectedDates = [],
  students = [],
  teams = [],
  summits = [],
  programs = [],
  entries = [],
  attendance = [],
  wingPrograms = [],
  wings = [],
  activityRequests = [],
  summaryDoc = null
}) {
  const activeStudents = (students || []).filter((s) => !s.isArchived);
  const today = new Date().toISOString().slice(0, 10);
  const dateSet = new Set(Array.isArray(selectedDates) ? selectedDates.filter(Boolean) : []);
  const hasDateFilter = dateSet.size > 0;
  const hasMonthFilter = Boolean(monthKey && monthKey !== 'all');

  const matchesTimeScope = (dateStr) => {
    const clean = String(dateStr || '').slice(0, 10);
    if (hasDateFilter) return clean ? dateSet.has(clean) : false;
    if (hasMonthFilter) return clean ? clean.startsWith(monthKey) : false;
    return true;
  };

  const scopedSummits =
    summitId === 'all' ? summits : (summits || []).filter((s) => s.id === summitId);

  const { participatedStudents } = getStudentEntryIdsForSummit({
    summitId,
    programs,
    entries,
    summits: scopedSummits
  });

  // Wing-program participation scoped by selected month / dates (when summitId === 'all')
  const nonMeetingWingProgsAll = (wingPrograms || []).filter(
    (wp) => wp && wp.status !== 'cancelled' && wp.type !== 'meeting'
  );
  const nonMeetingWingProgs = nonMeetingWingProgsAll.filter((wp) => matchesTimeScope(wp.date));

  if (summitId === 'all') {
    const wingParticipated = new Set();
    nonMeetingWingProgs.forEach((wp) => {
      (wp.registeredStudents || []).forEach((sid) => sid && wingParticipated.add(sid));
      (wp.participants || []).forEach((p) => {
        const sid = typeof p === 'string' ? p : p?.studentId || p?.id;
        if (sid) wingParticipated.add(sid);
      });
    });
    if (hasMonthFilter || hasDateFilter) {
      participatedStudents.clear();
    }
    wingParticipated.forEach((sid) => participatedStudents.add(sid));
  }

  const participationPct =
    activeStudents.length > 0
      ? Math.round((participatedStudents.size / activeStudents.length) * 100)
      : 0;

  // Average attendance across the 3 sessions (START, MID, END)
  const scopedSummitIds = new Set(scopedSummits.map((s) => s.id));
  let attPresent = 0;
  let attMarked = 0;
  (attendance || []).forEach((a) => {
    if (summitId !== 'all' && a.summitId && !scopedSummitIds.has(a.summitId)) return;
    const st = String(a.status || '').trim().toLowerCase();
    if (!st || st === 'not marked') return;
    const sess = normalizeAttendanceSession(a.session);
    if (!['START', 'MID', 'END'].includes(sess)) return;
    attMarked += 1;
    if (st === 'present' || st === 'attended' || st === 'late' || st === 'excused') {
      attPresent += 1;
    }
  });
  const averageAttendancePct = attMarked > 0 ? Math.round((attPresent / attMarked) * 100) : null;

  const wingProgsConducted = nonMeetingWingProgs.filter(
    (wp) => wp.status === 'completed' || (wp.date && wp.date < today && wp.status !== 'upcoming')
  );

  const monthBuckets = {};
  nonMeetingWingProgsAll
    .filter((wp) => wp.status === 'completed' || (wp.date && wp.date < today && wp.status !== 'upcoming'))
    .forEach((wp) => {
      const mKey = extractMonthKey(wp.date);
      if (!mKey) return;
      monthBuckets[mKey] = (monthBuckets[mKey] || 0) + 1;
    });

  const programsPerMonth = Object.entries(monthBuckets)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([ym, count]) => ({
      ym,
      label: formatMonthLabel(ym).split(' ')[0].slice(0, 3),
      fullLabel: formatMonthLabel(ym),
      count
    }));

  // Activity points given (scoped to month/dates if active, otherwise summary doc with fallback)
  const scopedApprovedReqs = (activityRequests || []).filter(
    (r) => r.status === 'approved' && matchesTimeScope(r.date || r.verifiedAt)
  );
  const computedActivityPoints = scopedApprovedReqs.reduce(
    (sum, r) => sum + (Number(r.points) || 0),
    0
  );
  const studentPointsSum = activeStudents.reduce(
    (sum, s) => sum + (Number(s.activityPoints) || 0),
    0
  );
  const activityPointsGiven =
    !hasMonthFilter && !hasDateFilter && summaryDoc?.totalActivityPointsGiven != null
      ? summaryDoc.totalActivityPointsGiven
      : hasMonthFilter || hasDateFilter
        ? computedActivityPoints
        : Math.max(computedActivityPoints, studentPointsSum);

  // House teams participation bar list (strictly for Summit scope)
  const houseTeamRows = (teams || []).map((tm) => {
    const members = activeStudents.filter((s) => s.teamId === tm.id);
    const activeMembers = members.filter((s) => participatedStudents.has(s.id)).length;
    const pct = members.length > 0 ? Math.round((activeMembers / members.length) * 100) : 0;
    return {
      teamId: tm.id,
      name: tm.name || 'Team',
      color: tm.color || '#0E7C86',
      totalMembers: members.length,
      participatingMembers: activeMembers,
      pct
    };
  });

  // Sub-committees graph rows (strictly for Union Insights)
  const subCommitteeGraphRows = (wings || []).map((w) => {
    const wProgs = nonMeetingWingProgs.filter((wp) => wp.wingId === w.id);
    const conducted = wProgs.filter(
      (wp) => wp.status === 'completed' || (wp.date && wp.date < today && wp.status !== 'upcoming')
    ).length;
    const upcoming = Math.max(0, wProgs.length - conducted);
    const reachedSet = new Set();
    wProgs.forEach((wp) => {
      (wp.registeredStudents || []).forEach((sid) => sid && reachedSet.add(sid));
      (wp.participants || []).forEach((p) => {
        const sid = typeof p === 'string' ? p : p?.studentId || p?.id;
        if (sid) reachedSet.add(sid);
      });
    });
    return {
      wingId: w.id,
      name: formatWingDisplayName(w.shortName || w.name),
      fullName: formatWingDisplayName(w.name),
      color: w.color || '#0E7C86',
      totalPrograms: wProgs.length,
      conductedCount: conducted,
      upcomingCount: upcoming,
      studentsReached: reachedSet.size
    };
  });

  return {
    participationPct,
    participatedCount: participatedStudents.size,
    totalStudents: activeStudents.length,
    averageAttendancePct,
    hasAttendance: attMarked > 0,
    wingProgramsConducted: wingProgsConducted.length,
    wingProgramsTotal: nonMeetingWingProgs.length,
    summitProgramsConducted: (programs || []).filter((p) => {
      if (summitId !== 'all' && p.summitId !== summitId) return false;
      return p.status === 'published' || p.status === 'completed';
    }).length,
    activityPointsGiven,
    programsPerMonth,
    houseTeamRows,
    subCommitteeGraphRows
  };
}

/**
 * Sub-committee Insights: strictly counts wingPrograms + files per sub-committee (summit programs kept separate).
 */
export function computeDirectorWingsInsights({
  wings = [],
  wingPrograms = [],
  monthKey = 'all',
  selectedDates = []
}) {
  const today = new Date().toISOString().slice(0, 10);
  const dateSet = new Set(Array.isArray(selectedDates) ? selectedDates.filter(Boolean) : []);
  const hasDateFilter = dateSet.size > 0;
  const hasMonthFilter = Boolean(monthKey && monthKey !== 'all');

  const matchesTimeScope = (dateStr) => {
    const clean = String(dateStr || '').slice(0, 10);
    if (hasDateFilter) return clean ? dateSet.has(clean) : false;
    if (hasMonthFilter) return clean ? clean.startsWith(monthKey) : false;
    return true;
  };

  const rows = (wings || []).map((w) => {
    const wProgs = (wingPrograms || []).filter(
      (wp) =>
        wp.wingId === w.id &&
        wp.status !== 'cancelled' &&
        wp.type !== 'meeting' &&
        matchesTimeScope(wp.date)
    );
    const conducted = wProgs.filter(
      (wp) => wp.status === 'completed' || (wp.date && wp.date < today && wp.status !== 'upcoming')
    ).length;
    const upcomingCount = Math.max(0, wProgs.length - conducted);

    const reachedSet = new Set();
    let fallbackCount = 0;
    let progAttachmentsCount = 0;
    wProgs.forEach((wp) => {
      if (wp.documentationUrl || wp.fileUrl || wp.documentUrl || wp.guideUrl || wp.posterUrl) {
        progAttachmentsCount += 1;
      }
      if (Array.isArray(wp.attachments)) {
        progAttachmentsCount += wp.attachments.length;
      }
      if (Array.isArray(wp.registeredStudents) && wp.registeredStudents.length > 0) {
        wp.registeredStudents.forEach((sid) => sid && reachedSet.add(sid));
      } else if (Array.isArray(wp.participants) && wp.participants.length > 0) {
        wp.participants.forEach((p) => {
          const sid = typeof p === 'string' ? p : p?.studentId || p?.id;
          if (sid) reachedSet.add(sid);
        });
      } else if (Number(wp.participantCount) > 0) {
        fallbackCount += Number(wp.participantCount);
      }
    });

    const directFilesCount =
      (Array.isArray(w.documents) ? w.documents.length : 0) +
      (Array.isArray(w.files) ? w.files.length : 0) +
      (Array.isArray(w.wingFiles) ? w.wingFiles.length : 0);

    const studentsReached = Math.max(reachedSet.size, fallbackCount);

    return {
      id: w.id,
      name: formatWingDisplayName(w.name),
      shortName: formatWingDisplayName(w.shortName || w.name),
      color: w.color || '#0E7C86',
      programsCount: wProgs.length,
      conductedCount: conducted,
      upcomingCount,
      filesCount: directFilesCount + progAttachmentsCount,
      studentsReached
    };
  });

  const activeWings = rows.filter((r) => r.programsCount > 0);
  const emptyWings = rows.filter((r) => r.programsCount === 0);

  return {
    rows,
    activeWings,
    emptyWings
  };
}
