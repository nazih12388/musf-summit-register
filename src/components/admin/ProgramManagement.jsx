import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { Modal } from '../common/Modal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { NomineePickerList } from '../common/NomineePickerList';
import { printFineArtsProgramList } from '../../utils/programListPrint';
import { doesStudentMatchProgramSection } from '../../utils/classSection';
import { formatWingDisplayName, toSentenceCase } from '@/utils/format';
import {
  cleanTimeString,
  formatTimeTo12h,
  getSummitEventTime,
  getEffectiveProgramTime,
  getEffectiveProgramLocation,
  resolveFieldLocationFromSummit,
  getSummitLockState,
  toTimeInputValue,
  toDateTimeLocalInput,
  normalizeFieldLocationsMap,
  isLibraryProgramInSummit,
  sortSummitsLatestFirst,
  getDefaultLatestSummit,
  isSummitMarkingClosed
} from '../../utils/summitSchedule';
import {
  DEFAULT_DRIVE_FOLDER_URL,
  DEFAULT_APPS_SCRIPT_URL
} from '../../services/driveUploadService';
import { DriveMediaPreview } from '../common/DriveMediaPreview';
import {
  Calendar,
  Plus,
  Copy,
  Users,
  Lock,
  Unlock,
  CheckCircle2,
  Clock,
  MapPin,
  Eye,
  Layers,
  AlertTriangle,
  Check,
  Edit,
  Gavel,
  Search,
  Printer,
  Trash2,
  X,
  RefreshCw,
  UploadCloud,
  Info,
  Minus,
  FileText,
  Tag as TagIcon,
  Save,
  RotateCcw,
  Filter
} from 'lucide-react';

const TEAM_PILL_THEMES = [
  {
    short: 'A',
    onBg: 'bg-[#0E7C86] text-white border-[#0E7C86]',
    stepperBg: 'bg-white/20 hover:bg-white/30 text-white',
    quickBtn: 'bg-teal-50 dark:bg-teal-950/50 text-[#0E7C86] dark:text-teal-300 border-[#0E7C86]/35 hover:bg-teal-100'
  },
  {
    short: 'B',
    onBg: 'bg-[#7C3AED] text-white border-[#7C3AED]',
    stepperBg: 'bg-white/20 hover:bg-white/30 text-white',
    quickBtn: 'bg-purple-50 dark:bg-purple-950/50 text-[#7C3AED] dark:text-purple-300 border-[#7C3AED]/35 hover:bg-purple-100'
  },
  {
    short: 'C',
    onBg: 'bg-[#059669] text-white border-[#059669]',
    stepperBg: 'bg-white/20 hover:bg-white/30 text-white',
    quickBtn: 'bg-emerald-50 dark:bg-emerald-950/50 text-[#059669] dark:text-emerald-300 border-[#059669]/35 hover:bg-emerald-100'
  }
];

function getTeamTheme(team, idx) {
  const n = String(team?.name || team?.id || '').toLowerCase();
  if (n.includes('team a') || n === 'team_a' || n === 'a') return TEAM_PILL_THEMES[0];
  if (n.includes('team b') || n === 'team_b' || n === 'b') return TEAM_PILL_THEMES[1];
  if (n.includes('team c') || n === 'team_c' || n === 'c') return TEAM_PILL_THEMES[2];
  return TEAM_PILL_THEMES[idx % TEAM_PILL_THEMES.length];
}

export const ProgramManagement = () => {
  const {
    summits = [],
    sections = [],
    classes = [],
    classesMap = {},
    fields = [],
    programLibrary = [],
    programs = [],
    entries = [],
    students = [],
    teams = [],
    judges = [],
    unionOfficials = [],
    addSummit,
    updateSummit,
    syncSummitFromLibrary,
    batchUpdateSummitPrograms,
    assignProgramToSummit,
    updateSummitProgramAllocation,
    copySummitSetup,
    toggleSummitRegistrationLock,
    nominateStudentForProgram,
    removeStudentEntry,
    updateEntryTopic,
    updateProgram,
    updateEntrySubmission,
    cancelProgram
  } = useApp();
  const { currentUser } = useAuth();

  // Active Summit Selector (always sorted latest-first by date, defaulting to latest summit)
  const sortedSummits = useMemo(() => sortSummitsLatestFirst(summits), [summits]);
  const hasUserPickedSummitRef = useRef(false);
  const [selectedSummitId, setSelectedSummitId] = useState(
    () => getDefaultLatestSummit(summits)?.id || summits[0]?.id || 'summit1'
  );

  useEffect(() => {
    if (sortedSummits.length === 0) return;
    if (!hasUserPickedSummitRef.current || !sortedSummits.some((s) => s.id === selectedSummitId)) {
      const latest = getDefaultLatestSummit(sortedSummits);
      if (latest?.id && latest.id !== selectedSummitId) {
        setSelectedSummitId(latest.id);
      }
    }
  }, [sortedSummits, selectedSummitId]);

  const activeSummit = sortedSummits.find((s) => s.id === selectedSummitId) || sortedSummits[0];
  const activeSummitDefaultTime = getSummitEventTime(activeSummit);
  const activeSummitLock = getSummitLockState(activeSummit);
  const activeSummitMarkingClosed = isSummitMarkingClosed(activeSummit);

  // Section Tab ('thamheediyya' | 'aliya')
  const [activeSection, setActiveSection] = useState('thamheediyya');

  // Toolbar Filters
  const [searchText, setSearchText] = useState('');
  const [selectedFieldFilter, setSelectedFieldFilter] = useState('all');
  const [selectedTeamFilter, setSelectedTeamFilter] = useState('all');
  const [unassignedOnly, setUnassignedOnly] = useState(false);

  // Explicit Draft State for Team Assignments (only persisted to Firestore when Save is clicked)
  const [pendingAllocations, setPendingAllocations] = useState({});
  const [isSavingAllocations, setIsSavingAllocations] = useState(false);
  const pendingChangeCount = useMemo(() => Object.keys(pendingAllocations).length, [pendingAllocations]);

  useEffect(() => {
    if (pendingChangeCount === 0) return;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [pendingChangeCount]);

  // Bulk Row Selection & Bulk Judge Picker
  const [selectedProgramIds, setSelectedProgramIds] = useState([]);
  const [showAlreadyAssignedStudents, setShowAlreadyAssignedStudents] = useState(false);
  const [isBulkJudgeModalOpen, setIsBulkJudgeModalOpen] = useState(false);
  const [bulkJudgeIds, setBulkJudgeIds] = useState([]);
  const [judgeDrawerSearch, setJudgeDrawerSearch] = useState('');
  const [topicPreviewModal, setTopicPreviewModal] = useState(null);

  const availableJudges = useMemo(() => {
    const map = new Map();
    (judges || []).forEach((j) => {
      const key = j.officialId || (j.username ? `u:${j.username.toLowerCase()}` : j.id);
      if (!map.has(key)) map.set(key, j);
    });
    (unionOfficials || []).forEach((o) => {
      const rolesArr = Array.isArray(o.roles) ? o.roles : (o.role ? [o.role] : []);
      if (!rolesArr.includes('judge') && o.role !== 'judge') return;
      const key = o.id || (o.username ? `u:${o.username.toLowerCase()}` : `judge_${o.id}`);
      if (!map.has(key)) {
        map.set(key, {
          id: o.judgeId || `judge_${o.id}`,
          name: `${o.name}${o.designation ? ` (${o.designation})` : ''}`,
          username: o.username || o.userId
        });
      }
    });
    return Array.from(map.values());
  }, [judges, unionOfficials]);

  // Toast Feedback
  const [actionToast, setActionToast] = useState('');
  const [toastTone, setToastTone] = useState('success');
  const [justSavedAllocations, setJustSavedAllocations] = useState(false);
  const toastTimerRef = useRef(null);
  const notifyToast = useCallback((msg, tone = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastTone(tone);
    setActionToast(msg);
    toastTimerRef.current = setTimeout(() => setActionToast(''), 4000);
  }, []);
  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  // Syncing State
  const [isSyncingLibrary, setIsSyncingLibrary] = useState(false);

  // Copy Setup Modal State
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);
  const [sourceSummitId, setSourceSummitId] = useState(summits[1]?.id || summits[0]?.id);

  // Add Custom Program Modal State
  const [isCustomEventModalOpen, setIsCustomEventModalOpen] = useState(false);
  const [newCustomProg, setNewCustomProg] = useState({
    name: '',
    fieldId: fields[0]?.id || '',
    sectionId: 'thamheediyya',
    type: 'individual',
    stage: '',
    time: '',
    defaultAllowedPerTeam: 1,
    allowLeaderMarkEntry: false
  });

  // Right-Side Edit Drawer State
  const [editingProgram, setEditingProgram] = useState(null);
  const [editProgForm, setEditProgForm] = useState({
    name: '',
    fieldId: '',
    type: 'individual',
    stage: '',
    time: '',
    _origStage: '',
    _origTime: '',
    _wasCustomLocation: false,
    _wasCustomTime: false,
    maxMarks: 10,
    defaultAllowedPerTeam: 1,
    assignedJudges: [],
    summitId: '',
    enableDriveUpload: false,
    driveFolderUrl: DEFAULT_DRIVE_FOLDER_URL,
    driveScriptUrl: DEFAULT_APPS_SCRIPT_URL,
    topic: ''
  });

  // Manage Topics Modal State
  const [topicsModalProg, setTopicsModalProg] = useState(null);
  const [programTopicDraft, setProgramTopicDraft] = useState('');
  const [entryTopicDrafts, setEntryTopicDrafts] = useState({});

  // Participant Management Modal State
  const [managingProgram, setManagingProgram] = useState(null);
  const [managingTeamId, setManagingTeamId] = useState(teams[0]?.id || 'team_a');
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [participantSearch, setParticipantSearch] = useState('');
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState([]);
  const [groupNameInput, setGroupNameInput] = useState('');
  const [participantTopicInput, setParticipantTopicInput] = useState('');
  const [editingTopicEntryId, setEditingTopicEntryId] = useState(null);
  const [editingTopicValue, setEditingTopicValue] = useState('');
  const [assignError, setAssignError] = useState('');

  // Drive Submissions Preview Modal
  const [previewSubmissionsProg, setPreviewSubmissionsProg] = useState(null);

  // Confirm Remove Program from Summit
  const [cancellingProgram, setCancellingProgram] = useState(null);

  // Print Program List Modal State
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printFilterMode, setPrintFilterMode] = useState('all');
  const [printFilterValue, setPrintFilterValue] = useState('all');
  const [printSkillFilter, setPrintSkillFilter] = useState('all');

  // Quick "+ New Summit" Modal State
  const [isNewSummitModalOpen, setIsNewSummitModalOpen] = useState(false);
  const [newSummitForm, setNewSummitForm] = useState(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    return {
      name: '',
      date: todayIso,
      eventTime: '10:00 AM',
      registrationDeadline: `${todayIso}T18:00`,
      venue: '',
      fieldLocations: {}
    };
  });

  const fieldsMap = useMemo(() => Object.fromEntries((fields || []).map((f) => [f?.id, f])), [fields]);

  const defaultSummitId = summits[0]?.id || 'summit1';
  const currentSummitPrograms = useMemo(() => {
    return (programs || []).filter((p) => (p.summitId || defaultSummitId) === activeSummit?.id);
  }, [programs, activeSummit?.id, defaultSummitId]);

  const missingLibraryCount = useMemo(() => {
    if (!activeSummit?.id) return 0;
    return (programLibrary || []).filter(
      (lp) => lp && lp.name && !isLibraryProgramInSummit(lp, currentSummitPrograms)
    ).length;
  }, [programLibrary, currentSummitPrograms, activeSummit?.id]);

  const sectionPrograms = useMemo(() => {
    return currentSummitPrograms.filter((p) => p.sectionId === activeSection || p.sectionId === 'both');
  }, [currentSummitPrograms, activeSection]);

  const getEffectiveAssignedJudgeIds = useCallback((prog) => {
    if (!prog) return [];
    const fromProg = [
      ...(Array.isArray(prog.assignedJudges) ? prog.assignedJudges : []),
      ...(Array.isArray(prog.assignedJudgeIds) ? prog.assignedJudgeIds : []),
      ...(Array.isArray(prog.judgeIds) ? prog.judgeIds : []),
      ...(prog.judgeId ? [prog.judgeId] : [])
    ];
    const fromJudges = (judges || [])
      .filter((j) => {
        const jProgs = [
          ...(Array.isArray(j.assignedPrograms) ? j.assignedPrograms : []),
          ...(Array.isArray(j.assignedEventIds) ? j.assignedEventIds : [])
        ];
        if (!jProgs.includes(prog.id)) return false;
        const jSummits = Array.isArray(j.assignedSummits) ? j.assignedSummits : [];
        if (jSummits.length > 0 && prog.summitId && !jSummits.includes('all') && !jSummits.includes(prog.summitId)) {
          return false;
        }
        return true;
      })
      .map((j) => j.id);

    return Array.from(new Set([...fromProg, ...fromJudges].filter(Boolean)));
  }, [judges]);

  const getEffectiveAllocMap = useCallback((prog) => {
    if (!prog) return {};
    return pendingAllocations[prog.id] || prog.teamAllocations || {};
  }, [pendingAllocations]);

  const areAllocMapsEqual = useCallback((mapA = {}, mapB = {}, progDefault = 1) => {
    const keys = new Set([
      ...(teams || []).map((t) => t.id),
      ...Object.keys(mapA || {}),
      ...Object.keys(mapB || {})
    ]);
    for (const k of keys) {
      const aOn = mapA?.[k]?.assigned === true;
      const bOn = mapB?.[k]?.assigned === true;
      if (aOn !== bOn) return false;
      if (aOn) {
        const aCnt = Math.max(1, Number(mapA?.[k]?.allowedCount) || progDefault || 1);
        const bCnt = Math.max(1, Number(mapB?.[k]?.allowedCount) || progDefault || 1);
        if (aCnt !== bCnt) return false;
      }
    }
    return true;
  }, [teams]);

  const getAssignedTeamsForProgram = useCallback((prog) => {
    const allocMap = getEffectiveAllocMap(prog);
    return (teams || []).filter((t) => allocMap?.[t.id]?.assigned === true);
  }, [teams, getEffectiveAllocMap]);

  // Stats Row & per-team assigned counts for current section
  const sectionStats = useMemo(() => {
    let assignedCount = 0;
    let unassignedCount = 0;
    let withoutJudgeCount = 0;
    const perTeamCounts = {};
    (teams || []).forEach((t) => {
      perTeamCounts[t.id] = 0;
    });
    sectionPrograms.forEach((p) => {
      const assignedTeams = getAssignedTeamsForProgram(p);
      if (assignedTeams.length > 0) assignedCount++;
      else unassignedCount++;
      assignedTeams.forEach((t) => {
        perTeamCounts[t.id] = (perTeamCounts[t.id] || 0) + 1;
      });
      if (getEffectiveAssignedJudgeIds(p).length === 0) withoutJudgeCount++;
    });
    return {
      total: sectionPrograms.length,
      assigned: assignedCount,
      unassigned: unassignedCount,
      withoutJudge: withoutJudgeCount,
      perTeamCounts
    };
  }, [sectionPrograms, teams, getAssignedTeamsForProgram, getEffectiveAssignedJudgeIds]);

  // Field Filter Chips for current section
  const availableSectionFields = useMemo(() => {
    const counts = {};
    sectionPrograms.forEach((p) => {
      const fid = p.fieldId || '__other__';
      counts[fid] = (counts[fid] || 0) + 1;
    });
    const list = [];
    (fields || []).forEach((f) => {
      if (counts[f.id]) list.push({ id: f.id, name: f.name, count: counts[f.id] });
    });
    if (counts.__other__) {
      list.push({ id: '__other__', name: 'Other', count: counts.__other__ });
    }
    return list;
  }, [sectionPrograms, fields]);

  // Filtered Section Programs
  const filteredSectionPrograms = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return sectionPrograms.filter((p) => {
      if (selectedFieldFilter !== 'all') {
        const fid = p.fieldId || '__other__';
        if (fid !== selectedFieldFilter) return false;
      }
      if (selectedTeamFilter !== 'all') {
        const allocMap = getEffectiveAllocMap(p);
        const isCurrentlyAssigned = allocMap?.[selectedTeamFilter]?.assigned === true;
        const wasSavedAssignedWithPending = Boolean(pendingAllocations[p.id]) && p.teamAllocations?.[selectedTeamFilter]?.assigned === true;
        if (!isCurrentlyAssigned && !wasSavedAssignedWithPending) return false;
      }
      if (unassignedOnly && getAssignedTeamsForProgram(p).length > 0) {
        return false;
      }
      if (q) {
        const fName = (fieldsMap[p.fieldId]?.name || '').toLowerCase();
        const loc = (getEffectiveProgramLocation(p, activeSummit, fields) || '').toLowerCase();
        const topic = (p.topic || '').toLowerCase();
        const judgeNames = getEffectiveAssignedJudgeIds(p)
          .map((jId) => judges.find((j) => j.id === jId)?.name || '')
          .join(' ')
          .toLowerCase();
        return (
          (p.name || '').toLowerCase().includes(q) ||
          fName.includes(q) ||
          loc.includes(q) ||
          topic.includes(q) ||
          judgeNames.includes(q)
        );
      }
      return true;
    });
  }, [sectionPrograms, selectedFieldFilter, selectedTeamFilter, unassignedOnly, searchText, fieldsMap, activeSummit, fields, judges, getEffectiveAllocMap, pendingAllocations, getAssignedTeamsForProgram, getEffectiveAssignedJudgeIds]);

  // Group Filtered Programs by Field
  const groupedByField = useMemo(() => {
    const buckets = new Map();
    (fields || []).forEach((f) => {
      buckets.set(f.id, { fieldId: f.id, fieldName: f.name, progs: [] });
    });
    filteredSectionPrograms.forEach((p) => {
      const fid = p.fieldId && buckets.has(p.fieldId) ? p.fieldId : '__other__';
      if (!buckets.has(fid)) {
        buckets.set(fid, {
          fieldId: fid,
          fieldName: fieldsMap[p.fieldId]?.name || 'General / Other',
          progs: []
        });
      }
      buckets.get(fid).progs.push(p);
    });
    return Array.from(buckets.values()).filter((g) => g.progs.length > 0);
  }, [filteredSectionPrograms, fields, fieldsMap]);

  const availablePrintSkills = useMemo(() => {
    const map = new Map();
    currentSummitPrograms.forEach((p) => {
      const label = p.skill || p.category || fieldsMap[p.fieldId]?.name || p.fieldName || '';
      const val = p.skill || p.category || p.fieldId || '';
      if (val && label && !map.has(String(val))) {
        map.set(String(val), String(label));
      }
    });
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [currentSummitPrograms, fieldsMap]);

  // Handlers
  const handleCreateQuickSummit = (e) => {
    e.preventDefault();
    if (!newSummitForm.name.trim() || !addSummit) return;
    const sDate = newSummitForm.date || new Date().toISOString().slice(0, 10);
    const sTime = formatTimeTo12h(newSummitForm.eventTime) || '10:00 AM';
    const created = addSummit(
      {
        name: newSummitForm.name.trim(),
        date: sDate,
        month: sDate.slice(0, 7) || new Date().toISOString().slice(0, 7),
        eventTime: sTime,
        time: sTime,
        registrationDeadline: newSummitForm.registrationDeadline || `${sDate}T18:00`,
        deadline: newSummitForm.registrationDeadline || `${sDate}T18:00`,
        venue: newSummitForm.venue.trim(),
        fieldLocations: normalizeFieldLocationsMap(newSummitForm.fieldLocations),
        status: 'open'
      },
      currentUser?.username || 'admin'
    );
    if (created?.id) {
      setSelectedSummitId(created.id);
      setSelectedProgramIds([]);
    }
    setIsNewSummitModalOpen(false);
    const resetDate = new Date().toISOString().slice(0, 10);
    setNewSummitForm({
      name: '',
      date: resetDate,
      eventTime: '10:00 AM',
      registrationDeadline: `${resetDate}T18:00`,
      venue: '',
      fieldLocations: {}
    });
    notifyToast(`Created "${created?.name || 'Summit'}" with all library programs loaded automatically!`);
  };

  const handleSyncLibrary = async () => {
    if (!activeSummit?.id || !syncSummitFromLibrary || isSyncingLibrary) return;
    setIsSyncingLibrary(true);
    try {
      const res = await syncSummitFromLibrary(activeSummit.id, currentUser?.username || 'admin');
      if (res?.addedCount > 0) {
        notifyToast(`Added ${res.addedCount} new library program(s) to ${activeSummit.name}.`);
      } else {
        notifyToast(`${activeSummit.name} already has all programs from the Events Library.`);
      }
    } finally {
      setIsSyncingLibrary(false);
    }
  };

  // Stage Single Team Pill Toggle & Stepper in local draft (committed only on explicit Save)
  const stageProgramTeamAllocation = useCallback((prog, teamId, patch) => {
    setPendingAllocations((prev) => {
      const baseMap = prev[prog.id] || prog.teamAllocations || {};
      const nextMap = {
        ...baseMap,
        [teamId]: {
          assigned: patch.assigned === true,
          allowedCount: Math.max(1, Number(patch.allowedCount) || prog.defaultAllowedPerTeam || 1)
        }
      };
      const nextPending = { ...prev };
      if (areAllocMapsEqual(nextMap, prog.teamAllocations || {}, prog.defaultAllowedPerTeam || 1)) {
        delete nextPending[prog.id];
      } else {
        nextPending[prog.id] = nextMap;
      }
      return nextPending;
    });
  }, [areAllocMapsEqual]);

  const handleToggleTeamPill = (prog, team) => {
    const allocMap = getEffectiveAllocMap(prog);
    const curAlloc = allocMap?.[team.id];
    const isOn = curAlloc?.assigned === true;
    const nextAssigned = !isOn;
    const nextCount = Math.max(1, Number(curAlloc?.allowedCount) || prog.defaultAllowedPerTeam || 1);
    stageProgramTeamAllocation(prog, team.id, { assigned: nextAssigned, allowedCount: nextCount });
  };

  const handleStepTeamCount = (e, prog, team, delta) => {
    e.stopPropagation();
    const allocMap = getEffectiveAllocMap(prog);
    const curAlloc = allocMap?.[team.id];
    const curCount = Math.max(1, Number(curAlloc?.allowedCount) || prog.defaultAllowedPerTeam || 1);
    const nextCount = Math.max(1, curCount + delta);
    if (nextCount === curCount) return;
    stageProgramTeamAllocation(prog, team.id, { assigned: true, allowedCount: nextCount });
  };

  // Explicit Save to Firestore for all staged team assignments & counts
  const handleSavePendingAllocations = async () => {
    const dirtyEntries = Object.entries(pendingAllocations);
    if (isSavingAllocations) return;
    if (dirtyEntries.length === 0) {
      setJustSavedAllocations(true);
      setTimeout(() => setJustSavedAllocations(false), 2000);
      notifyToast('All changes are already saved to Firestore.', 'info');
      return;
    }
    setIsSavingAllocations(true);
    try {
      const toUpdate = dirtyEntries
        .map(([progId, allocMap]) => {
          const baseProg = programs.find((p) => p.id === progId) || currentSummitPrograms.find((p) => p.id === progId);
          if (!baseProg) return null;
          return {
            ...baseProg,
            teamAllocations: allocMap
          };
        })
        .filter(Boolean);

      if (toUpdate.length === 0) {
        setPendingAllocations({});
        notifyToast('All changes are already saved to Firestore.', 'info');
        return;
      }

      if (typeof batchUpdateSummitPrograms === 'function') {
        const ok = await batchUpdateSummitPrograms(toUpdate, currentUser?.username);
        if (ok === false) {
          throw new Error('Could not save changes to Firestore.');
        }
      } else {
        for (const p of toUpdate) {
          for (const [tId, alloc] of Object.entries(p.teamAllocations || {})) {
            await updateSummitProgramAllocation(p.id, tId, alloc, currentUser?.username);
          }
        }
      }
      setPendingAllocations({});
      setJustSavedAllocations(true);
      setTimeout(() => setJustSavedAllocations(false), 2500);
      notifyToast(`Saved changes for ${toUpdate.length} program(s) to Firestore.`, 'success');
    } catch (err) {
      console.error('[ProgramManagement] Failed saving staged team allocations:', err);
      notifyToast(`Save failed: ${err?.message || 'Unable to write changes to Firestore'}`, 'error');
    } finally {
      setIsSavingAllocations(false);
    }
  };

  const handleDiscardPendingAllocations = () => {
    if (pendingChangeCount === 0) return;
    setPendingAllocations({});
    notifyToast('Discarded unsaved changes.');
  };

  // Selection Toggle
  const toggleSelectProgramRow = (progId) => {
    setSelectedProgramIds((prev) =>
      prev.includes(progId) ? prev.filter((id) => id !== progId) : [...prev, progId]
    );
  };

  // Floating Bulk Bar: Stage Selected for Team (requires Save click to persist)
  const handleBulkAssignSelectedToTeam = (team) => {
    if (!team || selectedProgramIds.length === 0) return;
    const selectedSet = new Set(selectedProgramIds);
    let stagedCount = 0;
    currentSummitPrograms.forEach((prog) => {
      if (!selectedSet.has(prog.id)) return;
      const allocMap = getEffectiveAllocMap(prog);
      const curAlloc = allocMap?.[team.id];
      if (curAlloc?.assigned === true) return;
      const count = Math.max(1, Number(curAlloc?.allowedCount) || prog.defaultAllowedPerTeam || 1);
      stageProgramTeamAllocation(prog, team.id, { assigned: true, allowedCount: count });
      stagedCount++;
    });
    if (stagedCount === 0) {
      notifyToast(`Selected programs are already assigned to ${team.name}.`);
      return;
    }
    notifyToast(`Staged ${stagedCount} program(s) for ${team.name}. Click Save to persist.`);
  };

  // Floating Bulk Bar: Apply Set Judge
  const handleSaveBulkJudges = async (e) => {
    e.preventDefault();
    if (selectedProgramIds.length === 0) return;
    const selectedSet = new Set(selectedProgramIds);
    const updatedList = currentSummitPrograms
      .filter((p) => selectedSet.has(p.id))
      .map((p) => ({
        ...p,
        assignedJudges: [...bulkJudgeIds],
        assignedJudgeIds: [...bulkJudgeIds]
      }));
    if (updatedList.length > 0 && typeof batchUpdateSummitPrograms === 'function') {
      await batchUpdateSummitPrograms(updatedList, currentUser?.username);
    }
    setIsBulkJudgeModalOpen(false);
    notifyToast(`Updated evaluators for ${updatedList.length} selected program(s).`);
  };

  // Custom Program Submit (for one-off programs not in library)
  const handleAddCustomProgramSubmit = (e) => {
    e.preventDefault();
    if (!newCustomProg.name.trim() || !activeSummit?.id) return;
    const targetSec = newCustomProg.sectionId || activeSection;
    const defaultAssigned = targetSec !== 'aliya';
    const allowed = Number(newCustomProg.defaultAllowedPerTeam) || 1;
    const teamAllocations = {};
    teams.forEach((t) => {
      teamAllocations[t.id] = { assigned: defaultAssigned, allowedCount: allowed };
    });

    const customFieldDefLoc =
      resolveFieldLocationFromSummit(newCustomProg, activeSummit, fields) || cleanTimeString(activeSummit?.venue);
    const cleanCustomStage = cleanTimeString(newCustomProg.stage);
    const resolvedCustomLoc = cleanCustomStage || customFieldDefLoc || 'Auditorium Stage';

    assignProgramToSummit(
      activeSummit.id,
      {
        ...newCustomProg,
        stage: resolvedCustomLoc,
        location: resolvedCustomLoc,
        venue: resolvedCustomLoc,
        hasCustomLocation: Boolean(cleanCustomStage && cleanCustomStage !== customFieldDefLoc),
        time: cleanTimeString(newCustomProg.time) || activeSummitDefaultTime || '',
        hasCustomTime: Boolean(cleanTimeString(newCustomProg.time) && cleanTimeString(newCustomProg.time) !== activeSummitDefaultTime),
        assignedJudges: [],
        sectionId: targetSec,
        date: activeSummit?.date,
        defaultAllowedPerTeam: allowed,
        teamAllocations
      },
      currentUser?.username
    );

    setActiveSection(targetSec === 'aliya' ? 'aliya' : 'thamheediyya');
    setIsCustomEventModalOpen(false);
    setNewCustomProg({
      name: '',
      fieldId: fields[0]?.id || '',
      sectionId: activeSection,
      type: 'individual',
      stage: '',
      time: '',
      defaultAllowedPerTeam: 1,
      allowLeaderMarkEntry: false
    });
    notifyToast(`Created custom program "${newCustomProg.name.trim()}" in ${activeSummit.name}.`);
  };

  // Open Right-Side Edit Drawer
  const handleOpenEditDrawer = (prog) => {
    const initialLoc = getEffectiveProgramLocation(prog, activeSummit, fields) || '';
    const initialTime = getEffectiveProgramTime(prog, activeSummit) || '';
    setEditingProgram(prog);
    setEditProgForm({
      name: prog.name || '',
      fieldId: prog.fieldId || fields[0]?.id || '',
      type: prog.type || 'individual',
      stage: initialLoc,
      time: initialTime,
      _origStage: initialLoc,
      _origTime: initialTime,
      _wasCustomLocation: prog.hasCustomLocation === true,
      _wasCustomTime: prog.hasCustomTime === true,
      maxMarks: prog.maxMarks || 10,
      defaultAllowedPerTeam: prog.defaultAllowedPerTeam || 1,
      assignedJudges: getEffectiveAssignedJudgeIds(prog),
      summitId: prog.summitId || activeSummit?.id,
      enableDriveUpload: Boolean(prog.enableDriveUpload || prog.allowDriveUpload || prog.requiresDriveUpload),
      driveFolderUrl: prog.driveFolderUrl || DEFAULT_DRIVE_FOLDER_URL,
      driveScriptUrl: prog.driveScriptUrl || DEFAULT_APPS_SCRIPT_URL,
      topic: prog.topic || ''
    });
  };

  // Save Right-Side Edit Drawer
  const [isSavingDrawer, setIsSavingDrawer] = useState(false);
  const handleSaveEditDrawer = async (e) => {
    e.preventDefault();
    if (!editingProgram || isSavingDrawer) return;
    const trimmedName = (editProgForm.name || '').trim();
    if (!trimmedName) {
      notifyToast('Program Name is required.', 'error');
      return;
    }
    const progSummit = summits.find((s) => s.id === (editProgForm.summitId || editingProgram.summitId)) || activeSummit;
    const summitDefaultTime = getSummitEventTime(progSummit);
    const normalizedInputTime = cleanTimeString(formatTimeTo12h(editProgForm.time));
    const origTimeNorm = cleanTimeString(formatTimeTo12h(editProgForm._origTime));
    const didEditTime = normalizedInputTime !== origTimeNorm;
    const isCustom = summitDefaultTime
      ? Boolean(normalizedInputTime && normalizedInputTime !== summitDefaultTime && (didEditTime || editProgForm._wasCustomTime))
      : Boolean(didEditTime || editProgForm._wasCustomTime);
    const savedTime = normalizedInputTime || summitDefaultTime || '';

    const fieldDefaultLoc =
      resolveFieldLocationFromSummit({ ...editingProgram, fieldId: editProgForm.fieldId }, progSummit, fields) ||
      cleanTimeString(progSummit?.venue);
    const cleanedStageInput = cleanTimeString(editProgForm.stage);
    const origStageNorm = cleanTimeString(editProgForm._origStage);
    const didEditStage = cleanedStageInput !== origStageNorm;
    const isCustomLoc = fieldDefaultLoc
      ? Boolean(cleanedStageInput && cleanedStageInput !== fieldDefaultLoc && (didEditStage || editProgForm._wasCustomLocation))
      : Boolean(didEditStage || editProgForm._wasCustomLocation);
    const savedLocation = cleanedStageInput || fieldDefaultLoc || 'Auditorium Stage';

    setIsSavingDrawer(true);
    try {
      const ok = await updateProgram(
        editingProgram.id,
        {
          name: trimmedName,
          fieldId: editProgForm.fieldId,
          type: editProgForm.type || 'individual',
          stage: savedLocation,
          location: savedLocation,
          venue: savedLocation,
          hasCustomLocation: isCustomLoc,
          time: savedTime,
          hasCustomTime: isCustom,
          maxMarks: Number(editProgForm.maxMarks) || 10,
          defaultAllowedPerTeam: Number(editProgForm.defaultAllowedPerTeam) || 1,
          assignedJudges: editProgForm.assignedJudges,
          summitId: editProgForm.summitId,
          enableDriveUpload: Boolean(editProgForm.enableDriveUpload),
          allowDriveUpload: Boolean(editProgForm.enableDriveUpload),
          requiresDriveUpload: Boolean(editProgForm.enableDriveUpload),
          driveFolderUrl: (editProgForm.driveFolderUrl || DEFAULT_DRIVE_FOLDER_URL).trim(),
          driveScriptUrl: (editProgForm.driveScriptUrl || DEFAULT_APPS_SCRIPT_URL).trim(),
          topic: (editProgForm.topic || '').trim()
        },
        currentUser?.username
      );
      if (ok === false) {
        notifyToast('Save failed: Missing permissions or Firestore write error.', 'error');
        return;
      }
      setEditingProgram(null);
      notifyToast(`Saved changes for "${trimmedName}".`, 'success');
    } catch (err) {
      notifyToast(`Save failed: ${err?.message || 'Unable to save program edits'}`, 'error');
    } finally {
      setIsSavingDrawer(false);
    }
  };

  const toggleJudgeSelection = (judgeId) => {
    setEditProgForm((prev) => {
      const current = prev.assignedJudges || [];
      const next = current.includes(judgeId)
        ? current.filter((id) => id !== judgeId)
        : [...current, judgeId];
      return { ...prev, assignedJudges: next };
    });
  };

  // Manage Topics Modal
  const handleOpenTopicsModal = (prog) => {
    if (!prog) return;
    setTopicsModalProg(prog);
    setProgramTopicDraft(prog.topic || '');
    const progEntries = (entries || []).filter((e) => e.programId === prog.id);
    const initialDrafts = {};
    progEntries.forEach((e) => {
      initialDrafts[e.id] = e.topic || '';
    });
    setEntryTopicDrafts(initialDrafts);
  };

  // Copy Summit Setup
  const handleExecuteCopy = () => {
    if (!sourceSummitId || sourceSummitId === activeSummit?.id) return;
    copySummitSetup(sourceSummitId, activeSummit.id, currentUser?.username);
    setIsCopyModalOpen(false);
    notifyToast(`Copied program setup into ${activeSummit.name}.`);
  };

  // Participant Enrolment Modal
  const handleOpenParticipantModal = (prog, teamId = teams[0]?.id) => {
    setManagingProgram(prog);
    setManagingTeamId(teamId);
    setSelectedStudentIds([]);
    setParticipantSearch('');
    setSelectedGroupMemberIds([]);
    setGroupNameInput('');
    setParticipantTopicInput('');
    setEditingTopicEntryId(null);
    setEditingTopicValue('');
    setAssignError('');
  };

  const handleAddParticipantSubmit = (e) => {
    e.preventDefault();
    if (!managingProgram) return;

    if (managingProgram.type === 'group') {
      const res = nominateStudentForProgram(
        {
          programId: managingProgram.id,
          memberIds: selectedGroupMemberIds,
          teamId: managingTeamId,
          groupName: groupNameInput,
          topic: participantTopicInput
        },
        currentUser?.username
      );
      if (!res.success) {
        setAssignError(res.error);
        return;
      }
      setAssignError('');
      setSelectedGroupMemberIds([]);
      setGroupNameInput('');
      setParticipantTopicInput('');
      setParticipantSearch('');
    } else {
      if (selectedStudentIds.length === 0) {
        setAssignError('Please select at least one student.');
        return;
      }
      for (const stId of selectedStudentIds) {
        const res = nominateStudentForProgram(
          {
            programId: managingProgram.id,
            studentId: stId,
            teamId: managingTeamId,
            topic: participantTopicInput
          },
          currentUser?.username
        );
        if (!res.success) {
          setAssignError(res.error);
          return;
        }
      }
      setAssignError('');
      setSelectedStudentIds([]);
      setParticipantTopicInput('');
      setParticipantSearch('');
    }
  };

  const renderAssignedByTeamBadges = (summitProg) => {
    if (!summitProg) return null;
    const assignedTeams = (teams || [])
      .map((t) => {
        const entryCount = entries.filter((e) => e.programId === summitProg.id && e.teamId === t.id).length;
        const isAllocated = summitProg.teamAllocations?.[t.id]?.assigned === true;
        if (!isAllocated && entryCount === 0) return null;
        return { team: t, entryCount };
      })
      .filter(Boolean);
    if (assignedTeams.length === 0) return null;
    return (
      <div className="flex flex-wrap items-center gap-1 pt-1">
        {assignedTeams.map(({ team: tm, entryCount }) => (
          <span
            key={tm.id}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/40 border border-[#0E7C86]/30 text-[#0E7C86] dark:text-teal-300 text-[10px] font-bold"
          >
            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: tm.color || '#0E7C86' }} />
            <span>
              {tm.name}
              {entryCount > 0 ? ` (${entryCount})` : ''}
            </span>
          </span>
        ))}
      </div>
    );
  };

  if (!activeSummit) {
    return (
      <div className="p-8 sm:p-12 text-center rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-[#0E7C86] flex items-center justify-center mx-auto shadow-xs">
          <Calendar className="w-8 h-8" />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-[#0F2A4A] dark:text-white">No Active Summits Scheduled</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            There are currently no summits scheduled. Create a Summit to automatically load all Events Library programs.
          </p>
        </div>
        {addSummit && (
          <button
            type="button"
            onClick={() => setIsNewSummitModalOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Summit</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={`space-y-4 ${(pendingChangeCount > 0 || selectedProgramIds.length > 0) ? 'pb-36 sm:pb-28' : 'pb-6'}`}>
      {/* Floating Fixed Toast Banner (always visible regardless of scroll position) */}
      {actionToast && (
        <div
          className={`fixed top-4 right-4 left-4 sm:left-auto sm:max-w-md z-[120] p-3.5 rounded-2xl border shadow-2xl flex items-center justify-between gap-3 text-xs font-bold ${
            toastTone === 'error'
              ? 'bg-rose-600 border-rose-500 text-white'
              : toastTone === 'info'
                ? 'bg-[#0F2A4A] border-slate-700 text-white'
                : 'bg-[#0E7C86] border-teal-500 text-white'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {toastTone === 'error' ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span className="leading-snug">{actionToast}</span>
          </div>
          <button type="button" onClick={() => setActionToast('')} className="p-1 rounded-lg hover:bg-white/15 shrink-0 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 1. Header Card */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col min-[900px]:flex-row min-[900px]:items-start justify-between gap-4">
          <div className="space-y-2 min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-teal-50 dark:bg-teal-950/60 text-[#0E7C86] font-mono">
                Summit programs
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  activeSummitLock.isLocked
                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                }`}
              >
                {activeSummitLock.isDeadlineLocked
                  ? 'Registration locked (deadline)'
                  : activeSummitLock.isLocked
                    ? 'Registration locked'
                    : 'Registration open'}
              </span>
              {typeof updateSummit === 'function' && (
                <button
                  type="button"
                  onClick={() =>
                    updateSummit(
                      activeSummit.id,
                      {
                        markingOpen: activeSummitMarkingClosed,
                        isMarkingClosed: !activeSummitMarkingClosed
                      },
                      currentUser?.username
                    )
                  }
                  className={`px-2 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1 border transition cursor-pointer ${
                    activeSummitMarkingClosed
                      ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                      : 'bg-teal-50 text-[#0E7C86] border-teal-200 hover:bg-teal-100 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800'
                  }`}
                  title={activeSummitMarkingClosed ? 'Open Judges Marking for this summit' : 'Close Judges Marking for this summit'}
                >
                  {activeSummitMarkingClosed ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                  <span>{activeSummitMarkingClosed ? 'Judges Marking: Closed' : 'Judges Marking: Open'}</span>
                </button>
              )}
            </div>

            <select
              value={activeSummit.id}
              onChange={(e) => {
                if (pendingChangeCount > 0 && !window.confirm('You have unsaved team assignment changes. Switch summit and discard them?')) {
                  return;
                }
                hasUserPickedSummitRef.current = true;
                setPendingAllocations({});
                setSelectedSummitId(e.target.value);
                setSelectedProgramIds([]);
                setSelectedFieldFilter('all');
                setSelectedTeamFilter('all');
              }}
              className="w-full min-[900px]:max-w-md text-base sm:text-lg font-bold text-[#0F2A4A] dark:text-white bg-transparent border-b-2 border-[#0E7C86] pb-1 focus:outline-none cursor-pointer"
            >
              {sortedSummits.map((s) => (
                <option
                  key={s.id}
                  value={s.id}
                  className="text-slate-900 dark:text-white bg-white dark:bg-slate-900 font-semibold text-xs sm:text-sm"
                >
                  {s.name} ({s.month || s.date})
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1 font-mono">
                <Calendar className="w-3.5 h-3.5 text-[#0E7C86]" />
                {activeSummit.date || 'Date TBD'}
              </span>
              {activeSummitDefaultTime && (
                <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#0E7C86] dark:text-teal-300">
                  <Clock className="w-3.5 h-3.5" />
                  {activeSummitDefaultTime}
                </span>
              )}
              {activeSummit.venue && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  {activeSummit.venue}
                </span>
              )}
              {activeSummitLock.deadlineLabel && (
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                    activeSummitLock.isDeadlineLocked ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  Deadline: {activeSummitLock.deadlineLabel}
                </span>
              )}
            </div>
          </div>

          {/* Header Buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {addSummit && (
              <button
                type="button"
                onClick={() => setIsNewSummitModalOpen(true)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-[#0E7C86]/35 text-[#0E7C86] dark:text-teal-300 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer hover:bg-teal-100"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Summit</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => toggleSummitRegistrationLock(activeSummit.id, !activeSummitLock.isLocked, currentUser?.username)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition ${
                activeSummitLock.isLocked
                  ? 'bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300'
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {activeSummitLock.isLocked ? <Lock className="w-3.5 h-3.5 text-rose-600" /> : <Unlock className="w-3.5 h-3.5 text-emerald-600" />}
              <span>{activeSummitLock.isLocked ? 'Unlock Registrations' : 'Lock Registrations'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPrintFilterMode('all');
                setPrintFilterValue('all');
                setPrintSkillFilter('all');
                setIsPrintModalOpen(true);
              }}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-[#0E7C86]" />
              <span>Print Program List</span>
            </button>

            <button
              type="button"
              onClick={() => setIsCopyModalOpen(true)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-[#0E7C86]" />
              <span>Copy Setup</span>
            </button>

            <button
              type="button"
              onClick={handleSyncLibrary}
              disabled={isSyncingLibrary}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              title="Add only missing programs from Events Library without changing existing assignments or judges"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#0E7C86] ${isSyncingLibrary ? 'animate-spin' : ''}`} />
              <span>Sync from Library</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setNewCustomProg((prev) => ({ ...prev, sectionId: activeSection }));
                setIsCustomEventModalOpen(true);
              }}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#0E7C86]" />
              <span>Add Custom Program</span>
            </button>

            {pendingChangeCount > 0 && (
              <button
                type="button"
                onClick={handleDiscardPendingAllocations}
                disabled={isSavingAllocations}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                title="Discard unsaved team assignment edits"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Discard</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSavePendingAllocations}
              disabled={isSavingAllocations}
              className={`min-h-[38px] px-4 py-1.5 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition disabled:opacity-60 ${
                pendingChangeCount > 0
                  ? 'bg-[#0E7C86] hover:bg-[#0B666E] text-white shadow-sm ring-2 ring-[#0E7C86]/25'
                  : justSavedAllocations
                    ? 'bg-emerald-600 text-white border border-emerald-600 shadow-xs'
                    : 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
              }`}
              title={pendingChangeCount > 0 ? 'Save all pending team assignment changes to Firestore' : 'Check / confirm saved status'}
            >
              {justSavedAllocations ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
              <span>
                {isSavingAllocations
                  ? 'Saving...'
                  : pendingChangeCount > 0
                    ? `Save (${pendingChangeCount})`
                    : justSavedAllocations
                      ? 'Saved'
                      : 'Save'}
              </span>
            </button>
          </div>
        </div>

        {/* Thamheediyya / Aliya Section Tabs */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveSection('thamheediyya');
              setSelectedFieldFilter('all');
              setSelectedProgramIds([]);
            }}
            className={`min-h-[40px] flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer ${
              activeSection === 'thamheediyya'
                ? 'bg-[#0F2A4A] dark:bg-[#0E7C86] text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span>Thamheediyya</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-white/20 font-mono">
              {currentSummitPrograms.filter((p) => p.sectionId === 'thamheediyya' || p.sectionId === 'both').length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSection('aliya');
              setSelectedFieldFilter('all');
              setSelectedProgramIds([]);
            }}
            className={`min-h-[40px] flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer ${
              activeSection === 'aliya'
                ? 'bg-[#0F2A4A] dark:bg-[#0E7C86] text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span>Aliya</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-white/20 font-mono">
              {currentSummitPrograms.filter((p) => p.sectionId === 'aliya' || p.sectionId === 'both').length}
            </span>
          </button>
        </div>
      </div>

      {/* Missing Programs in Library Banner */}
      {missingLibraryCount > 0 && (
        <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-semibold">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              <strong>{missingLibraryCount}</strong> new program{missingLibraryCount > 1 ? 's' : ''} in library:
            </span>
          </div>
          <button
            type="button"
            onClick={handleSyncLibrary}
            disabled={isSyncingLibrary}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add to this summit</span>
          </button>
        </div>
      )}

      {/* 2. Info Strip */}
      <div className="px-3.5 py-2.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-[#0E7C86]/25 text-xs text-[#0F2A4A] dark:text-teal-200 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 text-[#0E7C86] shrink-0" />
          <span>
            Toggle teams on/off and set participant counts, then click <strong>Save</strong> to update Firestore. Click any team filter button to view only that team&apos;s assigned programs.
          </span>
        </div>
        {pendingChangeCount > 0 && (
          <span className="px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 text-[11px] font-bold">
            {pendingChangeCount} unsaved change{pendingChangeCount === 1 ? '' : 's'}
          </span>
        )}
      </div>

      {/* 3. Stats Row */}
      <div className="grid grid-cols-2 min-[900px]:grid-cols-4 gap-2.5">
        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-semibold text-slate-500">Programs in summit</div>
          <div className="text-xl font-bold text-[#0F2A4A] dark:text-white tabular-nums mt-0.5">{sectionStats.total}</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-semibold text-slate-500">Assigned</div>
          <div className="text-xl font-bold text-[#0E7C86] tabular-nums mt-0.5">{sectionStats.assigned}</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-semibold text-slate-500">Not assigned to any team</div>
          <div className="text-xl font-bold text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">{sectionStats.unassigned}</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-semibold text-slate-500">Without judge</div>
          <div className="text-xl font-bold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">{sectionStats.withoutJudge}</div>
        </div>
      </div>

      {/* 4. Toolbar: Search, Field Filter Chips, Unassigned Only Toggle */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search program, judge, topic or venue..."
              className="w-full min-h-[38px] pl-9 pr-8 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-white focus:outline-none focus:border-[#0E7C86]"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setUnassignedOnly((prev) => !prev)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 ${
              unassignedOnly
                ? 'bg-amber-500 border-amber-500 text-white shadow-xs'
                : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-amber-400'
            }`}
          >
            <span>Unassigned only</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                unassignedOnly ? 'bg-white/25 text-white' : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
              }`}
            >
              {sectionStats.unassigned}
            </span>
          </button>
        </div>

        {/* Team Filter Buttons (All / Team A / Team B / Team C) */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
            <Filter className="w-3.5 h-3.5 text-[#0E7C86]" />
            Team:
          </span>
          <button
            type="button"
            onClick={() => setSelectedTeamFilter('all')}
            className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold border transition cursor-pointer ${
              selectedTeamFilter === 'all'
                ? 'bg-[#0F2A4A] border-[#0F2A4A] text-white dark:bg-[#0E7C86] dark:border-[#0E7C86]'
                : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0E7C86]/40'
            }`}
          >
            All ({sectionStats.total})
          </button>
          {teams.map((tm, tIdx) => {
            const theme = getTeamTheme(tm, tIdx);
            const isActive = selectedTeamFilter === tm.id;
            const count = sectionStats.perTeamCounts?.[tm.id] || 0;
            return (
              <button
                key={tm.id}
                type="button"
                onClick={() => setSelectedTeamFilter(isActive ? 'all' : tm.id)}
                className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  isActive
                    ? theme.onBg
                    : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0E7C86]/40'
                }`}
              >
                {tm.name || `Team ${theme.short}`} ({count})
              </button>
            );
          })}
        </div>

        {/* Field Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedFieldFilter('all')}
            className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold border transition cursor-pointer ${
              selectedFieldFilter === 'all'
                ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0E7C86]/40'
            }`}
          >
            All Fields ({sectionPrograms.length})
          </button>
          {availableSectionFields.map((fld) => (
            <button
              key={fld.id}
              type="button"
              onClick={() => setSelectedFieldFilter(fld.id)}
              className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold border transition cursor-pointer ${
                selectedFieldFilter === fld.id
                  ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0E7C86]/40'
              }`}
            >
              {fld.name} ({fld.count})
            </button>
          ))}
        </div>
      </div>

      {/* 5. Programs Grouped by Field Cards */}
      {groupedByField.length === 0 ? (
        <div className="p-8 sm:p-12 text-center rounded-2xl bg-white dark:bg-[#0F1B2B] border border-dashed border-slate-300 dark:border-slate-700 space-y-3">
          <Layers className="w-10 h-10 text-slate-300 mx-auto" />
          <div className="space-y-1">
            <h4 className="font-bold text-sm text-[#0F2A4A] dark:text-white">
              {sectionPrograms.length === 0
                ? `No ${activeSection === 'aliya' ? 'Aliya' : 'Thamheediyya'} programs in ${activeSummit.name} yet`
                : 'No programs match the current search or filter'}
            </h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {sectionPrograms.length === 0
                ? 'Click "Sync from Library" to load all library events into this summit automatically, or add a custom program.'
                : 'Try clearing the search query, selecting "All" teams, selecting "All Fields", or turning off "Unassigned only".'}
            </p>
          </div>
          {sectionPrograms.length > 0 && selectedTeamFilter !== 'all' && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setSelectedTeamFilter('all')}
                className="min-h-[38px] px-4 py-2 rounded-xl bg-[#0E7C86] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Show All Programs</span>
              </button>
            </div>
          )}
          {sectionPrograms.length === 0 && (
            <div className="flex justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleSyncLibrary}
                className="min-h-[38px] px-4 py-2 rounded-xl bg-[#0E7C86] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sync from Library</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByField.map((group) => {
            const firstProg = group.progs[0];
            const fieldHeaderVenue =
              resolveFieldLocationFromSummit({ fieldId: group.fieldId, fieldName: group.fieldName }, activeSummit, fields) ||
              getEffectiveProgramLocation(firstProg, activeSummit, fields) ||
              cleanTimeString(activeSummit.venue) ||
              'Venue TBD';
            const fieldHeaderTime =
              activeSummitDefaultTime ||
              getEffectiveProgramTime(firstProg, activeSummit) ||
              'Time TBD';

            return (
              <div
                key={group.fieldId}
                className="rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden"
              >
                {/* Field Header: count, venue, time ONCE + Quick "All -> A/B/C" buttons */}
                <div className="px-4 py-3 bg-slate-50/90 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex flex-col min-[900px]:flex-row min-[900px]:items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-extrabold text-[#0F2A4A] dark:text-white">
                      {toSentenceCase(group.fieldName)}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/50 text-[#0E7C86] dark:text-teal-300 border border-[#0E7C86]/25 text-[11px] font-bold font-mono">
                      {group.progs.length} {group.progs.length === 1 ? 'program' : 'programs'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <MapPin className="w-3.5 h-3.5 text-[#0E7C86]" />
                      {fieldHeaderVenue}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-slate-600 dark:text-slate-300">
                      <Clock className="w-3.5 h-3.5 text-[#0E7C86]" />
                      {fieldHeaderTime}
                    </span>
                  </div>

                  {/* Team Filter Buttons: All / Team A / Team B / Team C (wrap cleanly on mobile <900px) */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedTeamFilter('all')}
                      className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                        selectedTeamFilter === 'all'
                          ? 'bg-[#0E7C86] text-white border-[#0E7C86] shadow-2xs'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0E7C86]/50'
                      }`}
                      title="Show all programs"
                    >
                      <span>All</span>
                    </button>
                    {teams.map((tm, tIdx) => {
                      const theme = getTeamTheme(tm, tIdx);
                      const isActive = selectedTeamFilter === tm.id;
                      return (
                        <button
                          key={tm.id}
                          type="button"
                          onClick={() => setSelectedTeamFilter(isActive ? 'all' : tm.id)}
                          className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                            isActive ? `${theme.onBg} shadow-2xs` : theme.quickBtn
                          }`}
                          title={`Show only programs assigned to ${tm.name}`}
                        >
                          <span>{tm.name || `Team ${theme.short}`}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Desktop Table Headers (hidden on mobile < 900px) */}
                <div className="hidden min-[900px]:grid min-[900px]:grid-cols-[44px_minmax(190px,2fr)_minmax(130px,1.2fr)_repeat(3,minmax(108px,1fr))_70px_118px] items-center gap-2 px-4 py-2 bg-slate-100/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold text-slate-500">
                  <div className="text-center">Sel</div>
                  <div>Program</div>
                  <div>Judge</div>
                  {teams.slice(0, 3).map((tm) => (
                    <div key={tm.id} className="text-center truncate">
                      {tm.name}
                    </div>
                  ))}
                  <div className="text-center">Total</div>
                  <div className="text-center">Topic / Edit</div>
                </div>

                {/* Program Rows / Cards */}
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {group.progs.map((prog) => {
                    const isChecked = selectedProgramIds.includes(prog.id);
                    const isRowDirty = Boolean(pendingAllocations[prog.id]);
                    const effectiveAllocMap = getEffectiveAllocMap(prog);
                    const assignedTeams = getAssignedTeamsForProgram(prog);
                    const hasNoTeam = assignedTeams.length === 0;
                    const judgeIds = getEffectiveAssignedJudgeIds(prog);
                    const judgeNames = judgeIds
                      .map((jId) => judges.find((j) => j.id === jId)?.name || jId)
                      .filter(Boolean);
                    const progEntries = entries.filter((e) => e.programId === prog.id);
                    const totalParticipantsAllowed = assignedTeams.reduce(
                      (sum, tm) => sum + Math.max(1, Number(effectiveAllocMap?.[tm.id]?.allowedCount) || prog.defaultAllowedPerTeam || 1),
                      0
                    );

                    const renderTeamPillControl = (tm, tIdx, isMobile = false) => {
                      const theme = getTeamTheme(tm, tIdx);
                      const alloc = effectiveAllocMap?.[tm.id];
                      const isOn = alloc?.assigned === true;
                      const count = Math.max(1, Number(alloc?.allowedCount) || prog.defaultAllowedPerTeam || 1);

                      if (!isOn) {
                        return (
                          <button
                            key={tm.id}
                            type="button"
                            onClick={() => handleToggleTeamPill(prog, tm)}
                            className={`min-h-[36px] w-full px-2 py-1 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 text-slate-400 hover:border-[#0E7C86]/60 hover:text-slate-600 dark:hover:text-slate-200 text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition`}
                            title={`Switch ${tm.name} ON`}
                          >
                            <span>{isMobile ? tm.name : theme.short}</span>
                            <span className="text-[10px] opacity-75">Off</span>
                          </button>
                        );
                      }

                      return (
                        <div
                          key={tm.id}
                          className={`min-h-[36px] w-full px-1.5 py-0.5 rounded-xl border flex items-center justify-between gap-1 text-[11px] font-bold shadow-2xs ${theme.onBg}`}
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleTeamPill(prog, tm)}
                            className="min-h-[30px] px-1 text-left truncate cursor-pointer hover:opacity-85"
                            title={`Click to switch ${tm.name} OFF`}
                          >
                            {theme.short}
                          </button>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => handleStepTeamCount(e, prog, tm, -1)}
                              disabled={count <= 1}
                              className={`w-6 h-7 rounded-lg inline-flex items-center justify-center cursor-pointer disabled:opacity-40 transition ${theme.stepperBg}`}
                              title="Decrease count"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="min-w-[16px] text-center font-mono text-[11px] tabular-nums">{count}</span>
                            <button
                              type="button"
                              onClick={(e) => handleStepTeamCount(e, prog, tm, 1)}
                              className={`w-6 h-7 rounded-lg inline-flex items-center justify-center cursor-pointer transition ${theme.stepperBg}`}
                              title="Increase count"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    };

                    const renderJudgeChip = () => (
                      <button
                        type="button"
                        onClick={() => handleOpenEditDrawer(prog)}
                        className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1.5 max-w-full cursor-pointer transition ${
                          judgeNames.length === 0
                            ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 text-amber-700 dark:text-amber-300 hover:bg-amber-100'
                            : 'bg-purple-50 dark:bg-purple-950/40 border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 hover:bg-purple-100'
                        }`}
                        title="Assign or edit judges in drawer"
                      >
                        <Gavel className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {judgeNames.length === 0 ? '+ Judge' : judgeNames.join(', ')}
                        </span>
                      </button>
                    );

                    return (
                      <div
                        key={prog.id}
                        className={`transition ${
                          isRowDirty
                            ? 'border-l-4 border-l-[#0E7C86] bg-amber-50/35 dark:bg-amber-950/15'
                            : hasNoTeam
                              ? 'border-l-4 border-l-amber-500'
                              : 'border-l-4 border-l-transparent'
                        } ${isChecked ? 'bg-teal-50/40 dark:bg-teal-950/20' : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'}`}
                      >
                        {/* DESKTOP ROW (>= 900px) */}
                        <div className="hidden min-[900px]:grid min-[900px]:grid-cols-[44px_minmax(190px,2fr)_minmax(130px,1.2fr)_repeat(3,minmax(108px,1fr))_70px_118px] items-center gap-2 px-4 py-2.5">
                          {/* Checkbox */}
                          <div className="flex items-center justify-center">
                            <label className="min-w-[36px] min-h-[36px] flex items-center justify-center cursor-pointer">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleSelectProgramRow(prog.id)}
                                className="w-4 h-4 rounded text-[#0E7C86] focus:ring-[#0E7C86] cursor-pointer"
                              />
                            </label>
                          </div>

                          {/* Program Name + Type Tag */}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() => handleOpenEditDrawer(prog)}
                                className="text-left font-bold text-xs sm:text-[13px] text-[#0F2A4A] dark:text-white hover:text-[#0E7C86] dark:hover:text-teal-300 transition cursor-pointer truncate"
                              >
                                {prog.name}
                                {isRowDirty && (
                                  <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[9px] font-bold uppercase align-middle">
                                    Unsaved
                                  </span>
                                )}
                              </button>
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-[10px] lowercase shrink-0">
                                {prog.type || 'individual'}
                              </span>
                              {(prog.enableDriveUpload || prog.allowDriveUpload) && (
                                <span
                                  onClick={() => setPreviewSubmissionsProg(prog)}
                                  className="px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950/40 text-[#0E7C86] dark:text-teal-300 text-[10px] font-bold cursor-pointer inline-flex items-center gap-0.5"
                                  title="Drive upload enabled — click to view submissions"
                                >
                                  <UploadCloud className="w-2.5 h-2.5" />
                                  <span>Drive</span>
                                </span>
                              )}
                              {prog.topic && (
                                <button
                                  type="button"
                                  onClick={() => setTopicPreviewModal({ name: prog.name, topic: prog.topic })}
                                  dir="auto"
                                  className="px-2 py-0.5 rounded bg-teal-50 dark:bg-teal-950/30 text-[#0E7C86] dark:text-teal-300 text-[10px] font-semibold whitespace-normal break-words text-start hover:underline cursor-pointer"
                                  title="Click to view full topic"
                                >
                                  Topic: {prog.topic}
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Judge Chip */}
                          <div className="min-w-0 flex items-center">{renderJudgeChip()}</div>

                          {/* Team A / B / C Pills */}
                          {teams.slice(0, 3).map((tm, tIdx) => (
                            <div key={tm.id}>{renderTeamPillControl(tm, tIdx, false)}</div>
                          ))}

                          {/* Total Participants */}
                          <div className="text-center">
                            <button
                              type="button"
                              onClick={() => handleOpenParticipantModal(prog, assignedTeams[0]?.id || teams[0]?.id)}
                              className="min-h-[36px] px-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex flex-col items-center justify-center cursor-pointer"
                              title="View / enrol participants"
                            >
                              <span className="text-xs font-extrabold font-mono text-[#0F2A4A] dark:text-white tabular-nums">
                                {totalParticipantsAllowed}
                              </span>
                              {progEntries.length > 0 && (
                                <span className="text-[9px] font-bold text-[#0E7C86] tabular-nums">
                                  {progEntries.length} reg
                                </span>
                              )}
                            </button>
                          </div>

                          {/* Topic + Edit Buttons */}
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenTopicsModal(prog)}
                              className={`min-h-[36px] px-2.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                                prog.topic || progEntries.some((en) => Boolean(en.topic))
                                  ? 'border-[#0E7C86]/40 bg-teal-50 dark:bg-teal-950/40 text-[#0E7C86] dark:text-teal-300 hover:bg-teal-100'
                                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                              }`}
                              title="Add or edit program & participant topics"
                            >
                              <TagIcon className="w-3.5 h-3.5 shrink-0" />
                              <span>Topic</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEditDrawer(prog)}
                              className="min-w-[36px] min-h-[36px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 inline-flex items-center justify-center cursor-pointer"
                              title="Open Edit Drawer"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* MOBILE CARD (< 900px) */}
                        <div className="min-[900px]:hidden p-3 space-y-2.5">
                          {/* Row 1: Checkbox + Program Name with Type Tag + Topic & Edit buttons */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <label className="min-w-[36px] min-h-[36px] flex items-center justify-center cursor-pointer shrink-0 -ml-1">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleSelectProgramRow(prog.id)}
                                  className="w-4 h-4 rounded text-[#0E7C86] focus:ring-[#0E7C86] cursor-pointer"
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => handleOpenEditDrawer(prog)}
                                className="min-w-0 flex-1 text-left flex items-center gap-1.5 flex-wrap cursor-pointer"
                              >
                                <span className="font-bold text-xs text-[#0F2A4A] dark:text-white truncate">
                                  {prog.name}
                                  {isRowDirty && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[9px] font-bold uppercase shrink-0">
                                      Unsaved
                                    </span>
                                  )}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-[10px] lowercase shrink-0">
                                  {prog.type || 'individual'}
                                </span>
                              </button>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleOpenTopicsModal(prog)}
                                className={`min-h-[36px] px-2.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                                  prog.topic || progEntries.some((en) => Boolean(en.topic))
                                    ? 'border-[#0E7C86]/40 bg-teal-50 dark:bg-teal-950/40 text-[#0E7C86] dark:text-teal-300'
                                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                }`}
                                title="Add or edit topic"
                              >
                                <TagIcon className="w-3.5 h-3.5 shrink-0" />
                                <span>Topic</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEditDrawer(prog)}
                                className="min-w-[36px] min-h-[36px] rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 inline-flex items-center justify-center shrink-0 cursor-pointer"
                                title="Edit program"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {/* Row 2: Judge chip on left + Total N on right */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0 flex items-center gap-1.5">
                              {renderJudgeChip()}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleOpenParticipantModal(prog, assignedTeams[0]?.id || teams[0]?.id)}
                              className="min-h-[36px] px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-[#0F2A4A] dark:text-white text-xs font-bold font-mono inline-flex items-center gap-1 shrink-0 cursor-pointer"
                            >
                              <span>Total {totalParticipantsAllowed}</span>
                              {progEntries.length > 0 && (
                                <span className="text-[10px] text-[#0E7C86]">({progEntries.length})</span>
                              )}
                            </button>
                          </div>

                          {/* Row 3: Team A, B, C pills side by side */}
                          <div className="grid grid-cols-3 gap-1.5">
                            {teams.slice(0, 3).map((tm, tIdx) => renderTeamPillControl(tm, tIdx, true))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 6. Sticky Bottom Action Bars (Explicit Save + Bulk Selection, above mobile bottom bar) */}
      {(pendingChangeCount > 0 || selectedProgramIds.length > 0) && (
        <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+76px)] min-[900px]:bottom-5 left-1/2 -translate-x-1/2 z-[55] w-[calc(100%-24px)] max-w-3xl flex flex-col gap-2">
          {pendingChangeCount > 0 && (
            <div className="p-2.5 sm:p-3 rounded-2xl bg-[#0F2A4A] text-white shadow-xl border border-[#0E7C86]/50 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
                <span className="text-xs font-bold">
                  {pendingChangeCount} unsaved program change{pendingChangeCount === 1 ? '' : 's'}
                </span>
              </div>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={handleDiscardPendingAllocations}
                  disabled={isSavingAllocations}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Discard</span>
                </button>
                <button
                  type="button"
                  onClick={handleSavePendingAllocations}
                  disabled={isSavingAllocations}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#0E7C86] hover:bg-[#14919D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-sm transition"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSavingAllocations ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>
            </div>
          )}

          {selectedProgramIds.length > 0 && (
            <div className="p-2.5 sm:p-3 rounded-2xl bg-[#0F2A4A] text-white shadow-xl border border-white/15 flex flex-wrap items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-xl bg-white/15 text-xs font-bold font-mono">
                {selectedProgramIds.length} selected
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {teams.slice(0, 3).map((tm, idx) => {
                  const theme = getTeamTheme(tm, idx);
                  return (
                    <button
                      key={tm.id}
                      type="button"
                      onClick={() => handleBulkAssignSelectedToTeam(tm)}
                      className="min-h-[36px] px-2.5 py-1 rounded-xl bg-[#0E7C86] hover:bg-[#14919D] text-white text-xs font-bold cursor-pointer transition"
                    >
                      Assign to Team {theme.short}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setBulkJudgeIds([]);
                    setIsBulkJudgeModalOpen(true);
                  }}
                  className="min-h-[36px] px-2.5 py-1 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition"
                >
                  <Gavel className="w-3.5 h-3.5" />
                  <span>Set judge</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedProgramIds([])}
                  className="min-h-[36px] px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-semibold cursor-pointer transition"
                >
                  Clear
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 7. Right-Side Edit Drawer (z-[80] so mobile bottom tab bar never covers Save button) */}
      {editingProgram && (
        <div className="fixed inset-0 z-[80] flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px]"
            onClick={() => setEditingProgram(null)}
          />
          <div className="relative z-10 w-full min-[900px]:max-w-lg h-full bg-white dark:bg-[#0F1B2B] shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col">
            {/* Drawer Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-[#0E7C86]">
                  Edit summit program
                </span>
                <h3 className="text-base font-bold text-[#0F2A4A] dark:text-white truncate">
                  {editingProgram.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingProgram(null)}
                className="min-w-[36px] min-h-[36px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drawer Scrollable Body */}
            <form id="edit-program-drawer-form" noValidate onSubmit={handleSaveEditDrawer} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Program Name</label>
                <input
                  type="text"
                  required
                  value={editProgForm.name}
                  onChange={(e) => setEditProgForm((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Field</label>
                  <select
                    value={editProgForm.fieldId}
                    onChange={(e) => setEditProgForm((prev) => ({ ...prev, fieldId: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                  >
                    {fields.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Type</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {['individual', 'group'].map((tp) => (
                      <button
                        key={tp}
                        type="button"
                        onClick={() => setEditProgForm((prev) => ({ ...prev, type: tp }))}
                        className={`min-h-[38px] rounded-xl border font-bold cursor-pointer transition ${
                          editProgForm.type === tp
                            ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                            : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {toSentenceCase(tp)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block font-semibold text-slate-700 dark:text-slate-300">Venue (This Summit)</label>
                    {(() => {
                      const fieldLocHint = resolveFieldLocationFromSummit(
                        { ...editingProgram, fieldId: editProgForm.fieldId },
                        activeSummit,
                        fields
                      );
                      if (!fieldLocHint || editProgForm.stage === fieldLocHint) return null;
                      return (
                        <button
                          type="button"
                          onClick={() => setEditProgForm((prev) => ({ ...prev, stage: fieldLocHint }))}
                          className="text-[10px] font-bold text-[#0E7C86] hover:underline cursor-pointer"
                        >
                          Use Field ({fieldLocHint})
                        </button>
                      );
                    })()}
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={editProgForm.stage}
                      onChange={(e) => setEditProgForm((prev) => ({ ...prev, stage: e.target.value }))}
                      placeholder="e.g., Class 3, Hall..."
                      className="w-full p-2.5 pl-8 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                    />
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-2.5 top-3" />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block font-semibold text-slate-700 dark:text-slate-300">Time (This Summit)</label>
                    {activeSummitDefaultTime && editProgForm.time !== activeSummitDefaultTime && (
                      <button
                        type="button"
                        onClick={() => setEditProgForm((prev) => ({ ...prev, time: activeSummitDefaultTime }))}
                        className="text-[10px] font-bold text-[#0E7C86] hover:underline cursor-pointer"
                      >
                        Use Summit ({activeSummitDefaultTime})
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      value={editProgForm.time}
                      onChange={(e) => setEditProgForm((prev) => ({ ...prev, time: e.target.value }))}
                      placeholder={activeSummitDefaultTime || '10:00 AM'}
                      className="w-full p-2.5 pl-8 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                    />
                    <Clock className="w-4 h-4 text-slate-400 absolute left-2.5 top-3" />
                  </div>
                </div>
              </div>

              {/* Judges Multi-Select Chips with Search */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    Judges (click chips to add or remove)
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">{availableJudges.length} available</span>
                </div>
                {availableJudges.length > 0 && (
                  <input
                    type="text"
                    value={judgeDrawerSearch}
                    onChange={(e) => setJudgeDrawerSearch(e.target.value)}
                    placeholder="Search judges (including directory staff)..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                )}
                {availableJudges.length === 0 ? (
                  <p className="text-slate-400 italic text-[11px]">No judges configured in Judges &amp; Blind Mode yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-0.5">
                    {availableJudges
                      .filter((j) => {
                        const q = judgeDrawerSearch.trim().toLowerCase();
                        if (!q) return true;
                        return String(j.name || '').toLowerCase().includes(q) || String(j.username || '').toLowerCase().includes(q);
                      })
                      .map((j) => {
                        const active = (editProgForm.assignedJudges || []).includes(j.id);
                        return (
                          <button
                            key={j.id}
                            type="button"
                            onClick={() => toggleJudgeSelection(j.id)}
                            className={`min-h-[36px] px-3 py-1 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                              active
                                ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                                : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0E7C86]/40'
                            }`}
                          >
                            {active && <Check className="w-3.5 h-3.5" />}
                            <span>{j.name}</span>
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>

              {/* Topics */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">Topics</label>
                  <button
                    type="button"
                    onClick={() => handleOpenTopicsModal(editingProgram)}
                    className="text-[11px] font-bold text-[#0E7C86] hover:underline cursor-pointer"
                  >
                    Participant-specific topics &rarr;
                  </button>
                </div>
                <input
                  type="text"
                  value={editProgForm.topic || ''}
                  onChange={(e) => setEditProgForm((prev) => ({ ...prev, topic: e.target.value }))}
                  placeholder="Common program topic (optional)"
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>

              {/* Quick Access: Enrol Students & Submissions */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const targetProg = editingProgram;
                    handleOpenParticipantModal(targetProg, teams[0]?.id);
                  }}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-[#0F2A4A] dark:text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-[#0E7C86]" />
                  <span>Enrol / View Students ({entries.filter((en) => en.programId === editingProgram.id).length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewSubmissionsProg(editingProgram)}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-[#0F2A4A] dark:text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-[#0E7C86]" />
                  <span>Drive Submissions</span>
                </button>
              </div>

              {/* Enable Drive Upload Toggle */}
              <div className="p-3.5 rounded-2xl bg-teal-50/50 dark:bg-teal-950/20 border border-[#0E7C86]/25 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <UploadCloud className="w-4 h-4 text-[#0E7C86] shrink-0" />
                    <div>
                      <div className="font-bold text-[#0F2A4A] dark:text-white">Enable Drive upload</div>
                      <div className="text-[10px] text-slate-500">Allow students to submit Video / PDF / Photo via Drive</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(editProgForm.enableDriveUpload)}
                    onClick={() => setEditProgForm((prev) => ({ ...prev, enableDriveUpload: !prev.enableDriveUpload }))}
                    className={`w-11 h-6 rounded-full p-0.5 transition cursor-pointer shrink-0 ${
                      editProgForm.enableDriveUpload ? 'bg-[#0E7C86]' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                        editProgForm.enableDriveUpload ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {editProgForm.enableDriveUpload && (
                  <div className="space-y-2 pt-1">
                    <input
                      type="url"
                      value={editProgForm.driveFolderUrl}
                      onChange={(e) => setEditProgForm((prev) => ({ ...prev, driveFolderUrl: e.target.value }))}
                      placeholder="Google Drive Folder URL"
                      className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono"
                    />
                  </div>
                )}
              </div>
            </form>

            {/* Drawer Sticky Footer */}
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1B2B] flex items-center justify-between gap-2 shrink-0 pb-[calc(env(safe-area-inset-bottom)+14px)]">
              <button
                type="button"
                onClick={() => setCancellingProgram(editingProgram)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove from summit</span>
              </button>
              <button
                type="submit"
                form="edit-program-drawer-form"
                disabled={isSavingDrawer}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white font-bold text-xs shadow-xs cursor-pointer disabled:opacity-60"
              >
                {isSavingDrawer ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: BULK SET JUDGE */}
      {isBulkJudgeModalOpen && (
        <Modal
          isOpen={isBulkJudgeModalOpen}
          onClose={() => setIsBulkJudgeModalOpen(false)}
          title={`Set Judge for ${selectedProgramIds.length} Selected Program(s)`}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleSaveBulkJudges} className="space-y-4 text-xs">
            <p className="text-slate-500">
              Select evaluator judge(s) to assign across all {selectedProgramIds.length} checked programs:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {judges.map((j) => {
                const active = bulkJudgeIds.includes(j.id);
                return (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() =>
                      setBulkJudgeIds((prev) =>
                        prev.includes(j.id) ? prev.filter((id) => id !== j.id) : [...prev, j.id]
                      )
                    }
                    className={`min-h-[36px] px-3 py-1 rounded-xl border font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                      active
                        ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                    <span>{j.name}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsBulkJudgeModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0E7C86] text-white font-bold cursor-pointer"
              >
                Apply Judges
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL: ADD CUSTOM PROGRAM (ONE-OFF NOT IN LIBRARY) */}
      <Modal
        isOpen={isCustomEventModalOpen}
        onClose={() => setIsCustomEventModalOpen(false)}
        title="Add Custom Program to Summit"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleAddCustomProgramSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Program Name *</label>
            <input
              type="text"
              required
              value={newCustomProg.name}
              onChange={(e) => setNewCustomProg((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="e.g. Extempore Debate, Special Workshop..."
              className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Field</label>
              <select
                value={newCustomProg.fieldId}
                onChange={(e) => setNewCustomProg((prev) => ({ ...prev, fieldId: e.target.value }))}
                className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold text-xs"
              >
                {fields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Type</label>
              <select
                value={newCustomProg.type}
                onChange={(e) => setNewCustomProg((prev) => ({ ...prev, type: e.target.value }))}
                className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold text-xs"
              >
                <option value="individual">Individual</option>
                <option value="group">Group</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Division</label>
              <select
                value={newCustomProg.sectionId}
                onChange={(e) => setNewCustomProg((prev) => ({ ...prev, sectionId: e.target.value }))}
                className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold text-xs"
              >
                <option value="thamheediyya">Thamheediyya</option>
                <option value="aliya">Aliya</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Default Slots / Team</label>
              <input
                type="number"
                min="1"
                max="20"
                value={newCustomProg.defaultAllowedPerTeam}
                onChange={(e) => setNewCustomProg((prev) => ({ ...prev, defaultAllowedPerTeam: Number(e.target.value) || 1 }))}
                className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Venue (Optional)</label>
              <input
                type="text"
                value={newCustomProg.stage}
                onChange={(e) => setNewCustomProg((prev) => ({ ...prev, stage: e.target.value }))}
                placeholder={resolveFieldLocationFromSummit(newCustomProg, activeSummit, fields) || activeSummit?.venue || 'Default Field Venue'}
                className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold text-xs"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Time (Optional)</label>
              <input
                type="text"
                value={newCustomProg.time}
                onChange={(e) => setNewCustomProg((prev) => ({ ...prev, time: e.target.value }))}
                placeholder={activeSummitDefaultTime || '10:00 AM'}
                className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsCustomEventModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 font-semibold text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white font-bold text-xs cursor-pointer"
            >
              Add to Summit
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: COPY SUMMIT SETUP */}
      {isCopyModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => setIsCopyModalOpen(false)}
          title={`Copy Program Setup to ${activeSummit.name}`}
          maxWidth="max-w-md"
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-600 dark:text-slate-400">
              Select an existing summit to clone all its configured program setup, slot limits, and team allocations into <strong>{activeSummit.name}</strong>.
            </p>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Source Summit to Copy From:</label>
              <select
                value={sourceSummitId}
                onChange={(e) => setSourceSummitId(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
              >
                {summits.filter((s) => s.id !== activeSummit.id).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.month})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setIsCopyModalOpen(false)} className="px-4 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl font-medium">
                Cancel
              </button>
              <button type="button" onClick={handleExecuteCopy} className="px-4 py-2 bg-[#0F2A4A] text-white rounded-xl font-semibold">
                Clone Setup
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL: STUDENT ENROLMENT / NOMINATION MANAGER */}
      {managingProgram && (
        <Modal
          isOpen={true}
          onClose={() => setManagingProgram(null)}
          title={`Enrol Participants: ${managingProgram.name}`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-5 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-bold text-slate-900 dark:text-white text-sm block">{managingProgram.name}</span>
                <span className="text-[11px] text-slate-400">
                  Section: <strong className="text-[#0E7C86]">{managingProgram.sectionId === 'aliya' ? 'Aliya' : 'Thamheediyya'}</strong> • Type: {managingProgram.type}
                </span>
                {renderAssignedByTeamBadges(managingProgram)}
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-500">Managing House:</span>
                <select
                  value={managingTeamId}
                  onChange={(e) => {
                    setManagingTeamId(e.target.value);
                    setAssignError('');
                  }}
                  className="p-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {assignError && (
              <div className="p-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-2 font-medium">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{assignError}</span>
              </div>
            )}

            <div className="space-y-2">
              <h5 className="font-bold text-slate-900 dark:text-white flex items-center justify-between">
                <span>Current Enrolled Participants for {teams.find((t) => t.id === managingTeamId)?.name}</span>
                <span className="font-mono text-slate-400">
                  Slots: {entries.filter((e) => e.programId === managingProgram.id && e.teamId === managingTeamId).length} /{' '}
                  {managingProgram.teamAllocations?.[managingTeamId]?.allowedCount ?? (managingProgram.defaultAllowedPerTeam || 1)}
                </span>
              </h5>

              <div className="max-h-44 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl divide-y">
                {entries.filter((e) => e.programId === managingProgram.id && e.teamId === managingTeamId).length === 0 ? (
                  <div className="p-4 text-center text-slate-400">No participants enrolled for this team yet.</div>
                ) : (
                  entries
                    .filter((e) => e.programId === managingProgram.id && e.teamId === managingTeamId)
                    .map((entry) => {
                      const st = students.find((s) => s.id === entry.studentId);
                      const memberStudents =
                        Array.isArray(entry.memberIds) && entry.memberIds.length > 0
                          ? entry.memberIds.map((id) => students.find((s) => s.id === id)).filter(Boolean)
                          : st
                            ? [st]
                            : [];
                      const hasPlaceholderGroup = !entry.groupName || /^team\s+/i.test(entry.groupName.trim()) || /ensemble/i.test(entry.groupName);
                      const displayTitle =
                        memberStudents.length > 0
                          ? memberStudents.map((m) => m.name).join(', ')
                          : !hasPlaceholderGroup
                            ? entry.groupName
                            : 'Participant';
                      const displaySub =
                        memberStudents.length > 0
                          ? memberStudents.map((m) => `${m.name}${m.cicNo ? ` (${m.cicNo})` : ''}`).join(' • ')
                          : st?.cicNo || '';
                      const entrySub =
                        entry.driveSubmission &&
                        (!entry.driveSubmission.programId || entry.driveSubmission.programId === managingProgram.id)
                          ? entry.driveSubmission
                          : null;

                      return (
                        <div key={entry.id} className="p-2.5 space-y-2 hover:bg-slate-50 dark:hover:bg-slate-800">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="font-bold text-slate-900 dark:text-white truncate">{displayTitle}</div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {entry.memberIds ? `${memberStudents.length} members • ${displaySub}` : st?.cicNo}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTopicEntryId(entry.id);
                                  setEditingTopicValue(entry.topic || '');
                                }}
                                className="px-2 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-[#0E7C86] dark:text-teal-300 text-[10px] font-bold"
                              >
                                {entry.topic ? 'Edit Topic' : '+ Topic'}
                              </button>
                              <button
                                type="button"
                                onClick={() => removeStudentEntry(entry.id, currentUser?.username)}
                                className="px-2 py-1 rounded-lg text-rose-600 hover:bg-rose-50 text-[11px] font-semibold"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                          {editingTopicEntryId === entry.id && (
                            <div className="flex items-center gap-1.5 pt-1">
                              <input
                                type="text"
                                value={editingTopicValue}
                                onChange={(e) => setEditingTopicValue(e.target.value)}
                                placeholder="Enter assigned topic..."
                                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  if (typeof updateEntryTopic === 'function') {
                                    await updateEntryTopic(entry.id, editingTopicValue, currentUser?.username || 'fine_arts');
                                  }
                                  setEditingTopicEntryId(null);
                                  setEditingTopicValue('');
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-[#0E7C86] text-white text-[11px] font-bold"
                              >
                                Save
                              </button>
                            </div>
                          )}
                          {entrySub && <DriveMediaPreview submission={entrySub} compact />}
                        </div>
                      );
                    })
                )}
              </div>
            </div>

            <form onSubmit={handleAddParticipantSubmit} className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <h5 className="font-bold text-slate-900 dark:text-white">Enrol / Nominate New Participant</h5>
              {(() => {
                const alreadyNominatedIds = new Set();
                entries
                  .filter((e) => e.programId === managingProgram.id)
                  .forEach((e) => {
                    if (e.studentId) alreadyNominatedIds.add(e.studentId);
                    if (Array.isArray(e.memberIds)) e.memberIds.forEach((mid) => alreadyNominatedIds.add(mid));
                  });
                const divisionStudents = students.filter(
                  (s) => s.teamId === managingTeamId && doesStudentMatchProgramSection(s, managingProgram.sectionId, classesMap)
                );
                const unnominated = divisionStudents.filter((s) => !alreadyNominatedIds.has(s.id));
                const alreadyCount = divisionStudents.length - unnominated.length;

                const summitProgIds = new Set(currentSummitPrograms.map((p) => p.id));
                const summitAssignedIds = new Set();
                entries.forEach((en) => {
                  if (!summitProgIds.has(en.programId)) return;
                  if (en.studentId) summitAssignedIds.add(en.studentId);
                  if (Array.isArray(en.members)) en.members.forEach((m) => summitAssignedIds.add(m));
                  if (Array.isArray(en.memberIds)) en.memberIds.forEach((m) => summitAssignedIds.add(m));
                });
                const alreadyInSummitCount = unnominated.filter((s) => summitAssignedIds.has(s.id)).length;
                const availableStudents = showAlreadyAssignedStudents
                  ? unnominated
                  : unnominated.filter((s) => !summitAssignedIds.has(s.id));

                if (managingProgram.type === 'group') {
                  return (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={groupNameInput}
                        onChange={(e) => setGroupNameInput(e.target.value)}
                        placeholder="Group ensemble name (optional)"
                        className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
                      />
                      {alreadyInSummitCount > 0 && (
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={showAlreadyAssignedStudents}
                            onChange={(e) => setShowAlreadyAssignedStudents(e.target.checked)}
                            className="rounded text-[#0E7C86] focus:ring-[#0E7C86]"
                          />
                          <span>Show students already in another program ({alreadyInSummitCount})</span>
                        </label>
                      )}
                      <NomineePickerList
                        candidates={availableStudents}
                        alreadyNominatedCount={alreadyCount}
                        selectedIds={selectedGroupMemberIds}
                        onToggleId={(id) =>
                          setSelectedGroupMemberIds((prev) =>
                            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                          )
                        }
                        searchQuery={participantSearch}
                        onSearchChange={setParticipantSearch}
                        classesMap={classesMap}
                        fieldsMap={fieldsMap}
                        programFieldId={managingProgram.fieldId || ''}
                        programFieldName={fieldsMap[managingProgram.fieldId]?.name || ''}
                      />
                    </div>
                  );
                }

                return (
                  <div className="space-y-2">
                    {alreadyInSummitCount > 0 && (
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showAlreadyAssignedStudents}
                          onChange={(e) => setShowAlreadyAssignedStudents(e.target.checked)}
                          className="rounded text-[#0E7C86] focus:ring-[#0E7C86]"
                        />
                        <span>Show students already in another program ({alreadyInSummitCount})</span>
                      </label>
                    )}
                    <NomineePickerList
                      candidates={availableStudents}
                      alreadyNominatedCount={alreadyCount}
                      selectedIds={selectedStudentIds}
                      onToggleId={(id) =>
                        setSelectedStudentIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
                      }
                      searchQuery={participantSearch}
                      onSearchChange={setParticipantSearch}
                      classesMap={classesMap}
                      fieldsMap={fieldsMap}
                      programFieldId={managingProgram.fieldId || ''}
                      programFieldName={fieldsMap[managingProgram.fieldId]?.name || ''}
                    />
                  </div>
                );
              })()}

              <input
                type="text"
                value={participantTopicInput}
                onChange={(e) => setParticipantTopicInput(e.target.value)}
                placeholder="Assigned Topic / Title (Optional)"
                className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
              <button type="submit" className="w-full py-2.5 bg-[#0F2A4A] hover:bg-[#1E3A5F] text-white font-semibold rounded-xl">
                Confirm Participant Enrolment
              </button>
            </form>
          </div>
        </Modal>
      )}

      {/* MODAL: MANAGE TOPICS */}
      {topicsModalProg && (
        <Modal
          isOpen={Boolean(topicsModalProg)}
          onClose={() => setTopicsModalProg(null)}
          title={`Manage Topics: ${topicsModalProg.name}`}
          maxWidth="max-w-2xl"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await updateProgram(topicsModalProg.id, { topic: (programTopicDraft || '').trim() }, currentUser?.username || 'fine_arts');
              const progEntries = (entries || []).filter((en) => en.programId === topicsModalProg.id);
              for (const en of progEntries) {
                const nextVal = (entryTopicDrafts[en.id] ?? en.topic ?? '').trim();
                if (nextVal !== (en.topic || '').trim() && typeof updateEntryTopic === 'function') {
                  await updateEntryTopic(en.id, nextVal, currentUser?.username || 'fine_arts');
                }
              }
              setTopicsModalProg(null);
              notifyToast(`Saved topics for "${topicsModalProg.name}".`);
            }}
            className="space-y-4 text-xs"
          >
            <div>
              <label className="block font-bold mb-1">Common Program Topic</label>
              <input
                type="text"
                value={programTopicDraft}
                onChange={(e) => setProgramTopicDraft(e.target.value)}
                placeholder="Enter common topic for this program..."
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
              />
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
              {(entries || []).filter((en) => en.programId === topicsModalProg.id).length === 0 ? (
                <div className="p-4 text-center text-slate-400">No participants enrolled yet.</div>
              ) : (
                (entries || [])
                  .filter((en) => en.programId === topicsModalProg.id)
                  .map((en) => {
                    const st = students.find((s) => s.id === en.studentId);
                    const tm = teams.find((t) => t.id === en.teamId);
                    const label =
                      Array.isArray(en.memberIds) && en.memberIds.length > 0
                        ? en.memberIds.map((id) => students.find((s) => s.id === id)?.name).filter(Boolean).join(', ')
                        : st?.name || en.groupName || 'Participant';
                    return (
                      <div key={en.id} className="p-2.5 flex items-center gap-2">
                        <div className="w-44 shrink-0 truncate font-bold">
                          {label} {tm?.name ? <span className="text-[10px] text-[#0E7C86]">({tm.name})</span> : null}
                        </div>
                        <input
                          type="text"
                          value={entryTopicDrafts[en.id] ?? en.topic ?? ''}
                          onChange={(e) => setEntryTopicDrafts((prev) => ({ ...prev, [en.id]: e.target.value }))}
                          placeholder="Participant topic..."
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                      </div>
                    );
                  })
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setTopicsModalProg(null)} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#0E7C86] text-white font-bold">
                Save Topics
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL: PROGRAM SUBMISSIONS PREVIEW */}
      {previewSubmissionsProg && (
        <Modal
          isOpen={Boolean(previewSubmissionsProg)}
          onClose={() => setPreviewSubmissionsProg(null)}
          title={`${previewSubmissionsProg.name} — Student Submissions`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-3 text-xs max-h-[70vh] overflow-y-auto pr-1">
            {(() => {
              const subEntries = entries.filter(
                (e) =>
                  e.programId === previewSubmissionsProg.id &&
                  e.driveSubmission &&
                  (!e.driveSubmission.programId || e.driveSubmission.programId === previewSubmissionsProg.id)
              );
              if (subEntries.length === 0) {
                return (
                  <div className="p-6 text-center text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                    No student Drive submissions yet for this program.
                  </div>
                );
              }
              return subEntries.map((entry) => {
                const st = students.find((s) => s.id === entry.studentId);
                const teamObj = teams.find((t) => t.id === entry.teamId);
                const memberNames =
                  Array.isArray(entry.memberIds) && entry.memberIds.length > 0
                    ? entry.memberIds.map((id) => students.find((s) => s.id === id)?.name).filter(Boolean).join(', ')
                    : st?.name || entry.groupName || 'Participant';

                return (
                  <div key={entry.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold">{memberNames}</div>
                        <div className="text-[11px] text-slate-500">{teamObj?.name || ''}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateEntrySubmission(entry.id, null, currentUser?.username)}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                    <DriveMediaPreview submission={entry.driveSubmission} />
                  </div>
                );
              });
            })()}
          </div>
        </Modal>
      )}

      {/* CONFIRM REMOVE PROGRAM FROM SUMMIT (NEVER TOUCHES EVENTS LIBRARY) */}
      {cancellingProgram && (
        <ConfirmDialog
          isOpen={true}
          title="Remove Program from Summit?"
          message={`Remove "${cancellingProgram.name}" from ${activeSummit.name}? Student nominations for this program in this summit will be removed, while the Events Library keeps this program.`}
          confirmLabel="Remove from Summit"
          isDestructive={true}
          onConfirm={() => {
            const removedId = cancellingProgram.id;
            cancelProgram(removedId, currentUser?.username);
            if (editingProgram?.id === removedId) setEditingProgram(null);
            setSelectedProgramIds((prev) => prev.filter((id) => id !== removedId));
            setCancellingProgram(null);
            notifyToast(`Removed "${cancellingProgram.name}" from ${activeSummit.name}.`);
          }}
          onClose={() => setCancellingProgram(null)}
        />
      )}

      {/* MODAL: PRINT FINE ARTS PROGRAM LIST */}
      {isPrintModalOpen && (
        <Modal isOpen={isPrintModalOpen} onClose={() => setIsPrintModalOpen(false)} title="Print Fine Arts Program List">
          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Quick Filter Mode</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'all', label: 'All Programs' },
                  { id: 'team', label: 'By Team' },
                  { id: 'section', label: 'By Section' }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setPrintFilterMode(opt.id);
                      setPrintFilterValue('all');
                    }}
                    className={`py-2 px-3 rounded-xl font-bold border transition cursor-pointer ${
                      printFilterMode === opt.id
                        ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {printFilterMode === 'team' && (
              <div>
                <label className="block font-semibold mb-1">Select Team</label>
                <select
                  value={printFilterValue}
                  onChange={(e) => setPrintFilterValue(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                >
                  <option value="all">All Teams</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {printFilterMode === 'section' && (
              <div>
                <label className="block font-semibold mb-1">Select Section</label>
                <select
                  value={printFilterValue}
                  onChange={(e) => setPrintFilterValue(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                >
                  <option value="all">All Sections (Thamheediyya &amp; Aliya)</option>
                  <option value="thamheediyya">Thamheediyya</option>
                  <option value="aliya">Aliya</option>
                </select>
              </div>
            )}

            <div>
              <label className="block font-semibold mb-1">Field / Skill Filter (Optional)</label>
              <select
                value={printSkillFilter}
                onChange={(e) => setPrintSkillFilter(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
              >
                <option value="all">All Fields</option>
                {availablePrintSkills.map((sk) => (
                  <option key={sk.id} value={sk.id}>
                    {sk.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button type="button" onClick={() => setIsPrintModalOpen(false)} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  printFineArtsProgramList({
                    title: `MUSF Union • ${activeSummit?.name || 'Fine Arts Summit'} Program List`,
                    subtitle: `${activeSummit?.date || ''} • ${activeSummit?.venue || 'Campus'}`,
                    summit: activeSummit,
                    programs: currentSummitPrograms,
                    entries,
                    students,
                    teams,
                    classesMap: Object.keys(classesMap).length > 0 ? classesMap : Object.fromEntries((classes || []).map((c) => [c.id, c])),
                    sections,
                    summits,
                    fields,
                    filterMode: printFilterMode,
                    filterValue: printFilterValue,
                    skillFilter: printSkillFilter,
                    previewOnly: true
                  });
                  setIsPrintModalOpen(false);
                }}
                className="px-4 py-2 rounded-xl border border-[#0E7C86] text-[#0E7C86] dark:text-teal-300 font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-teal-50 dark:hover:bg-slate-800"
              >
                <FileText className="w-4 h-4" />
                <span>PDF Preview / Download</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  printFineArtsProgramList({
                    title: `MUSF Union • ${activeSummit?.name || 'Fine Arts Summit'} Program List`,
                    subtitle: `${activeSummit?.date || ''} • ${activeSummit?.venue || 'Campus'}`,
                    summit: activeSummit,
                    programs: currentSummitPrograms,
                    entries,
                    students,
                    teams,
                    classesMap: Object.keys(classesMap).length > 0 ? classesMap : Object.fromEntries((classes || []).map((c) => [c.id, c])),
                    sections,
                    summits,
                    fields,
                    filterMode: printFilterMode,
                    filterValue: printFilterValue,
                    skillFilter: printSkillFilter
                  });
                  setIsPrintModalOpen(false);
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

      {/* MODAL: QUICK + NEW SUMMIT */}
      {isNewSummitModalOpen && (
        <Modal isOpen={isNewSummitModalOpen} onClose={() => setIsNewSummitModalOpen(false)} title="Create New Summit">
          <form onSubmit={handleCreateQuickSummit} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Summit Name</label>
              <input
                type="text"
                required
                value={newSummitForm.name}
                onChange={(e) => setNewSummitForm({ ...newSummitForm, name: e.target.value })}
                placeholder="e.g., Summit 13"
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={newSummitForm.date}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    setNewSummitForm((prev) => ({
                      ...prev,
                      date: nextDate,
                      registrationDeadline: nextDate ? `${nextDate}T18:00` : prev.registrationDeadline
                    }));
                  }}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Venue (Optional)</label>
                <input
                  type="text"
                  value={newSummitForm.venue}
                  onChange={(e) => setNewSummitForm({ ...newSummitForm, venue: e.target.value })}
                  placeholder="Default venue (or set per field below)"
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold mb-1">
                  Event Time {newSummitForm.eventTime ? <span className="text-[#0E7C86]">({formatTimeTo12h(newSummitForm.eventTime)})</span> : null}
                </label>
                <input
                  type="time"
                  value={toTimeInputValue(newSummitForm.eventTime, '10:00')}
                  onChange={(e) => setNewSummitForm((prev) => ({ ...prev, eventTime: formatTimeTo12h(e.target.value) || '10:00 AM' }))}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Registration Deadline</label>
                <input
                  type="datetime-local"
                  required
                  value={toDateTimeLocalInput(newSummitForm.registrationDeadline, newSummitForm.date)}
                  onChange={(e) => setNewSummitForm((prev) => ({ ...prev, registrationDeadline: e.target.value }))}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                />
              </div>
            </div>
            {fields.length > 0 && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#0E7C86]" />
                  <span>Field-Wise Location / Venue (Optional)</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {fields.map((fld) => (
                    <div key={fld.id}>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5 truncate">{toSentenceCase(fld.name)}</label>
                      <input
                        type="text"
                        value={newSummitForm.fieldLocations?.[fld.id] || ''}
                        onChange={(e) =>
                          setNewSummitForm((prev) => ({
                            ...prev,
                            fieldLocations: { ...(prev.fieldLocations || {}), [fld.id]: e.target.value }
                          }))
                        }
                        placeholder={newSummitForm.venue || 'Field Venue'}
                        className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setIsNewSummitModalOpen(false)} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#0E7C86] text-white font-bold cursor-pointer">
                Create Summit
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Full Topic Preview Modal */}
      {topicPreviewModal && (
        <Modal
          isOpen={Boolean(topicPreviewModal)}
          onClose={() => setTopicPreviewModal(null)}
          title={topicPreviewModal.name || 'Program Topic'}
        >
          <div className="space-y-4">
            <div
              dir="auto"
              className="p-3.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 text-sm font-semibold text-[#0F2A4A] dark:text-teal-100 whitespace-normal break-words leading-relaxed"
            >
              {topicPreviewModal.topic}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setTopicPreviewModal(null)}
                className="px-4 py-2 rounded-xl bg-[#0E7C86] text-white text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
