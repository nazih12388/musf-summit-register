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
import { printTeamLeaderProgramList } from '../../utils/programListPrint';
import { doesStudentMatchProgramSection } from '../../utils/classSection';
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
  Printer
} from 'lucide-react';

export const TeamLeaderDashboard = ({ activeTab, setActiveTab }) => {
  const {
    teams = [],
    students = [],
    classes = [],
    sections = [],
    fields = [],
    programs = [],
    entries = [],
    marks = [],
    summits = [],
    programResultsMap = {},
    teamStandings = [],
    studentAttendanceMap = {},
    sportsGroups = [],
    wingPrograms = [],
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
      const pSummitId = p.summitId || defaultSummitId;
      if (nominationSummitId && pSummitId !== nominationSummitId) return false;
      if (p.summitId && !publishedSummitIds.has(p.summitId)) return false;
      return true;
    });
  }, [programs, publishedSummitIds, nominationSummitId, defaultSummitId]);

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
  const [nominatingProgram, setNominatingProgram] = useState(null);
  const [selectedNomineeId, setSelectedNomineeId] = useState('');
  const [selectedGroupNominees, setSelectedGroupNominees] = useState([]);
  const [groupNameInput, setGroupNameInput] = useState('');
  const [nominationError, setNominationError] = useState('');
  const [nominationSuccess, setNominationSuccess] = useState('');
  const [memberFilterStatus, setMemberFilterStatus] = useState('all');
  const [groupNomineeFilter, setGroupNomineeFilter] = useState('all');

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

  // Programs assigned to leader's team in selected summit (excluding draft/planned programs)
  const myAssignedSummitPrograms = useMemo(() => {
    if (!activeNominationSummit) return [];
    return programs.filter(p => {
      if ((p.summitId || defaultSummitId) !== nominationSummitId) return false;
      if (p.status === 'draft' || p.status === 'planned') return false;
      if (nominationSectionFilter !== 'all' && p.sectionId !== nominationSectionFilter && p.sectionId !== 'both') return false;

      // In Thamheediyya, automatically assigned to all teams
      if (p.sectionId === 'thamheediyya') return true;

      // In Aliya, check team allocation
      const alloc = p.teamAllocations?.[myTeam.id];
      return alloc ? alloc.assigned : true;
    });
  }, [programs, nominationSummitId, nominationSectionFilter, myTeam, activeNominationSummit, defaultSummitId]);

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
    setSelectedNomineeId('');
    setSelectedGroupNominees([]);
    setGroupNameInput('');
    setNominationError('');
    setNominationSuccess('');
  };

  // Submit Nomination
  const handleNominateSubmit = (e) => {
    e.preventDefault();
    if (!nominatingProgram) return;

    const leaderTitle = `${currentUser.name} (${currentUser.leaderRole === 'leader2' ? 'Leader 2' : 'Leader 1'})`;

    let res;
    if (nominatingProgram.type === 'group') {
      res = nominateStudentForProgram({
        programId: nominatingProgram.id,
        memberIds: selectedGroupNominees,
        teamId: myTeam.id,
        groupName: groupNameInput || `${myTeam.name} Ensemble`
      }, currentUser.username, currentUser.id, leaderTitle);
    } else {
      if (!selectedNomineeId) {
        setNominationError("Please select an eligible student from your team.");
        return;
      }
      res = nominateStudentForProgram({
        programId: nominatingProgram.id,
        studentId: selectedNomineeId,
        teamId: myTeam.id
      }, currentUser.username, currentUser.id, leaderTitle);
    }

    if (!res.success) {
      setNominationError(res.error);
    } else {
      setNominationSuccess("Student successfully enrolled!");
      setSelectedNomineeId('');
      setSelectedGroupNominees([]);
      setGroupNameInput('');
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

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <RoleSwitcherBar />
      </div>

      {/* Radiant Team Header Hero Banner */}
      <div className="relative overflow-hidden p-6 sm:p-7 rounded-3xl bg-gradient-to-r from-[#0F2A4A] via-[#1E3A8A] to-[#0E7C86] text-white shadow-xl shadow-teal-900/15 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        {/* Ambient Glow Orbs */}
        <div className="absolute -top-10 -right-10 w-64 h-64 rounded-full bg-cyan-400/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-10 right-1/3 w-60 h-60 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-white text-xs font-bold uppercase tracking-wider border border-white/20">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: myTeam?.color || '#0E7C86' }} />
              <Shield className="w-3.5 h-3.5 text-amber-300" />
              <span>House Captain Console</span>
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-teal-100 text-[10px] font-bold uppercase tracking-wider">
              {currentUser.leaderRole === 'leader2' ? 'Leader 2' : 'Leader 1'}
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <span>{myTeam?.name || 'House Team'}</span>
          </h2>
          <p className="text-xs sm:text-sm text-teal-100/90 font-medium">
            Leader: <strong className="text-white">{currentUser.name}</strong> &bull;
            Members: <strong className="text-white">{myMembers.length} Students</strong>
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() =>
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
                summits: publishedSummits
              })
            }
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white text-[#0F2A4A] hover:bg-teal-50 font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-black/10 transition active:scale-95 cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#0E7C86]" />
            <span>Print Program List</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadTeamMonthlyReport}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/30 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-black/10 transition active:scale-95 cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-300" />
            <span>Monthly Team PDF</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('nominations')}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/30 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
          >
            <UserPlus className="w-4 h-4 text-cyan-200" />
            <span>Summit Nominations</span>
          </button>

          <button
            type="button"
            onClick={handleExportTeamReport}
            className="min-h-[42px] px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/30 text-white hover:text-white text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-amber-300" />
            <span>Export Roster</span>
          </button>
        </div>
      </div>

      {/* Quick Navigation Pills + Summit Switcher for Team Leader Views */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-2 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'schedule', label: `Schedule (${teamSchedules.length})` },
            { id: 'attendance', label: 'Attendance' },
            { id: 'nominations', label: 'Nominations' },
            { id: 'members', label: 'Members' },
            { id: 'mark_upload', label: 'Marks' },
            { id: 'results', label: 'Results' },
            { id: 'leaderboard', label: 'Standings' }
          ].map((tabItem) => (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => setActiveTab(tabItem.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                activeTab === tabItem.id
                  ? 'bg-[#0E7C86] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {tabItem.label}
            </button>
          ))}
        </div>
        {publishedSummits.length > 0 && (
          <div className="flex items-center gap-2 shrink-0 px-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Summit:</span>
            <select
              value={nominationSummitId}
              onChange={(e) => setNominationSummitId(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-[#0E7C86]/35 bg-teal-50/70 dark:bg-teal-950/30 text-xs font-bold text-[#0F2A4A] dark:text-white cursor-pointer"
              aria-label="Select Active Summit"
            >
              {publishedSummits.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* VIEW 1: Overview & Roster */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* 4 Summary Metric Cards with Vivid Themes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            <StatCard
              icon={Trophy}
              colorTheme="amber"
              label="House Standings"
              value={myTeamStanding.rank}
              prefix="Rank #"
              deltaLabel={`Total: ${myTeamStanding.totalPoints.toFixed(1)} pts`}
            />
            <StatCard
              icon={Users}
              colorTheme="indigo"
              label="Thamheediyya Points"
              value={myTeamStanding.thamheediyyaPoints || 0}
              decimals={1}
              deltaLabel="Class 1 & 2 Division"
            />
            <StatCard
              icon={Award}
              colorTheme="purple"
              label="Aliya Points"
              value={myTeamStanding.aliyaPoints || 0}
              decimals={1}
              deltaLabel="Class 3 to 5 Division"
            />
            <StatCard
              icon={Clock}
              colorTheme="emerald"
              label="Average Attendance"
              value={myTeamStanding.avgAttendancePct || 0}
              suffix="%"
              decimals={0}
              deltaLabel="Mandatory Sessions"
            />
          </div>

          {/* Members Table */}
          <div className="bg-white dark:bg-[#0F1B2B] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <h4 className="font-bold text-sm text-[#0F2A4A] dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-[#0E7C86]" />
                <span>House Members Roster ({myMembers.length})</span>
              </h4>
            </div>

            <div className="overflow-x-auto max-w-full">
              <table className="w-full text-left text-xs min-w-[580px] sm:min-w-full">
                <thead className="bg-slate-50 dark:bg-slate-800/60 font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 border-b">
                  <tr>
                    <th className="py-2.5 px-4 sticky left-0 bg-slate-50 dark:bg-slate-800 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)]">Member Name</th>
                    <th className="py-2.5 px-4">CIC Number</th>
                    <th className="py-2.5 px-4">Section &amp; Class</th>
                    <th className="py-2.5 px-4 text-center">Marks (Obt / Max)</th>
                    <th className="py-2.5 px-4 text-center">Marks %</th>
                    <th className="py-2.5 px-4 text-center">Attendance %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                  {myMembers.map(member => {
                    const att = studentAttendanceMap[member.id];
                    let myObtained = 0;
                    let myMax = 0;

                    Object.entries(programResultsMap).forEach(([progId, list]) => {
                      const prog = programs.find(p => p.id === progId);
                      if (prog && prog.status === 'published') {
                        const r = list.find(x => x.studentId === member.id || (x.memberIds && x.memberIds.includes(member.id)));
                        if (r) {
                          myObtained += r.finalMark;
                          myMax += r.maxMarks;
                        }
                      }
                    });

                    const pct = myMax > 0 ? (myObtained / myMax) * 100 : 0;
                    const sec = sections.find(s => s.id === member.sectionId);

                    return (
                      <tr key={member.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white sticky left-0 bg-white dark:bg-[#0F1B2B] z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)]">
                          {member.name} {member.id === currentUser.id && '(You)'}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[11px] text-slate-400">{member.cicNo}</td>
                        <td className="py-2.5 px-4">
                          <span className="font-bold text-[#0E7C86]">{sec?.name?.split(' ')[0] || member.sectionId}</span>
                          <span className="text-slate-400 text-[11px] block">{classesMap[member.classId]?.name || member.classId}</span>
                        </td>
                        <td className="py-2.5 px-4 text-center font-mono font-bold">{myObtained.toFixed(1)} / {myMax}</td>
                        <td className="py-2.5 px-4 text-center font-mono font-bold text-[#0E7C86]">{pct.toFixed(0)}%</td>
                        <td className="py-2.5 px-4 text-center font-mono">{att?.percentage.toFixed(0)}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: SUMMIT PROGRAM NOMINATIONS (Requirement E & F) */}
      {activeTab === 'nominations' && (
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
                  <option value="thamheediyya">Thamheediyya (Class 1 &amp; 2)</option>
                  <option value="aliya">Aliya (Class 3, 4 &amp; 5)</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {activeNominationSummit && (
                <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${activeNominationSummit.registrationLocked
                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  }`}>
                  {activeNominationSummit.registrationLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  <span>{activeNominationSummit.registrationLocked ? 'Registration Locked by Admin' : 'Nomination Window Open'}</span>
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

                      <div className="text-xs text-slate-400 flex items-center gap-3">
                        <span>Format: <strong className="text-slate-700 dark:text-slate-300 uppercase font-mono">{prog.type}</strong></span>
                        <span>Time: <strong className="text-slate-700 dark:text-slate-300">{prog.time}</strong></span>
                        <span>Venue: <strong className="text-slate-700 dark:text-slate-300">{prog.stage}</strong></span>
                      </div>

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
                              return (
                                <div key={e.id} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1">
                                  <div className="flex items-center justify-between">
                                    <div>
                                      <strong className="text-slate-900 dark:text-white font-semibold">{e.groupName || st?.name}</strong>
                                    </div>
                                    {!activeNominationSummit.registrationLocked && (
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
                        disabled={activeNominationSummit.registrationLocked || isFilled}
                        className="px-3.5 py-1.5 rounded-xl bg-[#0F2A4A] hover:bg-[#1E3A5F] text-white text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-50"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>{isFilled ? 'Slots Full' : 'Nominate Student'}</span>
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
      {activeTab === 'members' && (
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
      {activeTab === 'schedule' && (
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
                onClick={() =>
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
                    summits: publishedSummits
                  })
                }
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
      {activeTab === 'attendance' && (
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
      {activeTab === 'mark_upload' && (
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
                  <span className="px-2.5 py-1 rounded bg-slate-100 text-slate-700 font-bold text-xs flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5" /> Already Submitted (Read-Only)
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

      {/* VIEW 6: Published Marks & Results */}
      {activeTab === 'results' && (
        <div className="space-y-4">
          <h3 className="text-base font-bold text-[#0F2A4A] dark:text-white">
            Official Published Results for House {myTeam.name}
          </h3>

          <div className="bg-white dark:bg-[#0F1B2B] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900 font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 border-b">
                <tr>
                  <th className="py-2.5 px-4">Event</th>
                  <th className="py-2.5 px-4">Participant</th>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4 text-center">Score (Obt / Max)</th>
                  <th className="py-2.5 px-4 text-center">Percentage</th>
                  <th className="py-2.5 px-4 text-center">Grade</th>
                  <th className="py-2.5 px-4 text-center">Position</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {programs.filter(p => p.status === 'published').map(prog => {
                  const results = programResultsMap[prog.id]?.filter(r => r.teamId === myTeam.id) || [];
                  return results.map(r => (
                    <tr key={r.entryId}>
                      <td className="py-2.5 px-4 font-bold text-[#0F2A4A] dark:text-white">{prog.name}</td>
                      <td className="py-2.5 px-4 font-semibold">{r.participantName}</td>
                      <td className="py-2.5 px-4 text-slate-400">{prog.date}</td>
                      <td className="py-2.5 px-4 text-center font-mono font-bold">{r.finalMark.toFixed(1)} / {r.maxMarks}</td>
                      <td className="py-2.5 px-4 text-center font-mono font-bold text-[#0E7C86]">{r.percentage.toFixed(0)}%</td>
                      <td className="py-2.5 px-4 text-center font-bold">{r.grade}</td>
                      <td className="py-2.5 px-4 text-center font-bold text-amber-600">{r.position}</td>
                    </tr>
                  ));
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 7: House Standings */}
      {activeTab === 'leaderboard' && (
        <div className="space-y-4">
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
                Division: <strong className="text-[#0E7C86]">{nominatingProgram.sectionId === 'aliya' ? 'Aliya (Degree)' : 'Thamheediyya (Preparatory)'}</strong> • Format: {nominatingProgram.type}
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

            {nominatingProgram.type === 'group' ? (
              <div className="space-y-3">
                <div>
                  <label className="block font-semibold mb-1">Group Name</label>
                  <input
                    type="text"
                    value={groupNameInput}
                    onChange={(e) => setGroupNameInput(e.target.value)}
                    placeholder={`e.g. ${myTeam.name} Ensemble`}
                    className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold text-xs"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="font-semibold text-xs">
                      Select Group Members (Eligible {nominatingProgram.sectionId === 'aliya' ? 'Aliya' : 'Thamheediyya'} Students):
                    </label>
                    <div className="flex items-center gap-1 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setGroupNomineeFilter('all')}
                        className={`px-2 py-0.5 rounded-md font-bold transition ${
                          groupNomineeFilter === 'all'
                            ? 'bg-[#0E7C86] text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        All
                      </button>
                      <button
                        type="button"
                        onClick={() => setGroupNomineeFilter('free')}
                        className={`px-2 py-0.5 rounded-md font-bold transition ${
                          groupNomineeFilter === 'free'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-emerald-600'
                        }`}
                      >
                        Free
                      </button>
                      <button
                        type="button"
                        onClick={() => setGroupNomineeFilter('busy')}
                        className={`px-2 py-0.5 rounded-md font-bold transition ${
                          groupNomineeFilter === 'busy'
                            ? 'bg-amber-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-amber-600'
                        }`}
                      >
                        Has Program
                      </button>
                    </div>
                  </div>

                  <div className="max-h-48 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl divide-y">
                    {myMembers
                      .filter(m => doesStudentMatchProgramSection(m, nominatingProgram.sectionId, classesMap))
                      .filter(m => {
                        const st = memberProgramStats[m.id];
                        if (groupNomineeFilter === 'free') return !st?.hasProgram;
                        if (groupNomineeFilter === 'busy') return st?.hasProgram;
                        return true;
                      })
                      .map(m => {
                        const isChecked = selectedGroupNominees.includes(m.id);
                        const st = memberProgramStats[m.id] || { hasProgram: false, summitCount: 0, programNames: [] };
                        return (
                          <label
                            key={m.id}
                            className={`p-2.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer min-h-[44px] transition ${
                              isChecked ? 'bg-teal-50/60 dark:bg-teal-950/40' : ''
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0 pr-2">
                              <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs truncate">
                                {m.name} <span className="text-[11px] text-slate-400 font-normal">({classesMap[m.classId]?.name})</span>
                              </span>
                              {st.hasProgram ? (
                                <span
                                  className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60 shrink-0"
                                  title={`Enrolled in: ${st.programNames.join(', ')}`}
                                >
                                  Has {st.summitCount} Prog
                                </span>
                              ) : (
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/60 shrink-0">
                                  Free
                                </span>
                              )}
                            </div>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) setSelectedGroupNominees(prev => [...prev, m.id]);
                                else setSelectedGroupNominees(prev => prev.filter(x => x !== m.id));
                              }}
                              className="rounded text-[#0E7C86] focus:ring-[#0E7C86] shrink-0"
                            />
                          </label>
                        );
                      })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <label className="block font-semibold text-xs">
                  Select Member to Nominate (Eligible {nominatingProgram.sectionId === 'aliya' ? 'Aliya' : 'Thamheediyya'} Members):
                </label>
                <select
                  value={selectedNomineeId}
                  onChange={(e) => setSelectedNomineeId(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold text-xs"
                >
                  <option value="">-- Choose Member --</option>
                  {myMembers
                    .filter(m => doesStudentMatchProgramSection(m, nominatingProgram.sectionId, classesMap))
                    .map(m => {
                      const st = memberProgramStats[m.id];
                      return (
                        <option key={m.id} value={m.id}>
                          {m.name} ({classesMap[m.classId]?.name}) — {st?.hasProgram ? `⚠️ Has ${st.summitCount} Program${st.summitCount > 1 ? 's' : ''}` : `✓ Free / No Program`}
                        </option>
                      );
                    })}
                </select>

                {/* Candidate Detailed Program Status Card */}
                {selectedNomineeId && (() => {
                  const nominee = myMembers.find(m => m.id === selectedNomineeId);
                  const st = memberProgramStats[selectedNomineeId] || { hasProgram: false, summitCount: 0, programNames: [] };
                  return (
                    <div className={`p-3 rounded-xl border text-xs flex flex-col gap-1.5 transition ${
                      st.hasProgram
                        ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                        : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                    }`}>
                      <div className="flex items-center justify-between font-bold">
                        <span className="flex items-center gap-1.5">
                          {st.hasProgram ? (
                            <>
                              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                              <span>Already Assigned: {st.summitCount} Program{st.summitCount > 1 ? 's' : ''} in this Summit</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              <span>Available: 0 Programs Assigned in this Summit (Free to Nominate)</span>
                            </>
                          )}
                        </span>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-white/70 dark:bg-slate-900/60">
                          CIC: {nominee?.cicNo} • {classesMap[nominee?.classId]?.name}
                        </span>
                      </div>
                      {st.hasProgram && st.programNames.length > 0 && (
                        <div className="text-[11px] font-medium text-amber-800/90 dark:text-amber-300/90 pl-5.5">
                          Currently enrolled in: <span className="font-semibold">{st.programNames.join(', ')}</span>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}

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
    </div>
  );
};
