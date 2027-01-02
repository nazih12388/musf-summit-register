import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  getEffectiveProgramTime,
  getEffectiveProgramLocation,
  sortSummitsLatestFirst,
  getDefaultLatestSummit,
  isMarkingOpen,
  isSummitMarkingClosed
} from '../../utils/summitSchedule';
import {
  Gavel,
  Lock,
  Unlock,
  CheckCircle2,
  Calendar,
  Save,
  Clock,
  History,
  AlertCircle,
  Sparkles,
  Search,
  Filter,
  User,
  GraduationCap,
  Award,
  Check,
  Users,
  ShieldAlert,
  ShieldCheck,
  Layers,
  LogOut,
  Moon,
  Sun,
  Globe,
  ChevronDown,
  ChevronRight,
  Loader2,
  X,
  ArrowLeft
} from 'lucide-react';
import { StatusBadge } from '../common/Badge';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { AppShell } from '../ui/AppShell';
import { Sheet } from '@/components/ui';
import { DriveMediaPreview } from '../common/DriveMediaPreview';
import { DriveAvatar } from '../common/DriveAvatar';
import { RoleSwitcherBar } from '../common/RoleSwitcherBar';
import { getEffectiveStudentSectionId, getSectionDisplayName } from '../../utils/classSection';
import { toSentenceCase, toTitleCase } from '../../utils/format';

export const JudgeDashboard = ({ activeTab = 'home', setActiveTab, isDark, setIsDark }) => {
  const {
    programs = [],
    entries = [],
    marks = [],
    teams = [],
    students = [],
    classes = [],
    sections = [],
    fields = [],
    classesMap = {},
    fieldsMap = {},
    teamsMap = {},
    judges = [],
    summits = [],
    settings = {},
    submitJudgeMark
  } = useApp();
  const { currentUser, logout } = useAuth();
  const { t, lang, toggleLanguage } = useLanguage();

  const normalizeJudgeTab = (tab) => {
    if (!tab || tab === 'home' || tab === 'programs' || tab === 'evaluation' || tab === 'overview' || tab === 'dashboard') {
      return 'evaluation';
    }
    if (tab === 'marks' || tab === 'history') {
      return 'history';
    }
    if (tab === 'me' || tab === 'profile') {
      return 'me';
    }
    return 'evaluation';
  };

  // Internal tab state synced with activeTab prop
  const [currentTab, setCurrentTab] = useState(() => normalizeJudgeTab(activeTab));
  useEffect(() => {
    if (activeTab) setCurrentTab(normalizeJudgeTab(activeTab));
  }, [activeTab]);

  const handleTabChange = (tab) => {
    const normalized = normalizeJudgeTab(tab);
    setCurrentTab(normalized);
    if (typeof setActiveTab === 'function') {
      setActiveTab(tab);
    }
  };

  const activeShellTab =
    currentTab === 'history'
      ? 'marks'
      : currentTab === 'me'
        ? 'me'
        : activeTab === 'programs'
          ? 'programs'
          : 'home';

  const [judgeSubView, setJudgeSubView] = useState('list');

  const handleShellTabChange = (shellTabId) => {
    if (shellTabId === 'marks') {
      setCurrentTab('history');
      if (typeof setActiveTab === 'function') setActiveTab('marks');
    } else if (shellTabId === 'me') {
      setCurrentTab('me');
      if (typeof setActiveTab === 'function') setActiveTab('me');
    } else {
      const goToList = () => {
        setCurrentTab('evaluation');
        setJudgeSubView('list');
        if (typeof setActiveTab === 'function') setActiveTab(shellTabId);
      };
      if (judgeSubView === 'scoring' && hasUnsavedChanges) {
        requestGuardedAction(goToList);
      } else {
        goToList();
      }
    }
  };

  // Find judge profile
  const currentJudge =
    (judges || []).find(
      (j) =>
        j.id === currentUser?.id ||
        j.id === currentUser?.judgeId ||
        (j.username && currentUser?.username && j.username.toLowerCase() === currentUser.username.toLowerCase())
    ) || currentUser;

  // Strict judge identifiers for explicit program assignment matching
  const judgeIdentifiers = useMemo(() => {
    const raw = [
      currentUser?.id,
      currentUser?.judgeId,
      currentUser?.uid,
      currentUser?.username,
      currentJudge?.id,
      currentJudge?.uid,
      currentJudge?.username
    ];
    return Array.from(new Set(raw.filter(Boolean).map((v) => String(v).trim().toLowerCase())));
  }, [currentUser, currentJudge]);

  const explicitlyAssignedProgramIds = useMemo(() => {
    const ids = new Set([
      ...(Array.isArray(currentJudge?.assignedPrograms) ? currentJudge.assignedPrograms : []),
      ...(Array.isArray(currentUser?.assignedPrograms) ? currentUser.assignedPrograms : [])
    ]);
    ids.delete('all');
    return ids;
  }, [currentJudge, currentUser]);

  const isProgramAssignedToJudge = (prog) => {
    if (!prog) return false;
    if (explicitlyAssignedProgramIds.has(prog.id)) return true;

    const progJudgeRefs = [
      ...(Array.isArray(prog.assignedJudges) ? prog.assignedJudges : []),
      ...(Array.isArray(prog.assignedJudgeIds) ? prog.assignedJudgeIds : []),
      prog.judgeId
    ]
      .filter(Boolean)
      .map((v) => String(v).trim().toLowerCase());

    return progJudgeRefs.some((ref) => judgeIdentifiers.includes(ref));
  };

  // Strict per-judge scoping: only show explicitly assigned programs
  const isUnrestricted = false;

  const hasUserPickedSummitRef = useRef(false);
  const [selectedSummitFilter, setSelectedSummitFilter] = useState('all');
  const [searchFilter, setSearchFilter] = useState('');
  const [participantSearch, setParticipantSearch] = useState('');

  // 1. SUMMITS CONTAINING EXPLICITLY ASSIGNED PROGRAMS FOR THIS JUDGE (sorted latest-first)
  const publishedSummits = useMemo(() => {
    const activeSummits = (summits || []).filter(s => s.status && s.status !== 'planned' && s.status !== 'cancelled');
    const assignedSummitIds = new Set();
    (programs || []).forEach(p => {
      if (p.status === 'draft' || p.status === 'planned') return;
      if (isProgramAssignedToJudge(p) && p.summitId) {
        assignedSummitIds.add(p.summitId);
      }
    });
    return sortSummitsLatestFirst(activeSummits.filter(s => assignedSummitIds.has(s.id)));
  }, [summits, programs, judgeIdentifiers, explicitlyAssignedProgramIds]);

  // Auto-select latest summit on load unless the judge explicitly picked another option
  useEffect(() => {
    if (publishedSummits.length === 0) return;
    if (!hasUserPickedSummitRef.current) {
      const latest = getDefaultLatestSummit(publishedSummits);
      if (latest?.id && selectedSummitFilter !== latest.id) {
        setSelectedSummitFilter(latest.id);
      }
    }
  }, [publishedSummits, selectedSummitFilter]);

  const selectedSummitObj = useMemo(() => {
    if (selectedSummitFilter === 'all') return getDefaultLatestSummit(publishedSummits);
    return publishedSummits.find((s) => s.id === selectedSummitFilter) || null;
  }, [publishedSummits, selectedSummitFilter]);

  // Admin mark edit restriction check using shared isMarkingOpen helper:
  const canEditMarks = isMarkingOpen(selectedSummitObj, settings, currentJudge);

  const publishedSummitIds = useMemo(() => new Set(publishedSummits.map(s => s.id)), [publishedSummits]);

  // 2. PROGRAMS EXPLICITLY ASSIGNED TO THIS JUDGE
  const assignedPrograms = useMemo(() => {
    let pool = (programs || []).filter(p => {
      if (p.status === 'draft' || p.status === 'planned') return false;
      if (p.summitId && publishedSummitIds.size > 0 && !publishedSummitIds.has(p.summitId)) return false;
      return isProgramAssignedToJudge(p);
    });

    if (selectedSummitFilter !== 'all') {
      pool = pool.filter(p => p.summitId === selectedSummitFilter);
    }

    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      pool = pool.filter(p =>
        p.name.toLowerCase().includes(q) ||
        (p.code && p.code.toLowerCase().includes(q))
      );
    }

    return pool;
  }, [programs, judgeIdentifiers, explicitlyAssignedProgramIds, publishedSummitIds, selectedSummitFilter, searchFilter]);

  const [selectedProgramId, setSelectedProgramId] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [toastType, setToastType] = useState('success');
  const [savedRowIds, setSavedRowIds] = useState({});
  const [failedRowIds, setFailedRowIds] = useState({});
  const [isSavingScores, setIsSavingScores] = useState(false);
  const [eventSheetOpen, setEventSheetOpen] = useState(false);
  const [pendingSwitchAction, setPendingSwitchAction] = useState(null);
  const [activeEntryId, setActiveEntryId] = useState(null);

  // Keep selected program valid
  useEffect(() => {
    if (assignedPrograms.length > 0) {
      if (!selectedProgramId || !assignedPrograms.some(p => p.id === selectedProgramId)) {
        setSelectedProgramId(assignedPrograms[0].id);
      }
    } else {
      setSelectedProgramId('');
    }
  }, [assignedPrograms, selectedProgramId]);

  const currentProgram = (programs || []).find(p => p.id === selectedProgramId);
  const currentProgramSummit = currentProgram
    ? (summits || []).find((s) => s.id === currentProgram.summitId) || selectedSummitObj
    : selectedSummitObj;
  const isProgramMarkingOpen = isMarkingOpen(currentProgramSummit, settings, currentJudge);
  const isExplicitSummitOpen =
    currentProgramSummit?.markingOpen === true ||
    currentProgramSummit?.isMarkingClosed === false;
  const isExplicitEventLocked =
    currentProgram?.status === 'locked' ||
    currentProgram?.markingLocked === true;
  const isLocked =
    isExplicitEventLocked ||
    (!isExplicitSummitOpen && currentProgram?.status === 'published');

  // Entries for selected program (collapsing same-team entries in group events so all nominated members appear together)
  const currentEntries = useMemo(() => {
    const progEntries = (entries || []).filter(e => e.programId === selectedProgramId);
    const isProgGroup = currentProgram?.type === 'group' || currentProgram?.isGroup;

    let list = progEntries;
    if (isProgGroup) {
      const byTeam = new Map();
      const ungrouped = [];
      progEntries.forEach((e) => {
        const st = (students || []).find((s) => s.id === e.studentId);
        const tId = e.teamId || st?.teamId;
        if (tId) {
          const existing = byTeam.get(tId);
          if (!existing) {
            byTeam.set(tId, e);
          } else if (
            (!existing.memberIds || existing.memberIds.length === 0) &&
            Array.isArray(e.memberIds) &&
            e.memberIds.length > 0
          ) {
            byTeam.set(tId, e);
          }
        } else {
          ungrouped.push(e);
        }
      });
      list = [...Array.from(byTeam.values()), ...ungrouped];
    }

    if (participantSearch.trim()) {
      const q = participantSearch.toLowerCase();
      list = list.filter(e => {
        const st = (students || []).find(s => s.id === e.studentId);
        const cl = classesMap?.[st?.classId] || (classes || []).find(c => c.id === st?.classId);
        const tm = teamsMap?.[e.teamId] || (teams || []).find(t => t.id === e.teamId);
        const membersMatch = resolveEntryMembers(e).some(
          (m) =>
            m?.name?.toLowerCase().includes(q) ||
            m?.cicNo?.toLowerCase().includes(q)
        );

        return (
          membersMatch ||
          st?.name?.toLowerCase().includes(q) ||
          st?.cicNo?.toLowerCase().includes(q) ||
          cl?.name?.toLowerCase().includes(q) ||
          tm?.name?.toLowerCase().includes(q) ||
          e.groupName?.toLowerCase().includes(q)
        );
      });
    }

    return list;
  }, [entries, selectedProgramId, currentProgram, participantSearch, students, classesMap, classes, teamsMap, teams]);

  // Local state of marks, absent toggles & critics entered by this judge
  const [marksState, setMarksState] = useState({});
  const [savedMarksBaseline, setSavedMarksBaseline] = useState({});
  const [absentState, setAbsentState] = useState({});
  const [savedAbsentBaseline, setSavedAbsentBaseline] = useState({});
  const [criticsState, setCriticsState] = useState({});
  const [savedCriticsBaseline, setSavedCriticsBaseline] = useState({});

  const getEntryKey = (entry) => {
    if (!entry) return '';
    if (entry.id) return entry.id;
    const normTeam = String(entry.teamId || 'noteam').trim().toLowerCase();
    return `${currentProgram?.summitId || 's'}_${selectedProgramId}_${normTeam}_${entry.studentId || 'row'}`;
  };

  const findExistingJudgeMark = (entry, progId = selectedProgramId) => {
    if (!entry) return null;
    const eKey = getEntryKey(entry);
    return (
      (marks || []).find(
        (m) =>
          m.programId === progId &&
          m.enteredBy === currentUser?.id &&
          ((entry.id && m.entryId === entry.id) ||
            (eKey && m.entryId === eKey) ||
            (entry.studentId && m.studentId === entry.studentId))
      ) || null
    );
  };

  useEffect(() => {
    const initial = {};
    const initialAbsent = {};
    const initialCritics = {};
    currentEntries.forEach((e) => {
      const eKey = getEntryKey(e);
      const existing = findExistingJudgeMark(e, selectedProgramId);
      const isAbs = Boolean(
        existing?.isAbsent ||
        String(existing?.status || '').toUpperCase() === 'ABSENT' ||
        e.isAbsent ||
        String(e.status || '').toUpperCase() === 'ABSENT'
      );
      if (isAbs) {
        initialAbsent[eKey] = true;
      }
      const savedVal =
        existing?.score ??
        existing?.marks ??
        (e.status === 'scored' && e.score != null ? e.score : null);
      const raw100 =
        existing?.rawMark100 != null && existing.rawMark100 !== ''
          ? Number(existing.rawMark100)
          : savedVal != null && savedVal !== ''
            ? Number((Number(savedVal) * 10).toFixed(1))
            : null;
      if (!isAbs && raw100 != null && !Number.isNaN(raw100)) {
        initial[eKey] = String(raw100);
      }
      const savedCritic = String(
        existing?.critic ?? existing?.remarks ?? existing?.comment ?? existing?.judgeCritic ?? existing?.feedback ?? ''
      ).trim();
      if (savedCritic) {
        initialCritics[eKey] = savedCritic;
      }
    });
    setMarksState(initial);
    setSavedMarksBaseline(initial);
    setAbsentState(initialAbsent);
    setSavedAbsentBaseline(initialAbsent);
    setCriticsState(initialCritics);
    setSavedCriticsBaseline(initialCritics);
    setFailedRowIds({});
    setActiveEntryId(null);
  }, [selectedProgramId, currentEntries.length, marks, currentUser?.id]);

  const isMarkValueInvalid = (val) => {
    if (val === '' || val == null) return false;
    const num = Number(val);
    return Number.isNaN(num) || num < 0 || num > 100;
  };

  const hasInvalidMarks = useMemo(() => {
    return currentEntries.some((entry) => {
      const eKey = getEntryKey(entry);
      if (absentState[eKey]) return false;
      return isMarkValueInvalid(marksState[eKey]);
    });
  }, [currentEntries, marksState, absentState]);

  const hasUnsavedChanges = useMemo(() => {
    return currentEntries.some((entry) => {
      const eKey = getEntryKey(entry);
      const cur = marksState[eKey] ?? '';
      const base = savedMarksBaseline[eKey] ?? '';
      const curAbs = Boolean(absentState[eKey]);
      const baseAbs = Boolean(savedAbsentBaseline[eKey]);
      const curCritic = String(criticsState[eKey] ?? '').trim();
      const baseCritic = String(savedCriticsBaseline[eKey] ?? '').trim();
      return String(cur) !== String(base) || curAbs !== baseAbs || curCritic !== baseCritic;
    });
  }, [currentEntries, marksState, savedMarksBaseline, absentState, savedAbsentBaseline, criticsState, savedCriticsBaseline]);

  const scoredCount = useMemo(() => {
    return currentEntries.filter((entry) => {
      const eKey = getEntryKey(entry);
      if (absentState[eKey]) return true;
      const val = marksState[eKey];
      return val !== '' && val != null && !isMarkValueInvalid(val);
    }).length;
  }, [currentEntries, marksState, absentState]);

  const showToast = (msg, type = 'success') => {
    setToastMsg(msg);
    setToastType(type);
    setTimeout(() => setToastMsg(''), 3200);
  };

  const requestGuardedAction = (actionFn) => {
    if (hasUnsavedChanges) {
      setPendingSwitchAction(() => actionFn);
    } else {
      actionFn();
    }
  };

    const handleCriticChange = (entryKey, val) => {
    const targetEntry = currentEntries.find((e) => getEntryKey(e) === entryKey);
    const existing = findExistingJudgeMark(targetEntry, selectedProgramId);
    if (!canEditMarks && existing) {
      setToastMsg('Mark editing is restricted by Admin. Submitted scores cannot be modified.');
      setTimeout(() => setToastMsg(''), 3000);
      return;
    }
    setCriticsState(prev => ({ ...prev, [entryKey]: val }));
  };

  const handleResetScores = () => {
    setMarksState({ ...savedMarksBaseline });
    setAbsentState({ ...savedAbsentBaseline });
    setCriticsState({ ...savedCriticsBaseline });
    setFailedRowIds({});
  };

  const handleMarkChange = (entryKey, val) => {
    // If mark editing is restricted and mark already exists, prevent changing
    const targetEntry = currentEntries.find((e) => getEntryKey(e) === entryKey);
    const existing = findExistingJudgeMark(targetEntry, selectedProgramId);
    if (!canEditMarks && existing) {
      setToastMsg('Mark editing is restricted by Admin. Submitted scores cannot be changed.');
      setTimeout(() => setToastMsg(''), 3000);
      return;
    }
    setMarksState(prev => ({ ...prev, [entryKey]: val }));
  };

  const handleToggleAbsent = (entryKey) => {
    const targetEntry = currentEntries.find((e) => getEntryKey(e) === entryKey);
    const existing = findExistingJudgeMark(targetEntry, selectedProgramId);
    if (!canEditMarks && existing) {
      setToastMsg('Mark editing is restricted by Admin. Submitted scores cannot be changed.');
      setTimeout(() => setToastMsg(''), 3000);
      return;
    }
    setAbsentState(prev => {
      const nextVal = !prev[entryKey];
      if (nextVal) {
        setMarksState(m => ({ ...m, [entryKey]: '' }));
      }
      return { ...prev, [entryKey]: nextVal };
    });
  };

  const isSyntheticPlaceholderName = (name) => {
    if (!name) return false;
    const trimmed = String(name).trim();
    return /^team\s+/i.test(trimmed) || /ensemble/i.test(trimmed);
  };

  const resolveEntryMembers = (entry) => {
    if (!entry) return [];
    const seen = new Set();
    const resolved = [];
    const addStudent = (candidate) => {
      if (!candidate) return;
      const sid = typeof candidate === 'string' ? candidate : candidate.id || candidate.studentId;
      const candCic = typeof candidate === 'object' ? candidate.cicNo : null;
      const found =
        (sid ? (students || []).find((s) => s.id === sid) : null) ||
        (candCic ? (students || []).find((s) => String(s.cicNo).trim() === String(candCic).trim()) : null);
      const obj = found || (typeof candidate === 'object' ? candidate : null);
      if (!obj || isSyntheticPlaceholderName(obj.name)) return;
      const key = obj.id || sid || obj.cicNo;
      if (!key || seen.has(key)) return;
      seen.add(key);
      resolved.push(obj);
    };

    const collectFromEntry = (e) => {
      if (!e) return;
      if (e.studentId) addStudent(e.studentId);
      if (Array.isArray(e.memberIds)) e.memberIds.forEach(addStudent);
      if (Array.isArray(e.studentIds)) e.studentIds.forEach(addStudent);
      if (Array.isArray(e.members)) e.members.forEach(addStudent);
      if (Array.isArray(e.participants)) e.participants.forEach(addStudent);
    };

    collectFromEntry(entry);

    // Also gather all individual/group nominations matching the same (summitId, programId, teamId)
    const entryTeamId = entry.teamId || (students || []).find((s) => s.id === entry.studentId)?.teamId;
    const entrySummitId = entry.summitId || currentProgram?.summitId;
    if (entryTeamId && entry.programId) {
      (entries || []).forEach((other) => {
        if (other.id === entry.id) return;
        if (other.programId !== entry.programId) return;
        const otherSummitId = other.summitId || currentProgram?.summitId;
        if (entrySummitId && otherSummitId && otherSummitId !== entrySummitId) return;
        const otherTeamId = other.teamId || (students || []).find((s) => s.id === other.studentId)?.teamId;
        if (otherTeamId === entryTeamId) {
          collectFromEntry(other);
        }
      });
    }

    return resolved;
  };

  const resolveClassAndSection = (memberList, program) => {
    const first = memberList[0];
    const classNames = Array.from(
      new Set(
        memberList
          .map((m) => classesMap?.[m?.classId]?.name || m?.className || m?.classId)
          .filter(Boolean)
      )
    );
    const effectiveSecId = first
      ? getEffectiveStudentSectionId(first, classesMap)
      : program?.sectionId || '';
    const sectionName = effectiveSecId
      ? getSectionDisplayName(effectiveSecId, sections)
      : '—';
    return {
      classLabel: classNames.join(', ') || '—',
      sectionLabel: sectionName
    };
  };

  const getGradeInfo = (val) => {
    if (val === '' || val == null || isNaN(val)) return null;
    const rawNum = Number(val);
    if (rawNum < 0 || rawNum > 100) return null;
    const num = rawNum / 10;
    if (num >= 9.0) return { grade: 'A', text: 'Outstanding (A)', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' };
    if (num >= 7.0) return { grade: 'B', text: 'Very Good (B)', color: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300' };
    if (num >= 5.0) return { grade: 'C', text: 'Good (C)', color: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' };
    return { grade: 'D', text: 'Below Min', color: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300' };
  };

  const handleSaveIndividualMark = (entry) => {
    if (isLocked) return;
    if (!currentProgram || !isProgramAssignedToJudge(currentProgram)) {
      setToastMsg('You are not assigned to evaluate this program.');
      setTimeout(() => setToastMsg(''), 3000);
      return;
    }
    const val = marksState[entry.id];
    if (val == null || val === '') return;

    // Check if score is already submitted and editing is restricted
    const existing = (marks || []).find(
      m => m.programId === selectedProgramId &&
        (m.entryId === entry.id || m.studentId === entry.studentId) &&
        m.enteredBy === currentUser?.id
    );
    if (!canEditMarks && existing) {
      setToastMsg('Mark editing is restricted by Admin. Submitted scores cannot be modified.');
      setTimeout(() => setToastMsg(''), 3000);
      return;
    }

    const raw100 = Number(val);
    const markOutOf10 = Number((raw100 / 10).toFixed(2));
    submitJudgeMark(
      selectedProgramId,
      entry.id,
      entry.studentId,
      currentUser.id,
      currentUser.name,
      markOutOf10,
      `judge:${currentUser.name}`,
      { rawMark100: raw100 }
    );

    const st = (students || []).find(s => s.id === entry.studentId);
    const displayName = st?.name || entry.groupName || 'Participant';

    setSavedRowIds(prev => ({ ...prev, [entry.id]: true }));
    setTimeout(() => {
      setSavedRowIds(prev => ({ ...prev, [entry.id]: false }));
    }, 2000);

    setToastMsg(`Saved score (${raw100}/100 = ${markOutOf10.toFixed(2)}/10) for ${displayName}`);
    setTimeout(() => setToastMsg(''), 2500);
  };

  const handleSaveAllMarks = async () => {
    if (isLocked || isSavingScores) return;
    if (!currentProgram || !isProgramAssignedToJudge(currentProgram)) {
      showToast('You are not assigned to evaluate this program.', 'error');
      return;
    }
    if (hasInvalidMarks) {
      showToast('Please fix invalid scores (must be between 0 and 100).', 'error');
      return;
    }

    setIsSavingScores(true);
    setFailedRowIds({});
    let savedCount = 0;
    let skippedLocked = 0;
    const failedIds = {};

    try {
      for (const entry of currentEntries) {
        const eKey = getEntryKey(entry);
        const isAbs = Boolean(absentState[eKey]);
        const val = marksState[eKey];
        if (isAbs || (val != null && val !== '')) {
          const existing = findExistingJudgeMark(entry, selectedProgramId);
          if (!canEditMarks && existing) {
            skippedLocked++;
            continue;
          }
          const raw100 = isAbs ? 0 : Number(val);
          const markOutOf10 = isAbs ? 0 : Number((raw100 / 10).toFixed(2));
          try {
            await Promise.resolve(
              submitJudgeMark(
                selectedProgramId,
                eKey,
                entry.studentId || null,
                currentUser.id,
                currentUser.name,
                markOutOf10,
                `judge:${currentUser.name}`,
                { rawMark100: raw100, isAbsent: isAbs, critic: String(criticsState[eKey] ?? '').trim() }
              )
            );
            savedCount++;
          } catch {
            failedIds[eKey] = true;
          }
        }
      }

      const failCount = Object.keys(failedIds).length;
      if (failCount > 0) {
        setFailedRowIds(failedIds);
        showToast(
          savedCount > 0
            ? `Saved ${savedCount} score(s); ${failCount} row(s) failed.`
            : `Failed to save ${failCount} score(s). Please retry.`,
          'error'
        );
      } else if (skippedLocked > 0 && savedCount === 0) {
        showToast('Mark editing is restricted by Admin. All existing marks are locked.', 'error');
      } else {
        setSavedMarksBaseline({ ...marksState });
        setSavedAbsentBaseline({ ...absentState });
        showToast('Scores saved', 'success');
      }
    } catch (err) {
      showToast(err?.message || 'Failed to save scores. Your typed marks are preserved.', 'error');
    } finally {
      setIsSavingScores(false);
    }
  };

  // 3. EVALUATION HISTORY (All marks submitted by this judge across all past and current summits)
  const myEvaluationHistory = useMemo(() => {
    return (marks || []).filter(m => m.enteredBy === currentUser?.id);
  }, [marks, currentUser]);

  const getProgramScoringSummary = (prog) => {
    const progEntriesRaw = (entries || []).filter((e) => e.programId === prog.id);
    const totalParticipants =
      prog.type === 'group' || prog.isGroup
        ? new Set(progEntriesRaw.map((e) => e.teamId || e.id)).size
        : progEntriesRaw.length;
    const progMyMarks = (marks || []).filter(
      (m) => m.programId === prog.id && m.enteredBy === currentUser?.id
    );
    const scoredEntryIds = new Set(progMyMarks.map((m) => m.entryId).filter(Boolean));
    progEntriesRaw.forEach((e) => {
      if (e.status === 'scored' && e.score != null) {
        scoredEntryIds.add(e.id);
      }
    });
    const scoredCountVal = scoredEntryIds.size;
    const isSubmitted =
      (totalParticipants > 0 && scoredCountVal >= totalParticipants) ||
      ((prog.status === 'locked' || prog.status === 'published') && scoredCountVal > 0);
    const isInProgress = !isSubmitted && scoredCountVal > 0;
    return { totalParticipants, scoredCountVal, isSubmitted, isInProgress };
  };

  const scoredProgramsCount = useMemo(() => {
    return (assignedPrograms || []).filter((p) => getProgramScoringSummary(p).isSubmitted).length;
  }, [assignedPrograms, entries, marks, currentUser?.id]);

  // History Filter State
  const [historySearch, setHistorySearch] = useState('');
  const [historySummitFilter, setHistorySummitFilter] = useState('all');

  const filteredHistory = useMemo(() => {
    let list = [...myEvaluationHistory].sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));

    if (historySummitFilter !== 'all') {
      list = list.filter(m => {
        const p = (programs || []).find(prog => prog.id === m.programId);
        return p?.summitId === historySummitFilter;
      });
    }

    if (historySearch.trim()) {
      const q = historySearch.toLowerCase();
      list = list.filter(m => {
        const prog = (programs || []).find(p => p.id === m.programId);
        const entry = (entries || []).find(e => e.id === m.entryId);
        const st = (students || []).find(s => s.id === (entry?.studentId || m.studentId));
        const tm = teamsMap?.[entry?.teamId || st?.teamId] || (teams || []).find(t => t.id === (entry?.teamId || st?.teamId));
        return (
          prog?.name?.toLowerCase().includes(q) ||
          st?.name?.toLowerCase().includes(q) ||
          st?.cicNo?.toLowerCase().includes(q) ||
          tm?.name?.toLowerCase().includes(q) ||
          entry?.groupName?.toLowerCase().includes(q)
        );
      });
    }

    return list;
  }, [myEvaluationHistory, historySummitFilter, historySearch, programs, entries, students, teamsMap, teams]);

  return (
    <AppShell
      role="judge"
      hideSidebar
      activeTab={activeShellTab}
      onTabChange={handleShellTabChange}
      appTitle="MUSF Union"
      userName={currentUser?.name || currentUser?.username}
      userRoleLabel="Official Jury Panel"
      isDark={isDark}
      setIsDark={setIsDark}
    >
      <div className="max-w-[560px] mx-auto w-full px-3 sm:px-4 pt-3 pb-[calc(88px+env(safe-area-inset-bottom,0px))] space-y-4 overflow-x-clip">
        {Array.isArray(currentUser?.availableRoles) && currentUser.availableRoles.length > 1 && (
          <div className="flex justify-end">
            <RoleSwitcherBar />
          </div>
        )}

        {/* Compact Teal Gradient Header Card */}
        <div className="relative overflow-hidden p-4 sm:p-5 rounded-[24px] bg-gradient-to-br from-[#0E7C86] via-[#0B5D66] to-[#0F2A4A] text-white shadow-lg shadow-teal-950/20 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3.5 min-w-0 flex-1">
              <DriveAvatar
                src={
                  (judges || []).find(
                    (j) =>
                      j.id === currentUser?.judgeId ||
                      j.id === currentUser?.id ||
                      (currentUser?.username && j.username === currentUser.username)
                  )?.photoUrl ||
                  currentUser?.photoUrl ||
                  currentUser?.photo ||
                  ''
                }
                name={toTitleCase(currentUser?.name || currentUser?.username || 'Judge')}
                size="76"
                className="w-[76px] h-[76px] ring-2 ring-white border-2 border-white/90 shrink-0"
                imgClassName="w-full h-full object-cover object-top"
              />
              <div className="min-w-0 flex-1 pt-0.5 space-y-1.5">
                <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white leading-snug line-clamp-2 [overflow-wrap:anywhere]">
                  {toTitleCase(currentUser?.name || currentUser?.username || 'Judge')}
                </h2>

                <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
                  <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-teal-50">
                    Jury panel
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        canEditMarks ? 'bg-emerald-400' : 'bg-slate-300'
                      }`}
                    />
                    <span className={canEditMarks ? 'text-emerald-100' : 'text-rose-200'}>
                      {canEditMarks ? 'Scoring open' : 'Marking Closed by Admin'}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleTabChange('history')}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer"
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>History</span>
              {myEvaluationHistory.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-white text-[#0F2A4A] text-[10px] font-bold tabular-nums leading-none">
                  {myEvaluationHistory.length}
                </span>
              )}
            </button>
          </div>

          {/* Three Small Stat Tiles Inside the Card */}
          <div className="grid grid-cols-3 gap-2">
            <div className="px-3 py-2.5 rounded-2xl bg-white/10 border border-white/15">
              <div className="text-[11px] font-medium text-teal-100/90">Summit</div>
              <div className="text-base sm:text-lg font-bold text-white tabular-nums mt-0.5">
                {publishedSummits.length}
              </div>
            </div>
            <div className="px-3 py-2.5 rounded-2xl bg-white/10 border border-white/15">
              <div className="text-[11px] font-medium text-teal-100/90">Programs</div>
              <div className="text-base sm:text-lg font-bold text-white tabular-nums mt-0.5">
                {assignedPrograms.length}
              </div>
            </div>
            <div className="px-3 py-2.5 rounded-2xl bg-white/10 border border-white/15">
              <div className="text-[11px] font-medium text-teal-100/90">Scored</div>
              <div className="text-base sm:text-lg font-bold text-white tabular-nums mt-0.5">
                {scoredProgramsCount}/{assignedPrograms.length}
              </div>
            </div>
          </div>
        </div>

        {/* Summit Selector Row Under Card */}
        <div className="relative">
          <div className="min-h-[48px] w-full px-4 py-3 rounded-2xl bg-white dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-3 text-sm shadow-2xs">
            <span className="font-medium text-slate-500 dark:text-slate-400 shrink-0">
              Summit
            </span>
            <div className="flex items-center gap-1.5 min-w-0 font-semibold text-[#0F2A4A] dark:text-white">
              <span className="truncate">
                {selectedSummitFilter === 'all'
                  ? 'All summits'
                  : publishedSummits.find((s) => s.id === selectedSummitFilter)?.name || 'All summits'}
              </span>
              <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />
            </div>
          </div>
          <select
            value={selectedSummitFilter}
            onChange={(e) => {
              const nextVal = e.target.value;
              hasUserPickedSummitRef.current = true;
              requestGuardedAction(() => {
                setSelectedSummitFilter(nextVal);
                setSelectedProgramId('');
                setJudgeSubView('list');
              });
            }}
            aria-label="Filter by summit"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          >
            <option value="all" className="text-slate-900 bg-white">
              All summits
            </option>
            {publishedSummits.map((s) => (
              <option key={s.id} value={s.id} className="text-slate-900 bg-white">
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {!canEditMarks && (
          <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              Marking Closed by Admin — You can view existing scores, but editing or submitting new marks is currently locked.
            </span>
          </div>
        )}

        {toastMsg && (
          <div
            role="status"
            className={`p-3.5 rounded-2xl text-xs font-semibold flex items-center gap-2 shadow-xs border ${
              toastType === 'error'
                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30'
            }`}
          >
            {toastType === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{toastMsg}</span>
          </div>
        )}

      {/* VIEW 1: SCORING CONSOLE */}
      {currentTab === 'evaluation' && (
        <div className="space-y-4">
          {judgeSubView === 'list' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 px-1">
                <h3 className="text-sm sm:text-base font-semibold text-[#0F2A4A] dark:text-white">
                  Allocated programs
                </h3>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                  {assignedPrograms.length} total
                </span>
              </div>

              {assignedPrograms.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] text-center space-y-2.5 shadow-2xs">
                  <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/50 text-[#0E7C86] dark:text-teal-300 flex items-center justify-center mx-auto">
                    <Gavel className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-semibold text-[#0F2A4A] dark:text-white">
                    No programs allocated yet
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                    When the admin assigns you to a program, it will show up here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {assignedPrograms.map((prog) => {
                    const progSummitObj = (summits || []).find((s) => s.id === prog.summitId);
                    const progExplicitSummitOpen =
                      progSummitObj?.markingOpen === true ||
                      progSummitObj?.isMarkingClosed === false;
                    const progLocked =
                      prog.status === 'locked' ||
                      prog.markingLocked === true ||
                      (!progExplicitSummitOpen && prog.status === 'published');
                    const { totalParticipants, isSubmitted, isInProgress } = getProgramScoringSummary(prog);
                    const rawField = fieldsMap?.[prog.fieldId]?.name || prog.fieldName || prog.field || 'General';
                    const fieldLabel = toSentenceCase(rawField);
                    const smObj = (summits || []).find((s) => s.id === prog.summitId);
                    const effTime = getEffectiveProgramTime(prog, smObj);
                    const effLoc = getEffectiveProgramLocation(prog, smObj, fields);
                    const metaLine = [fieldLabel, effLoc || 'Venue TBD', effTime || 'Time TBD']
                      .filter(Boolean)
                      .join(' • ');

                    const statusText = isSubmitted
                      ? 'Submitted'
                      : isInProgress
                        ? 'In progress'
                        : 'Not scored';
                    const statusClass = isSubmitted
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : isInProgress
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';

                    const progSummit = publishedSummits.find((s) => s.id === prog.summitId);
                    const progMarkingClosed = !canEditMarks || isSummitMarkingClosed(progSummit, settings);
                    const actionLabel =
                      isSubmitted || progLocked || progMarkingClosed
                        ? 'View marks'
                        : isInProgress
                          ? 'Continue'
                          : 'Start scoring';
                    const actionBtnClass =
                      isSubmitted || progLocked || progMarkingClosed
                        ? 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[#0F2A4A] dark:text-slate-100'
                        : isInProgress
                          ? 'bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/50 dark:hover:bg-teal-950/80 text-[#0E7C86] dark:text-teal-300 border border-[#0E7C86]/30'
                          : 'bg-[#0E7C86] hover:bg-[#0B666E] text-white';

                    return (
                      <div
                        key={prog.id}
                        className="w-full p-4 rounded-2xl bg-white dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] space-y-3 shadow-2xs"
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="min-w-0 flex-1 space-y-1">
                            <h4 className="font-semibold text-[15px] text-[#0F2A4A] dark:text-white leading-snug [overflow-wrap:anywhere]">
                              {prog.name}
                            </h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug break-words">
                              {metaLine}
                            </p>
                          </div>
                          <span className={`px-2.5 py-1 rounded-full text-xs font-medium shrink-0 ${statusClass}`}>
                            {statusText}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                            {totalParticipants} participants (blind)
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProgramId(prog.id);
                              setJudgeSubView('scoring');
                            }}
                            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer shrink-0 ${actionBtnClass}`}
                          >
                            <span>{actionLabel}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Compact Recent Saved Critics Preview */}
              {(() => {
                const recentCritics = (marks || [])
                  .filter(
                    (m) =>
                      m.programId === selectedProgramId &&
                      m.enteredBy === currentUser?.id &&
                      String(m.critic || m.remarks || '').trim().length > 0
                  )
                  .slice(0, 5);
                if (recentCritics.length === 0) return null;
                return (
                  <div className="p-3.5 rounded-2xl bg-white dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] space-y-2">
                    <div className="text-xs font-bold text-[#0F2A4A] dark:text-white">
                      Recent Saved Critics
                    </div>
                    <div className="space-y-1.5">
                      {recentCritics.map((m) => {
                        const st = (students || []).find((s) => s.id === m.studentId);
                        return (
                          <div key={m.id} className="text-xs p-2 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-100 dark:border-white/[0.06]">
                            <div className="font-semibold text-[#0F2A4A] dark:text-slate-200 flex items-center justify-between gap-2">
                              <span className="truncate">{st?.name || m.entryId}</span>
                              <span className="font-mono text-[11px] text-[#0E7C86] shrink-0">
                                {Number(m.score ?? m.marks ?? 0).toFixed(1)}/10
                              </span>
                            </div>
                            <p dir="auto" className="text-[11px] text-slate-600 dark:text-slate-300 whitespace-normal break-words mt-0.5">
                              {m.critic || m.remarks}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => requestGuardedAction(() => setJudgeSubView('list'))}
                  className="min-h-[44px] px-3 py-2 -ml-2 rounded-xl text-xs font-semibold text-[#0E7C86] dark:text-teal-300 hover:bg-teal-500/10 inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to programs</span>
                </button>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                    isLocked || !isProgramMarkingOpen
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/30'
                      : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                  }`}
                >
                  {isLocked || !isProgramMarkingOpen ? 'MARKING CLOSED' : 'MARKING OPEN'}
                </span>
              </div>

              {/* Event Card */}
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
              Event
            </div>
            <button
              type="button"
              onClick={() => setEventSheetOpen(true)}
              className="w-full min-h-[68px] p-4 rounded-2xl bg-white dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-3 text-left hover:border-[#0E7C86]/40 transition cursor-pointer"
            >
              {currentProgram ? (
                (() => {
                  const progSummit = summits.find((s) => s.id === currentProgram.summitId);
                  const venueTime = [
                    getEffectiveProgramLocation(currentProgram, progSummit, fields),
                    getEffectiveProgramTime(currentProgram, progSummit)
                  ]
                    .filter(Boolean)
                    .join(' • ');
                  const eventMarkingActive = !isLocked && isProgramMarkingOpen;
                  const statusLabel = eventMarkingActive ? 'Open' : 'Closed';
                  const statusClasses = eventMarkingActive
                    ? 'bg-teal-500/15 text-[#0E7C86] dark:text-teal-300'
                    : 'bg-rose-500/15 text-rose-600 dark:text-rose-300';
                  return (
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm sm:text-base text-[#0F2A4A] dark:text-white truncate">
                          {currentProgram.name}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${statusClasses}`}>
                          {statusLabel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {progSummit?.name || 'Summit'} &middot; {venueTime || 'Venue not set'}
                      </p>
                    </div>
                  );
                })()
              ) : (
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm text-[#0F2A4A] dark:text-white">
                    Select an event
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {assignedPrograms.length === 0
                      ? 'No assigned events for this summit'
                      : `${assignedPrograms.length} assigned event(s) available`}
                  </p>
                </div>
              )}

              <span className="min-h-[44px] px-2 inline-flex items-center gap-1 text-xs font-bold text-[#0E7C86] dark:text-teal-300 shrink-0">
                <span>Change</span>
                <ChevronRight className="w-4 h-4" />
              </span>
            </button>
          </div>

          {/* Participants Section */}
          {currentProgram ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-sm font-bold text-[#0F2A4A] dark:text-white">
                  Participants ({currentEntries.length})
                </h3>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Marks out of 100 (auto &divide; 10)
                </span>
              </div>

              {currentEntries.length > 8 && (
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    value={participantSearch}
                    onChange={(e) => setParticipantSearch(e.target.value)}
                    placeholder="Filter by name, CIC no, or class..."
                    className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111B2B] text-xs text-[#0F2A4A] dark:text-white"
                  />
                </div>
              )}

              {currentEntries.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] text-center text-xs text-slate-500 dark:text-slate-400">
                  No participants registered for this event yet.
                </div>
              ) : (
                <div className="rounded-2xl bg-white dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
                  {currentEntries.map((entry, index) => {
                    const st = (students || []).find((s) => s.id === entry.studentId);
                    const entryMembers = resolveEntryMembers(entry);
                    const tm =
                      teamsMap?.[entry.teamId || st?.teamId] ||
                      (teams || []).find((t) => t.id === (entry.teamId || st?.teamId));
                    const isGroup = Boolean(
                      currentProgram?.type === 'group' ||
                      currentProgram?.isGroup ||
                      entry.groupName ||
                      entryMembers.length > 1
                    );
                    const { classLabel, sectionLabel } = resolveClassAndSection(entryMembers, currentProgram);

                    const eKey = getEntryKey(entry);
                    const val = marksState[eKey] ?? '';
                    const isAbs = Boolean(absentState[eKey]);
                    const isInvalid = !isAbs && isMarkValueInvalid(val);
                    const isRowFailed = Boolean(failedRowIds[eKey]);

                    const existingMark = findExistingJudgeMark(entry, selectedProgramId);
                    const hasSubmitted = Boolean(existingMark) || entry.isAbsent || String(entry.status || '').toUpperCase() === 'ABSENT' || (entry.status === 'scored' && entry.score != null);
                    const isEditingRestricted = !isProgramMarkingOpen;
                    const isReadOnly = isLocked || isEditingRestricted;
                    const isActiveRow = activeEntryId === eKey;
                    const isSavedClean = hasSubmitted && (
                      (isAbs && Boolean(savedAbsentBaseline[eKey])) ||
                      (!isAbs && val !== '' && String(val) === String(savedMarksBaseline[eKey] ?? val))
                    );

                    return (
                      <div
                        key={eKey}
                        onClick={() => setActiveEntryId(eKey)}
                        className={`p-3.5 sm:px-4 space-y-2 transition cursor-pointer ${
                          isRowFailed
                            ? 'bg-rose-500/10'
                            : isActiveRow
                              ? 'bg-teal-50/60 dark:bg-teal-950/30 ring-1 ring-inset ring-[#0E7C86]/40'
                              : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.02]'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <span className={`w-7 h-7 rounded-full font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 ${
                              isActiveRow
                                ? 'bg-[#0E7C86] text-white'
                                : 'bg-slate-100 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300'
                            }`}>
                              {index + 1}
                            </span>

                            <div className="min-w-0 flex-1 space-y-1.5">
                              {isGroup && entryMembers.length > 0 ? (
                                <div className="space-y-1.5">
                                  {entryMembers.map((mem, mIdx) => {
                                    const memClass = classesMap?.[mem?.classId]?.name || mem?.className || mem?.classId || '—';
                                    const memSec = getSectionDisplayName(getEffectiveStudentSectionId(mem, classesMap), sections);
                                    return (
                                      <div key={mem.id || mIdx} className="text-xs leading-snug">
                                        <span className="text-slate-400 font-mono mr-1">{mIdx + 1}.</span>
                                        <span className="font-bold text-[#0F2A4A] dark:text-white">{mem.name || 'Student'}</span>
                                        {mem.cicNo && (
                                          <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 ml-1">
                                            ({mem.cicNo})
                                          </span>
                                        )}
                                        <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-1">
                                          &bull; {memClass} &bull; {memSec}
                                        </span>
                                      </div>
                                    );
                                  })}
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap">
                                    {entry.chestNo && (
                                      <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/[0.08] text-[#0F2A4A] dark:text-slate-200">
                                        {entry.chestNo}
                                      </span>
                                    )}
                                    <span>{tm?.name || 'House Team'} &middot; {entryMembers.length} {entryMembers.length === 1 ? 'member' : 'members'}</span>
                                    {isSavedClean && (
                                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                        isAbs
                                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                          : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                      }`}>
                                        <Check className="w-3 h-3" /> {isAbs ? 'Absent (0 pts)' : `Scored ${Number(val)}/100 (${(Number(val) / 10).toFixed(2)}/10)`}
                                      </span>
                                    )}
                                  </div>
                                  {(entry.topic || currentProgram?.topic) && (
                                    <div
                                      dir="auto"
                                      className="px-2.5 py-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-[#0E7C86]/30 text-[#0E7C86] dark:text-teal-300 font-semibold text-[11px] whitespace-normal break-words leading-snug"
                                    >
                                      <span className="font-bold">Topic:</span> {entry.topic || currentProgram?.topic}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <>
                                  <div className="flex items-start justify-between gap-2 flex-wrap">
                                    <p className="font-bold text-sm text-[#0F2A4A] dark:text-white whitespace-normal break-words leading-snug">
                                      {st?.name || entryMembers[0]?.name || 'Student'}
                                      {entry.chestNo && (
                                        <span className="ml-1.5 font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/[0.08] text-[#0F2A4A] dark:text-slate-200 text-[10px] align-middle">
                                          {entry.chestNo}
                                        </span>
                                      )}
                                    </p>
                                    {isSavedClean && (
                                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                                        isAbs
                                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                          : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                      }`}>
                                        <Check className="w-3 h-3" /> {isAbs ? 'Absent (0 pts)' : `Scored ${Number(val)}/100 (${(Number(val) / 10).toFixed(2)}/10)`}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-slate-500 dark:text-slate-400 whitespace-normal break-words">
                                    {tm?.name || 'House Team'} &middot; {st?.cicNo || entryMembers[0]?.cicNo || 'CIC'} &middot; {classLabel} &middot; {sectionLabel}
                                  </p>
                                  {(entry.topic || currentProgram?.topic) && (
                                    <div
                                      dir="auto"
                                      className="px-2.5 py-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-[#0E7C86]/30 text-[#0E7C86] dark:text-teal-300 font-semibold text-[11px] whitespace-normal break-words leading-snug"
                                    >
                                      <span className="font-bold">Topic:</span> {entry.topic || currentProgram?.topic}
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          </div>

                          <div className="w-full sm:w-auto shrink-0">
                            <div className="grid grid-cols-2 gap-2 items-center">
                              <button
                                type="button"
                                disabled={isReadOnly}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveEntryId(eKey);
                                  handleToggleAbsent(eKey);
                                }}
                                className={`min-h-[44px] px-2.5 rounded-xl text-[11px] font-bold border transition w-full ${
                                  isReadOnly ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                                } ${
                                  isAbs
                                    ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                                    : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/[0.1] hover:border-rose-300 hover:text-rose-600'
                                }`}
                                title="Mark participant/team as Absent"
                              >
                                Absent
                              </button>
                              <input
                                type="number"
                                step="0.5"
                                min="0"
                                max="100"
                                inputMode="decimal"
                                readOnly={isReadOnly || isAbs}
                                disabled={isReadOnly || isAbs}
                                value={isAbs ? '' : val}
                                onFocus={() => setActiveEntryId(eKey)}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => handleMarkChange(eKey, e.target.value)}
                                placeholder={isAbs ? 'ABS' : '0–100'}
                                aria-label={`Score out of 100 for ${st?.name || tm?.name || 'participant'}`}
                                className={`w-full sm:w-[76px] min-h-[44px] text-center font-mono font-bold text-sm rounded-xl border-2 transition ${
                                  isInvalid || isRowFailed
                                    ? 'border-rose-500 bg-rose-500/10 text-rose-600 dark:text-rose-300'
                                    : isReadOnly || isAbs
                                      ? 'border-slate-200 dark:border-white/[0.08] bg-slate-100 dark:bg-white/[0.04] text-slate-400 cursor-not-allowed'
                                      : 'border-slate-200 dark:border-white/[0.12] bg-slate-50 dark:bg-[#0B1320] text-[#0F2A4A] dark:text-white focus:border-[#0E7C86] focus:outline-none'
                                }`}
                              />
                            </div>
                            <div className="mt-1 text-right">
                              {isAbs ? (
                                <span className="text-[10px] font-mono font-bold text-rose-600 dark:text-rose-400">
                                  Absent &bull; 0.00 / 10
                                </span>
                              ) : val !== '' && !isInvalid ? (
                                <span className="text-[10px] font-mono font-bold text-[#0E7C86] dark:text-teal-300">
                                  = {(Number(val) / 10).toFixed(2)} / 10
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        {/* Critic / Remarks Textarea + Quick Critic Chips */}
                        <div className="space-y-1.5 pt-1" onClick={(e) => e.stopPropagation()}>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                            Critic / Remarks
                          </label>
                          <textarea
                            rows={3}
                            dir="auto"
                            readOnly={isReadOnly}
                            disabled={isReadOnly}
                            value={criticsState[eKey] || ''}
                            onFocus={() => setActiveEntryId(eKey)}
                            onChange={(e) => handleCriticChange(eKey, e.target.value)}
                            placeholder="Write judge critic or feedback..."
                            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-slate-50 dark:bg-[#0B1320] text-xs text-[#0F2A4A] dark:text-white whitespace-normal break-words focus:border-[#0E7C86] focus:outline-none disabled:opacity-60"
                          />
                          {!isReadOnly && (
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                'Clear delivery',
                                'Strong content',
                                'Good expression',
                                'Needs better pacing',
                                'Improve pronunciation'
                              ].map((chip) => (
                                <button
                                  key={chip}
                                  type="button"
                                  onClick={() => {
                                    const cur = String(criticsState[eKey] || '').trim();
                                    const next = cur ? `${cur}; ${chip}` : chip;
                                    handleCriticChange(eKey, next);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/[0.06] hover:bg-teal-500/15 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:text-[#0E7C86] transition cursor-pointer"
                                >
                                  + {chip}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Quick Preset Score Chips */}
                        {!isReadOnly && !isAbs && (isActiveRow || currentEntries.length <= 6) && (
                          <div
                            className="flex items-center gap-1.5 pl-10 flex-wrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {['70', '75', '80', '85', '90', '95', '100'].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => {
                                  setActiveEntryId(eKey);
                                  handleMarkChange(eKey, preset);
                                }}
                                className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition cursor-pointer ${
                                  String(val) === preset
                                    ? 'bg-[#0E7C86] text-white shadow-xs'
                                    : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:bg-teal-500/15 hover:text-[#0E7C86]'
                                }`}
                              >
                                {preset}
                              </button>
                            ))}
                          </div>
                        )}

                        {isInvalid && (
                          <p className="text-[11px] font-semibold text-rose-500 pl-10">
                            Enter a valid mark between 0 and 100.
                          </p>
                        )}
                        {isRowFailed && !isInvalid && (
                          <p className="text-[11px] font-semibold text-rose-500 pl-10">
                            Failed to save this score. Please retry.
                          </p>
                        )}
                        {(() => {
                          const directSub = entry.driveSubmission && (!entry.driveSubmission.programId || entry.driveSubmission.programId === entry.programId)
                            ? entry.driveSubmission
                            : null;
                          const teamSub = !directSub && entry.teamId
                            ? (entries || []).find(
                                (o) =>
                                  o.programId === entry.programId &&
                                  o.teamId === entry.teamId &&
                                  o.driveSubmission &&
                                  (!o.driveSubmission.programId || o.driveSubmission.programId === entry.programId)
                              )?.driveSubmission
                            : null;
                          const fallbackLink = entry.driveUrl || entry.driveLink || entry.submissionUrl || entry.fileUrl || '';
                          const sub = directSub || teamSub || (fallbackLink ? { viewUrl: fallbackLink, fileName: entry.fileName || 'Submitted Drive File' } : null);
                          return sub ? (
                            <div className="pl-10 pt-1">
                              <DriveMediaPreview submission={sub} compact />
                            </div>
                          ) : null;
                        })()}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Compact Recent Saved Critics Preview */}
              {(() => {
                const recentCritics = (marks || [])
                  .filter(
                    (m) =>
                      m.programId === selectedProgramId &&
                      m.enteredBy === currentUser?.id &&
                      String(m.critic || m.remarks || '').trim().length > 0
                  )
                  .slice(0, 5);
                if (recentCritics.length === 0) return null;
                return (
                  <div className="p-3.5 rounded-2xl bg-white dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] space-y-2">
                    <div className="text-xs font-bold text-[#0F2A4A] dark:text-white">
                      Recent Saved Critics
                    </div>
                    <div className="space-y-1.5">
                      {recentCritics.map((m) => {
                        const st = (students || []).find((s) => s.id === m.studentId);
                        return (
                          <div key={m.id} className="text-xs p-2 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-100 dark:border-white/[0.06]">
                            <div className="font-semibold text-[#0F2A4A] dark:text-slate-200 flex items-center justify-between gap-2">
                              <span className="truncate">{st?.name || m.entryId}</span>
                              <span className="font-mono text-[11px] text-[#0E7C86] shrink-0">
                                {Number(m.score ?? m.marks ?? 0).toFixed(1)}/10
                              </span>
                            </div>
                            <p dir="auto" className="text-[11px] text-slate-600 dark:text-slate-300 whitespace-normal break-words mt-0.5">
                              {m.critic || m.remarks}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="p-8 rounded-2xl bg-white dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] text-center space-y-2">
              <AlertCircle className="w-7 h-7 text-amber-500 mx-auto" />
              <p className="text-sm font-bold text-[#0F2A4A] dark:text-white">
                {assignedPrograms.length === 0 ? 'No Programs Assigned Yet' : 'Select an Event to Score'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {assignedPrograms.length === 0
                  ? 'Fine Arts Convenor or Admin has not assigned any events to your judge account yet.'
                  : 'Tap the Event card above to choose an assigned event.'}
              </p>
            </div>
          )}

          {/* Sticky Save Bar above Bottom Nav */}
          {judgeSubView === 'scoring' && currentProgram && currentEntries.length > 0 && (
            <div className="fixed bottom-[calc(64px+env(safe-area-inset-bottom,0px))] left-0 right-0 z-40 bg-white/95 dark:bg-[#111B2B]/95 backdrop-blur-md border-t border-slate-200 dark:border-white/[0.08] px-4 py-2.5">
              <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
                <span className="hidden sm:inline text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                  {scoredCount} of {currentEntries.length} scored
                </span>
                <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
                  <button
                    type="button"
                    disabled={!hasUnsavedChanges || isSavingScores}
                    onClick={handleResetScores}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-white/[0.12] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    disabled={isSavingScores || !hasUnsavedChanges || isLocked || hasInvalidMarks || !isProgramMarkingOpen}
                    onClick={handleSaveAllMarks}
                    onClick={handleSaveAllMarks}
                    className="flex-1 sm:flex-initial min-w-[150px] min-h-[44px] px-4 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isSavingScores ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        <span>Save &amp; Critic</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Event Picker Bottom Sheet */}
          <Sheet
            isOpen={eventSheetOpen}
            onClose={() => setEventSheetOpen(false)}
            title="Select Assigned Event"
          >
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Search assigned events..."
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B1320] text-xs text-[#0F2A4A] dark:text-white"
                />
              </div>

              {assignedPrograms.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No assigned events match your filter.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-white/[0.06] max-h-[55vh] overflow-y-auto">
                  {assignedPrograms.map((prog) => {
                    const sm = summits.find((s) => s.id === prog.summitId);
                    const isSelected = prog.id === selectedProgramId;
                    const smExplicitOpen = sm?.markingOpen === true || sm?.isMarkingClosed === false;
                    const progLocked =
                      prog.status === 'locked' ||
                      prog.markingLocked === true ||
                      (!smExplicitOpen && prog.status === 'published');
                    const sheetMarkingActive = !progLocked && isMarkingOpen(sm, settings, currentJudge);
                    return (
                      <button
                        key={prog.id}
                        type="button"
                        onClick={() => {
                          setEventSheetOpen(false);
                          if (prog.id !== selectedProgramId) {
                            requestGuardedAction(() => setSelectedProgramId(prog.id));
                          }
                        }}
                        className={`w-full min-h-[56px] py-3 px-2 flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                          isSelected ? 'text-[#0E7C86] dark:text-teal-300' : 'text-[#0F2A4A] dark:text-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-sm truncate">{prog.name}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {sm?.name || 'Summit'} &middot; {[getEffectiveProgramLocation(prog, sm, fields), getEffectiveProgramTime(prog, sm)].filter(Boolean).join(' • ') || 'Venue not set'}
                          </p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          !sheetMarkingActive
                            ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                            : 'bg-teal-500/15 text-[#0E7C86] dark:text-teal-300'
                        }`}>
                          {!sheetMarkingActive ? 'Closed' : 'Open'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </Sheet>

          {/* Unsaved Marks Guard */}
          <ConfirmDialog
            isOpen={Boolean(pendingSwitchAction)}
            onClose={() => setPendingSwitchAction(null)}
            onConfirm={() => {
              const fn = pendingSwitchAction;
              setPendingSwitchAction(null);
              if (typeof fn === 'function') fn();
            }}
            title="Discard unsaved marks?"
            message="You have typed marks that have not been saved yet. Discard unsaved marks and switch?"
            confirmLabel="Discard"
            isDestructive
          />
            </>
          )}
        </div>
      )}

      {/* VIEW 2: EVALUATION HISTORY (View past allocated summits and submitted scores) */}
      {currentTab === 'history' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#0F2A4A] dark:text-white flex items-center gap-2">
                <History className="w-4 h-4 text-[#0E7C86]" />
                <span>My submitted scores history</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Review all past evaluations submitted by your account across allocated weekly summits.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 font-bold border border-teal-200 dark:border-teal-800">
                Total evaluated: {myEvaluationHistory.length}
              </span>
            </div>
          </div>

          {/* History Filters */}
          <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5 text-[#0E7C86]" />
                <span>Summit:</span>
              </span>
              <select
                value={historySummitFilter}
                onChange={(e) => setHistorySummitFilter(e.target.value)}
                className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold text-slate-900 dark:text-white"
              >
                <option value="all">All allocated summits</option>
                {publishedSummits.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Search participant, CIC, event..."
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Mobile History Feed */}
          <div className="md:hidden space-y-3">
            {filteredHistory.length === 0 ? (
              <div className="p-8 text-center bg-white dark:bg-[#0F1B2B] rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-400 italic text-xs">
                No evaluation scores found matching your filter.
              </div>
            ) : (
              filteredHistory.map((m, hIdx) => {
                const prog = (programs || []).find(p => p.id === m.programId);
                const sum = (summits || []).find(s => s.id === prog?.summitId);
                const entry = (entries || []).find(e => e.id === m.entryId);
                const st = (students || []).find(s => s.id === (entry?.studentId || m.studentId));
                const tm = teamsMap?.[entry?.teamId || st?.teamId] || (teams || []).find(t => t.id === (entry?.teamId || st?.teamId));
                const cl = classesMap?.[st?.classId] || (classes || []).find(c => c.id === st?.classId);
                const grade = getGradeInfo(m.marks);

                return (
                  <div
                    key={m.id || hIdx}
                    className="p-3.5 bg-white dark:bg-[#0F1B2B] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-sm text-slate-900 dark:text-white">
                          {st?.name || entry?.groupName || 'Participant'}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-mono mt-0.5">
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{st?.cicNo || 'WAFY-ID'}</span>
                          <span>•</span>
                          <span>{cl?.name || st?.classId}</span>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="font-mono font-bold text-base text-[#0E7C86]">
                          {m.marks}/10
                        </div>
                        {grade && (
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${grade.color}`}>
                            {grade.grade}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-[11px] space-y-1">
                      <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                        <span className="font-semibold text-teal-700 dark:text-teal-400">{prog?.name || 'Program'}</span>
                        <span
                          className="px-2 py-0.2 rounded-full text-[9px] font-bold text-white shadow-xs"
                          style={{ backgroundColor: tm?.color || '#0E7C86' }}
                        >
                          {tm?.name || 'House'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span>{sum?.name || 'Summit'}</span>
                        <span>{m.timestamp ? new Date(m.timestamp).toLocaleDateString() : 'Recorded'}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-[11px]">
                      <span className="text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{m.timestamp ? new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                      </span>

                      {!canEditMarks ? (
                        <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 font-semibold">
                          <Lock className="w-3 h-3 text-amber-500" />
                          <span>Locked</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 font-semibold">
                          <Unlock className="w-3 h-3 text-emerald-500" />
                          <span>Editable in Console</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop History Table */}
          <div className="hidden md:block bg-white dark:bg-[#0F1B2B] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900 font-semibold text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-4 w-12 text-center">#</th>
                    <th className="py-2.5 px-4">Date &amp; time</th>
                    <th className="py-2.5 px-4">Summit &amp; program</th>
                    <th className="py-2.5 px-4">Student participant (name &amp; CIC)</th>
                    <th className="py-2.5 px-4">House team &amp; class</th>
                    <th className="py-2.5 px-4 text-center">Score given</th>
                    <th className="py-2.5 px-4 text-center">Status &amp; edit policy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredHistory.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400 italic">
                        No evaluation scores submitted yet.
                      </td>
                    </tr>
                  ) : (
                    filteredHistory.map((m, hIdx) => {
                      const prog = (programs || []).find(p => p.id === m.programId);
                      const sum = (summits || []).find(s => s.id === prog?.summitId);
                      const entry = (entries || []).find(e => e.id === m.entryId);
                      const st = (students || []).find(s => s.id === (entry?.studentId || m.studentId));
                      const tm = teamsMap?.[entry?.teamId || st?.teamId] || (teams || []).find(t => t.id === (entry?.teamId || st?.teamId));
                      const cl = classesMap?.[st?.classId] || (classes || []).find(c => c.id === st?.classId);
                      const grade = getGradeInfo(m.marks);

                      return (
                        <tr key={m.id || hIdx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 px-4 text-center font-mono text-slate-400">{hIdx + 1}</td>
                          <td className="py-2.5 px-4 font-mono text-slate-400">
                            <div>{m.timestamp ? new Date(m.timestamp).toLocaleDateString() : 'N/A'}</div>
                            <div className="text-[10px] text-slate-400">{m.timestamp ? new Date(m.timestamp).toLocaleTimeString() : ''}</div>
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-bold text-slate-900 dark:text-white">{prog?.name || 'Program'}</div>
                            <div className="text-[11px] text-teal-700 dark:text-teal-400">{sum?.name || 'Summit Gathering'}</div>
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-bold text-slate-900 dark:text-white">{st?.name || entry?.groupName || 'Student'}</div>
                            {st?.cicNo && (
                              <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-mono">
                                CIC: {st.cicNo}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-semibold">{tm?.name || 'Team'}</div>
                            <div className="text-[11px] text-slate-400">{cl?.name || st?.classId}</div>
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <div className="font-mono font-bold text-sm text-[#0E7C86]">{m.marks}/10</div>
                            {grade && (
                              <span className={`px-2 py-0.2 rounded-full text-[10px] font-bold ${grade.color}`}>
                                {grade.grade}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            {!canEditMarks ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                <Lock className="w-3 h-3 text-amber-500" />
                                <span>Locked</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                <Unlock className="w-3 h-3 text-emerald-500" />
                                <span>Editable</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      {currentTab === 'me' && (
        <div className="space-y-4">
          <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-[#0F2A4A] dark:text-white leading-snug [overflow-wrap:anywhere]">
                  {toTitleCase(currentUser?.name || 'Judge')}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  @{currentUser?.username} &middot; {isUnrestricted ? 'Unrestricted judge' : 'Assigned summit judge'}
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-teal-500/15 text-[#0E7C86] dark:text-teal-300 text-xs font-semibold shrink-0">
                {myEvaluationHistory.length} evaluated
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setIsDark?.((prev) => !prev)}
                className="w-full min-h-[48px] py-3 flex items-center justify-between text-left font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  {isDark ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-[#0E7C86]" />}
                  <span>Appearance</span>
                </span>
                <span className="text-slate-500">{isDark ? 'Dark' : 'Light'}</span>
              </button>

              <button
                type="button"
                onClick={toggleLanguage}
                className="w-full min-h-[48px] py-3 flex items-center justify-between text-left font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Globe className="w-4 h-4 text-[#0E7C86]" />
                  <span>Language</span>
                </span>
                <span className="text-slate-500">{lang === 'ml' ? 'Malayalam' : 'English'}</span>
              </button>

              <button
                type="button"
                onClick={logout}
                className="w-full min-h-[48px] py-3 flex items-center justify-between text-left font-bold text-rose-600 dark:text-rose-400 cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <LogOut className="w-4 h-4" />
                  <span>Sign out</span>
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </AppShell>
  );
};
