import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { AppShell, Hero, EmptyState } from '@/components/ui';

// Canonical Student Screens
import { StudentHomeScreen } from './screens/StudentHomeScreen';
import { WingsListScreen } from './screens/WingsListScreen';
import { ProgramsScreen } from './screens/ProgramsScreen';
import { MyPrizesScreen } from './screens/MyPrizesScreen';
import { NoticesScreen } from './screens/NoticesScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { StudentPaymentsScreen } from './screens/StudentPaymentsScreen';
import { StudentPersonalActivityReport } from './StudentPersonalActivityReport';
import { resolveCertificateTemplate } from '../../utils/certificate';
import { isNotificationForUser } from '../../utils/notifications';
import { RoleSwitcherBar } from '../common/RoleSwitcherBar';
import { SummitHistoryScreen } from './screens/SummitHistoryScreen';
import { StudentActivityScreen } from './screens/StudentActivityScreen';
import { getSectionDisplayName } from '../../utils/classSection';
import { getEffectiveProgramTime, getEffectiveProgramLocation, getEffectiveProgramDate } from '../../utils/summitSchedule';

export { StudentPersonalActivityReport } from './StudentPersonalActivityReport';

export const StudentDashboard = ({ activeTab, setActiveTab, isDark, setIsDark }) => {
  const { currentUser } = useAuth();
  const { tr } = useLanguage();
  const {
    students = [],
    studentsLoaded = true,
    profileLoading = false,
    teams = [],
    classes = [],
    sections = [],
    fields = [],
    programs = [],
    entries = [],
    attendance = [],
    summits = [],
    notices = [],
    notifications = [],
    programResultsMap = {},
    studentAttendanceMap = {},
    studentStandings = [],
    teamStandings = [],
    certificates = [],
    unionOfficials = [],
    wingPrograms = [],
    wings = [],
    wingJoinRequests = [],
    banners = [],
    instagramPosts = [],
    addBanner,
    deleteBanner,
    requestJoinWing,
    registerForWingProgram,
    cancelWingProgramRegistration,
    markNotificationRead,
    payments = [],
    dues = [],
    subscriptions = [],
    activityRequests = [],
    submitActivityRequest,
    updatePendingActivityRequest,
    deletePendingActivityRequest,
    settings = {}
  } = useApp();

  // Canonical tabs: home | wings | programs | prizes | me
  // Overlay views without extra bottom-bar tabs: notices | activity_report
  const [internalTab, setInternalTab] = useState(() => normalizeRoute(activeTab).tab);
  const [prevActiveTabProp, setPrevActiveTabProp] = useState(activeTab);
  const [wingSegment, setWingSegment] = useState(() => normalizeRoute(activeTab).wingSegment || 'wings');
  const [initialWingId, setInitialWingId] = useState(() => normalizeRoute(activeTab).initialWingId || null);
  const [programSegment, setProgramSegment] = useState(() => normalizeRoute(activeTab).programSegment || 'upcoming');
  const [prizeSegment, setPrizeSegment] = useState(() => normalizeRoute(activeTab).prizeSegment || 'prizes');
  const [todayStr] = useState(() => new Date().toISOString().split('T')[0]);

  function normalizeRoute(key, opts = {}) {
    if (!key || key === 'overview' || key === 'dashboard' || key === 'home') {
      return { tab: 'home' };
    }
    if (key === 'wings') {
      return { tab: 'wings', wingSegment: opts.segment || 'wings', initialWingId: opts.wingId || null };
    }
    if (key === 'sports' || key === 'college_sports') {
      return { tab: 'wings', wingSegment: 'wings', initialWingId: 'sports' };
    }
    if (key === 'leaders' || key === 'executives' || key === 'officials') {
      return { tab: 'wings', wingSegment: 'leaders', initialWingId: null };
    }
    if (key === 'programs') {
      return { tab: 'programs', ...(opts.segment ? { programSegment: opts.segment } : {}) };
    }
    if (key === 'summit' || key === 'fine_arts_summit') {
      return { tab: 'programs', programSegment: 'summit' };
    }
    if (key === 'prizes' || key === 'union_prizes') {
      return { tab: 'prizes', prizeSegment: opts.segment || 'prizes' };
    }
    if (key === 'activity' || key === 'activities' || key === 'activity_requests') {
      return { tab: 'activity' };
    }
    if (key === 'certificates') {
      return { tab: 'prizes', prizeSegment: 'certificates' };
    }
    if (
      key === 'me' ||
      key === 'profile'
    ) {
      return { tab: 'me' };
    }
    if (
      key === 'payments' ||
      key === 'subscriptions' ||
      key === 'fees' ||
      key === 'subscription' ||
      key === 'treasury'
    ) {
      return { tab: 'payments' };
    }
    if (key === 'report' || key === 'personal_report' || key === 'activity_report') {
      return { tab: 'activity_report' };
    }
    if (key === 'notices') {
      return { tab: 'notices' };
    }
    if (key === 'summit_history') {
      return { tab: 'summit_history' };
    }
    return { tab: 'home' };
  }

  if (activeTab !== prevActiveTabProp) {
    setPrevActiveTabProp(activeTab);
    if (activeTab) {
      const next = normalizeRoute(activeTab);
      setInternalTab(next.tab);
      if (next.wingSegment) setWingSegment(next.wingSegment);
      if (next.initialWingId !== undefined) setInitialWingId(next.initialWingId);
      if (next.programSegment) setProgramSegment(next.programSegment);
      if (next.prizeSegment) setPrizeSegment(next.prizeSegment);
    }
  }

  const handleNavigate = (targetScreen, opts = {}) => {
    const next = normalizeRoute(targetScreen, opts);
    setInternalTab(next.tab);
    if (next.wingSegment) setWingSegment(next.wingSegment);
    if (next.initialWingId !== undefined) setInitialWingId(next.initialWingId);
    if (next.programSegment) setProgramSegment(next.programSegment);
    if (next.prizeSegment) setPrizeSegment(next.prizeSegment);

    if (typeof setActiveTab === 'function') {
      setActiveTab(next.tab);
    }
  };

  const handleShellTabChange = (shellTabId) => {
    if (shellTabId === 'wings') {
      handleNavigate('wings', { segment: 'wings', wingId: null });
    } else if (shellTabId === 'programs') {
      handleNavigate('programs', { segment: 'upcoming' });
    } else if (shellTabId === 'prizes') {
      handleNavigate('prizes', { segment: 'prizes' });
    } else {
      handleNavigate(shellTabId);
    }
  };

  // Resolve Student Record
  const student = useMemo(() => {
    return (
      (students || []).find(
        (s) =>
          s?.id === currentUser?.id ||
          s?.id === currentUser?.studentId ||
          s?.cicNo === currentUser?.username ||
          s?.cicNo === currentUser?.cicNo
      ) ||
      students[0] ||
      null
    );
  }, [students, currentUser]);

  const studentTargetAmount = Number(settings?.studentSubscriptionTarget || settings?.annualSubscriptionAmount) || 1000;

  const pendingFeeAmount = useMemo(() => {
    if (!student) return 0;
    const explicitDue = (dues || [])
      .filter(
        (d) =>
          (d.studentId === student.id || (student.cicNo && d.cicNo === student.cicNo)) &&
          d.status === 'pending'
      )
      .reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
    const paidSub = (subscriptions || [])
      .filter((s) => {
        if (!s || s.isDemo || s.id?.startsWith('demo') || ['rec_2601', 'rec_2602', 'rec_2603', 'rec_2604', 'rec_2605'].includes(s.id)) return false;
        return s.studentId === student.id || (student.cicNo && String(s.studentCic || s.cicNo) === String(student.cicNo));
      })
      .reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
    const subPending = Math.max(0, studentTargetAmount - paidSub);
    return explicitDue + subPending;
  }, [dues, subscriptions, student, studentTargetAmount]);

  const hasPendingDue = pendingFeeAmount > 0;

  const upcomingCount = useMemo(() => {
    return (wingPrograms || []).filter(
      (p) => p.type !== 'meeting' && (p.status === 'upcoming' || p.date >= todayStr)
    ).length;
  }, [wingPrograms, todayStr]);

  const team = useMemo(() => (teams || []).find((t) => t?.id === student?.teamId), [teams, student]);
  const cl = useMemo(() => (classes || []).find((c) => c?.id === student?.classId), [classes, student]);
  const sec = useMemo(
    () => (sections || []).find((s) => s?.id === (student?.sectionId || cl?.sectionId)),
    [sections, cl, student]
  );
  const fieldsMap = useMemo(() => Object.fromEntries((fields || []).map((f) => [f?.id, f])), [fields]);
  const summitsMap = useMemo(() => Object.fromEntries((summits || []).map((s) => [s?.id, s])), [summits]);
  const teamsMap = useMemo(() => Object.fromEntries((teams || []).map((t) => [t?.id, t])), [teams]);
  const sectionsMap = useMemo(() => Object.fromEntries((sections || []).map((s) => [s?.id, s])), [sections]);

  const myRegisteredWingPrograms = useMemo(() => {
    if (!student) return [];
    const list = [];
    (wingPrograms || []).forEach((p) => {
      const reg = (p.registeredStudents || []).find(
        (r) => r.studentId === student.id || r.cicNo === student.cicNo
      );
      if (reg) {
        const wing = (wings || []).find((w) => w.id === p.wingId);
        list.push({ program: p, wing, registration: reg });
      }
    });
    return list;
  }, [wingPrograms, wings, student]);

  const myUnionWins = useMemo(() => {
    if (!student) return [];
    const wins = [];
    (wingPrograms || []).forEach((p) => {
      if (!p.winners) return;
      const wing = (wings || []).find((w) => w.id === p.wingId);
      if (
        p.winners.firstPlace &&
        (p.winners.firstPlace.studentId === student.id || p.winners.firstPlace.cicNo === student.cicNo)
      ) {
        wins.push({
          program: p,
          wing,
          place: '1st',
          points: p.winners.firstPlace.points || 10,
          remarks: p.winners.remarks
        });
      } else if (
        p.winners.secondPlace &&
        (p.winners.secondPlace.studentId === student.id || p.winners.secondPlace.cicNo === student.cicNo)
      ) {
        wins.push({
          program: p,
          wing,
          place: '2nd',
          points: p.winners.secondPlace.points || 7,
          remarks: p.winners.remarks
        });
      } else if (
        p.winners.thirdPlace &&
        (p.winners.thirdPlace.studentId === student.id || p.winners.thirdPlace.cicNo === student.cicNo)
      ) {
        wins.push({
          program: p,
          wing,
          place: '3rd',
          points: p.winners.thirdPlace.points || 5,
          remarks: p.winners.remarks
        });
      }
    });
    return wins;
  }, [wingPrograms, wings, student]);

  const myCertificates = useMemo(() => {
    if (!student) return [];
    const directCerts = (certificates || [])
      .filter((c) => {
        const matchesStudent = c.studentId === student.id || (student.cicNo && c.cicNo === student.cicNo);
        const isPublished = c.isPublished !== false;
        return matchesStudent && isPublished;
      })
      .map((c) => {
        const linkedProg = c.programId ? (wingPrograms || []).find((p) => p.id === c.programId) : null;
        const linkedWing = c.wingId ? (wings || []).find((w) => w.id === c.wingId) : null;
        const linkedTeam = c.teamId ? (teams || []).find((t) => t.id === c.teamId) : team;
        return {
          ...c,
          template: c.template || resolveCertificateTemplate(linkedProg, linkedWing, linkedTeam),
          awardTitle: c.awardTitle || c.title || `${c.wingName || 'Union'} Certificate`,
          issueDate: c.issueDate || c.issuedDate || c.createdAt || new Date().toISOString().slice(0, 10)
        };
      });

    const wingPrizes = [];
    (wingPrograms || []).forEach((p) => {
      const w = (wings || []).find((x) => x.id === p.wingId);
      const wName = w?.name || 'Union Wing';
      const wShort = w?.shortName || w?.name || 'Wing';
      const tpl = resolveCertificateTemplate(p, w, team);
      if (p.winners) {
        const checkWinner = (entry, place) => {
          if (!entry) return;
          const isMatch =
            entry.studentId === student.id ||
            (entry.cicNo && entry.cicNo === student.cicNo) ||
            (entry.name &&
              student.name &&
              entry.name.toLowerCase().trim() === student.name.toLowerCase().trim());
          if (isMatch) {
            wingPrizes.push({
              id: `wing_cert_${p.id}_${String(place).replace(/\s+/g, '_')}`,
              studentId: student.id,
              studentName: student.name,
              cicNo: student.cicNo,
              className: cl?.name || student.className || 'Class',
              teamName: team?.name || student.teamName || 'House',
              wingId: p.wingId,
              wingName: wName,
              wingShortName: wShort,
              programId: p.id,
              programTitle: p.title,
              category: 'WING_WINNER',
              place,
              prizeLabel: entry.prize || '',
              rank: place === '1st' ? 1 : place === '2nd' ? 2 : place === '3rd' ? 3 : null,
              awardTitle: `${place} Prize - ${p.title}`,
              citation: `Conferred with honor for securing ${place} position in "${p.title}" organized by ${wName}.`,
              issueDate: p.date || new Date().toISOString().slice(0, 10),
              template: tpl,
              isPublished: true
            });
          }
        };
        (p.winners.firstPlaces || (p.winners.firstPlace ? [p.winners.firstPlace] : [])).forEach((e) =>
          checkWinner(e, '1st')
        );
        (p.winners.secondPlaces || (p.winners.secondPlace ? [p.winners.secondPlace] : [])).forEach((e) =>
          checkWinner(e, '2nd')
        );
        (p.winners.thirdPlaces || (p.winners.thirdPlace ? [p.winners.thirdPlace] : [])).forEach((e) =>
          checkWinner(e, '3rd')
        );
        (p.winners.juryPlaces || []).forEach((e) => checkWinner(e, 'Special Jury'));
      }
    });

    const combined = [...directCerts];
    wingPrizes.forEach((wp) => {
      const exists = combined.some(
        (c) => c.id === wp.id || (c.programId && c.programId === wp.programId && c.place === wp.place)
      );
      if (!exists) combined.push(wp);
    });
    return combined;
  }, [certificates, wingPrograms, wings, student, cl, team]);

  const cleanSchedStr = (val) => {
    const s = String(val ?? '').trim();
    if (!s || /^(nill|nil|null|undefined|tbd|schedule tbd|n\/a|none|—|-)$/i.test(s)) return '';
    return s;
  };

  const getNowPartsIST = () => {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).formatToParts(new Date());
      const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
      return {
        year: Number(map.year),
        month: Number(map.month) - 1,
        day: Number(map.day),
        mins: (Number(map.hour) % 24) * 60 + Number(map.minute)
      };
    } catch {
      const d = new Date();
      return {
        year: d.getFullYear(),
        month: d.getMonth(),
        day: d.getDate(),
        mins: d.getHours() * 60 + d.getMinutes()
      };
    }
  };

  const toDayNum = (parsed) =>
    parsed ? parsed.year * 10000 + (parsed.month + 1) * 100 + parsed.day : 0;

  const parseTimeToMinutes = (timeStr) => {
    const cleaned = cleanSchedStr(timeStr);
    if (!cleaned) return null;
    const match12 = cleaned.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i);
    const match24 = cleaned.match(/(\d{1,2}):(\d{2})/);
    if (match12) {
      let h = Number(match12[1]) % 12;
      if (match12[3].toUpperCase() === 'PM') h += 12;
      return h * 60 + Number(match12[2] || 0);
    }
    if (match24) {
      return Number(match24[1]) * 60 + Number(match24[2]);
    }
    return null;
  };

  const parseScheduleDate = (rawDateStr) => {
    const raw = cleanSchedStr(rawDateStr);
    if (!raw) return null;
    const isoMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (isoMatch) {
      return { year: Number(isoMatch[1]), month: Number(isoMatch[2]) - 1, day: Number(isoMatch[3]) };
    }
    const dmyMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (dmyMatch) {
      return { year: Number(dmyMatch[3]), month: Number(dmyMatch[2]) - 1, day: Number(dmyMatch[1]) };
    }
    // Handle ranges like "10-12 December 2026" by picking the end date in that range
    const rangeMonthMatch = raw.match(/^(\d{1,2})\s*[-–to]+\s*(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/i);
    if (rangeMonthMatch) {
      const parsedEnd = new Date(`${rangeMonthMatch[2]} ${rangeMonthMatch[3]} ${rangeMonthMatch[4]}`);
      if (!Number.isNaN(parsedEnd.getTime())) {
        return { year: parsedEnd.getFullYear(), month: parsedEnd.getMonth(), day: parsedEnd.getDate() };
      }
    }
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      return { year: parsed.getFullYear(), month: parsed.getMonth(), day: parsed.getDate() };
    }
    return null;
  };

  const getProgramTimeStatus = (prog, sm, entry = null) => {
    if (!prog) return 'Upcoming';
    const parsedEntryDate = parseScheduleDate(entry?.date);
    const parsedProgDate = parseScheduleDate(prog.date);
    const parsedSummitDate =
      parseScheduleDate(sm?.endDate) ||
      parseScheduleDate(sm?.date) ||
      parseScheduleDate(sm?.startDate);

    // Prefer entry override -> explicit program custom date -> Summit's scheduled date -> legacy prog date
    const effectiveDate =
      parsedEntryDate ||
      (prog.hasCustomDate === true ? parsedProgDate : null) ||
      parsedSummitDate ||
      parsedProgDate;

    if (!effectiveDate) {
      return 'Upcoming';
    }

    const nowIST = getNowPartsIST();
    const targetDayNum = toDayNum(effectiveDate);
    const todayDayNum = nowIST.year * 10000 + (nowIST.month + 1) * 100 + nowIST.day;

    if (targetDayNum > todayDayNum) return 'Upcoming';
    if (targetDayNum < todayDayNum) return 'Completed';

    const rawTime = cleanSchedStr(entry?.time || getEffectiveProgramTime(prog, sm));
    const rawExplicitEnd = cleanSchedStr(entry?.endTime || prog.endTime);
    const timeParts = rawTime ? rawTime.split(/\s*[-–to]+\s*/i) : [];
    const startMins = timeParts[0] ? parseTimeToMinutes(timeParts[0]) : null;
    const endMins =
      parseTimeToMinutes(rawExplicitEnd) ??
      (timeParts[1] ? parseTimeToMinutes(timeParts[1]) : null);

    if (startMins != null) {
      const effectiveEndMins =
        endMins != null ? endMins : Math.min(23 * 60 + 59, startMins + 120);
      if (nowIST.mins < startMins) return 'Upcoming';
      if (nowIST.mins <= effectiveEndMins) return 'Live Now';
      return 'Completed';
    }

    return 'Live Now';
  };

  const isProgramPastDateTime = (prog, sm, entry = null) => getProgramTimeStatus(prog, sm, entry) === 'Completed';

  const myAllSummitPrograms = useMemo(() => {
    const list = [];
    (programs || []).forEach((prog) => {
      const sm = summitsMap[prog.summitId];
      if (prog.status === 'draft' || prog.status === 'planned') return;
      if (sm && sm.status === 'planned') return;

      const progEntries = entries.filter((e) => e.programId === prog.id);
      const matchesStudentRef = (item) => {
        if (!item || !student) return false;
        if (typeof item === 'string') {
          return item === student.id || (student.cicNo && item === String(student.cicNo));
        }
        return Boolean(
          (student.id && (item.id === student.id || item.studentId === student.id)) ||
          (student.cicNo && String(item.cicNo || item.cic || '') === String(student.cicNo))
        );
      };
      const myEntry = progEntries.find((e) => {
        if (e.studentId && student?.id && e.studentId === student.id) return true;
        if (student?.cicNo && String(e.cicNo || e.cic || '') === String(student.cicNo)) return true;
        if (Array.isArray(e.memberIds) && student?.id && e.memberIds.includes(student.id)) return true;
        if (Array.isArray(e.members) && e.members.some(matchesStudentRef)) return true;
        if (Array.isArray(e.participants) && e.participants.some(matchesStudentRef)) return true;
        return false;
      });

      if (myEntry) {
        const results = programResultsMap[prog.id] || [];
        const res = results.find(
          (r) =>
            (myEntry.id && r.entryId === myEntry.id) ||
            (student?.id && (r.studentId === student.id || (Array.isArray(r.memberIds) && r.memberIds.includes(student.id))))
        );
        const isPublished = Boolean(
          prog.status === 'published' ||
          prog.resultsPublished === true ||
          prog.isPublished === true ||
          sm?.status === 'published' ||
          sm?.resultsPublished === true ||
          sm?.isPublished === true
        );
        const fld = fieldsMap[prog.fieldId];

        const attRec = (attendance || []).find(
          (a) =>
            a.studentId === student?.id &&
            (a.programId === prog.id || (a.entryId && a.entryId === myEntry.id))
        );
        const rawAtt =
          attRec?.status ||
          myEntry.attendanceStatus ||
          myEntry.attendance ||
          (myEntry.isAbsent || String(myEntry.status || '').toUpperCase() === 'ABSENT' || res?.isAbsent || String(res?.grade || '').toLowerCase() === 'absent' ? 'Absent' : null);
        const normalizedAtt = rawAtt ? String(rawAtt).trim().toLowerCase() : '';
        const isAbsentEntry = normalizedAtt === 'absent' || Boolean(myEntry.isAbsent || String(myEntry.status || '').toUpperCase() === 'ABSENT' || res?.isAbsent);

        const timeStatus = getProgramTimeStatus(prog, sm, myEntry);
        const timeHasPassed = isProgramPastDateTime(prog, sm, myEntry);
        let completionStatus = null;
        if (isAbsentEntry) {
          completionStatus = 'Registered • Absent';
        } else if (
          normalizedAtt === 'present' ||
          normalizedAtt === 'attended' ||
          normalizedAtt === 'completed' ||
          normalizedAtt === 'late' ||
          normalizedAtt === 'excused'
        ) {
          completionStatus = 'Attended';
        } else if (isPublished && res && !res.isAbsent) {
          completionStatus = 'Attended';
        } else if (timeHasPassed) {
          completionStatus = 'Time Completed';
        }

        const isCompletedOrPast = Boolean(
          isPublished || timeHasPassed || isAbsentEntry
        );
        const progTeam = teamsMap[myEntry.teamId || student?.teamId] || team;
        const divisionLabel = prog.sectionId
          ? getSectionDisplayName(prog.sectionId, sections)
          : prog.division || 'All';
        const effectiveDateStr = cleanSchedStr(myEntry?.date || getEffectiveProgramDate(prog, sm) || prog.date || sm?.date);
        const effectiveTime = getEffectiveProgramTime(prog, sm);
        const cleanTime = effectiveTime && !/^nill$/i.test(String(effectiveTime).trim()) ? String(effectiveTime).trim() : '';
        const rawStage = getEffectiveProgramLocation(prog, sm, fields) || '';
        const cleanStage = rawStage && !/^nill$/i.test(String(rawStage).trim()) ? String(rawStage).trim() : '';
        const timeVenue = [effectiveDateStr, cleanTime, cleanStage].filter(Boolean).join(' • ') || 'Schedule TBD';
        const teamMembers = Array.isArray(myEntry.memberIds) && myEntry.memberIds.length > 0
          ? myEntry.memberIds.map((id) => (students || []).find((s) => s.id === id)?.name).filter(Boolean)
          : [];
        const itemSummitId = prog.summitId || sm?.id || 'default';
        const smAttForItem = (attendance || []).filter(
          (a) => a.studentId === student?.id && a.summitId === itemSummitId
        );
        const summitSessionStatus = {
          START: smAttForItem.find((a) => String(a.session || '').toUpperCase() === 'START')?.status || null,
          MID: smAttForItem.find((a) => String(a.session || '').toUpperCase() === 'MID')?.status || null,
          END: smAttForItem.find((a) => String(a.session || '').toUpperCase() === 'END')?.status || null
        };
        const isSessionPresentStatus = (st) => {
          const s = String(st || '').toLowerCase();
          return s === 'present' || s === 'late' || s === 'excused' || s === 'attended';
        };
        const summitAttPresent = ['START', 'MID', 'END'].filter((k) =>
          isSessionPresentStatus(summitSessionStatus[k])
        ).length;
        const summitAttPctDisplay =
          summitAttPresent > 0 ? `${Math.round((summitAttPresent / 3) * 100)}%` : '-';

        list.push({
          program: prog,
          programName: prog.name || prog.title || 'Summit Competition',
          entry: myEntry,
          topic: String(myEntry?.topic || myEntry?.assignedTopic || prog.topic || '').trim(),
          chestNo: myEntry?.chestNo || '',
          summitId: itemSummitId,
          summitName: sm?.name || 'Summit',
          summitDate: effectiveDateStr || '',
          resolvedTime: cleanTime,
          resolvedVenue: cleanStage,
          timeVenue,
          teamName: progTeam?.name || team?.name || '',
          teamMembers,
          division: divisionLabel,
          format: prog.isGroup || prog.type === 'group' ? 'Group' : 'Individual',
          fieldName: fld?.name || prog.category || 'General',
          isPublished,
          isAbsent: isAbsentEntry,
          obtainedMark: isAbsentEntry ? 0 : (isPublished && res?.finalMark != null ? Number(res.finalMark) : null),
          maxMarks: Number(prog.maxMarks || res?.maxMarks || 10),
          marksPercentage: isAbsentEntry
            ? 0
            : isPublished && res?.finalMark != null
              ? Number(
                  res.percentage != null
                    ? res.percentage
                    : Number(prog.maxMarks || res?.maxMarks || 10) > 0
                      ? (Number(res.finalMark) / Number(prog.maxMarks || res?.maxMarks || 10)) * 100
                      : 0
                )
              : null,
          pointsEarned: isAbsentEntry ? 0 : (isPublished && res ? Number(res.points ?? res.finalMark ?? 0) : 0),
          grade: isAbsentEntry ? 'Absent' : (isPublished ? (res?.grade || '-') : '-'),
          position: isPublished && !isAbsentEntry ? (res?.position || '-') : '-',
          completionStatus,
          timeStatus,
          isCompletedOrPast,
          summitSessionStatus,
          summitAttPresent,
          summitAttPctDisplay
        });
      }
    });
    return list;
  }, [programs, entries, attendance, programResultsMap, student, students, fieldsMap, summitsMap, teamsMap, team, sections]);

  const latestActiveHomeSummit = useMemo(() => {
    const eligible = (summits || []).filter(
      (s) => s && s.status !== 'planned' && s.status !== 'draft'
    );
    if (eligible.length === 0) return null;

    const myProgSummitIds = new Set(
      (myAllSummitPrograms || []).map((item) => item.summitId).filter(Boolean)
    );
    const getSummitSortDateNum = (s) => {
      const p =
        parseScheduleDate(s?.endDate) ||
        parseScheduleDate(s?.date) ||
        parseScheduleDate(s?.startDate);
      return p ? p.year * 10000 + (p.month + 1) * 100 + p.day : 0;
    };
    const getSummitCreatedMs = (s) => {
      if (s?.createdAt) {
        const ms = new Date(s.createdAt).getTime();
        if (!Number.isNaN(ms)) return ms;
      }
      const m = String(s?.id || '').match(/(\d{10,14})/);
      return m ? Number(m[1]) : 0;
    };
    const getSummitNumber = (s) => {
      const m = String(s?.name || '').match(/(\d+)/);
      return m ? Number(m[1]) : 0;
    };
    const getTier = (s) => {
      const st = String(s?.status || '').toLowerCase();
      const isLive =
        st !== 'published' &&
        st !== 'completed' &&
        st !== 'archived' &&
        !s?.resultsPublished;
      const hasProgs = myProgSummitIds.has(s.id);
      if (isLive && hasProgs) return 4;
      if (isLive) return 3;
      if (hasProgs) return 2;
      return 1;
    };

    return [...eligible]
      .map((s, idx) => ({ s, idx }))
      .sort((a, b) => {
        const tDiff = getTier(b.s) - getTier(a.s);
        if (tDiff !== 0) return tDiff;
        const dDiff = getSummitSortDateNum(b.s) - getSummitSortDateNum(a.s);
        if (dDiff !== 0) return dDiff;
        const cDiff = getSummitCreatedMs(b.s) - getSummitCreatedMs(a.s);
        if (cDiff !== 0) return cDiff;
        const nDiff = getSummitNumber(b.s) - getSummitNumber(a.s);
        if (nDiff !== 0) return nDiff;
        return b.idx - a.idx;
      })[0]?.s || null;
  }, [summits, myAllSummitPrograms]);

  const studentAttendanceSummary = useMemo(() => {
    if ((profileLoading || !studentsLoaded) && !student) {
    return (
      <div className="min-h-[100dvh] bg-[#F6F8FB] dark:bg-[#0B1320] flex flex-col items-center justify-center p-6 gap-3">
        <div className="w-10 h-10 rounded-full border-3 border-[#0E7C86]/25 border-t-[#0E7C86] animate-spin" />
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {tr('Loading your profile...', 'പ്രൊഫൈൽ ലോഡ് ചെയ്യുന്നു...')}
        </p>
      </div>
    );
  }

  if (!student) {
      return {
        percentage: 0,
        present: 0,
        total: 0,
        summitPresent: 0,
        summitTotal: 3,
        summitPercentage: 0,
        summitPctDisplay: '-',
        overallPctDisplay: '-',
        hasMarkedSummitSession: false,
        firstAttendanceTaken: false,
        sessionStatusMap: {},
        logs: []
      };
    }
    const stat = studentAttendanceMap[student.id];
    const stCic = student.cicNo ? String(student.cicNo).trim() : '';
    const studentAtt = (attendance || []).filter(
      (a) =>
        (a.studentId === student.id || (stCic && a.cicNo && String(a.cicNo).trim() === stCic)) &&
        String(a.status || '').trim().toLowerCase() !== 'not marked'
    );
    const normalizeAttSess = (s) => {
      const u = String(s || '').trim().toUpperCase();
      if (u === '1ST' || u === 'SESSION_1' || u === 'TIER_1') return 'START';
      if (u === '2ND' || u === 'SESSION_2' || u === 'TIER_2') return 'MID';
      if (u === '3RD' || u === 'SESSION_3' || u === 'TIER_3') return 'END';
      return u;
    };
    const logs = studentAtt
      .map((a) => {
        const sm = summitsMap[a.summitId];
        const prog = programs.find((p) => p.id === a.programId);
        return {
          id: a.id,
          summitId: a.summitId,
          session: normalizeAttSess(a.session) || '',
          date: a.date || prog?.date || sm?.date || '',
          title: prog?.name || (a.session ? `${sm?.name || 'Summit'} • ${a.session}` : sm?.name) || 'Summit Session',
          status: a.status || 'Present'
        };
      })
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    const activeSummit = latestActiveHomeSummit || summits[0] || null;
    const activeSummitAtt = activeSummit
      ? studentAtt.filter((a) => a.summitId === activeSummit.id)
      : [];

    const sessionKeys = ['START', 'MID', 'END'];
    const sessionStatusMap = {};
    sessionKeys.forEach((key) => {
      const rec = activeSummitAtt.find((a) => normalizeAttSess(a.session) === key);
      if (rec) sessionStatusMap[key] = rec.status || 'Present';
    });

    const isPresentLike = (st) => {
      const s = String(st || '').toLowerCase();
      return s === 'present' || s === 'late' || s === 'excused' || s === 'attended';
    };

    const sessionMarkedPresent = sessionKeys.filter((k) => isPresentLike(sessionStatusMap[k])).length;
    const hasMarkedSummitSession =
      sessionKeys.some((k) => Boolean(sessionStatusMap[k])) || activeSummitAtt.length > 0;
    const fallbackPresent = activeSummitAtt.filter((a) => isPresentLike(a.status)).length;
    const summitPresent = sessionMarkedPresent > 0 ? sessionMarkedPresent : fallbackPresent;
    const summitTotal = 3;
    const summitPercentage = hasMarkedSummitSession ? Math.round((summitPresent / summitTotal) * 100) : 0;
    const summitPctDisplay = hasMarkedSummitSession && summitPresent > 0 ? `${summitPercentage}%` : '-';

    const total = stat?.totalSessions ?? logs.length;
    const present = stat?.presentSessions ?? logs.filter((l) => isPresentLike(l.status)).length;
    const percentage = total > 0 ? Math.round(stat?.percentage ?? (present / Math.max(3, total)) * 100) : 0;
    const overallPctDisplay = total > 0 && present > 0 ? `${percentage}%` : '-';
    const allSessionsCompleted = hasMarkedSummitSession && summitPresent >= summitTotal;
    const attendanceStatusLabel = allSessionsCompleted
      ? 'Attended'
      : summitPresent >= 1 || present >= 1
        ? `${summitPresent}/3`
        : '-';

    return {
      percentage,
      overallPctDisplay,
      present,
      total,
      summitPresent,
      summitTotal,
      summitPercentage,
      summitPctDisplay,
      hasMarkedSummitSession,
      allSessionsCompleted,
      attendanceStatusLabel,
      firstAttendanceTaken: hasMarkedSummitSession || summitPresent >= 1,
      sessionStatusMap,
      activeSummitId: activeSummit?.id || null,
      activeSummitName: activeSummit?.name || 'Active Summit',
      logs
    };
  }, [student, studentAttendanceMap, attendance, summitsMap, programs, summits, latestActiveHomeSummit]);

  const myProgramsList = useMemo(
    () => myAllSummitPrograms.filter((item) => !item.isCompletedOrPast),
    [myAllSummitPrograms]
  );

  const mySummitHistory = useMemo(
    () =>
      myAllSummitPrograms.filter(
        (item) =>
          item.isCompletedOrPast ||
          (latestActiveHomeSummit && item.summitId !== latestActiveHomeSummit.id)
      ),
    [myAllSummitPrograms, latestActiveHomeSummit]
  );

  const unreadCount = useMemo(() => {
    return (notifications || []).filter((n) => {
      if (!isNotificationForUser(n, currentUser)) return false;
      const readBy = Array.isArray(n.readBy) ? n.readBy : [];
      const hasRead =
        readBy.includes(currentUser?.id) ||
        readBy.includes(currentUser?.studentId) ||
        readBy.includes(currentUser?.username);

      return !n.read && !hasRead;
    }).length;
  }, [notifications, currentUser]);

  const activeShellTab =
    internalTab === 'notices' || internalTab === 'payments'
      ? 'home'
      : internalTab === 'activity_report' || internalTab === 'summit_history'
        ? 'me'
        : internalTab === 'prizes'
          ? 'activity'
          : internalTab;

  const studentBadges = useMemo(
    () => ({
      programs: upcomingCount > 0 ? upcomingCount : undefined
    }),
    [upcomingCount]
  );

  if ((profileLoading || !studentsLoaded) && !student) {
    return (
      <div className="min-h-[100dvh] bg-[#F6F8FB] dark:bg-[#0B1320] flex flex-col items-center justify-center p-6 gap-3">
        <div className="w-10 h-10 rounded-full border-3 border-[#0E7C86]/25 border-t-[#0E7C86] animate-spin" />
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {tr('Loading your profile...', 'പ്രൊഫൈൽ ലോഡ് ചെയ്യുന്നു...')}
        </p>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="min-h-[100dvh] bg-[#F6F8FB] dark:bg-[#0B1320] flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <EmptyState
            title={tr('No student account found', 'വിദ്യാർത്ഥി അക്കൗണ്ട് കണ്ടെത്തിയില്ല')}
          />
        </div>
      </div>
    );
  }

  const renderScreen = () => {
    switch (internalTab) {
      case 'wings':
        return (
          <WingsListScreen
            wings={wings}
            wingPrograms={wingPrograms}
            unionOfficials={unionOfficials}
            students={students}
            student={student}
            activeSegment={wingSegment}
            onSegmentChange={setWingSegment}
            initialWingId={initialWingId}
            onBack={() => handleNavigate('home')}
            onNavigate={handleNavigate}
          />
        );

      case 'programs':
        return (
          <ProgramsScreen
            student={student}
            team={team}
            wings={wings}
            wingPrograms={wingPrograms}
            summits={summits}
            teamStandings={teamStandings}
            studentStandings={studentStandings}
            myRegisteredWingPrograms={myRegisteredWingPrograms}
            myProgramsList={myProgramsList}
            myAllSummitPrograms={myAllSummitPrograms}
            mySummitHistory={mySummitHistory}
            studentAttendanceSummary={studentAttendanceSummary}
            activeSegment={programSegment}
            onSegmentChange={setProgramSegment}
            onBack={() => handleNavigate('home')}
            onNavigate={handleNavigate}
            registerForWingProgram={registerForWingProgram}
            cancelWingProgramRegistration={cancelWingProgramRegistration}
          />
        );

      case 'activity':
        return (
          <StudentActivityScreen
            student={student}
            cl={cl}
            team={team}
            activityRequests={activityRequests}
            myUnionWins={myUnionWins}
            myProgramsList={myProgramsList}
            certificates={myCertificates}
            onSubmitRequest={submitActivityRequest}
            onUpdatePendingRequest={updatePendingActivityRequest}
            onDeletePendingRequest={deletePendingActivityRequest}
            onBack={() => handleNavigate('home')}
            onNavigate={handleNavigate}
          />
        );

      case 'prizes':
        return (
          <MyPrizesScreen
            student={student}
            cl={cl}
            team={team}
            myUnionWins={myUnionWins}
            myProgramsList={myProgramsList}
            certificates={myCertificates}
            activeSegment={prizeSegment}
            onSegmentChange={setPrizeSegment}
            onBack={() => handleNavigate('home')}
            onNavigate={handleNavigate}
          />
        );

      case 'me':
        return (
          <ProfileScreen
            student={student}
            cl={cl}
            sec={sec}
            team={team}
            myRegisteredWingPrograms={myRegisteredWingPrograms}
            myProgramsList={myProgramsList}
            myUnionWins={myUnionWins}
            myCertificates={myCertificates}
            summitHistoryCount={mySummitHistory.length}
            studentAttendanceSummary={studentAttendanceSummary}
            isDark={isDark}
            setIsDark={setIsDark}
            onOpenActivityReport={() => handleNavigate('activity_report')}
            onOpenActivity={() => handleNavigate('activity')}
            onOpenSummitHistory={() => handleNavigate('summit_history')}
            onOpenWallet={() => handleNavigate('payments')}
            pendingFeeAmount={pendingFeeAmount}
            activityPoints={
              student?.activityPoints !== undefined && student?.activityPoints !== null
                ? Number(student.activityPoints)
                : (activityRequests || [])
                    .filter((r) => r.studentId === student?.id && r.status === 'approved')
                    .reduce((sum, r) => sum + (Number(r.points) || 0), 0)
            }
            onBack={() => handleNavigate('home')}
          />
        );

      case 'payments':
        return (
          <StudentPaymentsScreen
            student={student}
            payments={payments}
            dues={dues}
            subscriptions={subscriptions}
            studentTargetAmount={studentTargetAmount}
            wings={wings}
            academicYear={settings?.academicYear || '2026–2027'}
            onBack={() => handleNavigate('home')}
          />
        );

      case 'notices':
        return (
          <NoticesScreen
            notices={notices}
            notifications={notifications}
            wings={wings}
            currentUser={currentUser}
            onBack={() => handleNavigate('home')}
            markNotificationRead={markNotificationRead}
          />
        );

      case 'activity_report':
        return (
          <div className="space-y-6 pb-8 select-none">
            <Hero
              variant="inner"
              hasOverlap={false}
              title={tr('Participation Report', 'പ്രതിമാസ റിപ്പോർട്ട്')}
              subtitle={tr('Monthly activity history across wings and summits', 'വിവിധ വിംഗുകളിലെ പങ്കാളിത്ത രേഖകൾ')}
              onBack={() => handleNavigate('me')}
            />
            <div className="px-4 sm:px-6">
              <StudentPersonalActivityReport
                student={student}
                currentClass={cl}
                currentTeam={team}
              />
            </div>
          </div>
        );

      case 'summit_history':
        return (
          <SummitHistoryScreen
            historyItems={mySummitHistory}
            summits={summits}
            onBack={() => handleNavigate('me')}
          />
        );

      case 'home':
      default:
        return (
          <StudentHomeScreen
            student={student}
            cl={cl}
            sec={sec}
            wings={wings}
            wingPrograms={wingPrograms}
            unionOfficials={unionOfficials}
            students={students}
            unreadCount={unreadCount}
            team={team}
            studentAttendanceSummary={studentAttendanceSummary}
            myProgramsList={myProgramsList}
            myAllSummitPrograms={myAllSummitPrograms}
            mySummitHistory={mySummitHistory}
            activeHomeSummitId={latestActiveHomeSummit?.id || null}
            banners={banners}
            instagramPosts={instagramPosts}
            addBanner={addBanner}
            deleteBanner={deleteBanner}
            currentUser={currentUser}
            onNavigate={handleNavigate}
            onOpenNotifications={() => handleNavigate('notices')}
            onOpenWallet={() => handleNavigate('payments')}
            hasPendingDue={hasPendingDue}
            pendingFeeAmount={pendingFeeAmount}
            registerForWingProgram={registerForWingProgram}
            cancelWingProgramRegistration={cancelWingProgramRegistration}
          />
        );
    }
  };

  return (
    <AppShell
      role="student"
      activeTab={activeShellTab}
      onTabChange={handleShellTabChange}
      badges={studentBadges}
      appTitle="MUSF Union"
      userName={currentUser?.name || currentUser?.username}
      userRoleLabel="MUSF Member"
      isDark={isDark}
      setIsDark={setIsDark}
    >
      {Array.isArray(currentUser?.availableRoles) && currentUser.availableRoles.length > 1 && (
        <div className="px-4 sm:px-6 pt-3 flex justify-end">
          <RoleSwitcherBar />
        </div>
      )}
      {renderScreen()}
    </AppShell>
  );
};

export default StudentDashboard;
