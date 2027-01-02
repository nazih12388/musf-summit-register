/**
/**
 * Comprehensive Academic Report & Evaluation Calculation Engine
 * MUSF Summit Register - Majlis Umariyya Wafy College
 * 
 * Computes:
 * - Student Summit-Wise Performance (Programs, Marks, Grades, Attendance, Absent/Not Performed)
 * - Period Student Totals (Marks, Max Marks, Marks %, Attendance %, Section Rank, Class Rank, Team Rank)
 * - Class-Wise Evaluations (Grouped by Thamheediyya & Aliya)
 * - Team-Wise Evaluations (Points, Averages, Field Totals, Top 3)
 * - Period Top 10 (Section-wise & Combined)
 * - Multi-Month Trend & Comparison Matrices
 */

export const MONTH_NAMES = {
  '01': 'January', '02': 'February', '03': 'March', '04': 'April',
  '05': 'May', '06': 'June', '07': 'July', '08': 'August',
  '09': 'September', '10': 'October', '11': 'November', '12': 'December'
};

export function extractMonthKey(value) {
  if (!value) return '';
  const raw = String(value).trim();
  const ym = raw.match(/^(\d{4})-(\d{1,2})/);
  if (ym) return `${ym[1]}-${ym[2].padStart(2, '0')}`;
  const dmy = raw.match(/^\d{1,2}[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) return `${dmy[2]}-${dmy[1].padStart(2, '0')}`;
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;
  }
  return '';
}

export function normalizeMarkValue(record) {
  if (!record || typeof record !== 'object') return null;
  const raw = record.marks ?? record.score ?? record.finalMark ?? record.mark;
  if (raw != null && raw !== '' && !Number.isNaN(Number(raw))) {
    return Number(raw);
  }
  if (record.rawMark100 != null && record.rawMark100 !== '' && !Number.isNaN(Number(record.rawMark100))) {
    return Number((Number(record.rawMark100) / 10).toFixed(2));
  }
  return null;
}

export function normalizeAttendanceSession(sessionVal) {
  const s = String(sessionVal || '').trim().toUpperCase();
  if (!s) return '';
  if (s === 'START' || s === '1ST' || s === 'SESSION_1' || s === 'TIER_1') return 'START';
  if (s === 'MID' || s === '2ND' || s === 'SESSION_2' || s === 'TIER_2') return 'MID';
  if (s === 'END' || s === '3RD' || s === 'SESSION_3' || s === 'TIER_3') return 'END';
  return s;
}

export function formatMonthLabel(monthKey) {
  if (!monthKey) return '';
  const [year, month] = monthKey.split('-');
  return `${MONTH_NAMES[month] || month} ${year}`;
}

/**
 * Calculates grade based on marks or percentage
 */
export function getGradeFromScore(score, maxScore = 10, gradeRanges = null) {
  const pct = maxScore > 0 ? (score / maxScore) * 100 : 0;
  if (Array.isArray(gradeRanges) && gradeRanges.length > 0) {
    for (const r of gradeRanges) {
      if (pct >= (r.min || 0)) return r.grade;
    }
  }
  if (pct >= 90) return 'A';
  if (pct >= 70) return 'B';
  if (pct >= 50) return 'C';
  return 'No Grade';
}

/**
 * Computes the 1-based running index and display label of a summit within its month
 */
export function getSummitRunningInfo(summit, allSummits = []) {
  if (!summit) return { runningNumber: 1, label: 'Summit 1', monthLabel: '' };
  const monthKey = summit.month || (summit.date ? summit.date.slice(0, 7) : '');
  const monthSummits = allSummits
    .filter(s => (s.month || (s.date && s.date.slice(0, 7))) === monthKey)
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

  const index = monthSummits.findIndex(s => s.id === summit.id);
  const runningNumber = index >= 0 ? index + 1 : 1;
  const monthLabel = formatMonthLabel(monthKey);
  const label = `${monthLabel} - Summit ${runningNumber}`;

  return {
    runningNumber,
    label,
    monthKey,
    monthLabel,
    totalInMonth: monthSummits.length
  };
}

/**
 * Core Evaluation Calculation Function
 */
export function computeComprehensiveReport({
  summits = [],
  programs = [],
  entries = [],
  marks = [],
  attendance = [],
  students = [],
  classes = [],
  teams = [],
  fields = [],
  settings = {},
  periodMonths = [], // e.g. ['2026-10'] or ['2026-10', '2026-11']
  sectionFilter = 'all', // 'all', 'thamheediyya', 'aliya'
  classFilter = 'all',
  teamFilter = 'all'
}) {
  // 1. Filter Summits in Selected Period
  const activePeriodSummits = summits
    .filter(s => {
      const m = extractMonthKey(s.month) || extractMonthKey(s.date) || extractMonthKey(s.startDate);
      return periodMonths.length === 0 || (m && periodMonths.includes(m));
    })
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

  const periodSummitIds = new Set(activePeriodSummits.map(s => s.id));

  // Pre-calculate running numbers for each summit
  const summitRunningMap = {};
  activePeriodSummits.forEach(s => {
    summitRunningMap[s.id] = getSummitRunningInfo(s, summits);
  });

  // 2. Filter Students
  const filteredStudents = students.filter(st => {
    if (st.isArchived) return false;
    // Section filter
    const cl = classes.find(c => c.id === st.classId);
    const studentSec = cl?.sectionId || st.sectionId || 'thamheediyya';
    if (sectionFilter !== 'all' && studentSec !== sectionFilter) return false;
    // Class filter
    if (classFilter !== 'all' && st.classId !== classFilter) return false;
    // Team filter
    if (teamFilter !== 'all' && st.teamId !== teamFilter) return false;
    return true;
  });

  // Map to easily look up programs & results
  const programMap = {};
  programs.forEach(p => { programMap[p.id] = p; });

  const fieldMap = {};
  fields.forEach(f => { fieldMap[f.id] = f; });

  const teamMap = {};
  teams.forEach(t => { teamMap[t.id] = t; });

  const classMap = {};
  classes.forEach(c => { classMap[c.id] = c; });

  // 3. Compute Student Detailed Performance Block
  const studentReports = filteredStudents.map(st => {
    const cl = classMap[st.classId];
    const tm = teamMap[st.teamId];
    const secId = cl?.sectionId || st.sectionId || 'thamheediyya';
    const secName = secId === 'aliya' ? 'Aliya' : 'Thamheediyya';

      let totalMarksObtained = 0;
      let totalMaxMarks = 0;
      let totalProgramsPerformed = 0;
      let totalSessionsPresent = 0;
      let totalMarkedSessions = 0;

    // Summit-by-summit detailed performance
    const summitPerformances = activePeriodSummits.map(sm => {
      const runInfo = summitRunningMap[sm.id];

      // Match student against entry (handles studentId, cicNo/cic, memberIds, members/participants arrays)
      const stCic = st.cicNo ? String(st.cicNo).trim() : '';
      const matchesStudentRef = (ref) => {
        if (!ref) return false;
        if (typeof ref === 'string') return ref === st.id || (stCic && ref.trim() === stCic);
        return Boolean(
          (st.id && (ref.id === st.id || ref.studentId === st.id)) ||
          (stCic && String(ref.cicNo || ref.cic || '').trim() === stCic)
        );
      };

      // Find entries where this student participated
      const studentEntries = entries.filter(e => {
        if (!e.programId) return false;
        const prog =
          programMap[e.programId] ||
          programs.find(
            (p) =>
              p.summitId === sm.id &&
              (p.id === e.programId || (e.libraryProgramId && p.libraryProgramId === e.libraryProgramId))
          );
        if (!prog || prog.summitId !== sm.id) return false;
        const allowedSecs = Array.isArray(prog.allowedSections) && prog.allowedSections.length > 0
          ? prog.allowedSections
          : (prog.sectionId ? [prog.sectionId] : null);
        if (allowedSecs && st.sectionId && !allowedSecs.includes(st.sectionId)) return false;
        if (e.studentId === st.id) return true;
        if (stCic && String(e.cicNo || e.cic || '').trim() === stCic) return true;
        if (e.memberIds && Array.isArray(e.memberIds) && e.memberIds.includes(st.id)) return true;
        if (Array.isArray(e.members) && e.members.some(matchesStudentRef)) return true;
        if (Array.isArray(e.participants) && e.participants.some(matchesStudentRef)) return true;
        return false;
      });

      // Programs performed in this summit
      const programDetails = studentEntries.map(entry => {
        const prog =
          programMap[entry.programId] ||
          programs.find(
            (p) =>
              p.summitId === sm.id &&
              (p.id === entry.programId || (entry.libraryProgramId && p.libraryProgramId === entry.libraryProgramId))
          );
        const fld = prog ? fieldMap[prog.fieldId] : null;
        const isGroupProg = prog?.type === 'group' || prog?.isGroup;

        // Marks for this entry (non-draft, non-rejected)
        const entryMarks = marks.filter(m => {
          if (m.status === 'rejected' || m.status === 'draft') return false;
          if (m.entryId && entry.id && m.entryId === entry.id) return true;
          if (prog?.id && m.programId === prog.id) {
            if (m.studentId && m.studentId === st.id) return true;
            if (stCic && m.cicNo && String(m.cicNo).trim() === stCic) return true;
            if (isGroupProg && entry.teamId && m.teamId === entry.teamId) return true;
          }
          return false;
        });

        const isEntryAbsent = Boolean(
          entry.isAbsent ||
          String(entry.status || '').toUpperCase() === 'ABSENT' ||
          entryMarks.some(m => m.isAbsent || String(m.status || '').toUpperCase() === 'ABSENT')
        );

        let finalMark = null;
        let isAbsent = isEntryAbsent;

        if (isEntryAbsent) {
          finalMark = 0;
        } else if (entryMarks.length > 0) {
          const approved = entryMarks.filter(m => m.status === 'approved' || m.status === 'edited_by_admin');
          const pool = approved.length > 0 ? approved : entryMarks;
          const numericVals = pool.map(normalizeMarkValue).filter((v) => v != null);
          if (numericVals.length > 0) {
            const sum = numericVals.reduce((acc, v) => acc + v, 0);
            finalMark = sum / numericVals.length;
          }
        } else {
          const fallbackEntryVal = normalizeMarkValue(entry);
          if (fallbackEntryVal != null) {
            finalMark = fallbackEntryVal;
          }
        }

        const isPublished = Boolean(
          prog?.status === 'published' ||
          prog?.isPublished === true ||
          prog?.resultsPublished === true ||
          sm.status === 'published' ||
          sm.isPublished === true ||
          sm.resultsPublished === true
        );

        // Check if explicitly marked absent or not performed
        if (finalMark === null && sm.status === 'completed') {
          isAbsent = true;
          finalMark = 0;
        }

        const maxM = prog?.maxMarks || 10;
        const hasScoredMark = finalMark !== null;
        const score = finalMark !== null ? finalMark : 0;
        const grade = isAbsent ? 'Absent' : getGradeFromScore(score, maxM, settings.gradeRanges);

        const extractCriticText = (rec) =>
          String(
            rec?.critic ?? rec?.remarks ?? rec?.comment ?? rec?.judgeCritic ?? rec?.feedback ?? ''
          ).trim();

        const criticParts = [];
        const seenCritics = new Set();
        (entryMarks || []).forEach((m) => {
          const txt = extractCriticText(m);
          if (txt && !seenCritics.has(txt)) {
            seenCritics.add(txt);
            criticParts.push(txt);
          }
        });
        if (criticParts.length === 0) {
          const entryCritic = extractCriticText(entry);
          if (entryCritic) criticParts.push(entryCritic);
        }
        const critic = criticParts.join(' | ');

        return {
          entryId: entry.id,
          programId: prog?.id || entry.programId,
          programName: prog?.name || 'Program',
          fieldId: prog?.fieldId,
          fieldName: fld?.name || 'General',
          type: prog?.type || 'individual',
          isGroup: Boolean(isGroupProg),
          groupName: entry.groupName || null,
          maxMarks: maxM,
          marksObtained: score,
          hasScoredMark,
          isPublished,
          grade,
          isAbsent,
          critic,
          statusText: isAbsent ? 'Absent / Not Performed' : (hasScoredMark ? `${score.toFixed(1)} / ${maxM}` : 'Pending')
        };
      });

      // Summit total marks
      const smObtainedMarks = programDetails.reduce((sum, p) => sum + p.marksObtained, 0);
      const smMaxMarks = programDetails.reduce((sum, p) => sum + p.maxMarks, 0);
      const smMarksPercentage = smMaxMarks > 0 ? (smObtainedMarks / smMaxMarks) * 100 : 0;

      // Summit attendance (Start, Mid, End)
      const smAttRecords = attendance.filter(
        a => a.summitId === sm.id && (a.studentId === st.id || (stCic && a.cicNo && String(a.cicNo).trim() === stCic))
      );
      const getSessionStatus = (sess) => {
        const rec = smAttRecords.find(r => normalizeAttendanceSession(r.session) === sess);
        return rec ? rec.status : 'Not Marked';
      };

      const startStatus = getSessionStatus('START');
      const midStatus = getSessionStatus('MID');
      const endStatus = getSessionStatus('END');

      const isSessPresent = (status) => {
        if (!status) return false;
        const s = String(status).toLowerCase();
        if (s === 'not marked') return false;
        if (s === 'present' || s === 'attended') return true;
        if (s === 'late' && settings.lateCountsAsPresent !== false) return true;
        if (s === 'excused' && settings.excusedCountsAsPresent !== false) return true;
        return false;
      };

      const markedSessions = [startStatus, midStatus, endStatus].filter(
        (status) => status && String(status).toLowerCase() !== 'not marked'
      );
      const smSessionsPresent = markedSessions.filter(isSessPresent).length;
      const smHasMarkedAttendance = markedSessions.length > 0;
      const smExpectedSessions = smHasMarkedAttendance ? Math.max(3, markedSessions.length) : 0;
      const smAttendancePercentage = smHasMarkedAttendance ? (smSessionsPresent / smExpectedSessions) * 100 : 0;

      // Accumulate totals
      totalMarksObtained += smObtainedMarks;
      totalMaxMarks += smMaxMarks;
      totalProgramsPerformed += programDetails.length;
      totalSessionsPresent += smSessionsPresent;
      totalMarkedSessions += smExpectedSessions;

      return {
        summitId: sm.id,
        summitName: sm.name,
        summitDate: sm.date,
        runningLabel: runInfo.label,
        runningNumber: runInfo.runningNumber,
        programs: programDetails,
        programsCount: programDetails.length,
        obtainedMarks: smObtainedMarks,
        maxMarks: smMaxMarks,
        marksPercentage: smMarksPercentage,
        attendance: {
          start: startStatus,
          mid: midStatus,
          end: endStatus,
          sessionsPresent: smSessionsPresent,
          sessionsMarkedCount: markedSessions.length,
          hasMarkedAttendance: smHasMarkedAttendance,
          percentage: smAttendancePercentage
        }
      };
    });

    const totalPossibleSessions = totalMarkedSessions;
    const overallHasMarkedAttendance = totalMarkedSessions > 0;
    const overallAttendancePercentage = overallHasMarkedAttendance ? (totalSessionsPresent / totalMarkedSessions) * 100 : 0;
    const overallMarksPercentage = totalMaxMarks > 0 ? (totalMarksObtained / totalMaxMarks) * 100 : 0;
    const overallGrade = getGradeFromScore(overallMarksPercentage, 100, settings.gradeRanges);

    // Month-by-month breakdown for selected months report
    const monthWiseMarks = {};
    periodMonths.forEach(mKey => {
      const mSummits = activePeriodSummits.filter(
        s => (extractMonthKey(s.month) || extractMonthKey(s.date) || extractMonthKey(s.startDate)) === mKey
      );
      let mScore = 0;
      mSummits.forEach(sm => {
        const perf = summitPerformances.find(sp => sp.summitId === sm.id);
        if (perf) mScore += perf.obtainedMarks;
      });
      monthWiseMarks[mKey] = mScore;
    });

    return {
      id: st.id,
      name: st.name,
      cicNo: st.cicNo,
      chestNo: st.chestNo,
      classId: st.classId,
      className: cl?.name || 'Class',
      sectionId: secId,
      sectionName: secName,
      teamId: st.teamId,
      teamName: tm?.name || 'Team',
      teamColor: tm?.color || '#0F2A4A',
      isLeader: Boolean(st.isLeader),
      leaderRole: st.leaderRole || null,
      summitPerformances,
      totalProgramsPerformed,
      totalMarksObtained,
      totalMaxMarks,
      overallMarksPercentage,
      overallGrade,
      totalSessionsPresent,
      totalPossibleSessions,
      totalMarkedSessions,
      overallHasMarkedAttendance,
      overallAttendancePercentage,
      monthWiseMarks,
      // Positions will be populated in next step
      overallSectionRank: 1,
      overallRank: 1,
      classRank: 1,
      teamRank: 1
    };
  });

  // 4. Calculate Positions with Ties Sharing the Same Rank
  const assignRanks = (list, key = 'totalMarksObtained') => {
    const sorted = [...list].sort((a, b) => b[key] - a[key]);
    let currentRank = 1;
    sorted.forEach((item, idx) => {
      if (idx > 0 && item[key] < sorted[idx - 1][key]) {
        currentRank = idx + 1;
      }
      item._computedRank = currentRank;
    });
    return sorted;
  };

  // Cross-section Overall Rank
  const sortedOverall = assignRanks(studentReports, 'totalMarksObtained');
  sortedOverall.forEach(s => { s.overallRank = s._computedRank; });

  // Section-Wise Rank
  ['thamheediyya', 'aliya'].forEach(sec => {
    const secStudents = studentReports.filter(s => s.sectionId === sec);
    const sortedSec = assignRanks(secStudents, 'totalMarksObtained');
    sortedSec.forEach(s => { s.overallSectionRank = s._computedRank; });
  });

  // Class-Wise Rank
  classes.forEach(c => {
    const classStudents = studentReports.filter(s => s.classId === c.id);
    const sortedClass = assignRanks(classStudents, 'totalMarksObtained');
    sortedClass.forEach(s => { s.classRank = s._computedRank; });
  });

  // Team-Wise Rank
  teams.forEach(t => {
    const teamStudents = studentReports.filter(s => s.teamId === t.id);
    const sortedTeam = assignRanks(teamStudents, 'totalMarksObtained');
    sortedTeam.forEach(s => { s.teamRank = s._computedRank; });
  });

  // Clean temporary ranking keys
  studentReports.forEach(s => { delete s._computedRank; });

  // Sort student reports primarily by section rank / overall rank
  studentReports.sort((a, b) => a.overallSectionRank - b.overallSectionRank || b.totalMarksObtained - a.totalMarksObtained);

  // 5. Class-Wise Summaries (Strictly filtered by sectionFilter and classFilter)
  let targetClasses = classes;
  if (sectionFilter !== 'all') {
    targetClasses = targetClasses.filter(cl => (cl.sectionId || 'thamheediyya') === sectionFilter);
  }
  if (classFilter !== 'all') {
    targetClasses = targetClasses.filter(cl => cl.id === classFilter);
  }

  const classReports = targetClasses.map(cl => {
    let clStudents = studentReports.filter(s => s.classId === cl.id);
    if (teamFilter !== 'all') {
      clStudents = clStudents.filter(s => s.teamId === teamFilter);
    }
    const count = clStudents.length;
    const totalMarks = clStudents.reduce((acc, s) => acc + s.totalMarksObtained, 0);
    const totalMax = clStudents.reduce((acc, s) => acc + s.totalMaxMarks, 0);
    const marksPct = totalMax > 0 ? (totalMarks / totalMax) * 100 : 0;
    const avgPerStudent = count > 0 ? totalMarks / count : 0;

    const totalSessions = clStudents.reduce((acc, s) => acc + s.totalSessionsPresent, 0);
    const possibleSessions = clStudents.reduce((acc, s) => acc + (s.totalMarkedSessions || 0), 0);
    const attendancePct = possibleSessions > 0 ? (totalSessions / possibleSessions) * 100 : 0;

    // Top 3 students in this class
    const top3 = [...clStudents]
      .sort((a, b) => a.classRank - b.classRank || b.totalMarksObtained - a.totalMarksObtained)
      .slice(0, 3);

    // Month-wise totals
    const monthWiseMarks = {};
    periodMonths.forEach(mKey => {
      monthWiseMarks[mKey] = clStudents.reduce((acc, s) => acc + (s.monthWiseMarks[mKey] || 0), 0);
    });

    return {
      classId: cl.id,
      className: cl.name,
      sectionId: cl.sectionId || 'thamheediyya',
      sectionName: cl.sectionId === 'aliya' ? 'Aliya' : 'Thamheediyya',
      studentCount: count,
      totalMarks,
      totalMaxMarks: totalMax,
      marksPercentage: marksPct,
      averagePerStudent: avgPerStudent,
      attendancePercentage: attendancePct,
      hasMarkedAttendance: possibleSessions > 0,
      top3,
      students: clStudents,
      monthWiseMarks,
      classRank: 1
    };
  });

  // Assign Class Ranks (grouped by section and overall)
  const sortedClasses = assignRanks(classReports, 'totalMarks');
  sortedClasses.forEach(c => { c.classRank = c._computedRank; delete c._computedRank; });

  // 6. Team-Wise Summaries (Strictly filtered by teamFilter, sectionFilter, and classFilter)
  let targetTeams = teams;
  if (teamFilter !== 'all') {
    targetTeams = targetTeams.filter(tm => tm.id === teamFilter);
  }

  const teamReports = targetTeams.map(tm => {
    let tmStudents = studentReports.filter(s => s.teamId === tm.id);
    if (classFilter !== 'all') {
      tmStudents = tmStudents.filter(s => s.classId === classFilter);
    }
    if (sectionFilter !== 'all') {
      tmStudents = tmStudents.filter(s => s.sectionId === sectionFilter);
    }
    const count = tmStudents.length;
    const totalMarks = tmStudents.reduce((acc, s) => acc + s.totalMarksObtained, 0);
    const totalMax = tmStudents.reduce((acc, s) => acc + s.totalMaxMarks, 0);
    const marksPct = totalMax > 0 ? (totalMarks / totalMax) * 100 : 0;
    const avgPerMember = count > 0 ? totalMarks / count : 0;

    const totalSessions = tmStudents.reduce((acc, s) => acc + s.totalSessionsPresent, 0);
    const possibleSessions = tmStudents.reduce((acc, s) => acc + (s.totalMarkedSessions || 0), 0);
    const attendancePct = possibleSessions > 0 ? (totalSessions / possibleSessions) * 100 : 0;

    // Top 3 members in this team
    const top3 = [...tmStudents]
      .sort((a, b) => a.teamRank - b.teamRank || b.totalMarksObtained - a.totalMarksObtained)
      .slice(0, 3);

    // Field-wise totals for this team
    const fieldTotals = {};
    fields.forEach(f => {
      let fMarks = 0;
      tmStudents.forEach(st => {
        st.summitPerformances.forEach(sp => {
          sp.programs.forEach(p => {
            if (p.fieldId === f.id) fMarks += p.marksObtained;
          });
        });
      });
      fieldTotals[f.id] = {
        fieldName: f.name,
        sectionId: f.sectionId,
        marks: fMarks
      };
    });

    // Month-wise totals
    const monthWiseMarks = {};
    periodMonths.forEach(mKey => {
      monthWiseMarks[mKey] = tmStudents.reduce((acc, s) => acc + (s.monthWiseMarks[mKey] || 0), 0);
    });

    return {
      teamId: tm.id,
      teamName: tm.name,
      teamColor: tm.color,
      memberCount: count,
      totalMarks,
      totalMaxMarks: totalMax,
      marksPercentage: marksPct,
      averagePerMember: avgPerMember,
      attendancePercentage: attendancePct,
      hasMarkedAttendance: possibleSessions > 0,
      fieldTotals,
      top3,
      members: tmStudents,
      monthWiseMarks,
      teamRank: 1
    };
  });

  // Assign Team Ranks
  const sortedTeams = assignRanks(teamReports, 'totalMarks');
  sortedTeams.forEach(t => { t.teamRank = t._computedRank; delete t._computedRank; });

  // 7. Top 10 Rankings
  const top10Thamheediyya = studentReports
    .filter(s => s.sectionId === 'thamheediyya')
    .sort((a, b) => a.overallSectionRank - b.overallSectionRank || b.totalMarksObtained - a.totalMarksObtained)
    .slice(0, 10);

  const top10Aliya = studentReports
    .filter(s => s.sectionId === 'aliya')
    .sort((a, b) => a.overallSectionRank - b.overallSectionRank || b.totalMarksObtained - a.totalMarksObtained)
    .slice(0, 10);

  const top10Overall = [...studentReports]
    .sort((a, b) => a.overallRank - b.overallRank || b.totalMarksObtained - a.totalMarksObtained)
    .slice(0, 10);

  // 8. Period Executive Summary
  const totalSummitsCount = activePeriodSummits.length;
  const periodProgramIds = new Set(programs.filter(p => periodSummitIds.has(p.summitId)).map(p => p.id));
  const totalProgramsCount = periodProgramIds.size;
  const uniqueParticipantsCount = new Set(entries.filter(e => periodProgramIds.has(e.programId)).map(e => e.studentId || e.id)).size;
  const collegeTotalMarks = studentReports.reduce((acc, s) => acc + s.totalMarksObtained, 0);
  const collegeTotalMax = studentReports.reduce((acc, s) => acc + s.totalMaxMarks, 0);
  const collegeAvgMarksPct = collegeTotalMax > 0 ? (collegeTotalMarks / collegeTotalMax) * 100 : 0;
  const markedAttStudents = studentReports.filter((s) => s.overallHasMarkedAttendance);
  const collegeAvgAttendancePct = markedAttStudents.length > 0
    ? markedAttStudents.reduce((acc, s) => acc + s.overallAttendancePercentage, 0) / markedAttStudents.length
    : 0;
  let unpublishedMarksCount = 0;
  let publishedMarksCount = 0;
  studentReports.forEach((st) => {
    st.summitPerformances.forEach((sp) => {
      sp.programs.forEach((p) => {
        if (p.hasScoredMark) {
          if (p.isPublished) publishedMarksCount++;
          else unpublishedMarksCount++;
        }
      });
    });
  });

  // 9. Summit-Wise Breakdown (Summit 1 to 5 with team totals)
  const summitBreakdown = activePeriodSummits.map(sm => {
    const runInfo = summitRunningMap[sm.id];
    const smPrograms = programs.filter(p => p.summitId === sm.id);
    const smEntries = entries.filter(e => smPrograms.some(p => p.id === e.programId));
    
    // Team totals in this summit (filtered teams only)
    const teamTotals = {};
    targetTeams.forEach(t => {
      let tMarks = 0;
      studentReports.forEach(st => {
        if (st.teamId === t.id) {
          const perf = st.summitPerformances.find(sp => sp.summitId === sm.id);
          if (perf) tMarks += perf.obtainedMarks;
        }
      });
      teamTotals[t.id] = tMarks;
    });

    return {
      summitId: sm.id,
      name: sm.name,
      date: sm.date,
      venue: sm.venue,
      status: sm.status,
      runningLabel: runInfo.label,
      runningNumber: runInfo.runningNumber,
      programsCount: smPrograms.length,
      participantsCount: smEntries.length,
      teamTotals
    };
  });

  return {
    periodMonths,
    activePeriodSummits,
    summitRunningMap,
    studentReports,
    classReports,
    teamReports,
    top10: {
      thamheediyya: top10Thamheediyya,
      aliya: top10Aliya,
      overall: top10Overall
    },
    summary: {
      totalSummits: totalSummitsCount,
      totalPrograms: totalProgramsCount,
      totalParticipants: uniqueParticipantsCount,
      totalMarks: collegeTotalMarks,
      averageMarksPercentage: collegeAvgMarksPct,
      averageAttendancePercentage: collegeAvgAttendancePct,
      publishedMarksCount,
      unpublishedMarksCount
    },
    summitBreakdown
  };
}
