import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { AttendanceManager } from '../attendance/AttendanceManager';
import { exportMonthlyReportExcel } from '../../utils/excel';
import { generateComprehensiveAcademicReportPDF } from '../../utils/comprehensivePdfReport';
import { computeComprehensiveReport, formatMonthLabel } from '../../utils/reportCalculations';
import { Modal } from '../common/Modal';
import { StatCard } from '../cards/StatCard';
import { InstagramPosterGallery } from '../instagram/InstagramPosterGallery';
import { SportsWingManager } from '../sports/SportsWingManager';
import { RoleSwitcherBar } from '../common/RoleSwitcherBar';
import { NomineePickerList } from '../common/NomineePickerList';
import { AppShell } from '../ui/AppShell';
import { HouseStandingsGraphs } from '../common/HouseStandingsGraphs';
import { isNotificationForUser } from '../../utils/notifications';
import { printTeamLeaderProgramList } from '../../utils/programListPrint';
import { printSingleStudentReport } from '../../utils/studentReportPrint';
import {
  getEffectiveProgramTime,
  getEffectiveProgramLocation,
  getSummitEventTime,
  getSummitLockState
} from '../../utils/summitSchedule';
import {
  doesStudentMatchProgramSection,
  getEffectiveStudentSectionId,
  getSectionDisplayName
} from '../../utils/classSection';
import {
  Shield,
  Users,
  Clock,
  Scale,
  Award,
  Trophy,
  CheckCircle2,
  Lock,
  Unlock,
  Download,
  AlertCircle,
  FileSpreadsheet,
  UserPlus,
  Layers,
  Calendar,
  AlertTriangle,
  UserCheck,
  Building,
  Plus,
  Edit2,
  Trash2,
  MapPin,
  Printer,
  Bell,
  ChevronDown,
  ChevronRight,
  Loader2
} from 'lucide-react';

export const TeamLeaderDashboard = ({ activeTab, setActiveTab, isDark, setIsDark }) => {
  const {
    teams = [],
    students = [],
    classes = [],
    sections = [],
    fields = [],
    programs = [],
    entries = [],
    marks = [],
    attendance = [],
    wingPrograms = [],
    wings = [],
    notifications = [],
    markNotificationRead,
    summits = [],
    programResultsMap = {},
    teamStandings = [],
    studentAttendanceMap = {},
    sportsGroups = [],
    addWingProgram,
    updateWingProgram,
    deleteWingProgram,
    markWingProgramAttendance,
    markAllWingProgramAttendance,
    toggleProgramAttendanceLock,
    submitLeaderMarksBatch,
    nominateStudentForProgram,
    removeStudentEntry
  } = useApp();
  const { currentUser } = useAuth();
  const { t } = useLanguage();

  // Check if current user is a Sports Team Leader or Team Manager
  const sportsGroup = useMemo(() => {
    if (currentUser?.sportsGroupId) {
      return (sportsGroups || []).find(sg => sg.id === currentUser.sportsGroupId);
    }
    return (sportsGroups || []).find(sg => 
      sg.leaderId === currentUser?.id || 
      sg.leaderId === currentUser?.studentId || 
      sg.managerId === currentUser?.id ||
      sg.managerId === currentUser?.studentId ||
      (sg.leaderUsername && currentUser?.username && sg.leaderUsername.toLowerCase() === currentUser.username.toLowerCase()) ||
      (sg.managerUsername && currentUser?.username && sg.managerUsername.toLowerCase() === currentUser.username.toLowerCase())
    );
  }, [sportsGroups, currentUser]);

  const isSportsLeader = Boolean(currentUser?.isSportsLeader || currentUser?.isSportsManager || sportsGroup);

  // Find leader's summit house team (for Fine Arts Summit) with safe fallback while Firestore loads
  const myTeam = useMemo(() => {
    return (
      (teams || []).find(t => t?.id === currentUser?.teamId) ||
      teams?.[0] || {
        id: currentUser?.teamId || 'team_default',
        name: currentUser?.teamName || 'House Team',
        color: '#0E7C86'
      }
    );
  }, [teams, currentUser]);

  const myTeamStanding = useMemo(() => {
    return (teamStandings || []).find(t => t?.id === myTeam?.id) || {
      rank: 1, totalPoints: 0, thamheediyyaPoints: 0, aliyaPoints: 0, marksPercentage: 0, avgAttendancePct: 0
    };
  }, [teamStandings, myTeam]);

  // My house members only
  const myMembers = useMemo(() => {
    return (students || []).filter(s => s?.teamId === myTeam?.id);
  }, [students, myTeam]);

  const classesMap = useMemo(() => Object.fromEntries((classes || []).map(c => [c?.id, c])), [classes]);
  const fieldsMap = useMemo(() => Object.fromEntries((fields || []).map(f => [f?.id, f])), [fields]);

  // Team Schedule & Attendance state (persisted to Firestore via wingPrograms)
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(null);
  const [scheduleForm, setScheduleForm] = useState({
    title: '',
    type: 'practice',
    date: new Date().toISOString().slice(0, 10),
    time: '',
    venue: '',
    description: ''
  });
  const [selectedAttendanceScheduleId, setSelectedAttendanceScheduleId] = useState('');

  const teamSchedules = useMemo(() => {
    if (!myTeam?.id) return [];
    return (wingPrograms || [])
      .filter((p) => p.teamId === myTeam.id)
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }, [wingPrograms, myTeam?.id]);

  const activeAttendanceSchedule = useMemo(() => {
    if (teamSchedules.length === 0) return null;
    return teamSchedules.find((s) => s.id === selectedAttendanceScheduleId) || teamSchedules[0];
  }, [teamSchedules, selectedAttendanceScheduleId]);

  const openNewScheduleModal = () => {
    setEditingSchedule(null);
    setScheduleForm({
      title: '',
      type: 'practice',
      date: new Date().toISOString().slice(0, 10),
      time: '',
      venue: '',
      description: ''
    });
    setScheduleModalOpen(true);
  };

  const openEditScheduleModal = (sched) => {
    setEditingSchedule(sched);
    setScheduleForm({
      title: sched.title || '',
      type: sched.type || 'practice',
      date: sched.date || new Date().toISOString().slice(0, 10),
      time: sched.time || '',
      venue: sched.venue || '',
      description: sched.description || ''
    });
    setScheduleModalOpen(true);
  };

  const handleSaveTeamSchedule = (e) => {
    e.preventDefault();
    if (!scheduleForm.title.trim() || !myTeam?.id) return;
    const actor = currentUser?.name || currentUser?.username || 'Team Leader';
    if (editingSchedule) {
      updateWingProgram?.(
        editingSchedule.id,
        {
          title: scheduleForm.title.trim(),
          type: scheduleForm.type,
          date: scheduleForm.date,
          time: scheduleForm.time.trim(),
          venue: scheduleForm.venue.trim(),
          description: scheduleForm.description.trim()
        },
        actor
      );
    } else {
      const created = addWingProgram?.(
        {
          title: scheduleForm.title.trim(),
          type: scheduleForm.type,
          date: scheduleForm.date,
          time: scheduleForm.time.trim(),
          venue: scheduleForm.venue.trim(),
          description: scheduleForm.description.trim(),
          wingId: 'team_schedule',
          wingName: myTeam.name,
          teamId: myTeam.id,
          createdByRole: 'leader',
          registeredStudents: myMembers.map((m) => ({
            studentId: m.id,
            name: m.name,
            cicNo: m.cicNo || '',
            className: classesMap[m.classId]?.name || m.className || ''
          }))
        },
        actor
      );
      if (created?.id) setSelectedAttendanceScheduleId(created.id);
    }
    setScheduleModalOpen(false);
  };

  // Only published / active summits are visible to Team Leaders (planned summits are hidden)
  const publishedSummits = useMemo(() => {
    return (summits || []).filter(s => s.status && s.status !== 'planned' && s.status !== 'cancelled');
  }, [summits]);

  const publishedSummitIds = useMemo(() => new Set(publishedSummits.map(s => s.id)), [publishedSummits]);

  // Active Summit selection (must be declared before memos referencing nominationSummitId)
  const [nominationSummitId, setNominationSummitId] = useState(() => publishedSummits.find(s => s.status === 'open')?.id || publishedSummits[0]?.id || '');

  // Programs where leader upload is enabled (scoped to selected Summit, excluding planned/draft)
  const defaultSummitId = publishedSummits[0]?.id || summits[0]?.id || 'summit1';
  const leaderUploadPrograms = useMemo(() => {
    return programs.filter(p => {
      if (!p.allowLeaderMarkEntry) return false;
      if (p.status === 'draft' || p.status === 'planned') return false;
      if (myTeam?.id && p.teamAllocations?.[myTeam.id]?.assigned !== true) return false;
      const pSummitId = p.summitId || defaultSummitId;
      if (nominationSummitId && pSummitId !== nominationSummitId) return false;
      if (p.summitId && !publishedSummitIds.has(p.summitId)) return false;
      return true;
    });
  }, [programs, publishedSummitIds, nominationSummitId, defaultSummitId, myTeam?.id]);

  const [selectedUploadProgramId, setSelectedUploadProgramId] = useState(leaderUploadPrograms[0]?.id || '');
  const [uploadMarksInput, setUploadMarksInput] = useState({});
  const [submittedMsg, setSubmittedMsg] = useState('');

  // Selected program for mark upload
  const currentUploadProgram = programs.find(p => p.id === selectedUploadProgramId);
  const myEntriesInUploadProg = entries.filter(e => e.programId === selectedUploadProgramId && e.teamId === myTeam.id);

  // Check if leader has already submitted marks for this program
  const alreadySubmitted = useMemo(() => {
    return myEntriesInUploadProg.some(entry => {
      return marks.some(m => m.programId === selectedUploadProgramId && (m.entryId === entry.id || m.studentId === entry.studentId) && m.enteredBy === currentUser?.id);
    });
  }, [myEntriesInUploadProg, marks, selectedUploadProgramId, currentUser]);

  // --- NOMINATIONS STATE ---
  const [nominationSectionFilter, setNominationSectionFilter] = useState('all');
  const [nominationFieldStudentId, setNominationFieldStudentId] = useState('');
  const [nominationFieldMatchOnly, setNominationFieldMatchOnly] = useState(true);
  const [showAlreadyAssignedNominees, setShowAlreadyAssignedNominees] = useState(false);
  const [nominatingProgram, setNominatingProgram] = useState(null);
  const [selectedNomineeIds, setSelectedNomineeIds] = useState([]);
  const [nomineeSearch, setNomineeSearch] = useState('');
  const [selectedGroupNominees, setSelectedGroupNominees] = useState([]);
  const [groupNameInput, setGroupNameInput] = useState('');
  const [nominationTopicInput, setNominationTopicInput] = useState('');
  const [nominationError, setNominationError] = useState('');
  const [nominationSuccess, setNominationSuccess] = useState('');
  const [memberFilterStatus, setMemberFilterStatus] = useState('all');
  const [groupNomineeFilter, setGroupNomineeFilter] = useState('all');
  const [isLeaderPrintModalOpen, setIsLeaderPrintModalOpen] = useState(false);
  const [leaderPrintSkillFilter, setLeaderPrintSkillFilter] = useState('all');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);
  const [actionToast, setActionToast] = useState(null);

  const showToast = (message, type = 'error') => {
    setActionToast({ message, type });
    setTimeout(() => setActionToast(null), 4000);
  };

  const effectiveTab =
    !activeTab || activeTab === 'overview' || activeTab === 'dashboard' || activeTab === 'home'
      ? 'home'
      : activeTab;

  const activeShellTab =
    effectiveTab === 'members' || effectiveTab === 'nominations' || effectiveTab === 'team'
      ? 'team'
      : effectiveTab === 'results' || effectiveTab === 'mark_upload' || effectiveTab === 'leaderboard'
        ? 'results'
        : effectiveTab;

  const handleShellTabChange = (shellTabId) => {
    if (shellTabId === 'team') {
      setActiveTab('members');
    } else if (shellTabId === 'results') {
      setActiveTab('results');
    } else {
      setActiveTab(shellTabId);
    }
  };

  const myNotifications = useMemo(() => {
    return (notifications || []).filter((n) => isNotificationForUser(n, currentUser));
  }, [notifications, currentUser]);

  const unreadCount = useMemo(() => {
    return myNotifications.filter((n) => {
      const readBy = Array.isArray(n.readBy) ? n.readBy : [];
      const hasRead =
        readBy.includes(currentUser?.id) ||
        readBy.includes(currentUser?.studentId) ||
        readBy.includes(currentUser?.username);
      return !n.read && !hasRead;
    }).length;
  }, [myNotifications, currentUser]);

  // Calculates whether each house member already has programs allotted in this summit or overall
  const memberProgramStats = useMemo(() => {
    const stats = {};
    (myMembers || []).forEach(m => {
      const studentEntries = (entries || []).filter(e => {
        if (e.studentId === m.id) return true;
        if (Array.isArray(e.memberIds) && e.memberIds.includes(m.id)) return true;
        return false;
      });

      const summitEntries = studentEntries.filter(e => {
        const prog = (programs || []).find(p => p.id === e.programId);
        const effSummitId = e.summitId || prog?.summitId || defaultSummitId;
        if (nominationSummitId) {
          return effSummitId === nominationSummitId;
        }
        return true;
      });

      const progNames = summitEntries.map(e => {
        const p = (programs || []).find(prog => prog.id === e.programId);
        return p?.name || 'Program';
      });

      stats[m.id] = {
        totalCount: studentEntries.length,
        summitCount: summitEntries.length,
        hasProgram: summitEntries.length > 0,
        programNames: progNames
      };
    });
    return stats;
  }, [myMembers, entries, programs, nominationSummitId]);

  // Keep nominationSummitId valid if publishedSummits changes
  useEffect(() => {
    if (publishedSummits.length > 0) {
      if (!nominationSummitId || !publishedSummits.some(s => s.id === nominationSummitId)) {
        setNominationSummitId(publishedSummits[0].id);
      }
    } else {
      setNominationSummitId('');
    }
  }, [publishedSummits, nominationSummitId]);

  const activeNominationSummit = publishedSummits.find(s => s.id === nominationSummitId) || publishedSummits[0];
  const nominationLockState = getSummitLockState(activeNominationSummit);
  const nominationSummitEventTime = getSummitEventTime(activeNominationSummit);

  const selectedFieldFilterStudent = useMemo(
    () => myMembers.find((m) => m.id === nominationFieldStudentId) || null,
    [myMembers, nominationFieldStudentId]
  );
  const selectedFieldFilterLabel = useMemo(
    () =>
      (selectedFieldFilterStudent?.fieldId && fieldsMap[selectedFieldFilterStudent.fieldId]?.name) ||
      selectedFieldFilterStudent?.field ||
      '',
    [selectedFieldFilterStudent, fieldsMap]
  );

  const doesLeaderProgMatchStudentField = (prog) => {
    if (!selectedFieldFilterStudent) return false;
    const stFieldId = selectedFieldFilterStudent.fieldId || '';
    const stFieldName = (selectedFieldFilterLabel || '').trim().toLowerCase();
    if (stFieldId && prog?.fieldId === stFieldId) return true;
    const pFieldName = (fieldsMap[prog?.fieldId]?.name || prog?.fieldName || prog?.skill || prog?.category || '').trim().toLowerCase();
    return Boolean(stFieldName && pFieldName && stFieldName === pFieldName);
  };

  // Programs assigned to leader's team in selected summit (excluding draft/planned programs)
  const myAssignedSummitPrograms = useMemo(() => {
    if (!activeNominationSummit) return [];
    const hasStudentField = Boolean(selectedFieldFilterStudent && (selectedFieldFilterStudent.fieldId || selectedFieldFilterLabel));
    return programs.filter(p => {
      if ((p.summitId || defaultSummitId) !== nominationSummitId) return false;
      if (p.status === 'draft' || p.status === 'planned') return false;
      if (nominationSectionFilter !== 'all' && p.sectionId !== nominationSectionFilter && p.sectionId !== 'both') return false;
      if (hasStudentField && nominationFieldMatchOnly && !doesLeaderProgMatchStudentField(p)) return false;

      // Strictly show ONLY programs explicitly assigned to this leader's own team by Fine Arts
      if (!myTeam?.id) return false;
      return p.teamAllocations?.[myTeam.id]?.assigned === true;
    });
  }, [programs, nominationSummitId, nominationSectionFilter, myTeam, activeNominationSummit, defaultSummitId, selectedFieldFilterStudent, selectedFieldFilterLabel, nominationFieldMatchOnly, fieldsMap]);

  // Handle Mark Change
  const handleMarkChange = (entryId, val) => {
    setUploadMarksInput(prev => ({ ...prev, [entryId]: val }));
  };

  const handleLeaderSubmitMarks = (e) => {
    e.preventDefault();
    if (alreadySubmitted) return;

    const payload = myEntriesInUploadProg.map(entry => ({
      entryId: entry.id,
      studentId: entry.studentId,
      mark: uploadMarksInput[entry.id] || 0
    }));

    submitLeaderMarksBatch(
      selectedUploadProgramId,
      currentUser.id,
      currentUser.name,
      payload,
      `leader:${currentUser.name}`
    );

    setSubmittedMsg("Marks submitted successfully! As per policy, submitted scores cannot be re-edited and are sent for administrative review.");
    setTimeout(() => setSubmittedMsg(''), 4000);
  };

  // Open Nomination Modal
  const handleOpenNominateModal = (prog) => {
    setNominatingProgram(prog);
    setSelectedNomineeIds([]);
    setNomineeSearch('');
    setSelectedGroupNominees([]);
    setGroupNameInput('');
    setNominationTopicInput('');
    setNominationError('');
    setNominationSuccess('');
  };

  // Submit Nomination
  const handleNominateSubmit = (e) => {
    e.preventDefault();
    if (!nominatingProgram) return;
    if (nominationLockState.isLocked) {
      setNominationError(
        nominationLockState.isDeadlineLocked
          ? 'Registration deadline has passed and nominations are locked.'
          : 'Registration is locked for this summit.'
      );
      return;
    }

    const leaderTitle = `${currentUser.name} (${currentUser.leaderRole === 'leader2' ? 'Leader 2' : 'Leader 1'})`;

    if (nominatingProgram.type === 'group') {
      const res = nominateStudentForProgram({
        programId: nominatingProgram.id,
        memberIds: selectedGroupNominees,
        teamId: myTeam.id,
        groupName: groupNameInput.trim(),
        topic: nominationTopicInput.trim()
      }, currentUser.username, currentUser.id, leaderTitle);
      if (!res.success) {
        setNominationError(res.error);
        return;
      }
      setNominationSuccess('Group successfully enrolled!');
      setSelectedGroupNominees([]);
      setGroupNameInput('');
      setNominationTopicInput('');
      setNomineeSearch('');
      setTimeout(() => setNominationSuccess(''), 2500);
    } else {
      if (selectedNomineeIds.length === 0) {
        setNominationError('Please select at least one eligible student.');
        return;
      }
      let enrolledCount = 0;
      for (const stId of selectedNomineeIds) {
        const res = nominateStudentForProgram({
          programId: nominatingProgram.id,
          studentId: stId,
          teamId: myTeam.id,
          topic: nominationTopicInput.trim()
        }, currentUser.username, currentUser.id, leaderTitle);
        if (!res.success) {
          setNominationError(
            enrolledCount > 0
              ? `Enrolled ${enrolledCount} student(s), stopped: ${res.error}`
              : res.error
          );
          return;
        }
        enrolledCount++;
      }
      setNominationSuccess(`Successfully enrolled ${enrolledCount} student${enrolledCount > 1 ? 's' : ''}!`);
      setSelectedNomineeIds([]);
      setNomineeSearch('');
      setTimeout(() => setNominationSuccess(''), 2500);
    }
  };

  // Export team monthly report
  const handleExportTeamReport = () => {
    const rows = [];
    programs.forEach(prog => {
      const results = programResultsMap[prog.id] || [];
      results.filter(r => r.teamId === myTeam.id).forEach(r => {
        const st = students.find(s => s.id === r.studentId);
        rows.push({
          date: prog.date,
          programName: prog.name,
          category: prog.category,
          type: prog.type,
          participantName: r.participantName,
          chestNo: r.chestNo,
          className: classesMap[st?.classId]?.name || '-',
          teamName: myTeam.name,
          finalMark: r.finalMark,
          grade: r.grade,
          position: r.position
        });
      });
    });
    exportMonthlyReportExcel(rows, `Team_${myTeam.name}`);
  };

  const handleDownloadTeamMonthlyReport = () => {
    const activeMonth = publishedSummits.find(s => s.status === 'completed' || s.status === 'published')?.month || publishedSummits[0]?.month || '2026-10';
    const repData = computeComprehensiveReport({
      summits: publishedSummits,
      programs,
      entries,
      marks,
      attendance,
      students,
      classes,
      teams,
      fields,
      settings: {},
      periodMonths: [activeMonth],
      teamFilter: myTeam.id,
      viewMode: 'team_wise'
    });

    generateComprehensiveAcademicReportPDF({
      reportData: repData,
      reportType: 'monthly',
      periodTitle: `${myTeam.name} - ${formatMonthLabel(activeMonth)}`,
      viewMode: 'team_wise',
      detailMode: 'detailed',
      sectionFilter: 'all',
      settings: {}
    });
  };

  // Standing rank scoped to the currently selected summit ("—" if no published results yet)
  const selectedSummitStandingRank = useMemo(() => {
    if (!nominationSummitId) return null;
    const summitProgs = (programs || []).filter(
      (p) => (p.summitId || defaultSummitId) === nominationSummitId && p.status === 'published'
    );
    if (summitProgs.length === 0) return null;

    const pointsByTeam = {};
    (teams || []).forEach((t) => {
      if (t?.id) pointsByTeam[t.id] = 0;
    });
    let hasAnyResult = false;
    summitProgs.forEach((prog) => {
      const resList = programResultsMap[prog.id] || [];
      resList.forEach((r) => {
        if (r?.teamId && pointsByTeam[r.teamId] !== undefined) {
          pointsByTeam[r.teamId] += Number(r.points || r.finalMark || 0);
          hasAnyResult = true;
        }
      });
    });
    if (!hasAnyResult) return null;
    const sorted = Object.entries(pointsByTeam).sort((a, b) => b[1] - a[1]);
    const idx = sorted.findIndex(([tid]) => tid === myTeam?.id);
    return idx >= 0 ? idx + 1 : null;
  }, [nominationSummitId, programs, defaultSummitId, teams, programResultsMap, myTeam?.id]);

  // Next 3 upcoming programs for the team (team schedules + selected summit programs)
  const upcomingHomePrograms = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const items = [];

    (teamSchedules || []).forEach((sched) => {
      if (!sched?.date || sched.date >= todayStr) {
        items.push({
          id: `sched_${sched.id}`,
          name: sched.title || 'Team Session',
          date: sched.date || '',
          time: sched.time || '',
          source: 'schedule'
        });
      }
    });

    (myAssignedSummitPrograms || []).forEach((prog) => {
      if (!prog?.date || prog.date >= todayStr) {
        items.push({
          id: `prog_${prog.id}`,
          name: prog.name || 'Summit Program',
          date: prog.date || '',
          time: getEffectiveProgramTime(prog, activeNominationSummit) || '',
          source: 'summit'
        });
      }
    });

    return items
      .sort((a, b) => String(a.date || '9999-99-99').localeCompare(String(b.date || '9999-99-99')))
      .slice(0, 3);
  }, [teamSchedules, myAssignedSummitPrograms]);

  const teamResultsAnalytics = useMemo(() => {
    const summitProgs = (programs || []).filter(
      (p) =>
        (p.summitId || defaultSummitId) === nominationSummitId &&
        p.status !== 'draft' &&
        p.status !== 'planned'
    );
    const publishedProgs = summitProgs.filter((p) => p.status === 'published');

    const nominatedCount = summitProgs.filter((p) =>
      (entries || []).some((e) => e.programId === p.id && e.teamId === myTeam?.id)
    ).length;

    const isPlaceholderName = (n) => {
      if (!n) return false;
      const tr = String(n).trim();
      return /^team\s+/i.test(tr) || /ensemble/i.test(tr);
    };

    const publishedItems = [];
    const gradeCounts = { A: 0, B: 0, C: 0, D: 0 };

    publishedProgs.forEach((prog) => {
      const resList = (programResultsMap[prog.id] || []).filter((r) => r.teamId === myTeam?.id);
      const fld = fieldsMap[prog.fieldId];
      const skillCategory = fld?.name || prog.category || 'General';
      const format = prog.type === 'group' || prog.isGroup ? 'Group' : 'Individual';

      resList.forEach((r) => {
        const entry = (entries || []).find((e) => e.id === r.entryId);
        const rawIds = Array.from(
          new Set([
            ...(Array.isArray(entry?.memberIds) ? entry.memberIds : []),
            ...(Array.isArray(r.memberIds) ? r.memberIds : []),
            ...(entry?.studentId ? [entry.studentId] : []),
            ...(r.studentId ? [r.studentId] : [])
          ].filter(Boolean))
        );
        const memberDetails = rawIds
          .map((sid) => (students || []).find((s) => s.id === sid))
          .filter((st) => st && !isPlaceholderName(st.name))
          .map((st) => ({
            id: st.id,
            name: st.name,
            cicNo: st.cicNo || '',
            className: classesMap[st.classId]?.name || st.className || '—',
            sectionName: getSectionDisplayName(getEffectiveStudentSectionId(st, classesMap), sections)
          }));

        const isEntryAbsent = Boolean(r.isAbsent || String(r.grade || '').toLowerCase() === 'absent');
        const maxMarks = Number(r.maxMarks || prog.maxMarks || 10);
        const finalMark = isEntryAbsent ? 0 : Number(r.finalMark ?? r.score ?? 0);
        const percentage = isEntryAbsent ? 0 : (r.percentage != null ? Number(r.percentage) : maxMarks > 0 ? (finalMark / maxMarks) * 100 : 0);
        const grade = isEntryAbsent
          ? 'Absent'
          : r.grade && r.grade !== '-'
            ? r.grade
            : percentage >= 90
              ? 'A'
              : percentage >= 70
                ? 'B'
                : percentage >= 50
                  ? 'C'
                  : 'D';
        if (!isEntryAbsent && gradeCounts[grade] !== undefined) gradeCounts[grade] += 1;
        const pointsEarned = isEntryAbsent ? 0 : Number(r.points ?? finalMark);

        publishedItems.push({
          id: `${prog.id}_${r.entryId || r.studentId || publishedItems.length}`,
          programId: prog.id,
          programName: prog.name || 'Program',
          date: prog.date || '',
          skillCategory,
          format,
          memberDetails,
          fallbackName: !isPlaceholderName(r.participantName) ? r.participantName : myTeam?.name || 'Participant',
          finalMark,
          maxMarks,
          percentage,
          grade,
          isAbsent: isEntryAbsent,
          pointsEarned
        });
      });
    });

    const totalGroupPoints = publishedItems.reduce((sum, item) => sum + item.pointsEarned, 0);
    const nonAbsentItems = publishedItems.filter((item) => !item.isAbsent);
    const avgMarksPct =
      nonAbsentItems.length > 0
        ? nonAbsentItems.reduce((sum, item) => sum + item.percentage, 0) / nonAbsentItems.length
        : 0;
    const overallTeamGrade =
      nonAbsentItems.length === 0
        ? '—'
        : avgMarksPct >= 90
          ? 'A'
          : avgMarksPct >= 70
            ? 'B'
            : avgMarksPct >= 50
              ? 'C'
              : 'D';

    const isPresentLike = (st) => {
      const s = String(st || '').toLowerCase();
      return s === 'present' || s === 'late' || s === 'excused' || s === 'attended';
    };

    const memberBreakdown = (myMembers || []).map((m) => {
      const className = classesMap[m.classId]?.name || m.className || '—';
      const sectionName = getSectionDisplayName(getEffectiveStudentSectionId(m, classesMap), sections);
      const summitAtt = (attendance || []).filter(
        (a) => a.studentId === m.id && (nominationSummitId ? a.summitId === nominationSummitId : Boolean(a.summitId))
      );
      const presentCount = summitAtt.filter((a) => isPresentLike(a.status)).length;
      const totalSessions = summitAtt.length;
      const attPct =
        totalSessions > 0
          ? (presentCount / totalSessions) * 100
          : studentAttendanceMap[m.id]?.percentage ?? 0;

      const memberPublished = publishedItems.filter((item) =>
        item.memberDetails.some((md) => md.id === m.id)
      );
      const memberPoints = memberPublished.reduce((sum, it) => sum + it.pointsEarned, 0);
      const memberAvgPct =
        memberPublished.length > 0
          ? memberPublished.reduce((sum, it) => sum + it.percentage, 0) / memberPublished.length
          : null;
      const memberGrade =
        memberAvgPct == null
          ? '—'
          : memberAvgPct >= 90
            ? 'A'
            : memberAvgPct >= 70
              ? 'B'
              : memberAvgPct >= 50
                ? 'C'
                : 'D';

      return {
        id: m.id,
        name: m.name,
        cicNo: m.cicNo || '—',
        className,
        sectionName,
        presentCount,
        totalSessions,
        attPct,
        memberPoints,
        memberGrade,
        eventsCount: memberPublished.length
      };
    });

    const markedMembers = memberBreakdown.filter((mb) => mb.totalSessions > 0);
    const overallGroupAttendancePct =
      markedMembers.length > 0
        ? markedMembers.reduce((sum, mb) => sum + mb.attPct, 0) / markedMembers.length
        : 0;

    return {
      isPublished: publishedProgs.length > 0 || activeNominationSummit?.status === 'published',
      hasPublishedItems: publishedItems.length > 0,
      publishedCount: new Set(publishedItems.map((i) => i.programId)).size,
      nominatedCount,
      publishedItems,
      totalGroupPoints,
      avgMarksPct,
      overallTeamGrade,
      gradeCounts,
      memberBreakdown,
      overallGroupAttendancePct
    };
  }, [
    programs,
    defaultSummitId,
    nominationSummitId,
    entries,
    myTeam?.id,
    myTeam?.name,
    programResultsMap,
    fieldsMap,
    students,
    classesMap,
    sections,
    myMembers,
    attendance,
    studentAttendanceMap,
    activeNominationSummit?.status
  ]);

  const isAuthorizedLeader = Boolean(myTeam?.id && currentUser?.role === 'leader');

  const runQuickAction = async (key, fn) => {
    if (actionLoading) return;
    if (!isAuthorizedLeader) {
      showToast('Only the team leader of this house can perform this action.');
      return;
    }
    setActionLoading(key);
    try {
      await Promise.resolve(fn());
    } catch (err) {
      showToast(err?.message || 'Action failed. Please try again.');
    } finally {
      setActionLoading(null);
    }
  };

  const handlePrintQuickAction = () =>
    runQuickAction('print', () => {
      if (!activeNominationSummit) {
        throw new Error('No active summit selected.');
      }
      if (myAssignedSummitPrograms.length === 0 && teamSchedules.length === 0) {
        throw new Error(`No programs found for ${activeNominationSummit.name}.`);
      }
      setLeaderPrintSkillFilter('all');
      setIsLeaderPrintModalOpen(true);
    });

  const handleMonthlyPdfQuickAction = () =>
    runQuickAction('pdf', () => {
      if (!activeNominationSummit && publishedSummits.length === 0) {
        throw new Error('No published summit data available for PDF.');
      }
      handleDownloadTeamMonthlyReport();
    });

  const handleNominationsQuickAction = () =>
    runQuickAction('nominations', () => {
      if (!activeNominationSummit) {
        throw new Error('Please select a summit first.');
      }
      setActiveTab('nominations');
    });

  const handleExportRosterQuickAction = () =>
    runQuickAction('export', () => {
      if (myMembers.length === 0) {
        throw new Error('No team members found to export.');
      }
      handleExportTeamReport();
    });

  // If currentUser is a Sports Leader or Team Manager, render the strictly scoped Sports Wing Leader Dashboard
  if (isSportsLeader && sportsGroup) {
    const isManager = sportsGroup.managerId === currentUser?.id || 
      sportsGroup.managerId === currentUser?.studentId || 
      (sportsGroup.managerUsername && currentUser?.username && sportsGroup.managerUsername.toLowerCase() === currentUser.username.toLowerCase());

    return (
      <div className="space-y-6">
        <div className="flex justify-end">
          <RoleSwitcherBar />
        </div>
        <SportsWingManager 
          isLeaderView={true} 
          isManagerView={isManager} 
          leaderGroupId={sportsGroup.id} 
        />
      </div>
    );
  }

  const leaderNumber = currentUser?.leaderRole === 'leader2' ? '2' : '1';
  const teamInitial = (myTeam?.name || currentUser?.name || 'T').charAt(0).toUpperCase();

  return (
    <AppShell
      role="leader"
      hideSidebar
      activeTab={activeShellTab}
      onTabChange={handleShellTabChange}
      appTitle="MUSF Union"
      userName={currentUser?.name || currentUser?.username}
      userRoleLabel={`House Captain · Leader ${leaderNumber}`}
      isDark={isDark}
      setIsDark={setIsDark}
    >
      <div className="max-w-5xl mx-auto w-full px-6 py-8 space-y-5 overflow-x-clip">
        {/* Top segmented role toggle (Student | Team Leader) */}
        {Array.isArray(currentUser?.availableRoles) && currentUser.availableRoles.length > 1 && (
          <div className="pt-3 flex justify-center sm:justify-end">
            <RoleSwitcherBar />
          </div>
        )}

        {actionToast && (
          <div
            role="alert"
            className={`px-4 py-3 rounded-2xl text-xs font-semibold flex items-center justify-between gap-2 shadow-sm ${
              actionToast.type === 'error'
                ? 'bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300'
                : 'bg-teal-500/15 border border-teal-500/30 text-teal-800 dark:text-teal-200'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="truncate">{actionToast.message}</span>
            </span>
            <button
              type="button"
              onClick={() => setActionToast(null)}
              className="text-xs font-bold px-2 py-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Sub-view switcher for Team (Members | Nominations) */}
        {activeShellTab === 'team' && (
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-white dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] w-fit">
            {[
              { id: 'members', label: `Members (${myMembers.length})` },
              { id: 'nominations', label: 'Nominations' }
            ].map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setActiveTab(sub.id)}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  effectiveTab === sub.id
                    ? 'bg-[#0E7C86] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>
        )}

        {/* Sub-view switcher for Results (Results | Standings | Marks) */}
        {activeShellTab === 'results' && (
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-white dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] w-fit max-w-full overflow-x-auto">
            {[
              { id: 'results', label: 'Results' },
              { id: 'leaderboard', label: 'Standings' },
              { id: 'mark_upload', label: 'Marks' }
            ].map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setActiveTab(sub.id)}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  effectiveTab === sub.id
                    ? 'bg-[#0E7C86] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>
        )}

        {/* VIEW 1: HOME (House Captain Console) */}
        {effectiveTab === 'home' && (
          <div className="space-y-5">
            {/* Teal Gradient Header Card */}
            <div className="relative overflow-hidden p-5 sm:p-6 rounded-t-3xl rounded-b-[28px] bg-gradient-to-br from-[#0E7C86] via-[#0B5D66] to-[#0F2A4A] text-white shadow-lg shadow-teal-950/20 space-y-5">
              {/* Top row: MUSF Union + Bell */}
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-bold tracking-tight text-white/95">MUSF Union</span>
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(true)}
                  aria-label="Open notifications"
                  className="relative min-w-[44px] min-h-[44px] rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition cursor-pointer"
                >
                  <Bell className="w-5 h-5 text-white" />
                  {unreadCount > 0 && (
                    <span className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-[#0B5D66]" />
                  )}
                </button>
              </div>

              {/* Captain Identity + Avatar */}
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-semibold text-teal-100/90">
                    House captain &middot; Leader {leaderNumber}
                  </p>
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-snug line-clamp-2 [overflow-wrap:anywhere]">
                    {myTeam?.name || 'House Team'}
                  </h2>
                  <p className="text-xs sm:text-sm text-teal-100/85 break-words">
                    {currentUser?.name || currentUser?.username} &middot; {myMembers.length} members
                  </p>
                </div>
                <div className="w-14 h-14 rounded-full bg-white/20 ring-2 ring-white flex items-center justify-center text-lg sm:text-xl font-extrabold text-white shrink-0">
                  {teamInitial}
                </div>
              </div>

              {/* Full-width Summit Dropdown */}
              <div className="relative">
                <div className="min-h-[44px] w-full px-4 py-2.5 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-between gap-2 text-xs sm:text-sm">
                  <span className="font-semibold text-teal-100 shrink-0">Summit</span>
                  <div className="flex items-center gap-1.5 min-w-0 font-bold text-white">
                    <span className="truncate">
                      {activeNominationSummit?.name || 'No published summit'}
                    </span>
                    <ChevronDown className="w-4 h-4 shrink-0 text-teal-100" />
                  </div>
                </div>
                {publishedSummits.length > 0 && (
                  <select
                    value={nominationSummitId}
                    onChange={(e) => setNominationSummitId(e.target.value)}
                    aria-label="Select Active Summit"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  >
                    {publishedSummits.map((s) => (
                      <option key={s.id} value={s.id} className="text-slate-900 bg-white">
                        {s.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* 3-Column Stats Row */}
            <div className="grid grid-cols-3 divide-x divide-slate-200 dark:divide-white/[0.08] rounded-2xl bg-white dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] shadow-xs overflow-hidden">
              <button
                type="button"
                onClick={() => setActiveTab('members')}
                className="min-h-[72px] py-3.5 px-2 flex flex-col items-center justify-center gap-0.5 hover:bg-slate-50 dark:hover:bg-white/[0.03] transition cursor-pointer"
              >
                <span className="text-xl font-extrabold text-[#0F2A4A] dark:text-white tabular-nums">
                  {myMembers.length}
                </span>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Members
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('schedule')}
                className="min-h-[72px] py-3.5 px-2 flex flex-col items-center justify-center gap-0.5 hover:bg-slate-50 dark:hover:bg-white/[0.03] transition cursor-pointer"
              >
                <span className="text-xl font-extrabold text-[#0F2A4A] dark:text-white tabular-nums">
                  {myAssignedSummitPrograms.length}
                </span>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Programs
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('leaderboard')}
                className="min-h-[72px] py-3.5 px-2 flex flex-col items-center justify-center gap-0.5 hover:bg-slate-50 dark:hover:bg-white/[0.03] transition cursor-pointer"
              >
                <span className="text-xl font-extrabold text-[#0F2A4A] dark:text-white tabular-nums">
                  {selectedSummitStandingRank ? `#${selectedSummitStandingRank}` : '—'}
                </span>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Standing
                </span>
              </button>
            </div>

            {/* Quick Actions 2x2 Grid */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-bold text-[#0F2A4A] dark:text-white px-0.5">
                Quick actions
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={Boolean(actionLoading)}
                  onClick={handlePrintQuickAction}
                  className="min-h-[84px] p-3.5 rounded-2xl bg-white dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] flex flex-col items-start justify-between gap-2.5 text-left hover:border-[#0E7C86]/40 active:scale-[0.98] transition cursor-pointer disabled:opacity-60"
                >
                  <div className="w-9 h-9 rounded-xl bg-teal-500/15 text-[#0E7C86] dark:text-teal-300 flex items-center justify-center">
                    {actionLoading === 'print' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Printer className="w-4 h-4" />
                    )}
                  </div>
                  <span className="text-xs font-bold text-[#0F2A4A] dark:text-slate-100 leading-tight">
                    Print program list
                  </span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(actionLoading)}
                  onClick={handleMonthlyPdfQuickAction}
                  className="min-h-[84px] p-3.5 rounded-2xl bg-white dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] flex flex-col items-start justify-between gap-2.5 text-left hover:border-blue-500/40 active:scale-[0.98] transition cursor-pointer disabled:opacity-60"
                >
                  <div className="w-9 h-9 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                    {actionLoading === 'pdf' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                  </div>
                  <span className="text-xs font-bold text-[#0F2A4A] dark:text-slate-100 leading-tight">
                    Monthly team PDF
                  </span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(actionLoading)}
                  onClick={handleNominationsQuickAction}
                  className="min-h-[84px] p-3.5 rounded-2xl bg-white dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] flex flex-col items-start justify-between gap-2.5 text-left hover:border-amber-500/40 active:scale-[0.98] transition cursor-pointer disabled:opacity-60"
                >
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    {actionLoading === 'nominations' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <UserPlus className="w-4 h-4" />
                    )}
                  </div>
                  <span className="text-xs font-bold text-[#0F2A4A] dark:text-slate-100 leading-tight">
                    Summit nominations
                  </span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(actionLoading)}
                  onClick={handleExportRosterQuickAction}
                  className="min-h-[84px] p-3.5 rounded-2xl bg-white dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] flex flex-col items-start justify-between gap-2.5 text-left hover:border-purple-500/40 active:scale-[0.98] transition cursor-pointer disabled:opacity-60"
                >
                  <div className="w-9 h-9 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                    {actionLoading === 'export' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <FileSpreadsheet className="w-4 h-4" />
                    )}
                  </div>
                  <span className="text-xs font-bold text-[#0F2A4A] dark:text-slate-100 leading-tight">
                    Export roster
                  </span>
                </button>
              </div>
            </div>

            {/* Coming Up Section */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <h3 className="text-sm font-bold text-[#0F2A4A] dark:text-white">
                  Coming up
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('schedule')}
                  className="min-h-[44px] px-2 text-xs font-semibold text-[#0E7C86] dark:text-teal-300 inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <span>View all</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {upcomingHomePrograms.length === 0 ? (
                <div className="p-5 rounded-2xl bg-white dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400 flex items-center justify-center shrink-0">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                      No programs scheduled
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openNewScheduleModal}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add</span>
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl bg-white dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
                  {upcomingHomePrograms.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab('schedule')}
                      className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-white/[0.03] transition cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-[#0F2A4A] dark:text-white truncate">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {[item.date, item.time].filter(Boolean).join(' • ') || 'Scheduled'}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

      {/* VIEW 2: SUMMIT PROGRAM NOMINATIONS (Requirement E & F) */}
      {effectiveTab === 'nominations' && (
        <div className="space-y-5">
          {/* Summit Selector Bar */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                  Select Summit:
                </label>
                <select
                  value={nominationSummitId}
                  onChange={(e) => setNominationSummitId(e.target.value)}
                  className="p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-[#0F2A4A] dark:text-white"
                >
                  {publishedSummits.length === 0 ? (
                    <option value="">-- No Published Summits Available --</option>
                  ) : (
                    publishedSummits.map(s => (
                      <option key={s.id} value={s.id}>{s.name} ({s.date || s.month})</option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                  Section Filter:
                </label>
                <select
                  value={nominationSectionFilter}
                  onChange={(e) => setNominationSectionFilter(e.target.value)}
                  className="p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-300"
                >
                  <option value="all">All Sections</option>
                  <option value="thamheediyya">Thamheediyya</option>
                  <option value="aliya">Aliya</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                  Filter by Student&apos;s Field:
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={nominationFieldStudentId}
                    onChange={(e) => {
                      setNominationFieldStudentId(e.target.value);
                      setNominationFieldMatchOnly(true);
                    }}
                    className="p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-300 max-w-[240px]"
                  >
                    <option value="">All Members&apos; Fields</option>
                    {myMembers.map((m) => {
                      const fName = (m.fieldId && fieldsMap[m.fieldId]?.name) || m.field || 'No Field';
                      return (
                        <option key={m.id} value={m.id}>
                          {m.name} • {fName}
                        </option>
                      );
                    })}
                  </select>
                  {selectedFieldFilterStudent && selectedFieldFilterLabel && (
                    <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setNominationFieldMatchOnly(true)}
                        className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${
                          nominationFieldMatchOnly ? 'bg-[#0E7C86] text-white' : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {selectedFieldFilterLabel}
                      </button>
                      <button
                        type="button"
                        onClick={() => setNominationFieldMatchOnly(false)}
                        className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${
                          !nominationFieldMatchOnly ? 'bg-[#0F2A4A] text-white' : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        All Programs
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {nominationSummitEventTime && (
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 dark:bg-teal-950/40 text-[#0E7C86] dark:text-teal-300 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{nominationSummitEventTime}</span>
                </span>
              )}
              {nominationLockState.deadlineLabel && (
                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1 ${
                  nominationLockState.isDeadlineLocked
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}>
                  <span>Deadline: {nominationLockState.deadlineLabel}</span>
                </span>
              )}
              {activeNominationSummit && (
                <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${nominationLockState.isLocked
                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  }`}>
                  {nominationLockState.isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  <span>
                    {nominationLockState.isDeadlineLocked
                      ? 'Registration Locked (Deadline Passed)'
                      : nominationLockState.isLocked
                        ? 'Registration Locked by Admin'
                        : 'Nomination Window Open'}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* Assigned Programs Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myAssignedSummitPrograms.length === 0 ? (
              <div className="col-span-full p-12 text-center bg-white dark:bg-[#0F1B2B] rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-400 space-y-1">
                <Calendar className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="font-semibold text-sm">No programs assigned to your house for this summit selection.</p>
              </div>
            ) : (
              myAssignedSummitPrograms.map(prog => {
                const progEntries = entries.filter(e => e.programId === prog.id && e.teamId === myTeam.id);
                const alloc = prog.teamAllocations?.[myTeam.id];
                const allowedCount = alloc ? alloc.allowedCount : (prog.defaultAllowedPerTeam || 1);
                const isFilled = progEntries.length >= allowedCount;
                const fld = fields.find(f => f.id === prog.fieldId);
                const sec = sections.find(s => s.id === prog.sectionId);

                return (
                  <div
                    key={prog.id}
                    className="p-5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 shadow-xs space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 font-mono">
                          {sec?.name?.split(' ')[0] || prog.sectionId} • {fld?.name || 'Field'}
                        </span>

                        <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold flex items-center gap-1 ${isFilled
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60'
                            : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-300/80'
                          }`}>
                          {isFilled ? 'Slots Filled' : 'Slots Unfilled'} ({progEntries.length}/{allowedCount})
                        </span>
                      </div>

                      <h4 className="font-bold text-slate-900 dark:text-white text-base">
                        {prog.name}
                      </h4>

                      <div className="text-xs text-slate-400 flex items-center flex-wrap gap-3">
                        <span>Format: <strong className="text-slate-700 dark:text-slate-300 uppercase font-mono">{prog.type}</strong></span>
                        <span>Time: <strong className="text-slate-700 dark:text-slate-300">{getEffectiveProgramTime(prog, activeNominationSummit) || 'TBD'}</strong></span>
                        <span>Venue: <strong className="text-slate-700 dark:text-slate-300">{getEffectiveProgramLocation(prog, activeNominationSummit, fields) || 'Main Hall'}</strong></span>
                      </div>

                      {(() => {
                        const assignedTeams = teams
                          .map((tm) => {
                            const count = entries.filter((e) => e.programId === prog.id && e.teamId === tm.id).length;
                            const allocated = prog.teamAllocations?.[tm.id]?.assigned === true;
                            return count > 0 || allocated ? { tm, count } : null;
                          })
                          .filter(Boolean);
                        if (assignedTeams.length === 0) return null;
                        return (
                          <div className="flex flex-wrap items-center gap-1">
                            {assignedTeams.map(({ tm, count }) => (
                              <span
                                key={tm.id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/40 border border-[#0E7C86]/30 text-[#0E7C86] dark:text-teal-300 text-[10px] font-bold"
                              >
                                Assigned by {tm.name}{count > 0 ? ` (${count})` : ''}
                              </span>
                            ))}
                          </div>
                        );
                      })()}

                      {/* Current Nominated Members */}
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 text-xs">
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">
                          Nominated House Participants:
                        </span>
                        {progEntries.length === 0 ? (
                          <p className="text-amber-600 dark:text-amber-400 text-[11px] font-medium flex items-center gap-1.5">
                            <span>No member nominated yet ({allowedCount} empty slot{allowedCount > 1 ? 's' : ''} available)</span>
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {progEntries.map(e => {
                              const st = students.find(s => s.id === e.studentId);
                              const memberStudents = Array.isArray(e.memberIds) && e.memberIds.length > 0
                                ? e.memberIds.map(id => students.find(s => s.id === id)).filter(Boolean)
                                : (st ? [st] : []);
                              const hasPlaceholderGroup = !e.groupName || /^team\s+/i.test(e.groupName.trim()) || /ensemble/i.test(e.groupName);
                              const displayTitle = memberStudents.length > 0
                                ? memberStudents.map(m => `${m.name}${m.cicNo ? ` (${m.cicNo})` : ''}`).join(', ')
                                : (!hasPlaceholderGroup ? e.groupName : 'Participant');
                              return (
                                <div key={e.id} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <strong className="text-slate-900 dark:text-white font-semibold">{displayTitle}</strong>
                                    </div>
                                    {!nominationLockState.isLocked && (
                                      <button
                                        onClick={() => removeStudentEntry(
                                          e.id,
                                          currentUser.username,
                                          currentUser.id,
                                          `${currentUser.name} (${currentUser.leaderRole === 'leader2' ? 'Leader 2' : 'Leader 1'})`
                                        )}
                                        className="text-rose-600 hover:text-rose-700 hover:underline text-[11px] font-bold"
                                      >
                                        Remove
                                      </button>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-slate-400 flex items-center justify-between">
                                    <span>Nominated by: <strong className="text-slate-600 dark:text-slate-300">{e.nominatedBy || 'Leader'}</strong></span>
                                    {e.nominatedAt && (
                                      <span className="font-mono">{new Date(e.nominatedAt).toLocaleDateString()}</span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                            {!isFilled && (
                              <p className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold pt-0.5">
                                • {allowedCount - progEntries.length} slot(s) still unfilled.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                      <button
                        onClick={() => handleOpenNominateModal(prog)}
                        disabled={nominationLockState.isLocked || isFilled}
                        className="px-3.5 py-1.5 rounded-xl bg-[#0F2A4A] hover:bg-[#1E3A5F] text-white text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-50"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>
                          {nominationLockState.isLocked
                            ? 'Registration Locked'
                            : isFilled
                              ? 'Slots Full'
                              : 'Nominate Student'}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* VIEW 3: Members Only List */}
      {effectiveTab === 'members' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#0F2A4A] dark:text-white flex items-center gap-2">
                <span>House Members &amp; Program Status</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-mono text-slate-600 dark:text-slate-300">
                  {myMembers.length} Members
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                Identify who already has allotted programs in this Summit and who is available for assignment.
              </p>
            </div>

            <div className="flex items-center gap-1.5 self-start sm:self-center">
              <button
                type="button"
                onClick={() => setMemberFilterStatus('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  memberFilterStatus === 'all'
                    ? 'bg-[#0F2A4A] text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                All ({myMembers.length})
              </button>
              <button
                type="button"
                onClick={() => setMemberFilterStatus('free')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  memberFilterStatus === 'free'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                }`}
              >
                Free Only ({myMembers.filter(m => !memberProgramStats[m.id]?.hasProgram).length})
              </button>
              <button
                type="button"
                onClick={() => setMemberFilterStatus('busy')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  memberFilterStatus === 'busy'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                }`}
              >
                Has Programs ({myMembers.filter(m => memberProgramStats[m.id]?.hasProgram).length})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myMembers
              .filter(m => {
                const st = memberProgramStats[m.id];
                if (memberFilterStatus === 'free') return !st?.hasProgram;
                if (memberFilterStatus === 'busy') return st?.hasProgram;
                return true;
              })
              .map(m => {
                const st = memberProgramStats[m.id] || { hasProgram: false, summitCount: 0, programNames: [] };
                const enrolledProgs = programs.filter(p => {
                  if (p.status === 'draft' || p.status === 'planned') return false;
                  if (p.summitId && !publishedSummitIds.has(p.summitId)) return false;
                  const pEntries = entries.filter(e => e.programId === p.id);
                  return pEntries.some(e => e.studentId === m.id || (e.memberIds && e.memberIds.includes(m.id)));
                });

                return (
                  <div key={m.id} className="p-4 rounded-xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 space-y-2.5 shadow-xs">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white">{m.name}</h4>
                        <p className="text-xs text-slate-400">CIC: {m.cicNo}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                          {classesMap[m.classId]?.name}
                        </span>
                        {st.hasProgram ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            ● Has {st.summitCount} Program{st.summitCount > 1 ? 's' : ''}
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            ✓ Free / Available
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs space-y-1">
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Enrolled Programs:</span>
                      {enrolledProgs.length === 0 ? (
                        <p className="text-slate-400 italic text-[11px]">No programs enrolled yet.</p>
                      ) : (
                        enrolledProgs.map(p => (
                          <div key={p.id} className="flex justify-between text-slate-600 dark:text-slate-300">
                            <span>{p.name}</span>
                            <span className="text-[10px] font-mono text-slate-400">{p.date}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* VIEW 3.5: Team Schedule & Session Management */}
      {effectiveTab === 'schedule' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#0F2A4A] dark:text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#0E7C86]" />
                <span>{myTeam.name} Schedule</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Create practice sessions, team meetings, or events and record member attendance in Firestore.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setLeaderPrintSkillFilter('all');
                  setIsLeaderPrintModalOpen(true);
                }}
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#0E7C86]/40 text-[#0E7C86] dark:text-teal-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print Program List</span>
              </button>
              <button
                type="button"
                onClick={openNewScheduleModal}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Team Schedule</span>
              </button>
            </div>
          </div>

          {teamSchedules.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 text-center space-y-2">
              <Calendar className="w-8 h-8 text-[#0E7C86] mx-auto opacity-80" />
              <div className="text-sm font-bold text-[#0F2A4A] dark:text-white">No team schedules yet</div>
              <p className="text-xs text-slate-500">Tap &ldquo;Add Team Schedule&rdquo; to create your first team session.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {teamSchedules.map((sched) => {
                const attMap = sched.attendance || {};
                const presentCount = myMembers.filter((m) => attMap[m.id] === true || attMap[m.id] === 'present').length;
                return (
                  <div
                    key={sched.id}
                    className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/50 text-[#0E7C86] dark:text-teal-300 text-[10px] font-bold uppercase tracking-wider mb-1">
                          {sched.type || 'session'}
                        </span>
                        <h4 className="font-bold text-sm text-[#0F2A4A] dark:text-white">{sched.title}</h4>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditScheduleModal(sched)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
                          title="Edit schedule"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteWingProgram?.(sched.id, currentUser?.name || 'Team Leader')}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Delete schedule"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#0E7C86]" />
                        {sched.date || 'TBD'}{sched.time ? ` • ${sched.time}` : ''}
                      </span>
                      {sched.venue && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#0E7C86]" />
                          {sched.venue}
                        </span>
                      )}
                    </div>

                    {sched.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">{sched.description}</p>
                    )}

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        Attendance: {presentCount} / {myMembers.length} present
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedAttendanceScheduleId(sched.id);
                          setActiveTab('attendance');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-semibold cursor-pointer"
                      >
                        Record Attendance
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 4: Attendance Taking (Team Schedule Attendance + Summit Attendance) */}
      {effectiveTab === 'attendance' && (
        <div className="space-y-6">
          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#0F2A4A] dark:text-white flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#0E7C86]" />
                  <span>Team Schedule Attendance ({myTeam.name})</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Mark attendance for your team members on scheduled sessions (synced to Firestore).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {teamSchedules.length > 0 && (
                  <select
                    value={activeAttendanceSchedule?.id || ''}
                    onChange={(e) => setSelectedAttendanceScheduleId(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
                  >
                    {teamSchedules.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} ({s.date || 'TBD'})
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={openNewScheduleModal}
                  className="px-3 py-2 rounded-xl bg-[#0E7C86] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Session</span>
                </button>
              </div>
            </div>

            {activeAttendanceSchedule ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {activeAttendanceSchedule.title} • {activeAttendanceSchedule.date || 'TBD'}
                    {activeAttendanceSchedule.attendanceLocked && (
                      <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                        Locked
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={Boolean(activeAttendanceSchedule.attendanceLocked)}
                      onClick={() =>
                        markAllWingProgramAttendance?.(
                          activeAttendanceSchedule.id,
                          myMembers.map((m) => m.id),
                          currentUser?.name || 'Team Leader'
                        )
                      }
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                    >
                      Mark All Present
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        toggleProgramAttendanceLock?.(
                          activeAttendanceSchedule.id,
                          currentUser?.name || 'Team Leader'
                        )
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {activeAttendanceSchedule.attendanceLocked ? (
                        <>
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Unlock</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>Lock</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {myMembers.map((member) => {
                    const status = activeAttendanceSchedule.attendance?.[member.id];
                    const isPresent = status === true || status === 'present';
                    return (
                      <button
                        key={member.id}
                        type="button"
                        disabled={Boolean(activeAttendanceSchedule.attendanceLocked)}
                        onClick={() =>
                          markWingProgramAttendance?.(
                            activeAttendanceSchedule.id,
                            member.id,
                            !isPresent,
                            currentUser?.name || 'Team Leader'
                          )
                        }
                        className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 transition cursor-pointer disabled:opacity-60 ${
                          isPresent
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                            : 'bg-white dark:bg-[#0B1320] border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#0F2A4A] dark:text-white truncate">
                            {member.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            CIC {member.cicNo} • {classesMap[member.classId]?.name || member.className || 'Class'}
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                            isPresent
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {isPresent ? 'Present' : 'Absent'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No team schedules created yet. Click &ldquo;New Session&rdquo; above to schedule a team session and take attendance.
              </p>
            )}
          </div>

          <AttendanceManager isLeaderView={true} leaderTeamId={myTeam.id} />
        </div>
      )}

      {/* VIEW 5: Mark Upload Console */}
      {effectiveTab === 'mark_upload' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200 text-xs space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-amber-600" />
              <span>Team Leader Mark Entry Policy</span>
            </div>
            <p>
              You may upload scores for members of your own house in programs designated for leader evaluation. <strong>Important:</strong> Once you click Submit, your entries are permanently locked and cannot be edited.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 space-y-3">
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
              Select Designated Event:
            </label>
            <select
              value={selectedUploadProgramId}
              onChange={(e) => setSelectedUploadProgramId(e.target.value)}
              className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
            >
              {leaderUploadPrograms.map(p => (
                <option key={p.id} value={p.id}>{p.name} ({p.category})</option>
              ))}
            </select>
          </div>

          {currentUploadProgram && (
            <div className="bg-white dark:bg-[#0F1B2B] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs p-5 space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h4 className="font-bold text-sm text-[#0F2A4A] dark:text-white">{currentUploadProgram.name}</h4>
                  <p className="text-xs text-slate-400">{currentUploadProgram.category} • Max Marks: 10</p>
                </div>
                {alreadySubmitted && (
                  <span className="px-2.5 py-1 rounded bg-slate-100 text-slate-700 font-semibold text-xs flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5" /> Already submitted
                  </span>
                )}
              </div>

              <form onSubmit={handleLeaderSubmitMarks} className="space-y-4">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900 font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    <tr>
                      <th className="p-2.5">Member Name</th>
                      <th className="p-2.5 w-40 text-center">Score (0.0 to 10.0)</th>
                      <th className="p-2.5 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {myEntriesInUploadProg.map(entry => {
                      const st = students.find(s => s.id === entry.studentId);
                      return (
                        <tr key={entry.id}>
                          <td className="p-2.5 font-semibold text-slate-900 dark:text-white">{st?.name}</td>
                          <td className="p-2.5 text-center">
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              max="10"
                              inputMode="decimal"
                              disabled={alreadySubmitted}
                              value={uploadMarksInput[entry.id] || ''}
                              onChange={(e) => handleMarkChange(entry.id, e.target.value)}
                              className="w-28 p-2 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 text-center text-base sm:text-sm font-bold bg-white dark:bg-slate-900"
                            />
                          </td>
                          <td className="p-2.5 text-center">
                            <span className="text-[10px] font-bold text-slate-400">
                              {alreadySubmitted ? 'Submitted' : 'Pending'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {!alreadySubmitted && (
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-[#0F2A4A] text-white font-semibold rounded-xl"
                  >
                    Submit Scores for Administrative Approval
                  </button>
                )}
              </form>
            </div>
          )}
        </div>
      )}

      {/* VIEW 6: Published Marks, Performance & Attendance Breakdown */}
      {effectiveTab === 'results' && (
        <div className="space-y-5">
          {/* Header + Summit Switcher */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-[#0F2A4A] dark:text-white">
                Published Results &amp; Performance &mdash; {myTeam.name}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeNominationSummit?.name || 'Active Summit'} &bull; Live Firestore breakdown
              </p>
            </div>
            {publishedSummits.length > 0 && (
              <select
                value={nominationSummitId}
                onChange={(e) => setNominationSummitId(e.target.value)}
                aria-label="Select Summit for Results"
                className="min-h-[42px] px-3 py-1.5 rounded-xl border border-[#0E7C86]/35 bg-[#FFFDF9] dark:bg-[#111B2B] text-xs font-bold text-[#0F2A4A] dark:text-white cursor-pointer"
              >
                {publishedSummits.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Team Overall Performance & House Standings Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Group Points &amp; Standing
              </span>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xl font-extrabold text-[#0E7C86] dark:text-teal-300 tabular-nums">
                  {teamResultsAnalytics.totalGroupPoints.toFixed(1)} pts
                </span>
                <span className="px-2 py-0.5 rounded-full bg-teal-500/15 text-[#0E7C86] dark:text-teal-300 text-xs font-bold">
                  {selectedSummitStandingRank ? `Rank #${selectedSummitStandingRank}` : '—'}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Avg Marks &amp; Team Grade
              </span>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xl font-extrabold text-[#0F2A4A] dark:text-white tabular-nums">
                  {teamResultsAnalytics.hasPublishedItems ? `${teamResultsAnalytics.avgMarksPct.toFixed(1)}%` : '—'}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold">
                  Grade {teamResultsAnalytics.overallTeamGrade}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Grades &amp; Completion
              </span>
              <div className="text-xs font-bold text-[#0F2A4A] dark:text-white flex items-center gap-2 flex-wrap">
                <span>A: {teamResultsAnalytics.gradeCounts.A}</span>
                <span>B: {teamResultsAnalytics.gradeCounts.B}</span>
                <span>C: {teamResultsAnalytics.gradeCounts.C}</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {teamResultsAnalytics.publishedCount} of {teamResultsAnalytics.nominatedCount} events scored
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Group Attendance
              </span>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {teamResultsAnalytics.overallGroupAttendancePct.toFixed(0)}%
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                  {myMembers.length} members
                </span>
              </div>
            </div>
          </div>

          {/* Published Group Results & Member Breakdown */}
          {!teamResultsAnalytics.isPublished ? (
            <div className="p-6 rounded-2xl bg-[#FFFDF9] dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] text-center space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold">
                <Clock className="w-3.5 h-3.5" />
                <span>Results not published yet</span>
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Published marks, grades, and house points for {activeNominationSummit?.name || 'this summit'} will appear here once Admin publishes the results.
              </p>
            </div>
          ) : !teamResultsAnalytics.hasPublishedItems ? (
            <div className="p-6 rounded-2xl bg-[#FFFDF9] dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] text-center text-xs text-slate-500 dark:text-slate-400">
              No published event results recorded for {myTeam.name} in {activeNominationSummit?.name || 'this summit'} yet.
            </div>
          ) : (
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-0.5">
                Published Event Results ({teamResultsAnalytics.publishedItems.length})
              </h4>
              <div className="space-y-2.5">
                {teamResultsAnalytics.publishedItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] space-y-2.5 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-full bg-teal-500/15 text-[#0E7C86] dark:text-teal-300 text-[10px] font-bold">
                            {item.skillCategory}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                            {item.format}
                          </span>
                        </div>
                        <h5 className="font-bold text-sm text-[#0F2A4A] dark:text-white">
                          {item.programName}
                        </h5>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-sm font-extrabold text-[#0E7C86] dark:text-teal-300 font-mono">
                          {item.finalMark.toFixed(2)} / {item.maxMarks}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {item.percentage.toFixed(1)}% &bull; Grade {item.grade} &bull; +{item.pointsEarned.toFixed(1)} pts
                        </div>
                      </div>
                    </div>

                    {item.memberDetails.length > 0 ? (
                      <div className="pt-2 border-t border-slate-100 dark:border-white/[0.06] space-y-1">
                        {item.memberDetails.map((mem, mIdx) => (
                          <div key={mem.id} className="text-xs text-slate-700 dark:text-slate-300 flex flex-wrap items-center gap-1.5">
                            {item.memberDetails.length > 1 && (
                              <span className="font-mono text-[11px] text-slate-400">{mIdx + 1}.</span>
                            )}
                            <span className="font-semibold text-[#0F2A4A] dark:text-white">{mem.name}</span>
                            {mem.cicNo && (
                              <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                                ({mem.cicNo})
                              </span>
                            )}
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              &bull; {mem.className} &bull; {mem.sectionName}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="pt-2 border-t border-slate-100 dark:border-white/[0.06] text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {item.fallbackName}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Member-Wise Attendance & Overall Performance Breakdown */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-0.5">
              Member-Wise Attendance &amp; Performance ({teamResultsAnalytics.memberBreakdown.length})
            </h4>
            <div className="bg-[#FFFDF9] dark:bg-[#111B2B] rounded-2xl border border-slate-200 dark:border-white/[0.08] overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[560px]">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-white/[0.08]">
                    <tr>
                      <th className="py-2.5 px-4">Student &amp; CIC</th>
                      <th className="py-2.5 px-3">Class &amp; Section</th>
                      <th className="py-2.5 px-3 text-center">Sessions</th>
                      <th className="py-2.5 px-3 text-center">Attendance %</th>
                      <th className="py-2.5 px-4 text-right">Grade &amp; Points</th>
                      <th className="py-2.5 px-3 text-right">Report</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                    {teamResultsAnalytics.memberBreakdown.map((mb) => (
                      <tr key={mb.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                        <td className="py-2.5 px-4">
                          <div className="font-bold text-[#0F2A4A] dark:text-white">{mb.name}</div>
                          <div className="text-[11px] font-mono text-slate-400">CIC: {mb.cicNo}</div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                          {mb.className} &bull; {mb.sectionName}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-700 dark:text-slate-200">
                          {mb.totalSessions > 0 ? `${mb.presentCount}/${mb.totalSessions}` : '0/0'}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-[#0E7C86] dark:text-teal-300">
                          {mb.totalSessions > 0 && mb.attPct > 0 ? `${mb.attPct.toFixed(0)}%` : '-'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-[#0F2A4A] dark:text-white">
                          {mb.eventsCount > 0 ? `Grade ${mb.memberGrade} • ${mb.memberPoints.toFixed(1)} pts` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              const stObj = (students || []).find((s) => s.id === mb.id);
                              if (!stObj) return;
                              printSingleStudentReport({
                                student: stObj,
                                classesMap,
                                sections,
                                teams,
                                summits,
                                programs,
                                entries,
                                attendance,
                                wingPrograms,
                                wings,
                                fields,
                                programResultsMap
                              });
                            }}
                            title={`Print report for ${mb.name}`}
                            className="px-2 py-1 rounded-lg border border-slate-200 dark:border-white/[0.1] text-[#0E7C86] hover:bg-teal-50 dark:hover:bg-teal-950/30 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3 h-3" />
                            <span>Print</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 7: House Standings */}
      {effectiveTab === 'leaderboard' && (
        <div className="space-y-5">
          <HouseStandingsGraphs
            summits={publishedSummits}
            selectedSummitId={nominationSummitId}
            onSummitChange={setNominationSummitId}
            teams={teams}
            programs={programs}
            entries={entries}
            students={students}
            attendance={attendance}
            fields={fields}
            programResultsMap={programResultsMap}
            studentAttendanceMap={studentAttendanceMap}
            myTeamId={myTeam?.id}
          />

          <h3 className="text-base font-bold text-[#0F2A4A] dark:text-white">
            Overall House Standings (View Only)
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {teamStandings.map(t => (
              <div
                key={t.id}
                className={`p-4 rounded-xl bg-white dark:bg-[#0F1B2B] border-2 space-y-2 ${t.id === myTeam.id ? 'ring-2 ring-[#0E7C86]' : ''
                  }`}
                style={{ borderColor: `${t.color}50` }}
              >
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Rank #{t.rank} {t.id === myTeam.id && '(Your Team)'}
                  </span>
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: t.color }} />
                </div>
                <h4 className="font-bold text-base text-slate-900 dark:text-white">{t.name}</h4>
                <div className="text-xl font-bold text-[#0E7C86] font-mono">
                  {t.totalPoints.toFixed(1)} <span className="text-xs font-normal text-slate-400">pts</span>
                </div>
                <div className="text-[11px] text-slate-400 flex justify-between pt-1 border-t">
                  <span>Thamheediyya: <strong>{t.thamheediyyaPoints?.toFixed(1) || '0.0'}</strong></span>
                  <span>Aliya: <strong>{t.aliyaPoints?.toFixed(1) || '0.0'}</strong></span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* NOMINATION MODAL */}
      {nominatingProgram && (
        <Modal
          isOpen={true}
          onClose={() => setNominatingProgram(null)}
          title={`Nominate Member: ${nominatingProgram.name}`}
          maxWidth="max-w-lg"
        >
          <form onSubmit={handleNominateSubmit} className="space-y-4 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="font-bold text-slate-900 dark:text-white block">{nominatingProgram.name}</span>
              <span className="text-slate-400">
                Division: <strong className="text-[#0E7C86]">{nominatingProgram.sectionId === 'aliya' ? 'Aliya' : 'Thamheediyya'}</strong> • Format: {nominatingProgram.type}
              </span>
            </div>

            {nominationError && (
              <div className="p-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-2 font-medium">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{nominationError}</span>
              </div>
            )}

            {nominationSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{nominationSuccess}</span>
              </div>
            )}

            {(() => {
              const alreadyNominatedIds = new Set();
              entries
                .filter((e) => e.programId === nominatingProgram.id)
                .forEach((e) => {
                  if (e.studentId) alreadyNominatedIds.add(e.studentId);
                  if (Array.isArray(e.memberIds)) e.memberIds.forEach((mid) => alreadyNominatedIds.add(mid));
                });

              const divisionMembers = myMembers.filter((m) =>
                doesStudentMatchProgramSection(m, nominatingProgram.sectionId, classesMap)
              );
              const unnominatedMembers = divisionMembers.filter((m) => !alreadyNominatedIds.has(m.id));
              const alreadyCount = divisionMembers.length - unnominatedMembers.length;
              const alreadyInOtherProgCount = unnominatedMembers.filter((m) => memberProgramStats[m.id]?.hasProgram).length;
              const availableUnassignedMembers = showAlreadyAssignedNominees
                ? unnominatedMembers
                : unnominatedMembers.filter((m) => !memberProgramStats[m.id]?.hasProgram);

              if (nominatingProgram.type === 'group') {
                const groupCandidates = availableUnassignedMembers.filter((m) => {
                  const st = memberProgramStats[m.id];
                  if (groupNomineeFilter === 'free') return !st?.hasProgram;
                  if (groupNomineeFilter === 'busy') return st?.hasProgram;
                  return true;
                });
                return (
                  <div className="space-y-3">
                    <div>
                      <label className="block font-semibold mb-1">Group Name</label>
                      <input
                        type="text"
                        value={groupNameInput}
                        onChange={(e) => setGroupNameInput(e.target.value)}
                        placeholder={`Optional custom group label`}
                        className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold text-xs"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <label className="font-semibold text-xs">
                        Select Group Members ({nominatingProgram.sectionId === 'aliya' ? 'Aliya' : nominatingProgram.sectionId === 'both' ? 'All Sections' : 'Thamheediyya'}):
                      </label>
                      <div className="flex items-center gap-1 text-[11px]">
                        {[
                          { id: 'all', label: 'All' },
                          { id: 'free', label: 'Free' },
                          { id: 'busy', label: 'Has Prog' }
                        ].map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setGroupNomineeFilter(f.id)}
                            className={`px-2 py-0.5 rounded-md font-bold transition cursor-pointer ${
                              groupNomineeFilter === f.id
                                ? 'bg-[#0E7C86] text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <NomineePickerList
                      candidates={groupCandidates}
                      alreadyNominatedCount={alreadyCount}
                      selectedIds={selectedGroupNominees}
                      onToggleId={(id) =>
                        setSelectedGroupNominees((prev) =>
                          prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                        )
                      }
                      searchQuery={nomineeSearch}
                      onSearchChange={setNomineeSearch}
                      classesMap={classesMap}
                      fieldsMap={fieldsMap}
                      programFieldId={nominatingProgram.fieldId || ''}
                      programFieldName={fieldsMap[nominatingProgram.fieldId]?.name || nominatingProgram.skill || nominatingProgram.category || ''}
                      memberProgramStats={memberProgramStats}
                    />
                  </div>
                );
              }

              return (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block font-semibold text-xs">
                      Select Members to Nominate ({nominatingProgram.sectionId === 'aliya' ? 'Aliya' : nominatingProgram.sectionId === 'both' ? 'All Sections' : 'Thamheediyya'}):
                    </label>
                    {alreadyInOtherProgCount > 0 && (
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showAlreadyAssignedNominees}
                          onChange={(e) => setShowAlreadyAssignedNominees(e.target.checked)}
                          className="rounded text-[#0E7C86] focus:ring-[#0E7C86]"
                        />
                        <span>Show already-assigned ({alreadyInOtherProgCount})</span>
                      </label>
                    )}
                  </div>
                  <NomineePickerList
                    candidates={availableUnassignedMembers}
                    alreadyNominatedCount={alreadyCount}
                    selectedIds={selectedNomineeIds}
                    onToggleId={(id) =>
                      setSelectedNomineeIds((prev) =>
                        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                      )
                    }
                    searchQuery={nomineeSearch}
                    onSearchChange={setNomineeSearch}
                    classesMap={classesMap}
                    fieldsMap={fieldsMap}
                    programFieldId={nominatingProgram.fieldId || ''}
                    programFieldName={fieldsMap[nominatingProgram.fieldId]?.name || nominatingProgram.skill || nominatingProgram.category || ''}
                    memberProgramStats={memberProgramStats}
                  />
                </div>
              );
            })()}

            <div>
              <label className="block font-semibold text-xs mb-1">
                Assigned Topic / Title (Optional)
              </label>
              <input
                type="text"
                value={nominationTopicInput}
                onChange={(e) => setNominationTopicInput(e.target.value)}
                placeholder="Enter topic or speech/essay title if applicable..."
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNominatingProgram(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 rounded-xl font-medium"
              >
                Close
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#0F2A4A] text-white rounded-xl font-semibold"
              >
                Confirm Nomination
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Team Schedule Create / Edit Modal */}
      {scheduleModalOpen && (
        <Modal
          isOpen={scheduleModalOpen}
          onClose={() => setScheduleModalOpen(false)}
          title={editingSchedule ? 'Edit Team Schedule' : 'Add Team Schedule'}
        >
          <form onSubmit={handleSaveTeamSchedule} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Session / Event Title
              </label>
              <input
                type="text"
                required
                value={scheduleForm.title}
                onChange={(e) => setScheduleForm({ ...scheduleForm, title: e.target.value })}
                placeholder="e.g., Debate Practice Session"
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Type
                </label>
                <select
                  value={scheduleForm.type}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, type: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="practice">Practice</option>
                  <option value="meeting">Team Meeting</option>
                  <option value="program">Team Program</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={scheduleForm.date}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, date: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Time (Optional)
                </label>
                <input
                  type="text"
                  value={scheduleForm.time}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, time: e.target.value })}
                  placeholder="e.g., 4:30 PM"
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Venue (Optional)
                </label>
                <input
                  type="text"
                  value={scheduleForm.venue}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, venue: e.target.value })}
                  placeholder="e.g., Seminar Hall"
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Notes (Optional)
              </label>
              <textarea
                rows={2}
                value={scheduleForm.description}
                onChange={(e) => setScheduleForm({ ...scheduleForm, description: e.target.value })}
                placeholder="Instructions or agenda for team members..."
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setScheduleModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0E7C86] text-white font-bold"
              >
                {editingSchedule ? 'Save Changes' : 'Create Schedule'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Team Leader Print Program List Modal with Optional Skill Filter */}
      {isLeaderPrintModalOpen && (
        <Modal
          isOpen={isLeaderPrintModalOpen}
          onClose={() => setIsLeaderPrintModalOpen(false)}
          title="Print Team Program List"
        >
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
              <div><strong>Team:</strong> {myTeam?.name}</div>
              <div><strong>Summit:</strong> {activeNominationSummit?.name || 'Active Summit'}</div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Skill / Category Filter (Optional)
              </label>
              <select
                value={leaderPrintSkillFilter}
                onChange={(e) => setLeaderPrintSkillFilter(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
              >
                <option value="all">All Skills</option>
                {(() => {
                  const map = new Map();
                  myAssignedSummitPrograms.forEach((p) => {
                    const label = p.skill || p.category || fieldsMap[p.fieldId]?.name || p.fieldName || '';
                    const val = p.skill || p.category || p.fieldId || '';
                    if (val && label && !map.has(String(val))) {
                      map.set(String(val), String(label));
                    }
                  });
                  return Array.from(map.entries()).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ));
                })()}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsLeaderPrintModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  printTeamLeaderProgramList({
                    team: myTeam,
                    leaderName: currentUser?.name || currentUser?.username || 'Team Leader',
                    summit: activeNominationSummit,
                    programs: myAssignedSummitPrograms,
                    teamSchedules,
                    entries,
                    students,
                    classesMap,
                    sections,
                    summits: publishedSummits,
                    fields,
                    skillFilter: leaderPrintSkillFilter
                  });
                  setIsLeaderPrintModalOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print A4 Program List</span>
              </button>
            </div>
          </div>
        </Modal>
      )}
      {/* Notifications Modal */}
      {notificationsOpen && (
        <Modal
          isOpen={notificationsOpen}
          onClose={() => setNotificationsOpen(false)}
          title="Notifications"
        >
          <div className="space-y-2.5 max-h-[60vh] overflow-y-auto text-xs">
            {myNotifications.length === 0 ? (
              <div className="py-8 text-center text-slate-500 dark:text-slate-400">
                No notifications yet.
              </div>
            ) : (
              myNotifications.map((n) => {
                const readBy = Array.isArray(n.readBy) ? n.readBy : [];
                const isRead =
                  n.read ||
                  readBy.includes(currentUser?.id) ||
                  readBy.includes(currentUser?.studentId) ||
                  readBy.includes(currentUser?.username);
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => markNotificationRead?.(n.id, currentUser?.id || currentUser?.username)}
                    className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                      isRead
                        ? 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                        : 'bg-teal-50/70 dark:bg-teal-950/30 border-[#0E7C86]/30 text-[#0F2A4A] dark:text-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold">{n.title || 'Notice'}</span>
                      {!isRead && <span className="w-2 h-2 rounded-full bg-rose-500 mt-1 shrink-0" />}
                    </div>
                    {n.message && <p className="mt-1 text-[11px] opacity-85">{n.message}</p>}
                  </button>
                );
              })
            )}
          </div>
        </Modal>
      )}
      </div>
    </AppShell>
  );
};
