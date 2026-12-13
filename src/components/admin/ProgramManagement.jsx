import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Modal } from '../common/Modal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { NomineePickerList } from '../common/NomineePickerList';
import { printFineArtsProgramList } from '../../utils/programListPrint';
import { doesStudentMatchProgramSection } from '../../utils/classSection';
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
  normalizeFieldLocationsMap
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
  XCircle,
  Users,
  UserPlus,
  Lock,
  Unlock,
  CheckCircle2,
  Clock,
  MapPin,
  Tag,
  Share2,
  Eye,
  EyeOff,
  Table,
  Layers,
  BookOpen,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Sliders,
  Check,
  UserCheck,
  Edit,
  Gavel,
  Search,
  Printer,
  Trash2,
  CheckSquare,
  Square,
  Filter,
  X,
  Sparkles,
  UploadCloud
} from 'lucide-react';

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
    addSummit,
    assignProgramToSummit,
    updateSummitProgramAllocation,
    bulkAssignSummitProgramToAllTeams,
    copyTeamAllocationsToOtherTeams,
    copySummitSetup,
    toggleSummitRegistrationLock,
    nominateStudentForProgram,
    removeStudentEntry,
    updateEntryTopic,
    updateProgram,
    updateEntrySubmission,
    duplicateProgram,
    cancelProgram,
    toggleProgramStatus
  } = useApp();
  const { currentUser } = useAuth();
  const { t, lang, tr } = useLanguage();

  // Active Summit Selector
  const [selectedSummitId, setSelectedSummitId] = useState(summits[0]?.id || 'summit1');
  const activeSummit = summits.find(s => s.id === selectedSummitId) || summits[0];
  const activeSummitDefaultTime = getSummitEventTime(activeSummit);
  const activeSummitLock = getSummitLockState(activeSummit);

  // Section Tab
  const [activeSection, setActiveSection] = useState('thamheediyya'); // 'thamheediyya' or 'aliya'

  // Aliya Sub-view: 'matrix' or 'cards'
  const [aliyaViewMode, setAliyaViewMode] = useState('matrix');

  // Copy Setup Modal State
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);
  const [sourceSummitId, setSourceSummitId] = useState(summits[1]?.id || summits[0]?.id);

  // Add Program View State
  const [isAddProgramOpen, setIsAddProgramOpen] = useState(false);
  const [addMode, setAddMode] = useState('library'); // 'library' or 'custom'
  const [progSearchText, setProgSearchText] = useState('');
  const [addVenue, setAddVenue] = useState('');
  const [addTime, setAddTime] = useState('');
  const [addAssignedJudges, setAddAssignedJudges] = useState([]);

  // Target Team Multi-Selection & Active Preview Team
  const [assignTargetTeamId, setAssignTargetTeamId] = useState(teams[0]?.id || 'team_a');
  const [selectedTargetTeamIds, setSelectedTargetTeamIds] = useState(() =>
    (teams || []).map((t) => t.id)
  );

  // Skill-based list filter & multi-selection
  const [selectedSkillFieldId, setSelectedSkillFieldId] = useState('all');
  const [assignSectionFilter, setAssignSectionFilter] = useState('all'); // 'all', 'thamheediyya', 'aliya'
  const [filterByStudentId, setFilterByStudentId] = useState('');
  const [studentFieldMatchOnly, setStudentFieldMatchOnly] = useState(true);
  const [selectedSkillProgIds, setSelectedSkillProgIds] = useState([]);
  const fieldsMap = useMemo(() => Object.fromEntries((fields || []).map((f) => [f?.id, f])), [fields]);
  const filterStudent = useMemo(
    () => (students || []).find((s) => s.id === filterByStudentId) || null,
    [students, filterByStudentId]
  );
  const filterStudentFieldLabel = useMemo(
    () => (filterStudent?.fieldId && fieldsMap[filterStudent.fieldId]?.name) || filterStudent?.field || '',
    [filterStudent, fieldsMap]
  );
  const [assignSlotCount, setAssignSlotCount] = useState(1);
  const [assignEnableDriveUpload, setAssignEnableDriveUpload] = useState(false);
  const [previewSubmissionsProg, setPreviewSubmissionsProg] = useState(null);
  const [assignedSideSearch, setAssignedSideSearch] = useState('');
  const [assignToast, setAssignToast] = useState('');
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

  // Edit Program Modal State
  const [editingProgram, setEditingProgram] = useState(null);
  const [editProgForm, setEditProgForm] = useState({
    name: '',
    fieldId: '',
    stage: '',
    time: '',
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
  const [managingTeamId, setManagingTeamId] = useState(teams[0]?.id || 't1');
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [participantSearch, setParticipantSearch] = useState('');
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState([]);
  const [groupNameInput, setGroupNameInput] = useState('');
  const [participantTopicInput, setParticipantTopicInput] = useState('');
  const [editingTopicEntryId, setEditingTopicEntryId] = useState(null);
  const [editingTopicValue, setEditingTopicValue] = useState('');
  const [assignError, setAssignError] = useState('');

  // Cancel Program Confirm
  const [cancellingProgram, setCancellingProgram] = useState(null);

  // Print Program List Modal State
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printFilterMode, setPrintFilterMode] = useState('all'); // 'all' | 'team' | 'section'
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
  };

  // Programs for current summit & section (legacy untagged programs default to first summit)
  const defaultSummitId = summits[0]?.id || 'summit1';
  const currentSummitPrograms = useMemo(() => {
    return programs.filter(p => (p.summitId || defaultSummitId) === selectedSummitId);
  }, [programs, selectedSummitId, defaultSummitId]);

  const availablePrintSkills = useMemo(() => {
    const fMap = Object.fromEntries((fields || []).map((f) => [f.id, f.name]));
    const map = new Map();
    currentSummitPrograms.forEach((p) => {
      const label = p.skill || p.category || fMap[p.fieldId] || p.fieldName || '';
      const val = p.skill || p.category || p.fieldId || '';
      if (val && label && !map.has(String(val))) {
        map.set(String(val), String(label));
      }
    });
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [currentSummitPrograms, fields]);

  const sectionPrograms = useMemo(() => {
    return currentSummitPrograms.filter(p => p.sectionId === activeSection || p.sectionId === 'both');
  }, [currentSummitPrograms, activeSection]);

  // Active selected target team (for side-panel inspection)
  const selectedTargetTeam = useMemo(() => {
    return teams.find(t => t.id === assignTargetTeamId) || teams[0];
  }, [teams, assignTargetTeamId]);

  const effectiveTargetTeamIds = useMemo(() => {
    const validIds = new Set((teams || []).map(t => t.id));
    const filtered = (selectedTargetTeamIds || []).filter(id => validIds.has(id));
    return filtered.length > 0 ? filtered : (selectedTargetTeam ? [selectedTargetTeam.id] : []);
  }, [selectedTargetTeamIds, teams, selectedTargetTeam]);

  const allTeamsSelected = teams.length > 0 && effectiveTargetTeamIds.length === teams.length;
  const targetSummaryLabel = allTeamsSelected
    ? 'All Teams'
    : effectiveTargetTeamIds.length === 1
      ? (teams.find(t => t.id === effectiveTargetTeamIds[0])?.name || 'Selected Team')
      : `${effectiveTargetTeamIds.length} Teams`;

  const toggleAllTargetTeams = () => {
    if (allTeamsSelected) {
      setSelectedTargetTeamIds(selectedTargetTeam ? [selectedTargetTeam.id] : []);
    } else {
      setSelectedTargetTeamIds(teams.map(t => t.id));
    }
  };

  const toggleTargetTeam = (teamId) => {
    setAssignTargetTeamId(teamId);
    setSelectedTargetTeamIds(prev => {
      const exists = prev.includes(teamId);
      if (exists) {
        const next = prev.filter(id => id !== teamId);
        return next.length > 0 ? next : [teamId];
      }
      return [...prev, teamId];
    });
  };

  // Total assigned count per team (for radio card live badges)
  const teamAssignedCounts = useMemo(() => {
    const counts = {};
    teams.forEach(t => {
      counts[t.id] = currentSummitPrograms.filter(p => p.teamAllocations?.[t.id]?.assigned === true).length;
    });
    return counts;
  }, [currentSummitPrograms, teams]);

  // Skill program counts for filter pills
  const skillCounts = useMemo(() => {
    const counts = { all: 0 };
    fields.forEach(f => { counts[f.id] = 0; });
    programLibrary.forEach(lp => {
      if (assignSectionFilter !== 'all' && lp.sectionId !== assignSectionFilter && lp.sectionId !== 'both') {
        return;
      }
      counts.all = (counts.all || 0) + 1;
      if (lp.fieldId) {
        counts[lp.fieldId] = (counts[lp.fieldId] || 0) + 1;
      }
    });
    return counts;
  }, [programLibrary, fields, assignSectionFilter]);

  const doesProgramMatchStudentField = (progItem) => {
    if (!filterStudent) return false;
    const stFieldId = filterStudent.fieldId || '';
    const stFieldName = (filterStudentFieldLabel || '').trim().toLowerCase();
    if (stFieldId && progItem?.fieldId === stFieldId) return true;
    const progFieldName = ((progItem?.fieldId && fieldsMap[progItem.fieldId]?.name) || progItem?.fieldName || progItem?.skill || progItem?.category || '').trim().toLowerCase();
    return Boolean(stFieldName && progFieldName && stFieldName === progFieldName);
  };

  // Filtered programs for skill-based list
  const skillFilteredPrograms = useMemo(() => {
    const hasStudentField = Boolean(filterStudent && (filterStudent.fieldId || filterStudentFieldLabel));
    return programLibrary.filter(lp => {
      if (assignSectionFilter !== 'all' && lp.sectionId !== assignSectionFilter && lp.sectionId !== 'both') {
        return false;
      }
      if (selectedSkillFieldId !== 'all' && lp.fieldId !== selectedSkillFieldId) {
        return false;
      }
      if (hasStudentField && studentFieldMatchOnly && !doesProgramMatchStudentField(lp)) {
        return false;
      }
      if (progSearchText.trim()) {
        const q = progSearchText.toLowerCase().trim();
        const fName = (fields.find(f => f.id === lp.fieldId)?.name || '').toLowerCase();
        return lp.name.toLowerCase().includes(q) || fName.includes(q);
      }
      return true;
    });
  }, [programLibrary, assignSectionFilter, selectedSkillFieldId, progSearchText, fields, filterStudent, filterStudentFieldLabel, studentFieldMatchOnly, fieldsMap]);

  // Assigned programs to currently selected target team
  const assignedProgramsToTargetTeam = useMemo(() => {
    if (!selectedTargetTeam) return [];
    return currentSummitPrograms.filter(prog => {
      const isAssigned = prog.teamAllocations?.[selectedTargetTeam.id]?.assigned === true;
      if (!isAssigned) return false;
      if (assignedSideSearch.trim()) {
        const q = assignedSideSearch.toLowerCase().trim();
        const fName = (fields.find(f => f.id === prog.fieldId)?.name || '').toLowerCase();
        return prog.name.toLowerCase().includes(q) || fName.includes(q);
      }
      return true;
    });
  }, [currentSummitPrograms, selectedTargetTeam, assignedSideSearch, fields]);

  // Helper: check status of a library program for selectedTargetTeam
  const getLibProgTargetStatus = (libProg) => {
    if (!selectedTargetTeam) return { isAssigned: false, summitProg: null, allowedSlots: 1 };
    const existing = currentSummitPrograms.find(
      p => p.libraryProgramId === libProg.id || (p.name.toLowerCase() === libProg.name.toLowerCase() && (p.sectionId === libProg.sectionId || p.sectionId === 'both'))
    );
    if (!existing) return { isAssigned: false, summitProg: null, allowedSlots: 1 };
    const alloc = existing.teamAllocations?.[selectedTargetTeam.id];
    return {
      isAssigned: alloc?.assigned === true,
      summitProg: existing,
      allowedSlots: alloc?.allowedCount || existing.defaultAllowedPerTeam || 1
    };
  };

  // Toggle multi-select program
  const toggleSelectSkillProg = (progId) => {
    setSelectedSkillProgIds(prev =>
      prev.includes(progId) ? prev.filter(id => id !== progId) : [...prev, progId]
    );
  };

  // Select all visible skill programs
  const selectAllVisibleSkillProgs = () => {
    const ids = skillFilteredPrograms.map(p => p.id);
    setSelectedSkillProgIds(ids);
  };

  // Clear selected
  const clearSelectedSkillProgs = () => {
    setSelectedSkillProgIds([]);
  };

  // Assign all selected to target teams (single, multiple, or All Teams)
  const handleAssignSelectedToTargetTeam = () => {
    if (selectedSkillProgIds.length === 0 || effectiveTargetTeamIds.length === 0) return;
    const targetIdSet = new Set(effectiveTargetTeamIds);
    let count = 0;

    selectedSkillProgIds.forEach(libProgId => {
      const libProg = programLibrary.find(lp => lp.id === libProgId);
      if (!libProg) return;

      const existingProg = currentSummitPrograms.find(
        p => p.libraryProgramId === libProg.id || (p.name.toLowerCase() === libProg.name.toLowerCase() && (p.sectionId === libProg.sectionId || p.sectionId === 'both'))
      );

      if (existingProg) {
        effectiveTargetTeamIds.forEach(tid => {
          updateSummitProgramAllocation(
            existingProg.id,
            tid,
            { assigned: true, allowedCount: Number(assignSlotCount) || 1 },
            currentUser?.username
          );
        });
        if (assignEnableDriveUpload && !existingProg.enableDriveUpload && !existingProg.allowDriveUpload) {
          updateProgram(existingProg.id, {
            enableDriveUpload: true,
            allowDriveUpload: true,
            requiresDriveUpload: true,
            driveFolderUrl: existingProg.driveFolderUrl || DEFAULT_DRIVE_FOLDER_URL,
            driveScriptUrl: existingProg.driveScriptUrl || DEFAULT_APPS_SCRIPT_URL
          }, currentUser?.username);
        }
      } else {
        const teamAllocations = {};
        teams.forEach(t => {
          teamAllocations[t.id] = {
            assigned: targetIdSet.has(t.id),
            allowedCount: Number(assignSlotCount) || 1
          };
        });
        const fieldDefLoc = resolveFieldLocationFromSummit(libProg, activeSummit, fields) || cleanTimeString(activeSummit?.venue);
        const cleanAddVenue = cleanTimeString(addVenue);
        const finalAssignLoc = cleanAddVenue || fieldDefLoc || libProg.location || libProg.stage || 'Auditorium Stage';
        assignProgramToSummit(selectedSummitId, {
          libraryProgramId: libProg.id,
          name: libProg.name,
          fieldId: libProg.fieldId,
          sectionId: libProg.sectionId || (assignSectionFilter !== 'all' ? assignSectionFilter : 'thamheediyya'),
          type: libProg.type,
          maxMarks: libProg.maxMarks || 10,
          defaultAllowedPerTeam: Number(assignSlotCount) || libProg.defaultAllowedPerTeam || 1,
          stage: finalAssignLoc,
          location: finalAssignLoc,
          venue: finalAssignLoc,
          hasCustomLocation: Boolean(cleanAddVenue && cleanAddVenue !== fieldDefLoc),
          date: activeSummit?.date,
          time: cleanTimeString(addTime) || activeSummitDefaultTime || '',
          hasCustomTime: Boolean(cleanTimeString(addTime) && cleanTimeString(addTime) !== activeSummitDefaultTime),
          assignedJudges: addAssignedJudges,
          teamAllocations,
          allowLeaderMarkEntry: false,
          enableDriveUpload: Boolean(assignEnableDriveUpload),
          allowDriveUpload: Boolean(assignEnableDriveUpload),
          requiresDriveUpload: Boolean(assignEnableDriveUpload),
          driveFolderUrl: DEFAULT_DRIVE_FOLDER_URL,
          driveScriptUrl: DEFAULT_APPS_SCRIPT_URL
        }, currentUser?.username);
      }
      count++;
    });

    setAssignToast(`Successfully assigned ${count} program(s) to ${targetSummaryLabel}!`);
    setSelectedSkillProgIds([]);
    setTimeout(() => setAssignToast(''), 3500);
  };

  // Quick single program toggle (assign or unassign across selected teams)
  const handleToggleSingleProgramAssign = (libProg) => {
    if (effectiveTargetTeamIds.length === 0) return;
    const targetIdSet = new Set(effectiveTargetTeamIds);
    const status = getLibProgTargetStatus(libProg);

    if (status.isAssigned && status.summitProg) {
      effectiveTargetTeamIds.forEach(tid => {
        updateSummitProgramAllocation(
          status.summitProg.id,
          tid,
          { assigned: false, allowedCount: 0 },
          currentUser?.username
        );
      });
      setAssignToast(`Removed "${libProg.name}" from ${targetSummaryLabel}.`);
    } else if (status.summitProg) {
      effectiveTargetTeamIds.forEach(tid => {
        updateSummitProgramAllocation(
          status.summitProg.id,
          tid,
          { assigned: true, allowedCount: Number(assignSlotCount) || 1 },
          currentUser?.username
        );
      });
      if (assignEnableDriveUpload && !status.summitProg.enableDriveUpload && !status.summitProg.allowDriveUpload) {
        updateProgram(status.summitProg.id, {
          enableDriveUpload: true,
          allowDriveUpload: true,
          requiresDriveUpload: true,
          driveFolderUrl: status.summitProg.driveFolderUrl || DEFAULT_DRIVE_FOLDER_URL,
          driveScriptUrl: status.summitProg.driveScriptUrl || DEFAULT_APPS_SCRIPT_URL
        }, currentUser?.username);
      }
      setAssignToast(`Assigned "${libProg.name}" to ${targetSummaryLabel}!`);
    } else {
      const teamAllocations = {};
      teams.forEach(t => {
        teamAllocations[t.id] = {
          assigned: targetIdSet.has(t.id),
          allowedCount: Number(assignSlotCount) || 1
        };
      });
      const fieldDefLoc = resolveFieldLocationFromSummit(libProg, activeSummit, fields) || cleanTimeString(activeSummit?.venue);
      const cleanAddVenue = cleanTimeString(addVenue);
      const finalSingleLoc = cleanAddVenue || fieldDefLoc || libProg.location || libProg.stage || 'Auditorium Stage';
      assignProgramToSummit(selectedSummitId, {
        libraryProgramId: libProg.id,
        name: libProg.name,
        fieldId: libProg.fieldId,
        sectionId: libProg.sectionId || (assignSectionFilter !== 'all' ? assignSectionFilter : 'thamheediyya'),
        type: libProg.type,
        maxMarks: libProg.maxMarks || 10,
        defaultAllowedPerTeam: Number(assignSlotCount) || libProg.defaultAllowedPerTeam || 1,
        stage: finalSingleLoc,
        location: finalSingleLoc,
        venue: finalSingleLoc,
        hasCustomLocation: Boolean(cleanAddVenue && cleanAddVenue !== fieldDefLoc),
        date: activeSummit?.date,
        time: cleanTimeString(addTime) || activeSummitDefaultTime || '',
        hasCustomTime: Boolean(cleanTimeString(addTime) && cleanTimeString(addTime) !== activeSummitDefaultTime),
        assignedJudges: addAssignedJudges,
        teamAllocations,
        allowLeaderMarkEntry: false,
        enableDriveUpload: Boolean(assignEnableDriveUpload),
        allowDriveUpload: Boolean(assignEnableDriveUpload),
        requiresDriveUpload: Boolean(assignEnableDriveUpload),
        driveFolderUrl: DEFAULT_DRIVE_FOLDER_URL,
        driveScriptUrl: DEFAULT_APPS_SCRIPT_URL
      }, currentUser?.username);
      setAssignToast(`Assigned "${libProg.name}" to ${targetSummaryLabel}!`);
    }
    setTimeout(() => setAssignToast(''), 3000);
  };

  // Unassign from side panel
  const handleUnassignFromTargetTeam = (summitProgId, progName) => {
    if (!selectedTargetTeam) return;
    updateSummitProgramAllocation(
      summitProgId,
      selectedTargetTeam.id,
      { assigned: false, allowedCount: 0 },
      currentUser?.username
    );
    setAssignToast(`Removed "${progName}" from ${selectedTargetTeam.name}.`);
    setTimeout(() => setAssignToast(''), 3000);
  };

  // Add custom program and assign to selectedTargetTeamIds
  const handleAddCustomProgramSubmit = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!newCustomProg.name.trim() || effectiveTargetTeamIds.length === 0) return;

    const targetIdSet = new Set(effectiveTargetTeamIds);
    const teamAllocations = {};
    teams.forEach(t => {
      teamAllocations[t.id] = {
        assigned: targetIdSet.has(t.id),
        allowedCount: Number(newCustomProg.defaultAllowedPerTeam) || 1
      };
    });

    const customFieldDefLoc = resolveFieldLocationFromSummit(newCustomProg, activeSummit, fields) || cleanTimeString(activeSummit?.venue);
    const cleanCustomStage = cleanTimeString(newCustomProg.stage);
    const resolvedCustomLoc = cleanCustomStage || customFieldDefLoc || 'Auditorium Stage';

    assignProgramToSummit(selectedSummitId, {
      ...newCustomProg,
      stage: resolvedCustomLoc,
      location: resolvedCustomLoc,
      venue: resolvedCustomLoc,
      hasCustomLocation: Boolean(cleanCustomStage && cleanCustomStage !== customFieldDefLoc),
      time: cleanTimeString(newCustomProg.time) || activeSummitDefaultTime || '',
      hasCustomTime: Boolean(cleanTimeString(newCustomProg.time) && cleanTimeString(newCustomProg.time) !== activeSummitDefaultTime),
      assignedJudges: addAssignedJudges,
      sectionId: newCustomProg.sectionId || (assignSectionFilter !== 'all' ? assignSectionFilter : 'thamheediyya'),
      date: activeSummit?.date,
      defaultAllowedPerTeam: Number(newCustomProg.defaultAllowedPerTeam) || 1,
      teamAllocations
    }, currentUser?.username);

    setAssignToast(`Created and assigned "${newCustomProg.name}" to ${targetSummaryLabel}!`);
    setIsCustomEventModalOpen(false);
    setNewCustomProg({
      name: '',
      fieldId: fields[0]?.id || '',
      sectionId: 'thamheediyya',
      type: 'individual',
      stage: '',
      time: '',
      defaultAllowedPerTeam: 1,
      allowLeaderMarkEntry: false
    });
    setTimeout(() => setAssignToast(''), 3500);
  };

  const getEffectiveAssignedJudgeIds = (prog) => {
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
  };

  // Open Edit Program Modal
  const handleOpenEditProgram = (prog) => {
    const initialLoc = getEffectiveProgramLocation(prog, activeSummit, fields) || '';
    const initialTime = getEffectiveProgramTime(prog, activeSummit) || '';
    setEditingProgram(prog);
    setEditProgForm({
      name: prog.name,
      fieldId: prog.fieldId || fields[0]?.id || '',
      stage: initialLoc,
      time: initialTime,
      _origStage: initialLoc,
      _origTime: initialTime,
      _wasCustomLocation: prog.hasCustomLocation === true,
      _wasCustomTime: prog.hasCustomTime === true,
      maxMarks: prog.maxMarks || 10,
      defaultAllowedPerTeam: prog.defaultAllowedPerTeam || 1,
      assignedJudges: getEffectiveAssignedJudgeIds(prog),
      summitId: prog.summitId || selectedSummitId,
      enableDriveUpload: Boolean(prog.enableDriveUpload || prog.allowDriveUpload || prog.requiresDriveUpload),
      driveFolderUrl: prog.driveFolderUrl || DEFAULT_DRIVE_FOLDER_URL,
      driveScriptUrl: prog.driveScriptUrl || DEFAULT_APPS_SCRIPT_URL,
      topic: prog.topic || ''
    });
  };

  // Open Manage Topics Modal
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

  // Save Edit Program
  const handleSaveEditProgram = (e) => {
    e.preventDefault();
    if (!editingProgram) return;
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

    updateProgram(editingProgram.id, {
      name: editProgForm.name,
      fieldId: editProgForm.fieldId,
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
    }, currentUser?.username);

    setEditingProgram(null);
  };

  // Toggle Judge selection for program assignment
  const toggleJudgeSelection = (judgeId, isEdit = false) => {
    if (isEdit) {
      setEditProgForm(prev => {
        const current = prev.assignedJudges || [];
        const next = current.includes(judgeId)
          ? current.filter(id => id !== judgeId)
          : [...current, judgeId];
        return { ...prev, assignedJudges: next };
      });
    } else {
      setAddAssignedJudges(prev => {
        return prev.includes(judgeId)
          ? prev.filter(id => id !== judgeId)
          : [...prev, judgeId];
      });
    }
  };

  // Handle Copy Summit Setup
  const handleExecuteCopy = () => {
    if (!sourceSummitId || sourceSummitId === selectedSummitId) return;
    copySummitSetup(sourceSummitId, selectedSummitId, currentUser?.username);
    setIsCopyModalOpen(false);
  };

  // Open Participant Management Modal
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

  // Handle Add Participant Submit
  const handleAddParticipantSubmit = (e) => {
    e.preventDefault();
    if (!managingProgram) return;

    if (managingProgram.type === 'group') {
      const res = nominateStudentForProgram({
        programId: managingProgram.id,
        memberIds: selectedGroupMemberIds,
        teamId: managingTeamId,
        groupName: groupNameInput,
        topic: participantTopicInput
      }, currentUser?.username);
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
        const res = nominateStudentForProgram({
          programId: managingProgram.id,
          studentId: stId,
          teamId: managingTeamId,
          topic: participantTopicInput
        }, currentUser?.username);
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

  // Shared helper: render "Assigned by Team X" badges for any Summit program
  const renderAssignedByTeamBadges = (summitProg) => {
    if (!summitProg) return null;
    const assignedTeams = (teams || [])
      .map((t) => {
        const entryCount = entries.filter((e) => e.programId === summitProg.id && e.teamId === t.id).length;
        const isAllocated = summitProg.teamAllocations?.[t.id]?.assigned === true;
        if (!isAllocated && entryCount === 0) return null;
        return { team: t, entryCount, isAllocated };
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
              Assigned by {tm.name}{entryCount > 0 ? ` (${entryCount})` : ''}
            </span>
          </span>
        ))}
      </div>
    );
  };

  // Shared helper: render common & participant-specific topic badges on program cards/rows
  const renderProgramTopicsSummary = (prog, progEntries = []) => {
    const topicEntries = (progEntries || []).filter((e) => e?.topic && String(e.topic).trim());
    const hasCommon = Boolean(prog?.topic && String(prog.topic).trim());
    if (!hasCommon && topicEntries.length === 0) return null;

    return (
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        {hasCommon && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/40 border border-[#0E7C86]/30 text-[#0E7C86] dark:text-teal-300 text-[10px] font-bold">
            <Tag className="w-2.5 h-2.5 shrink-0" />
            <span>Topic: {prog.topic}</span>
          </span>
        )}
        {topicEntries.map((e) => {
          const tm = teams.find((t) => t.id === e.teamId);
          const st = students.find((s) => s.id === e.studentId);
          const who = tm?.name || st?.name || e.groupName || 'Entry';
          const participantLabel = st?.name ? `${tm?.name ? `${tm.name} • ` : ''}${st.name}` : who;
          return (
            <span
              key={e.id}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-300/70 text-amber-800 dark:text-amber-300 text-[10px] font-semibold"
              title={`${participantLabel} — Topic: ${e.topic}`}
            >
              <Tag className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate max-w-[220px]">
                {participantLabel}: {e.topic}
              </span>
            </span>
          );
        })}
      </div>
    );
  };

  // REDESIGNED SKILL-BASED ASSIGN VIEW WITH RADIO TEAMS & ASSIGNED SIDE PANEL
  if (isAddProgramOpen) {
    return (
      <div className="space-y-6 animate-fadeIn pb-12">
        {/* Toast Notification Banner */}
        {assignToast && (
          <div className="p-3.5 rounded-2xl bg-teal-50 dark:bg-teal-950/80 border border-teal-300 dark:border-teal-800 text-teal-900 dark:text-teal-200 flex items-center justify-between shadow-sm animate-fadeIn">
            <div className="flex items-center gap-2.5 text-xs font-bold">
              <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
              <span>{assignToast}</span>
            </div>
            <button
              type="button"
              onClick={() => setAssignToast('')}
              className="p-1 hover:bg-teal-100 dark:hover:bg-teal-900 rounded-lg transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Top Header Card */}
        <div className="bg-white dark:bg-[#0F1B2B] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setIsAddProgramOpen(false);
                setProgSearchText('');
                setSelectedSkillProgIds([]);
              }}
              className="p-2 sm:p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition flex items-center gap-2 font-bold text-xs"
              title="Back to Programs List"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Programs</span>
            </button>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-bold text-[#0F2A4A] dark:text-white">
                  Assign Programs to {activeSummit?.name || 'Summit'}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-50 dark:bg-teal-950/60 text-[#0E7C86] border border-teal-200 dark:border-teal-900">
                  Skill-Based Catalog
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Select a target house team, filter events by skill, check desired events, and assign with live side panel view.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-end sm:self-auto">
            <button
              type="button"
              onClick={() => setIsCustomEventModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-bold text-xs transition flex items-center gap-2"
            >
              <Plus className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>+ Create Custom Event</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsAddProgramOpen(false);
                setProgSearchText('');
                setSelectedSkillProgIds([]);
              }}
              className="px-5 py-2.5 bg-[#0F2A4A] hover:bg-[#1E3A5F] dark:bg-[#0E7C86] dark:hover:bg-teal-700 text-white rounded-xl font-bold text-xs shadow-sm transition flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>Done</span>
            </button>
          </div>
        </div>

        {/* 1. TARGET TEAMS: MULTI-SELECT + ALL TEAMS TOGGLE */}
        <div className="bg-white dark:bg-[#0F1B2B] rounded-2xl border-2 border-teal-500/30 p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <label className="font-bold text-sm text-[#0F2A4A] dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-[#0E7C86]" />
                <span>{tr('Assign to House Teams (Target Teams):', 'ഹൗസ് ടീമുകൾക്ക് നൽകുക:')}</span>
                <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500">
                  (Multi-select or All Teams)
                </span>
              </label>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Assigning to: <strong className="text-[#0E7C86] font-bold">{targetSummaryLabel}</strong> • Side panel previewing: <strong>{selectedTargetTeam?.name || 'None'}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={toggleAllTargetTeams}
              className={`px-3.5 py-2 rounded-xl border-2 text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition shrink-0 ${
                allTeamsSelected
                  ? 'bg-[#0E7C86] border-[#0E7C86] text-white shadow-xs'
                  : 'bg-teal-50/70 dark:bg-teal-950/30 border-[#0E7C86]/40 text-[#0E7C86] dark:text-teal-300'
              }`}
            >
              <input
                type="checkbox"
                checked={allTeamsSelected}
                onChange={toggleAllTargetTeams}
                className="w-4 h-4 rounded accent-white"
              />
              <span>All Teams ({teams.length})</span>
            </button>
          </div>

          {/* Grid of Multi-Select Team Checkboxes */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 pt-1">
            {teams.map(t => {
              const isSelected = effectiveTargetTeamIds.includes(t.id);
              const isPreview = selectedTargetTeam?.id === t.id;
              const count = teamAssignedCounts[t.id] || 0;
              return (
                <label
                  key={t.id}
                  onClick={() => toggleTargetTeam(t.id)}
                  className={`p-3.5 rounded-2xl border-2 flex items-center justify-between gap-2.5 cursor-pointer transition select-none ${
                    isSelected
                      ? 'bg-teal-50/90 dark:bg-teal-950/50 border-[#0E7C86] shadow-sm ring-2 ring-[#0E7C86]/20'
                      : 'bg-slate-50/70 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {}}
                      className="w-4 h-4 rounded text-[#0E7C86] focus:ring-[#0E7C86] border-slate-300"
                    />
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0 shadow-xs"
                      style={{ backgroundColor: t.color || '#0E7C86' }}
                    />
                    <div className="truncate">
                      <span className={`font-bold text-xs truncate block ${isSelected ? 'text-[#0F2A4A] dark:text-white' : 'text-slate-800 dark:text-slate-200'}`}>
                        {t.name}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {isPreview ? 'Previewing' : isSelected ? 'Selected' : 'Click to add'}
                      </span>
                    </div>
                  </div>
                  <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full shrink-0 ${
                    count > 0
                      ? 'bg-teal-100 dark:bg-teal-900/60 text-[#0E7C86] dark:text-teal-300'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                  }`}>
                    {count} Assigned
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* 2. TWO-COLUMN LAYOUT: (LEFT) SKILL-BASED PROGRAM LIST & (RIGHT) ASSIGNED SIDE PANEL */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* LEFT: SKILL-BASED PROGRAM CATALOG & BULK ASSIGN CONTROLS */}
          <div className="flex-1 w-full min-w-0 space-y-4">
            <div className="bg-white dark:bg-[#0F1B2B] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-5">
              {/* Header Filters: Division & Skill Pills */}
              <div className="space-y-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                {/* Division Switcher */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs">
                    <span className="font-semibold text-slate-500 pl-2 pr-1">Division:</span>
                    <button
                      type="button"
                      onClick={() => setAssignSectionFilter('all')}
                      className={`px-3 py-1.5 rounded-lg font-bold transition ${
                        assignSectionFilter === 'all'
                          ? 'bg-[#0F2A4A] text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      All Divisions
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssignSectionFilter('thamheediyya')}
                      className={`px-3 py-1.5 rounded-lg font-bold transition ${
                        assignSectionFilter === 'thamheediyya'
                          ? 'bg-[#0F2A4A] text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      Thamheediyya
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssignSectionFilter('aliya')}
                      className={`px-3 py-1.5 rounded-lg font-bold transition ${
                        assignSectionFilter === 'aliya'
                          ? 'bg-[#0F2A4A] text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      Aliya
                    </button>
                  </div>

                  <span className="text-xs text-slate-500">
                    Showing <strong>{skillFilteredPrograms.length}</strong> programs
                  </span>
                </div>

                {/* Skill / Field Filter Pills */}
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Filter className="w-3.5 h-3.5 text-[#0E7C86]" />
                    <span>Filter by Skill / Field:</span>
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 pt-0.5 scrollbar-none">
                    <button
                      type="button"
                      onClick={() => setSelectedSkillFieldId('all')}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 ${
                        selectedSkillFieldId === 'all'
                          ? 'bg-[#0E7C86] text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                      }`}
                    >
                      <span>All Skills</span>
                      <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${selectedSkillFieldId === 'all' ? 'bg-white/20' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>
                        {skillCounts.all || 0}
                      </span>
                    </button>
                    {fields.map(f => {
                      const count = skillCounts[f.id] || 0;
                      const isSelected = selectedSkillFieldId === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setSelectedSkillFieldId(f.id)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 ${
                            isSelected
                              ? 'bg-[#0E7C86] text-white shadow-xs'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          <span>{f.name}</span>
                          <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${isSelected ? 'bg-white/20' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Optional Student Field Filter while Assigning Programs */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <Sparkles className="w-3.5 h-3.5 text-[#0E7C86] shrink-0" />
                    <select
                      value={filterByStudentId}
                      onChange={(e) => {
                        setFilterByStudentId(e.target.value);
                        setStudentFieldMatchOnly(true);
                      }}
                      className="flex-1 min-w-0 p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      <option value="">Filter programs by Student&apos;s Field (Optional)...</option>
                      {[...(students || [])]
                        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')))
                        .map((st) => {
                          const stField = (st.fieldId && fieldsMap[st.fieldId]?.name) || st.field || 'No Field';
                          const stTeam = teams.find((tm) => tm.id === st.teamId)?.name || '';
                          return (
                            <option key={st.id} value={st.id}>
                              {st.name} {st.cicNo ? `(${st.cicNo})` : ''} • {stTeam ? `${stTeam} • ` : ''}{stField}
                            </option>
                          );
                        })}
                    </select>
                  </div>

                  {filterStudent && (
                    <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                      {filterStudentFieldLabel ? (
                        <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px]">
                          <button
                            type="button"
                            onClick={() => setStudentFieldMatchOnly(true)}
                            className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                              studentFieldMatchOnly ? 'bg-[#0E7C86] text-white' : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            Matching {filterStudentFieldLabel}
                          </button>
                          <button
                            type="button"
                            onClick={() => setStudentFieldMatchOnly(false)}
                            className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                              !studentFieldMatchOnly ? 'bg-[#0F2A4A] text-white' : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            All Programs
                          </button>
                        </div>
                      ) : (
                        <span className="px-2 py-1 rounded-lg bg-amber-50 text-amber-700 text-[11px] font-semibold">
                          Student has no field set (showing all)
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setFilterByStudentId('')}
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Search & Bulk Assign Control Toolbar */}
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={progSearchText}
                    onChange={(e) => setProgSearchText(e.target.value)}
                    placeholder="Search program by name or keyword..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold focus:ring-2 focus:ring-[#0E7C86]"
                  />
                  {progSearchText && (
                    <button
                      type="button"
                      onClick={() => setProgSearchText('')}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Batch Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={selectAllVisibleSkillProgs}
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 transition flex items-center gap-1.5"
                    >
                      <CheckSquare className="w-3.5 h-3.5 text-[#0E7C86]" />
                      <span>Select All Visible</span>
                    </button>
                    {selectedSkillProgIds.length > 0 && (
                      <button
                        type="button"
                        onClick={clearSelectedSkillProgs}
                        className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold text-slate-500 hover:text-slate-800 transition flex items-center gap-1"
                      >
                        <Square className="w-3.5 h-3.5" />
                        <span>Clear ({selectedSkillProgIds.length})</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                    <label
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition select-none ${
                        assignEnableDriveUpload
                          ? 'bg-teal-50 dark:bg-teal-950/50 border-[#0E7C86] text-[#0E7C86] dark:text-teal-300'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300'
                      }`}
                      title="Enable Google Drive file upload (Video, PDF, Photo) for newly assigned programs"
                    >
                      <input
                        type="checkbox"
                        checked={assignEnableDriveUpload}
                        onChange={(e) => setAssignEnableDriveUpload(e.target.checked)}
                        className="rounded text-[#0E7C86] focus:ring-[#0E7C86] w-3.5 h-3.5 cursor-pointer"
                      />
                      <span>Allow File Upload (Drive)</span>
                    </label>

                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-slate-500">Location:</span>
                      <input
                        type="text"
                        value={addVenue}
                        onChange={(e) => setAddVenue(e.target.value)}
                        placeholder="Blank = Field / Summit Venue"
                        className="w-40 sm:w-48 p-1.5 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold text-xs text-slate-800 dark:text-white"
                        title="Type custom location/venue, or leave blank to use each Field's Summit venue"
                      />
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-slate-500">Slots:</span>
                      <input
                        type="number"
                        min="1"
                        max="20"
                        value={assignSlotCount}
                        onChange={(e) => setAssignSlotCount(Math.max(1, Number(e.target.value) || 1))}
                        className="w-14 p-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-center text-xs text-[#0E7C86]"
                        title="Allowed participant quota for this team"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={selectedSkillProgIds.length === 0}
                      onClick={handleAssignSelectedToTargetTeam}
                      className={`px-4 py-2 rounded-xl font-bold text-xs shadow-xs transition flex items-center gap-2 ${
                        selectedSkillProgIds.length > 0
                          ? 'bg-[#0E7C86] hover:bg-[#14919D] text-white active:scale-95'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        Assign {selectedSkillProgIds.length > 0 ? selectedSkillProgIds.length : ''} to {targetSummaryLabel}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Program Cards Grid */}
              <div className="space-y-2.5 pt-1">
                {skillFilteredPrograms.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 italic space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                    <BookOpen className="w-8 h-8 mx-auto text-slate-300" />
                    <p className="font-semibold text-xs">No programs found for current skill and filters.</p>
                    <button
                      type="button"
                      onClick={() => setIsCustomEventModalOpen(true)}
                      className="px-3 py-1.5 rounded-lg bg-[#0E7C86] text-white font-bold text-xs"
                    >
                      + Create Custom Program
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[580px] overflow-y-auto pr-1">
                    {skillFilteredPrograms.map(lp => {
                      const status = getLibProgTargetStatus(lp);
                      const isSelected = selectedSkillProgIds.includes(lp.id);
                      const fieldObj = fields.find(f => f.id === lp.fieldId);

                      return (
                        <div
                          key={lp.id}
                          className={`p-3.5 rounded-xl border transition flex flex-col justify-between gap-3 ${
                            status.isAssigned
                              ? 'bg-teal-50/40 dark:bg-teal-950/20 border-teal-300/60 dark:border-teal-900/40'
                              : isSelected
                              ? 'bg-sky-50/60 dark:bg-sky-950/30 border-sky-300 dark:border-sky-800'
                              : 'bg-slate-50/50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectSkillProg(lp.id)}
                              className="mt-1 rounded text-[#0E7C86] focus:ring-[#0E7C86] w-4 h-4 cursor-pointer"
                            />
                            <div className="min-w-0 flex-1">
                              <h4 className="font-bold text-xs text-slate-900 dark:text-white leading-tight">
                                {lp.name}
                              </h4>
                              <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                  {fieldObj?.name || 'General'}
                                </span>
                                <span className="px-2 py-0.5 rounded text-[10px] font-mono capitalize bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400">
                                  {lp.type}
                                </span>
                                <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold bg-slate-100 dark:bg-slate-800 text-[#0E7C86]">
                                  {lp.sectionId === 'aliya' ? 'Aliya' : lp.sectionId === 'thamheediyya' ? 'Thamheediyya' : 'All Sections'}
                                </span>
                                {(getEffectiveProgramLocation(status.summitProg, activeSummit, fields) || resolveFieldLocationFromSummit(lp, activeSummit, fields) || lp.location) && (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 inline-flex items-center gap-1">
                                    <MapPin className="w-2.5 h-2.5" />
                                    <span>{getEffectiveProgramLocation(status.summitProg, activeSummit, fields) || resolveFieldLocationFromSummit(lp, activeSummit, fields) || lp.location}</span>
                                  </span>
                                )}
                                {filterStudent && filterStudentFieldLabel && doesProgramMatchStudentField(lp) && (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                                    Matches {filterStudentFieldLabel}
                                  </span>
                                )}
                              </div>
                              {status.summitProg && renderAssignedByTeamBadges(status.summitProg)}
                            </div>
                          </div>

                          {/* Status and Action Buttons */}
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/60 text-xs">
                            {status.isAssigned ? (
                              <div className="flex items-center gap-1.5 text-teal-700 dark:text-teal-400 font-bold text-[11px]">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>Assigned ({status.allowedSlots} slot)</span>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400 font-medium">
                                Not assigned to {selectedTargetTeam?.name}
                              </span>
                            )}

                            <div className="flex items-center gap-1.5 shrink-0">
                              {status.summitProg && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextOn = !(status.summitProg.enableDriveUpload || status.summitProg.allowDriveUpload || status.summitProg.requiresDriveUpload);
                                    updateProgram(status.summitProg.id, {
                                      enableDriveUpload: nextOn,
                                      allowDriveUpload: nextOn,
                                      requiresDriveUpload: nextOn,
                                      driveFolderUrl: status.summitProg.driveFolderUrl || DEFAULT_DRIVE_FOLDER_URL,
                                      driveScriptUrl: status.summitProg.driveScriptUrl || DEFAULT_APPS_SCRIPT_URL
                                    }, currentUser?.username);
                                    setAssignToast(`${nextOn ? 'Enabled' : 'Disabled'} Google Drive upload for "${lp.name}"`);
                                    setTimeout(() => setAssignToast(''), 2500);
                                  }}
                                  className={`px-2 py-1 rounded-lg font-bold text-[10px] border transition ${
                                    (status.summitProg.enableDriveUpload || status.summitProg.allowDriveUpload || status.summitProg.requiresDriveUpload)
                                      ? 'bg-teal-100/80 dark:bg-teal-900/60 text-[#0E7C86] dark:text-teal-300 border-teal-300 dark:border-teal-700'
                                      : 'bg-white dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-700 hover:border-[#0E7C86] hover:text-[#0E7C86]'
                                  }`}
                                  title="Toggle Google Drive file upload (Video/PDF/Photo) for students"
                                >
                                  {(status.summitProg.enableDriveUpload || status.summitProg.allowDriveUpload || status.summitProg.requiresDriveUpload) ? 'Drive: ON' : '+ Drive'}
                                </button>
                              )}

                                {(status.summitProg?.enableDriveUpload || status.summitProg?.allowDriveUpload || status.summitProg?.requiresDriveUpload) && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewSubmissionsProg(status.summitProg)}
                                    className="px-2 py-1 rounded-lg font-bold text-[10px] border border-[#0E7C86]/40 bg-white dark:bg-slate-900 text-[#0E7C86] dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 inline-flex items-center gap-1 transition"
                                    title="Preview student Drive submissions for this program"
                                  >
                                    <Eye className="w-3 h-3" />
                                    <span>
                                      Preview ({entries.filter(e => e.programId === status.summitProg.id && e.driveSubmission).length})
                                    </span>
                                  </button>
                                )}

                              <button
                                type="button"
                                onClick={() => handleToggleSingleProgramAssign(lp)}
                                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition ${
                                  status.isAssigned
                                    ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-900'
                                    : 'bg-[#0E7C86] hover:bg-[#14919D] text-white shadow-2xs'
                                }`}
                              >
                                {status.isAssigned ? 'Unassign' : '+ Assign'}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT: DEDICATED SIDE PANEL - ASSIGNED LIST FOR CURRENTLY SELECTED TARGET TEAM */}
          <div className="w-full lg:w-80 xl:w-96 shrink-0 sticky top-20 space-y-3">
            <div className="bg-white dark:bg-[#0F1B2B] rounded-2xl border-2 border-teal-500/40 p-4 sm:p-5 shadow-xs space-y-3.5">
              {/* Side Panel Header */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 shadow-xs"
                    style={{ backgroundColor: selectedTargetTeam?.color || '#0E7C86' }}
                  />
                  <div className="truncate">
                    <h3 className="font-bold text-xs text-[#0F2A4A] dark:text-white truncate">
                      {selectedTargetTeam?.name} Assigned Events
                    </h3>
                    <p className="text-[10px] text-slate-400 font-mono">
                      Target Team Live List
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full text-xs font-mono font-bold bg-teal-100 dark:bg-teal-900/60 text-[#0E7C86] dark:text-teal-300 shrink-0">
                  {assignedProgramsToTargetTeam.length}
                </span>
              </div>

              {/* Search Inside Assigned List */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={assignedSideSearch}
                  onChange={(e) => setAssignedSideSearch(e.target.value)}
                  placeholder="Filter assigned events..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold focus:ring-2 focus:ring-[#0E7C86]"
                />
                {assignedSideSearch && (
                  <button
                    type="button"
                    onClick={() => setAssignedSideSearch('')}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Scrollable Assigned List */}
              <div className="max-h-[calc(100vh-320px)] min-h-[220px] overflow-y-auto space-y-2 pr-1 divide-y divide-slate-100 dark:divide-slate-800">
                {assignedProgramsToTargetTeam.length === 0 ? (
                  <div className="p-6 text-center text-slate-400 space-y-2">
                    <BookOpen className="w-7 h-7 mx-auto text-slate-300" />
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-400">
                      No events assigned to {selectedTargetTeam?.name} yet.
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Select programs from the skill list on the left and click &apos;Assign to {selectedTargetTeam?.name}&apos;.
                    </p>
                  </div>
                ) : (
                  assignedProgramsToTargetTeam.map(prog => {
                    const fieldObj = fields.find(f => f.id === prog.fieldId);
                    const slotCount = prog.teamAllocations?.[selectedTargetTeam?.id]?.allowedCount ?? (prog.defaultAllowedPerTeam || 1);

                    return (
                      <div
                        key={prog.id}
                        className="pt-2.5 first:pt-0 flex items-center justify-between gap-2.5 group"
                      >
                        <div className="min-w-0 flex-1">
                          <h5 className="font-bold text-xs text-slate-900 dark:text-white truncate">
                            {prog.name}
                          </h5>
                          <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-500">
                            <span className="font-medium text-[#0E7C86]">
                              {fieldObj?.name || 'General'}
                            </span>
                            <span>•</span>
                            <span className="capitalize">{prog.type}</span>
                            <span>•</span>
                            <span className="font-mono font-bold text-teal-700 dark:text-teal-300">
                              {slotCount} slot(s)
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              const nextOn = !(prog.enableDriveUpload || prog.allowDriveUpload || prog.requiresDriveUpload);
                              updateProgram(prog.id, {
                                enableDriveUpload: nextOn,
                                allowDriveUpload: nextOn,
                                requiresDriveUpload: nextOn,
                                driveFolderUrl: prog.driveFolderUrl || DEFAULT_DRIVE_FOLDER_URL,
                                driveScriptUrl: prog.driveScriptUrl || DEFAULT_APPS_SCRIPT_URL
                              }, currentUser?.username);
                              setAssignToast(`${nextOn ? 'Enabled' : 'Disabled'} Google Drive upload for "${prog.name}"`);
                              setTimeout(() => setAssignToast(''), 2500);
                            }}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                              (prog.enableDriveUpload || prog.allowDriveUpload || prog.requiresDriveUpload)
                                ? 'bg-teal-100/80 dark:bg-teal-900/60 text-[#0E7C86] dark:text-teal-300 border-teal-300 dark:border-teal-700'
                                : 'bg-slate-50 dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-700 hover:border-[#0E7C86] hover:text-[#0E7C86]'
                            }`}
                            title="Allow student Video/PDF/Photo upload via Google Drive"
                          >
                            {(prog.enableDriveUpload || prog.allowDriveUpload || prog.requiresDriveUpload) ? 'Drive ON' : '+ Drive'}
                          </button>

                          {(prog.enableDriveUpload || prog.allowDriveUpload || prog.requiresDriveUpload) && (
                            <button
                              type="button"
                              onClick={() => setPreviewSubmissionsProg(prog)}
                              className="px-2 py-1 rounded-lg text-[10px] font-bold border border-[#0E7C86]/40 bg-white dark:bg-slate-900 text-[#0E7C86] dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 inline-flex items-center gap-1 transition"
                              title="Preview student Drive submissions for this program"
                            >
                              <Eye className="w-3 h-3" />
                              <span>
                                {entries.filter(e => e.programId === prog.id && e.driveSubmission).length}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleOpenTopicsModal(prog)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition inline-flex items-center gap-1 ${
                              (prog.topic || entries.some(e => e.programId === prog.id && e.topic))
                                ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-300'
                                : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0E7C86] hover:text-[#0E7C86]'
                            }`}
                            title="Assign or edit Topic for this program / participants"
                          >
                            <Tag className="w-3 h-3" />
                            <span>Topic</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleUnassignFromTargetTeam(prog.id, prog.name)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition shrink-0"
                            title={`Unassign "${prog.name}" from ${selectedTargetTeam?.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Side Panel Footer Note */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
                <span>Total: <strong>{assignedProgramsToTargetTeam.length}</strong> event(s)</span>
                <span className="text-teal-600 dark:text-teal-400 font-semibold">Auto-saved to Cloud</span>
              </div>
            </div>
          </div>
        </div>

        {/* CUSTOM EVENT MODAL */}
        <Modal
          isOpen={isCustomEventModalOpen}
          onClose={() => setIsCustomEventModalOpen(false)}
          title={`Create Custom Event for ${targetSummaryLabel}`}
        >
          <form onSubmit={handleAddCustomProgramSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold mb-1.5 text-xs text-slate-800 dark:text-slate-200">
                Event / Program Name
              </label>
              <input
                type="text"
                required
                value={newCustomProg.name}
                onChange={(e) => setNewCustomProg(prev => ({ ...prev, name: e.target.value }))}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold text-xs focus:ring-2 focus:ring-[#0E7C86]"
                placeholder="e.g. Arabic Debating Championship"
                autoFocus
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Field / Skill</label>
                <select
                  value={newCustomProg.fieldId}
                  onChange={(e) => setNewCustomProg(prev => ({ ...prev, fieldId: e.target.value }))}
                  className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold text-xs"
                >
                  {fields.map(f => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Type</label>
                <select
                  value={newCustomProg.type}
                  onChange={(e) => setNewCustomProg(prev => ({ ...prev, type: e.target.value }))}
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
                  onChange={(e) => setNewCustomProg(prev => ({ ...prev, sectionId: e.target.value }))}
                  className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold text-xs"
                >
                  <option value="thamheediyya">Thamheediyya</option>
                  <option value="aliya">Aliya</option>
                  <option value="both">Both Sections</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Allowed Quota / Slots</label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={newCustomProg.defaultAllowedPerTeam}
                  onChange={(e) => setNewCustomProg(prev => ({ ...prev, defaultAllowedPerTeam: Number(e.target.value) || 1 }))}
                  className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Location / Venue{' '}
                  {resolveFieldLocationFromSummit(newCustomProg, activeSummit, fields) ? (
                    <span className="text-[10px] text-[#0E7C86] font-normal">
                      (Blank = {resolveFieldLocationFromSummit(newCustomProg, activeSummit, fields)})
                    </span>
                  ) : null}
                </label>
                <input
                  type="text"
                  value={newCustomProg.stage}
                  onChange={(e) => setNewCustomProg(prev => ({ ...prev, stage: e.target.value }))}
                  placeholder={resolveFieldLocationFromSummit(newCustomProg, activeSummit, fields) || activeSummit?.venue || 'e.g., Communication Hall...'}
                  className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Scheduled Time {activeSummitDefaultTime ? <span className="text-[10px] text-[#0E7C86] font-normal">(Blank = Summit {activeSummitDefaultTime})</span> : null}
                </label>
                <input
                  type="text"
                  value={newCustomProg.time}
                  onChange={(e) => setNewCustomProg(prev => ({ ...prev, time: e.target.value }))}
                  placeholder={activeSummitDefaultTime || 'e.g., 10:00 AM'}
                  className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold text-xs"
                />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-900 text-[11px] text-teal-800 dark:text-teal-300">
              This event will be registered into <strong>{activeSummit?.name}</strong> and allocated to <strong className="underline">{targetSummaryLabel}</strong> with {newCustomProg.defaultAllowedPerTeam} slot(s).
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsCustomEventModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#14919D] text-white font-bold text-xs shadow-xs"
              >
                Create &amp; Assign Event
              </button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  if (!activeSummit) {
    return (
      <div className="p-8 sm:p-12 text-center rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-[#0E7C86] flex items-center justify-center mx-auto shadow-xs">
          <Calendar className="w-8 h-8" />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-[#0F2A4A] dark:text-white">
            No Active Summits Scheduled
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            There are currently no summits scheduled. Go to the Summits &amp; Sessions page to schedule a summit before assigning programs.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Summit Selector & Control Header */}
      <div className="p-6 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-teal-50 dark:bg-teal-950/60 text-[#0E7C86] font-mono">
              Active Summit Management
            </span>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
              activeSummitLock.isLocked ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
            }`}>
              {activeSummitLock.isDeadlineLocked
                ? 'Registration Locked (Deadline Passed)'
                : activeSummitLock.isLocked
                  ? 'Registration Locked'
                  : 'Registration Open'}
            </span>
          </div>

          <div className="flex items-center gap-2 w-full">
            <select
              value={selectedSummitId}
              onChange={(e) => setSelectedSummitId(e.target.value)}
              className="w-full text-base sm:text-lg font-bold text-[#0F2A4A] dark:text-white bg-transparent border-b-2 border-[#0E7C86] pb-1 focus:outline-none cursor-pointer"
            >
              {summits.map(s => (
                <option key={s.id} value={s.id} className="text-slate-900 dark:text-white bg-white dark:bg-slate-900 font-semibold text-xs sm:text-sm">
                  {s.name} ({s.month})
                </option>
              ))}
            </select>
            {addSummit && (
              <button
                type="button"
                onClick={() => setIsNewSummitModalOpen(true)}
                className="px-2.5 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-[#0E7C86]/40 text-[#0E7C86] dark:text-teal-300 text-xs font-bold whitespace-nowrap inline-flex items-center gap-1 cursor-pointer shrink-0"
                title="Create a new Summit (e.g. Summit 2)"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Summit</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 pt-1">
            <span className="flex items-center gap-1 font-mono">
              <Calendar className="w-3.5 h-3.5 text-[#0E7C86]" />
              {activeSummit.date}
            </span>
            {activeSummitDefaultTime && (
              <span className="flex items-center gap-1 font-mono font-semibold text-[#0E7C86] dark:text-teal-300">
                <Clock className="w-3.5 h-3.5" />
                {activeSummitDefaultTime}
              </span>
            )}
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#334E73]" />
              {activeSummit.venue}
            </span>
            {activeSummitLock.deadlineLabel && (
              <span className={`flex items-center gap-1 text-[11px] font-semibold ${activeSummitLock.isDeadlineLocked ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500'}`}>
                <Clock className="w-3 h-3" />
                Deadline: {activeSummitLock.deadlineLabel}
              </span>
            )}
          </div>
        </div>

        {/* Header Action Buttons: Responsive 2-col on mobile, flex on desktop */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto pt-2 sm:pt-0">
          <button
            onClick={() => toggleSummitRegistrationLock(activeSummit.id, !activeSummitLock.isLocked, currentUser?.username)}
            className={`min-h-[44px] py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 ${
              activeSummitLock.isLocked
                ? 'bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300'
                : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {activeSummitLock.isLocked ? <Lock className="w-4 h-4 text-rose-600 shrink-0" /> : <Unlock className="w-4 h-4 text-emerald-600 shrink-0" />}
            <span className="truncate">{activeSummitLock.isLocked ? 'Unlock Registrations' : 'Lock Registrations'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPrintFilterMode('all');
              setPrintFilterValue('all');
              setPrintSkillFilter('all');
              setIsPrintModalOpen(true);
            }}
            className="min-h-[44px] py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
            title="Print organized Fine Arts Program List"
          >
            <Printer className="w-4 h-4 text-[#0E7C86] shrink-0" />
            <span>Print Program List</span>
          </button>

          <button
            onClick={() => setIsCopyModalOpen(true)}
            className="min-h-[44px] py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-95"
            title="Copy program setup from another summit"
          >
            <Copy className="w-4 h-4 text-[#0E7C86] shrink-0" />
            <span>Copy Setup...</span>
          </button>

          <button
            onClick={() => {
              setAddMode(programLibrary.length > 0 ? 'library' : 'custom');
              setIsAddProgramOpen(true);
            }}
            className="col-span-2 sm:col-auto min-h-[44px] py-2.5 px-4 rounded-xl bg-[#0E7C86] hover:bg-teal-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition shadow-sm active:scale-95"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Assign Program</span>
          </button>
        </div>
      </div>

      {/* 2. Section Tabs: Thamheediyya vs Aliya */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="grid grid-cols-2 gap-2 w-full sm:w-auto">
          <button
            onClick={() => setActiveSection('thamheediyya')}
            className={`min-h-[44px] px-3 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 ${
              activeSection === 'thamheediyya'
                ? 'bg-[#0F2A4A] dark:bg-[#0E7C86] text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Layers className="w-4 h-4 text-[#0E7C86] dark:text-teal-200 shrink-0" />
            <span className="truncate">Thamheediyya (1 &amp; 2)</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 font-mono shrink-0">
              {currentSummitPrograms.filter(p => p.sectionId === 'thamheediyya').length}
            </span>
          </button>

          <button
            onClick={() => setActiveSection('aliya')}
            className={`min-h-[44px] px-3 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 ${
              activeSection === 'aliya'
                ? 'bg-[#0F2A4A] dark:bg-[#0E7C86] text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Layers className="w-4 h-4 text-[#C9A227] shrink-0" />
            <span className="truncate">Aliya (3, 4 &amp; 5)</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 font-mono shrink-0">
              {currentSummitPrograms.filter(p => p.sectionId === 'aliya').length}
            </span>
          </button>
        </div>

        {/* If Aliya, show Toggle between Matrix view and Cards view */}
        {activeSection === 'aliya' && (
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs self-end sm:self-auto">
            <button
              onClick={() => setAliyaViewMode('matrix')}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition ${
                aliyaViewMode === 'matrix'
                  ? 'bg-white dark:bg-slate-900 text-[#0F2A4A] dark:text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              <Table className="w-3.5 h-3.5 text-[#0E7C86]" />
              <span>Matrix</span>
            </button>
            <button
              onClick={() => setAliyaViewMode('cards')}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition ${
                aliyaViewMode === 'cards'
                  ? 'bg-white dark:bg-slate-900 text-[#0F2A4A] dark:text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-[#C9A227]" />
              <span>Cards</span>
            </button>
          </div>
        )}
      </div>

      {/* 3. SECTION A: THAMHEEDIYYA CONSOLE */}
      {activeSection === 'thamheediyya' && (
        <div className="space-y-4">
          <div className="p-3.5 sm:p-4 rounded-xl bg-teal-50/70 dark:bg-teal-950/20 border border-teal-200/60 dark:border-teal-900/40 text-xs text-teal-900 dark:text-teal-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#0E7C86] shrink-0 mt-0.5" />
              <span>
                <strong>Thamheediyya Rule:</strong> All programs assigned to this summit are automatically applied to <strong>all teams</strong>. Admin can adjust slot limits per team if required.
              </span>
            </div>
            <span className="font-mono font-bold text-xs shrink-0 self-end sm:self-auto px-2 py-0.5 rounded-md bg-teal-100/70 dark:bg-teal-900/40 text-[#0E7C86]">
              {sectionPrograms.length} Common Programs
            </span>
          </div>

          {sectionPrograms.length === 0 ? (
            <div className="p-6 sm:p-12 text-center bg-white dark:bg-[#0F1B2B] rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-400 space-y-2.5">
              <BookOpen className="w-8 h-8 sm:w-10 sm:h-10 text-slate-300 mx-auto" />
              <p className="font-semibold text-xs sm:text-sm text-slate-700 dark:text-slate-300">No programs assigned to Thamheediyya in this summit yet.</p>
              <button
                onClick={() => {
                  setAddMode(programLibrary.length > 0 ? 'library' : 'custom');
                  setIsAddProgramOpen(true);
                }}
                className="min-h-[44px] px-5 py-2.5 bg-[#0F2A4A] dark:bg-[#0E7C86] hover:bg-[#1E3A5F] text-white rounded-xl text-xs font-bold transition shadow-xs active:scale-95"
              >
                {programLibrary.length > 0 ? 'Pick from Program Library' : 'Create & Assign Program'}
              </button>
            </div>
          ) : (
            <>
              {/* MOBILE PROGRAM CARDS (< 768px) */}
              <div className="md:hidden space-y-3">
                {sectionPrograms.map(prog => {
                  const progEntries = entries.filter(e => e.programId === prog.id);
                  const fieldObj = fields.find(f => f.id === prog.fieldId);
                  const effectiveJudgeIds = getEffectiveAssignedJudgeIds(prog);
                  const teamSlotBadges = teams.map(team => {
                    const count = progEntries.filter(e => e.teamId === team.id).length;
                    const allowed = prog.teamAllocations?.[team.id]?.allowedCount ?? (prog.defaultAllowedPerTeam || 1);
                    return { team, count, allowed, isFilled: count >= allowed };
                  });

                  return (
                    <div
                      key={prog.id}
                      className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 shadow-xs space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <h4 className="font-bold text-sm text-slate-900 dark:text-white leading-snug">
                            {prog.name}
                          </h4>
                          <div className="flex items-center flex-wrap gap-1.5 mt-1 text-[11px] text-slate-500">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                              {fieldObj?.name || 'Foundational'}
                            </span>
                            <span className="font-mono uppercase">{prog.type} ({prog.defaultAllowedPerTeam}/team)</span>
                            <span>• {getEffectiveProgramTime(prog, activeSummit) || 'TBD'}</span>
                            <span className="inline-flex items-center gap-0.5 font-medium text-slate-700 dark:text-slate-300">
                              <MapPin className="w-3 h-3 text-[#0E7C86]" />
                              {getEffectiveProgramLocation(prog, activeSummit, fields) || 'Main Hall'}
                            </span>
                          </div>
                          {renderProgramTopicsSummary(prog, progEntries)}
                          {renderAssignedByTeamBadges(prog)}
                        </div>
                        <span className="px-2.5 py-1 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-[#0E7C86] dark:text-teal-300 font-mono font-bold text-xs shrink-0">
                          {progEntries.length} Reg
                        </span>
                      </div>

                      {/* Evaluators */}
                      <div className="flex items-center flex-wrap gap-1">
                        {effectiveJudgeIds.map(jId => {
                          const jObj = judges.find(x => x.id === jId);
                          return (
                            <span key={jId} className="px-1.5 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200/60 font-semibold text-[10px] inline-flex items-center gap-0.5">
                              <Gavel className="w-2.5 h-2.5" />
                              <span>{jObj?.name || jId}</span>
                            </span>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => handleOpenEditProgram(prog)}
                          className="text-[10px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded border border-amber-200 font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                        >
                          <Gavel className="w-2.5 h-2.5" />
                          <span>{effectiveJudgeIds.length > 0 ? '+ Edit Judge' : '+ Assign Judge'}</span>
                        </button>
                      </div>

                      {/* Team Slots Status */}
                      <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                        {teamSlotBadges.map(({ team, count, allowed, isFilled }) => (
                          <div
                            key={team.id}
                            className={`px-2 py-1.5 rounded-xl border flex items-center justify-between gap-1 font-mono font-bold ${
                              isFilled
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200/70'
                                : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200/80'
                            }`}
                          >
                            <span className="truncate font-sans text-[10px]">{team.name}</span>
                            <span>{count}/{allowed}</span>
                          </div>
                        ))}
                      </div>

                      {/* Quick Actions */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => handleOpenEditProgram(prog)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit className="w-3.5 h-3.5 text-[#0E7C86]" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenTopicsModal(prog)}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            (prog.topic || progEntries.some(e => e.topic))
                              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 text-amber-700 dark:text-amber-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <Tag className="w-3.5 h-3.5" />
                          <span>Topics</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenParticipantModal(prog)}
                          className="px-3 py-1.5 rounded-lg bg-[#0E7C86] text-white font-semibold text-xs inline-flex items-center gap-1 cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Students</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCancellingProgram(prog)}
                          className="ml-auto p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="Delete Permanently from Summit"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* DESKTOP PROGRAM TABLE (>= 768px) */}
              <div className="hidden md:block bg-white dark:bg-[#0F1B2B] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Program &amp; Field</th>
                      <th className="py-3 px-4">Format</th>
                      <th className="py-3 px-4">Time &amp; Venue</th>
                      <th className="py-3 px-4 text-center">Team Slots Status</th>
                      <th className="py-3 px-4 text-center">Total Registered</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                    {sectionPrograms.map(prog => {
                      const progEntries = entries.filter(e => e.programId === prog.id);
                      const fieldObj = fields.find(f => f.id === prog.fieldId);

                      // Check team slot status
                      let hasUnfilledSlot = false;
                      const teamSlotBadges = teams.map(team => {
                        const count = progEntries.filter(e => e.teamId === team.id).length;
                        const allowed = prog.teamAllocations?.[team.id]?.allowedCount ?? (prog.defaultAllowedPerTeam || 1);
                        if (count < allowed) hasUnfilledSlot = true;

                        return {
                          team,
                          count,
                          allowed,
                          isFilled: count >= allowed
                        };
                      });

                      return (
                        <tr key={prog.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900 dark:text-white text-sm">
                              {prog.name}
                            </div>
                            <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                              <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 font-semibold">
                                {fieldObj?.name || 'Foundational'}
                              </span>
                              <span>• Max: {prog.maxMarks || 10} pts</span>
                            </div>
                            {renderProgramTopicsSummary(prog, progEntries)}
                            {renderAssignedByTeamBadges(prog)}
                          </td>

                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono">
                              {prog.type} ({prog.defaultAllowedPerTeam}/team)
                            </span>
                          </td>

                          <td className="py-3 px-4 text-[11px]">
                            <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">{getEffectiveProgramTime(prog, activeSummit) || 'TBD'}</div>
                            <div className="text-slate-500 font-sans text-[11px] flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3 text-[#0E7C86] shrink-0" />
                              <span className="font-medium text-slate-700 dark:text-slate-300">{getEffectiveProgramLocation(prog, activeSummit, fields) || 'Main Hall'}</span>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1">
                              {(() => {
                                const effectiveJudgeIds = getEffectiveAssignedJudgeIds(prog);
                                return (
                                  <>
                                    {effectiveJudgeIds.map(jId => {
                                      const jObj = judges.find(x => x.id === jId);
                                      return (
                                        <span key={jId} className="px-1.5 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200/60 font-semibold text-[9px] inline-flex items-center gap-0.5" title={jObj?.name || jId}>
                                          <Gavel className="w-2.5 h-2.5" />
                                          <span className="truncate max-w-[110px]">{jObj?.name || jId}</span>
                                        </span>
                                      );
                                    })}
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEditProgram(prog)}
                                      className="text-[9px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-200 font-semibold hover:bg-amber-100 flex items-center gap-0.5 cursor-pointer"
                                    >
                                      <Gavel className="w-2.5 h-2.5" />
                                      <span>{effectiveJudgeIds.length > 0 ? '+ Edit Judge' : '+ Assign Judge'}</span>
                                    </button>
                                  </>
                                );
                              })()}
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <div className="flex flex-wrap items-center justify-center gap-1.5">
                              {teamSlotBadges.map(({ team, count, allowed, isFilled }) => (
                                <span
                                  key={team.id}
                                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold flex items-center gap-1 ${
                                    isFilled
                                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60'
                                      : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-300/80'
                                  }`}
                                  title={`${team.name}: ${count}/${allowed} registered`}
                                >
                                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: team.color }} />
                                  <span>{count}/{allowed}</span>
                                </span>
                              ))}
                            </div>
                            {hasUnfilledSlot && (
                              <div className="text-center text-[10px] text-amber-600 font-medium mt-1">
                                Unfilled team slots
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-4 text-center font-mono font-bold text-sm text-[#0F2A4A] dark:text-white">
                            {progEntries.length}
                          </td>

                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleOpenEditProgram(prog)}
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
                                title="Edit Event, Venue & Assign Judges"
                              >
                                <Edit className="w-3.5 h-3.5 text-[#0E7C86]" />
                              </button>

                              <button
                                onClick={() => handleOpenTopicsModal(prog)}
                                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 transition ${
                                  (prog.topic || progEntries.some(e => e.topic))
                                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 text-amber-700 dark:text-amber-300'
                                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                                }`}
                                title="Add or edit Topics for program / participants"
                              >
                                <Tag className="w-3.5 h-3.5" />
                                <span>Topics</span>
                              </button>

                              <button
                                onClick={() => handleOpenParticipantModal(prog)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#0E7C86] hover:bg-[#14919D] text-white font-semibold text-xs flex items-center gap-1 shadow-xs"
                                title="Manage enrolled students"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Students</span>
                              </button>

                              <button
                                onClick={() => setCancellingProgram(prog)}
                                className="p-1.5 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950/60 text-slate-400 hover:text-rose-600 transition"
                                title="Delete Permanently from Summit"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
            </>
          )}
        </div>
      )}

      {/* 4. SECTION B: ALIYA CONSOLE & ASSIGNMENT MATRIX */}
      {activeSection === 'aliya' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 text-xs text-amber-900 dark:text-amber-300 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#C9A227] shrink-0" />
              <span>
                <strong>Aliya Rules:</strong> Programs are organized by field (Communicative, Creative, etc.). Teams do not necessarily have identical programs. Use the matrix below to assign programs and configure participant counts per team.
              </span>
            </div>
          </div>

          {/* VIEW B1: ASSIGNMENT MATRIX */}
          {aliyaViewMode === 'matrix' && (
            <>
              {/* MOBILE MATRIX CARDS (< 768px) */}
              <div className="md:hidden space-y-3">
                {sectionPrograms.length === 0 ? (
                  <div className="p-8 text-center bg-white dark:bg-[#0F1B2B] rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-400 text-xs">
                    No programs assigned to Aliya for this summit yet. Click &quot;Assign Program&quot; above to pick from library.
                  </div>
                ) : (
                  sectionPrograms.map(prog => {
                    const fieldObj = fields.find(f => f.id === prog.fieldId);
                    const progEntries = entries.filter(e => e.programId === prog.id);
                    const effectiveJudgeIds = getEffectiveAssignedJudgeIds(prog);

                    return (
                      <div
                        key={prog.id}
                        className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 shadow-xs space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <h4 className="font-bold text-sm text-slate-900 dark:text-white leading-snug">
                              {prog.name}
                            </h4>
                            <div className="flex items-center flex-wrap gap-1.5 mt-1 text-[11px] text-slate-500">
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                                {fieldObj?.name || 'General'}
                              </span>
                              <span className="font-mono uppercase">{prog.type}</span>
                              <span>• {getEffectiveProgramTime(prog, activeSummit) || 'TBD'}</span>
                              <span className="inline-flex items-center gap-0.5 font-medium text-slate-700 dark:text-slate-300">
                                <MapPin className="w-3 h-3 text-[#0E7C86]" />
                                {getEffectiveProgramLocation(prog, activeSummit, fields) || 'Auditorium'}
                              </span>
                            </div>
                            {renderProgramTopicsSummary(prog, progEntries)}
                          </div>
                          <span className="px-2.5 py-1 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-[#0E7C86] dark:text-teal-300 font-mono font-bold text-xs shrink-0">
                            {progEntries.length} Reg
                          </span>
                        </div>

                        {/* Judges & Drive controls */}
                        <div className="flex flex-wrap items-center gap-1">
                          {effectiveJudgeIds.map(jId => {
                            const jObj = judges.find(x => x.id === jId);
                            return (
                              <span key={jId} className="px-1.5 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200/60 font-semibold text-[10px] inline-flex items-center gap-0.5">
                                <Gavel className="w-2.5 h-2.5" />
                                <span>{jObj?.name || jId}</span>
                              </span>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => handleOpenEditProgram(prog)}
                            className="text-[10px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded border border-amber-200 font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                          >
                            <Gavel className="w-2.5 h-2.5" />
                            <span>{effectiveJudgeIds.length > 0 ? '+ Edit Judge' : '+ Assign Judge'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const nextOn = !(prog.enableDriveUpload || prog.allowDriveUpload || prog.requiresDriveUpload);
                              updateProgram(
                                prog.id,
                                {
                                  enableDriveUpload: nextOn,
                                  allowDriveUpload: nextOn,
                                  requiresDriveUpload: nextOn,
                                  driveFolderUrl: prog.driveFolderUrl || DEFAULT_DRIVE_FOLDER_URL,
                                  driveScriptUrl: prog.driveScriptUrl || DEFAULT_APPS_SCRIPT_URL
                                },
                                currentUser?.username
                              );
                            }}
                            className={`text-[10px] px-2 py-0.5 rounded border font-semibold inline-flex items-center gap-0.5 cursor-pointer ${
                              (prog.enableDriveUpload || prog.allowDriveUpload || prog.requiresDriveUpload)
                                ? 'bg-teal-50 dark:bg-teal-950/40 text-[#0E7C86] dark:text-teal-300 border-teal-300'
                                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <UploadCloud className="w-2.5 h-2.5" />
                            <span>{(prog.enableDriveUpload || prog.allowDriveUpload || prog.requiresDriveUpload) ? 'Drive: ON' : '+ Drive'}</span>
                          </button>
                          {(prog.enableDriveUpload || prog.allowDriveUpload || prog.requiresDriveUpload) && (
                            <button
                              type="button"
                              onClick={() => setPreviewSubmissionsProg(prog)}
                              className="text-[10px] px-2 py-0.5 rounded border border-[#0E7C86]/40 bg-white dark:bg-slate-900 text-[#0E7C86] dark:text-teal-300 font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <Eye className="w-2.5 h-2.5" />
                              <span>Preview ({entries.filter(e => e.programId === prog.id && e.driveSubmission).length})</span>
                            </button>
                          )}
                        </div>

                        {/* Interactive Team Assignments & Slots */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {teams.map(team => {
                            const alloc = prog.teamAllocations?.[team.id] || { assigned: false, allowedCount: prog.defaultAllowedPerTeam || 1 };
                            const teamRegCount = progEntries.filter(e => e.teamId === team.id).length;
                            const isUnfilled = alloc.assigned && teamRegCount < alloc.allowedCount;

                            return (
                              <div
                                key={team.id}
                                className={`p-2 rounded-xl border space-y-1.5 ${
                                  alloc.assigned
                                    ? isUnfilled
                                      ? 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-300/80'
                                      : 'bg-teal-50/50 dark:bg-teal-950/20 border-teal-200 dark:border-teal-900/40'
                                    : 'bg-slate-50/70 dark:bg-slate-800/30 border-slate-200/70 dark:border-slate-800 opacity-75'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="flex items-center gap-1 font-bold text-[11px] truncate">
                                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: team.color }} />
                                    <span className="truncate">{team.name}</span>
                                  </span>
                                  <input
                                    type="checkbox"
                                    checked={alloc.assigned}
                                    onChange={(e) => updateSummitProgramAllocation(
                                      prog.id,
                                      team.id,
                                      { assigned: e.target.checked, allowedCount: alloc.allowedCount },
                                      currentUser?.username
                                    )}
                                    className="rounded text-[#0E7C86] focus:ring-[#0E7C86]"
                                  />
                                </div>
                                {alloc.assigned ? (
                                  <div className="flex items-center justify-between gap-1 text-[10px]">
                                    <input
                                      type="number"
                                      min="1"
                                      max="10"
                                      value={alloc.allowedCount}
                                      onChange={(e) => updateSummitProgramAllocation(
                                        prog.id,
                                        team.id,
                                        { assigned: true, allowedCount: e.target.value },
                                        currentUser?.username
                                      )}
                                      className="w-10 p-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-mono font-bold"
                                    />
                                    <span className={`font-mono font-bold ${isUnfilled ? 'text-amber-600' : 'text-teal-600'}`}>
                                      {teamRegCount}/{alloc.allowedCount}
                                    </span>
                                  </div>
                                ) : (
                                  <div className="text-[10px] text-slate-400">Off</div>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {/* Quick Actions */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                          <button
                            type="button"
                            onClick={() => handleOpenEditProgram(prog)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit className="w-3.5 h-3.5 text-[#0E7C86]" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => bulkAssignSummitProgramToAllTeams(prog.id, prog.defaultAllowedPerTeam || 1, currentUser?.username)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                          >
                            All Teams
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenTopicsModal(prog)}
                            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                              (prog.topic || progEntries.some(e => e.topic))
                                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 text-amber-700 dark:text-amber-300'
                                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <Tag className="w-3.5 h-3.5" />
                            <span>Topics</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenParticipantModal(prog)}
                            className="px-3 py-1.5 rounded-lg bg-[#0E7C86] text-white font-semibold text-xs inline-flex items-center gap-1 cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Students</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setCancellingProgram(prog)}
                            className="ml-auto p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            title="Delete Permanently from Summit"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* DESKTOP MATRIX TABLE (>= 768px) */}
              <div className="hidden md:block bg-white dark:bg-[#0F1B2B] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3.5 px-4 min-w-[240px]">Program (Field)</th>
                      <th className="py-3.5 px-3 text-center">Type</th>
                      {teams.map(team => (
                        <th key={team.id} className="py-3.5 px-3 text-center min-w-[130px]">
                          <div className="flex items-center justify-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: team.color }} />
                            <span>{team.name}</span>
                          </div>
                        </th>
                      ))}
                      <th className="py-3.5 px-4 text-center">Total Reg.</th>
                      <th className="py-3.5 px-4 text-right">Quick Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                    {sectionPrograms.length === 0 ? (
                      <tr>
                        <td colSpan={teams.length + 4} className="py-12 text-center text-slate-400">
                          No programs assigned to Aliya for this summit yet. Click &quot;Assign Program&quot; above to pick from library.
                        </td>
                      </tr>
                    ) : (
                      sectionPrograms.map(prog => {
                        const fieldObj = fields.find(f => f.id === prog.fieldId);
                        const progEntries = entries.filter(e => e.programId === prog.id);

                        return (
                          <tr key={prog.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            {/* Program Info */}
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900 dark:text-white text-sm">
                                {prog.name}
                              </div>
                              <div className="text-[11px] text-slate-400 flex items-center flex-wrap gap-1.5 mt-0.5">
                                <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 font-semibold">
                                  {fieldObj?.name || 'General'}
                                </span>
                                <span>• {getEffectiveProgramTime(prog, activeSummit) || 'TBD'}</span>
                                <span className="flex items-center gap-0.5 text-slate-500 font-medium">
                                  <MapPin className="w-2.5 h-2.5 text-[#0E7C86]" />
                                  <span>{getEffectiveProgramLocation(prog, activeSummit, fields) || 'Auditorium'}</span>
                                </span>
                              </div>
                              {renderProgramTopicsSummary(prog, progEntries)}
                              {/* Judges pill list */}
                              <div className="mt-1 flex flex-wrap items-center gap-1">
                                {(() => {
                                  const effectiveJudgeIds = getEffectiveAssignedJudgeIds(prog);
                                  return (
                                    <>
                                      {effectiveJudgeIds.map(jId => {
                                        const jObj = judges.find(x => x.id === jId);
                                        return (
                                          <span key={jId} className="px-1.5 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200/60 font-semibold text-[9px] inline-flex items-center gap-0.5" title={jObj?.name || jId}>
                                            <Gavel className="w-2.5 h-2.5" />
                                            <span className="truncate max-w-[110px]">{jObj?.name || jId}</span>
                                          </span>
                                        );
                                      })}
                                      <button
                                        type="button"
                                        onClick={() => handleOpenEditProgram(prog)}
                                        className="text-[9px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-200 font-semibold hover:bg-amber-100 flex items-center gap-0.5 cursor-pointer"
                                      >
                                        <Gavel className="w-2.5 h-2.5" />
                                        <span>{effectiveJudgeIds.length > 0 ? '+ Edit Judge' : '+ Assign Judge'}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const nextOn = !(prog.enableDriveUpload || prog.allowDriveUpload || prog.requiresDriveUpload);
                                          updateProgram(
                                            prog.id,
                                            {
                                              enableDriveUpload: nextOn,
                                              allowDriveUpload: nextOn,
                                              requiresDriveUpload: nextOn,
                                              driveFolderUrl: prog.driveFolderUrl || DEFAULT_DRIVE_FOLDER_URL,
                                              driveScriptUrl: prog.driveScriptUrl || DEFAULT_APPS_SCRIPT_URL
                                            },
                                            currentUser?.username
                                          );
                                        }}
                                        className={`text-[9px] px-1.5 py-0.5 rounded border font-semibold flex items-center gap-0.5 cursor-pointer ${
                                          (prog.enableDriveUpload || prog.allowDriveUpload || prog.requiresDriveUpload)
                                            ? 'bg-teal-50 dark:bg-teal-950/40 text-[#0E7C86] dark:text-teal-300 border-teal-300'
                                            : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                        }`}
                                        title="Toggle Google Drive File Upload for students"
                                      >
                                        <UploadCloud className="w-2.5 h-2.5" />
                                        <span>{(prog.enableDriveUpload || prog.allowDriveUpload || prog.requiresDriveUpload) ? 'Drive Upload: ON' : '+ Enable Drive Upload'}</span>
                                      </button>
                                      {(prog.enableDriveUpload || prog.allowDriveUpload || prog.requiresDriveUpload) && (
                                        <button
                                          type="button"
                                          onClick={() => setPreviewSubmissionsProg(prog)}
                                          className="text-[9px] px-1.5 py-0.5 rounded border border-[#0E7C86]/40 bg-white dark:bg-slate-900 text-[#0E7C86] dark:text-teal-300 font-semibold flex items-center gap-0.5 cursor-pointer hover:bg-teal-50"
                                          title="Preview student Drive submissions"
                                        >
                                          <Eye className="w-2.5 h-2.5" />
                                          <span>Preview ({entries.filter(e => e.programId === prog.id && e.driveSubmission).length})</span>
                                        </button>
                                      )}
                                    </>
                                  );
                                })()}
                              </div>
                            </td>

                            <td className="py-3 px-3 text-center font-mono">
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800">
                                {prog.type}
                              </span>
                            </td>

                            {/* Team Columns (Assignment Toggle + Slot Limit) */}
                            {teams.map(team => {
                              const alloc = prog.teamAllocations?.[team.id] || { assigned: false, allowedCount: prog.defaultAllowedPerTeam || 1 };
                              const teamRegCount = progEntries.filter(e => e.teamId === team.id).length;
                              const isUnfilled = alloc.assigned && teamRegCount < alloc.allowedCount;

                              return (
                                <td key={team.id} className="py-3 px-3 text-center">
                                  <div className={`p-2 rounded-xl border flex flex-col items-center gap-1.5 transition ${
                                    alloc.assigned
                                      ? isUnfilled
                                        ? 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-300/80'
                                        : 'bg-teal-50/50 dark:bg-teal-950/20 border-teal-200 dark:border-teal-900/40'
                                      : 'bg-slate-50/50 dark:bg-slate-800/20 border-transparent opacity-60'
                                  }`}>
                                    <label className="flex items-center gap-1.5 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={alloc.assigned}
                                        onChange={(e) => updateSummitProgramAllocation(
                                          prog.id,
                                          team.id,
                                          { assigned: e.target.checked, allowedCount: alloc.allowedCount },
                                          currentUser?.username
                                        )}
                                        className="rounded text-[#0E7C86] focus:ring-[#0E7C86]"
                                      />
                                      <span className="text-[11px] font-bold">
                                        {alloc.assigned ? 'Assigned' : 'Off'}
                                      </span>
                                    </label>

                                    {alloc.assigned && (
                                      <div className="flex items-center gap-1 text-[11px]">
                                        <input
                                          type="number"
                                          min="1"
                                          max="10"
                                          value={alloc.allowedCount}
                                          onChange={(e) => updateSummitProgramAllocation(
                                            prog.id,
                                            team.id,
                                            { assigned: true, allowedCount: e.target.value },
                                            currentUser?.username
                                          )}
                                          className="w-10 p-0.5 rounded border border-slate-300 dark:border-slate-700 text-center font-mono font-bold"
                                          title="Allowed participant slots"
                                        />
                                        <span className={`font-mono text-[10px] font-bold ${isUnfilled ? 'text-amber-600' : 'text-teal-600'}`}>
                                          ({teamRegCount}/{alloc.allowedCount})
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </td>
                              );
                            })}

                            {/* Total Registered */}
                            <td className="py-3 px-4 text-center font-mono font-bold text-sm text-[#0F2A4A] dark:text-white">
                              {progEntries.length}
                            </td>

                            {/* Quick Matrix Row Actions */}
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  onClick={() => handleOpenEditProgram(prog)}
                                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
                                  title="Edit Event, Venue & Assign Judges"
                                >
                                  <Edit className="w-3.5 h-3.5 text-[#0E7C86]" />
                                </button>
                                <button
                                  onClick={() => bulkAssignSummitProgramToAllTeams(prog.id, prog.defaultAllowedPerTeam || 1, currentUser?.username)}
                                  className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300"
                                  title="Assign to all 4 teams"
                                >
                                  All Teams
                                </button>
                                <button
                                  onClick={() => handleOpenTopicsModal(prog)}
                                  className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 ${
                                    (prog.topic || progEntries.some(e => e.topic))
                                      ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-300'
                                      : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                                  }`}
                                  title="Add or edit Topics"
                                >
                                  <Tag className="w-3 h-3" />
                                  <span>Topics</span>
                                </button>
                                <button
                                  onClick={() => handleOpenParticipantModal(prog)}
                                  className="p-1.5 rounded-lg bg-[#0E7C86] hover:bg-[#14919D] text-white"
                                  title="Manage Students"
                                >
                                  <UserCheck className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => setCancellingProgram(prog)}
                                  className="p-1.5 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950/60 text-slate-400 hover:text-rose-600 transition"
                                  title="Delete Permanently from Summit"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            </>
          )}

          {/* VIEW B2: CARDS LIST */}
          {aliyaViewMode === 'cards' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sectionPrograms.map(prog => {
                const progEntries = entries.filter(e => e.programId === prog.id);
                const fieldObj = fields.find(f => f.id === prog.fieldId);

                return (
                  <div
                    key={prog.id}
                    className="p-5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-[#334E73] dark:text-blue-300 font-mono">
                          {fieldObj?.name || 'Communicative / Creative'}
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-400">
                          {progEntries.length} Participants
                        </span>
                      </div>

                      <h4 className="font-bold text-slate-900 dark:text-white text-base">
                        {prog.name}
                      </h4>

                      <div className="flex items-center flex-wrap gap-2 text-xs text-slate-500">
                        <span className="font-mono">{getEffectiveProgramTime(prog, activeSummit) || 'TBD'}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                          <MapPin className="w-3.5 h-3.5 text-[#0E7C86]" />
                          <span>{getEffectiveProgramLocation(prog, activeSummit, fields) || 'Auditorium'}</span>
                        </span>
                      </div>

                      {renderProgramTopicsSummary(prog, progEntries)}
                      {renderAssignedByTeamBadges(prog)}

                      {/* Evaluator Judges badges */}
                      <div className="flex items-center flex-wrap gap-1 pt-1">
                        <span className="text-[10px] text-slate-400 font-semibold mr-1">Evaluators:</span>
                        {(() => {
                          const effectiveJudgeIds = getEffectiveAssignedJudgeIds(prog);
                          return (
                            <>
                              {effectiveJudgeIds.map(jId => {
                                const jObj = judges.find(x => x.id === jId);
                                return (
                                  <span key={jId} className="px-1.5 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200/60 font-semibold text-[10px] inline-flex items-center gap-0.5">
                                    <Gavel className="w-2.5 h-2.5" />
                                    <span>{jObj?.name || jId}</span>
                                  </span>
                                );
                              })}
                              <button
                                type="button"
                                onClick={() => handleOpenEditProgram(prog)}
                                className="text-[10px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded border border-amber-200 font-semibold hover:bg-amber-100 inline-flex items-center gap-0.5 cursor-pointer"
                              >
                                <Gavel className="w-2.5 h-2.5" />
                                <span>{effectiveJudgeIds.length > 0 ? '+ Edit Judge' : '+ Assign Judge'}</span>
                              </button>
                            </>
                          );
                        })()}
                      </div>

                      {/* Team breakdown */}
                      <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
                        {teams.map(t => {
                          const alloc = prog.teamAllocations?.[t.id];
                          const reg = progEntries.filter(e => e.teamId === t.id).length;

                          return (
                            <div key={t.id} className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between">
                              <span className="flex items-center gap-1.5 truncate">
                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: t.color }} />
                                <span>{t.name}</span>
                              </span>
                              <span className="font-mono font-bold text-[11px]">
                                {alloc?.assigned ? `${reg}/${alloc.allowedCount}` : 'Not Assigned'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleOpenEditProgram(prog)}
                          className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs flex items-center gap-1"
                        >
                          <Edit className="w-3.5 h-3.5 text-[#0E7C86]" />
                          <span>Edit &amp; Judges</span>
                        </button>
                        <button
                          onClick={() => handleOpenTopicsModal(prog)}
                          className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 ${
                            (prog.topic || progEntries.some(e => e.topic))
                              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 text-amber-700 dark:text-amber-300'
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                          title="Add or edit Topics"
                        >
                          <Tag className="w-3.5 h-3.5" />
                          <span>Topics</span>
                        </button>
                        <button
                          onClick={() => handleOpenParticipantModal(prog)}
                          className="px-3 py-1.5 rounded-xl bg-[#0E7C86] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Students</span>
                        </button>
                      </div>

                      <button
                        onClick={() => setCancellingProgram(prog)}
                        className="p-1.5 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950/60 text-slate-400 hover:text-rose-600 transition"
                        title="Delete Permanently from Summit"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MODAL: EDIT PROGRAM, VENUE & ASSIGN JUDGES */}
      {editingProgram && (
        <Modal
          isOpen={true}
          onClose={() => setEditingProgram(null)}
          title={`Edit Event & Assign Judges: ${editingProgram.name}`}
          maxWidth="max-w-xl"
        >
          <form onSubmit={handleSaveEditProgram} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Program / Event Name</label>
              <input
                type="text"
                required
                value={editProgForm.name}
                onChange={(e) => setEditProgForm(prev => ({ ...prev, name: e.target.value }))}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">Location / Venue</label>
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
                        onClick={() => setEditProgForm(prev => ({ ...prev, stage: fieldLocHint }))}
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
                    onChange={(e) => setEditProgForm(prev => ({ ...prev, stage: e.target.value }))}
                    placeholder="e.g., Communication Hall, Auditorium Stage..."
                    className="w-full p-2.5 pl-8 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                  />
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-2.5 top-3" />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">Scheduled Time</label>
                  {activeSummitDefaultTime && editProgForm.time !== activeSummitDefaultTime && (
                    <button
                      type="button"
                      onClick={() => setEditProgForm(prev => ({ ...prev, time: activeSummitDefaultTime }))}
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
                    onChange={(e) => setEditProgForm(prev => ({ ...prev, time: e.target.value }))}
                    placeholder={activeSummitDefaultTime || '10:00 AM'}
                    className="w-full p-2.5 pl-8 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                  <Clock className="w-4 h-4 text-slate-400 absolute left-2.5 top-3" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Max Marks (Points)</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={editProgForm.maxMarks}
                  onChange={(e) => setEditProgForm(prev => ({ ...prev, maxMarks: e.target.value }))}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Allowed Slots / Team</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={editProgForm.defaultAllowedPerTeam}
                  onChange={(e) => setEditProgForm(prev => ({ ...prev, defaultAllowedPerTeam: e.target.value }))}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                Program Topic / Theme (Optional)
              </label>
              <input
                type="text"
                value={editProgForm.topic || ''}
                onChange={(e) => setEditProgForm(prev => ({ ...prev, topic: e.target.value }))}
                placeholder="e.g. Digital Media Ethics & Society"
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>

            {/* GOOGLE DRIVE FILE UPLOAD SETTINGS */}
            <div className="space-y-2.5 p-3.5 rounded-xl bg-teal-50/50 dark:bg-teal-950/20 border border-[#0E7C86]/25">
              <label className="flex items-center gap-2.5 cursor-pointer font-bold text-[#0F2A4A] dark:text-white">
                <input
                  type="checkbox"
                  checked={Boolean(editProgForm.enableDriveUpload)}
                  onChange={(e) => setEditProgForm(prev => ({ ...prev, enableDriveUpload: e.target.checked }))}
                  className="rounded text-[#0E7C86] focus:ring-[#0E7C86] w-4 h-4"
                />
                <UploadCloud className="w-4 h-4 text-[#0E7C86]" />
                <span>Enable File Upload (Google Drive)</span>
              </label>
              <p className="text-[11px] text-slate-500">
                Allows assigned students to upload Video, PDF, or Photo submissions directly to Google Drive for Judge &amp; Official streaming.
              </p>
              {editProgForm.enableDriveUpload && (
                <div className="space-y-2 pt-1">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                      Target Google Drive Folder URL
                    </label>
                    <input
                      type="url"
                      value={editProgForm.driveFolderUrl}
                      onChange={(e) => setEditProgForm(prev => ({ ...prev, driveFolderUrl: e.target.value }))}
                      className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                      Apps Script Web App Bridge URL
                    </label>
                    <input
                      type="url"
                      value={editProgForm.driveScriptUrl}
                      onChange={(e) => setEditProgForm(prev => ({ ...prev, driveScriptUrl: e.target.value }))}
                      className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* ASSIGN JUDGES CHECKBOX LIST */}
            <div className="space-y-2 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Gavel className="w-4 h-4 text-[#0E7C86]" />
                  <span>Assign Program Evaluators / Judges:</span>
                </label>
                <span className="text-[11px] text-slate-500 font-mono">
                  {editProgForm.assignedJudges.length} Selected
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Judges can be different for each program. Check the judges who will mark this specific event.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 max-h-48 overflow-y-auto">
                {judges.map(judge => {
                  const isChecked = editProgForm.assignedJudges.includes(judge.id);
                  return (
                    <label
                      key={judge.id}
                      className={`p-2.5 rounded-xl border flex items-center gap-2.5 cursor-pointer transition ${
                        isChecked
                          ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-300 dark:border-teal-700 text-[#0F2A4A] dark:text-white'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleJudgeSelection(judge.id, true)}
                        className="rounded text-[#0E7C86] focus:ring-[#0E7C86] w-4 h-4"
                      />
                      <div className="truncate text-xs">
                        <div className="font-bold truncate">{judge.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">@{judge.username}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProgram(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 rounded-xl font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#0F2A4A] hover:bg-[#1E3A5F] text-white rounded-xl font-semibold shadow-xs"
              >
                Save Changes
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL 2: COPY SUMMIT SETUP */}
      {isCopyModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => setIsCopyModalOpen(false)}
          title={`Copy Program Setup to ${activeSummit.name}`}
          maxWidth="max-w-md"
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-600 dark:text-slate-400">
              Select an existing summit to clone all its configured program library events, participant slot limits, and team assignment matrices into <strong>{activeSummit.name}</strong>.
            </p>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Source Summit to Copy From:
              </label>
              <select
                value={sourceSummitId}
                onChange={(e) => setSourceSummitId(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
              >
                {summits.filter(s => s.id !== selectedSummitId).map(s => (
                  <option key={s.id} value={s.id}>{s.name} ({s.month})</option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsCopyModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 rounded-xl font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteCopy}
                className="px-4 py-2 bg-[#0F2A4A] text-white rounded-xl font-semibold"
              >
                Clone Setup
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL 3: STUDENT ENROLMENT / NOMINATION MANAGER */}
      {managingProgram && (
        <Modal
          isOpen={true}
          onClose={() => setManagingProgram(null)}
          title={`Enrol Participants: ${managingProgram.name}`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-5 text-xs">
            {/* Header info */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-bold text-slate-900 dark:text-white text-sm block">
                  {managingProgram.name}
                </span>
                <span className="text-[11px] text-slate-400">
                  Section: <strong className="text-[#0E7C86]">{managingProgram.sectionId === 'aliya' ? 'Aliya' : 'Thamheediyya'}</strong> • Type: {managingProgram.type}
                </span>
                {renderAssignedByTeamBadges(managingProgram)}
              </div>

              {/* Team Selector */}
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
                  {teams.map(t => (
                    <option key={t.id} value={t.id}>{t.name}</option>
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

            {/* Existing Entries for this Team */}
            <div className="space-y-2">
              <h5 className="font-bold text-slate-900 dark:text-white flex items-center justify-between">
                <span>Current Enrolled Participants for {teams.find(t => t.id === managingTeamId)?.name}</span>
                <span className="font-mono text-slate-400">
                  Slots: {entries.filter(e => e.programId === managingProgram.id && e.teamId === managingTeamId).length} / {managingProgram.teamAllocations?.[managingTeamId]?.allowedCount ?? (managingProgram.defaultAllowedPerTeam || 1)}
                </span>
              </h5>

              <div className="max-h-44 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl divide-y">
                {entries.filter(e => e.programId === managingProgram.id && e.teamId === managingTeamId).length === 0 ? (
                  <div className="p-4 text-center text-slate-400">
                    No participants enrolled for this team yet.
                  </div>
                ) : (
                  entries.filter(e => e.programId === managingProgram.id && e.teamId === managingTeamId).map(entry => {
                    const st = students.find(s => s.id === entry.studentId);
                    const memberStudents = Array.isArray(entry.memberIds) && entry.memberIds.length > 0
                      ? entry.memberIds.map(id => students.find(s => s.id === id)).filter(Boolean)
                      : (st ? [st] : []);
                    const hasPlaceholderGroup = !entry.groupName || /^team\s+/i.test(entry.groupName.trim()) || /ensemble/i.test(entry.groupName);
                    const displayTitle = memberStudents.length > 0
                      ? memberStudents.map(m => m.name).join(', ')
                      : (!hasPlaceholderGroup ? entry.groupName : 'Participant');
                    const displaySub = memberStudents.length > 0
                      ? memberStudents.map(m => `${m.name}${m.cicNo ? ` (${m.cicNo})` : ''}`).join(' • ')
                      : (st?.cicNo || '');
                    const entrySub =
                      entry.driveSubmission &&
                      (!entry.driveSubmission.programId || entry.driveSubmission.programId === managingProgram.id)
                        ? entry.driveSubmission
                        : null;
                    return (
                      <div key={entry.id} className="p-2.5 space-y-2 hover:bg-slate-50 dark:hover:bg-slate-800">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5 flex-wrap">
                              <span>{displayTitle}</span>
                              {entry.chestNo && (
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                  #{entry.chestNo}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {entry.memberIds ? `${memberStudents.length} members • ${displaySub}` : st?.cicNo}
                            </div>
                            {entry.topic && editingTopicEntryId !== entry.id && (
                              <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/40 border border-[#0E7C86]/30 text-[#0E7C86] dark:text-teal-300 text-[10px] font-bold">
                                <span>Topic: {entry.topic}</span>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTopicEntryId(entry.id);
                                setEditingTopicValue(entry.topic || '');
                              }}
                              className="px-2 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-[#0E7C86] dark:text-teal-300 hover:bg-teal-100 text-[10px] font-bold transition"
                            >
                              {entry.topic ? 'Edit Topic' : '+ Topic'}
                            </button>
                            <button
                              type="button"
                              onClick={() => removeStudentEntry(entry.id, currentUser?.username)}
                              className="px-2 py-1 rounded-lg text-rose-600 hover:bg-rose-50 text-[11px] font-semibold transition"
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
                              placeholder="Enter assigned topic / title..."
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
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTopicEntryId(null);
                                setEditingTopicValue('');
                              }}
                              className="px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                        {entrySub && (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold text-[#0E7C86] dark:text-teal-300">
                                Submitted Work
                              </span>
                              <button
                                type="button"
                                onClick={() => updateEntrySubmission(entry.id, null, currentUser?.username)}
                                className="px-2 py-0.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                title="Delete student's uploaded Drive submission"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Delete Submission</span>
                              </button>
                            </div>
                            <DriveMediaPreview submission={entrySub} compact />
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Add New Participant Form */}
            <form onSubmit={handleAddParticipantSubmit} className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <h5 className="font-bold text-slate-900 dark:text-white">
                Enrol / Nominate New Participant
              </h5>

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

                if (managingProgram.type === 'group') {
                  return (
                    <div className="space-y-2">
                      <div>
                        <label className="block font-semibold mb-1">Group Ensemble Name</label>
                        <input
                          type="text"
                          value={groupNameInput}
                          onChange={(e) => setGroupNameInput(e.target.value)}
                          placeholder="e.g. Team A Senior Debaters"
                          className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
                        />
                      </div>
                      <label className="block font-semibold mb-1">
                        Select Group Members ({managingProgram.sectionId === 'aliya' ? 'Aliya' : managingProgram.sectionId === 'both' ? 'All Sections' : 'Thamheediyya'} • {teams.find(t => t.id === managingTeamId)?.name}):
                      </label>
                      <NomineePickerList
                        candidates={unnominated}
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
                        programFieldName={fieldsMap[managingProgram.fieldId]?.name || managingProgram.skill || managingProgram.category || ''}
                      />
                    </div>
                  );
                }

                return (
                  <div className="space-y-2">
                    <label className="block font-semibold mb-1">
                      Select Eligible Students ({managingProgram.sectionId === 'aliya' ? 'Aliya' : managingProgram.sectionId === 'both' ? 'All Sections' : 'Thamheediyya'}):
                    </label>
                    <NomineePickerList
                      candidates={unnominated}
                      alreadyNominatedCount={alreadyCount}
                      selectedIds={selectedStudentIds}
                      onToggleId={(id) =>
                        setSelectedStudentIds((prev) =>
                          prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                        )
                      }
                      searchQuery={participantSearch}
                      onSearchChange={setParticipantSearch}
                      classesMap={classesMap}
                      fieldsMap={fieldsMap}
                      programFieldId={managingProgram.fieldId || ''}
                      programFieldName={fieldsMap[managingProgram.fieldId]?.name || managingProgram.skill || managingProgram.category || ''}
                    />
                  </div>
                );
              })()}

              <div className="pt-1">
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Assigned Topic / Title (Optional)
                </label>
                <input
                  type="text"
                  value={participantTopicInput}
                  onChange={(e) => setParticipantTopicInput(e.target.value)}
                  placeholder="e.g. Modern Media Ethics / Contemporary Culture"
                  className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-[#0F2A4A] hover:bg-[#1E3A5F] text-white font-semibold rounded-xl transition"
              >
                Confirm Participant Enrolment
              </button>
            </form>
          </div>
        </Modal>
      )}

      {/* MANAGE TOPICS MODAL (FINE ARTS OFFICIALS) */}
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
              await updateProgram(
                topicsModalProg.id,
                { topic: (programTopicDraft || '').trim() },
                currentUser?.username || 'fine_arts'
              );
              const progEntries = (entries || []).filter((en) => en.programId === topicsModalProg.id);
              for (const en of progEntries) {
                const nextVal = (entryTopicDrafts[en.id] ?? en.topic ?? '').trim();
                if (nextVal !== (en.topic || '').trim() && typeof updateEntryTopic === 'function') {
                  await updateEntryTopic(en.id, nextVal, currentUser?.username || 'fine_arts');
                }
              }
              setTopicsModalProg(null);
              setAssignToast(`Saved topics for "${topicsModalProg.name}"!`);
              setTimeout(() => setAssignToast(''), 3000);
            }}
            className="space-y-4 text-xs"
          >
            <div className="p-3.5 rounded-xl bg-teal-50/60 dark:bg-teal-950/30 border border-[#0E7C86]/25 space-y-1.5">
              <label className="block font-bold text-[#0F2A4A] dark:text-white">
                Common Program Topic / Theme (Optional — visible to all contestants &amp; judges)
              </label>
              <input
                type="text"
                value={programTopicDraft}
                onChange={(e) => setProgramTopicDraft(e.target.value)}
                placeholder="Enter common topic for this program..."
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              />
            </div>

            <div className="space-y-2">
              <h5 className="font-bold text-[#0F2A4A] dark:text-white">
                Participant-Specific Topics ({(entries || []).filter((en) => en.programId === topicsModalProg.id).length} entries)
              </h5>
              <div className="max-h-64 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
                {(entries || []).filter((en) => en.programId === topicsModalProg.id).length === 0 ? (
                  <div className="p-5 text-center text-slate-400">
                    No participants enrolled yet. Use &ldquo;Students&rdquo; to assign participants or set a Common Program Topic above.
                  </div>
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
                        <div key={en.id} className="p-2.5 flex flex-col sm:flex-row sm:items-center gap-2">
                          <div className="sm:w-56 min-w-0 shrink-0">
                            <div className="font-bold text-slate-900 dark:text-white truncate">{label}</div>
                            <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
                              {tm?.name && <span className="font-semibold text-[#0E7C86]">{tm.name}</span>}
                              {en.chestNo && <span className="font-mono">#{en.chestNo}</span>}
                            </div>
                          </div>
                          <input
                            type="text"
                            value={entryTopicDrafts[en.id] ?? en.topic ?? ''}
                            onChange={(e) =>
                              setEntryTopicDrafts((prev) => ({ ...prev, [en.id]: e.target.value }))
                            }
                            placeholder="Assigned topic for this contestant..."
                            className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                          />
                        </div>
                      );
                    })
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setTopicsModalProg(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#14919D] text-white font-bold shadow-xs"
              >
                Save All Topics
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* PROGRAM SUBMISSIONS PREVIEW MODAL (FINE ARTS) */}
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
                    ? entry.memberIds
                        .map((id) => students.find((s) => s.id === id)?.name)
                        .filter(Boolean)
                        .join(', ')
                    : st?.name || entry.groupName || 'Participant';

                return (
                  <div
                    key={entry.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-white truncate">
                          {memberNames}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                          {st?.cicNo && <span>CIC {st.cicNo}</span>}
                          {teamObj && (
                            <span className="px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950/40 text-[#0E7C86] dark:text-teal-300 font-semibold text-[10px]">
                              {teamObj.name}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateEntrySubmission(entry.id, null, currentUser?.username)}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        title="Delete student's uploaded Drive submission"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Submission</span>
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

      {/* CONFIRM DELETE PROGRAM FROM SUMMIT */}
      {cancellingProgram && (
        <ConfirmDialog
          isOpen={true}
          title="Delete Program Permanently from Summit"
          message={`Are you sure you want to permanently delete "${cancellingProgram.name}" from ${activeSummit.name}? All student participant registrations for this program will be removed.`}
          confirmLabel="Delete Permanently"
          isDestructive={true}
          onConfirm={() => {
            cancelProgram(cancellingProgram.id, currentUser?.username);
            setCancellingProgram(null);
          }}
          onClose={() => setCancellingProgram(null)}
        />
      )}

      {/* PRINT FINE ARTS PROGRAM LIST MODAL */}
      {isPrintModalOpen && (
        <Modal
          isOpen={isPrintModalOpen}
          onClose={() => setIsPrintModalOpen(false)}
          title="Print Fine Arts Program List"
        >
          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Quick Filter Mode
              </label>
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
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Select Team
                </label>
                <select
                  value={printFilterValue}
                  onChange={(e) => setPrintFilterValue(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                >
                  <option value="all">All Teams (Grouped)</option>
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
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Select Section
                </label>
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
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Skill / Category Filter (Optional)
              </label>
              <select
                value={printSkillFilter}
                onChange={(e) => setPrintSkillFilter(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
              >
                <option value="all">All Skills</option>
                {availablePrintSkills.map((sk) => (
                  <option key={sk.id} value={sk.id}>
                    {sk.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsPrintModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold cursor-pointer"
              >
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

      {/* QUICK + NEW SUMMIT MODAL */}
      {isNewSummitModalOpen && (
        <Modal
          isOpen={isNewSummitModalOpen}
          onClose={() => setIsNewSummitModalOpen(false)}
          title="Create New Summit"
        >
          <form onSubmit={handleCreateQuickSummit} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Summit Name
              </label>
              <input
                type="text"
                required
                value={newSummitForm.name}
                onChange={(e) => setNewSummitForm({ ...newSummitForm, name: e.target.value })}
                placeholder="e.g., Summit 2"
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={newSummitForm.date}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    setNewSummitForm(prev => ({
                      ...prev,
                      date: nextDate,
                      registrationDeadline: nextDate ? `${nextDate}T18:00` : prev.registrationDeadline
                    }));
                  }}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Venue (Optional)
                </label>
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
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Event Time {newSummitForm.eventTime ? <span className="text-[#0E7C86]">({formatTimeTo12h(newSummitForm.eventTime)})</span> : null}
                </label>
                <input
                  type="time"
                  value={toTimeInputValue(newSummitForm.eventTime, '10:00')}
                  onChange={(e) => setNewSummitForm(prev => ({ ...prev, eventTime: formatTimeTo12h(e.target.value) || '10:00 AM' }))}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Registration Deadline
                </label>
                <input
                  type="datetime-local"
                  required
                  value={toDateTimeLocalInput(newSummitForm.registrationDeadline, newSummitForm.date)}
                  onChange={(e) => setNewSummitForm(prev => ({ ...prev, registrationDeadline: e.target.value }))}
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
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5 truncate">
                        {fld.name}
                      </label>
                      <input
                        type="text"
                        value={newSummitForm.fieldLocations?.[fld.id] || ''}
                        onChange={(e) =>
                          setNewSummitForm((prev) => ({
                            ...prev,
                            fieldLocations: {
                              ...(prev.fieldLocations || {}),
                              [fld.id]: e.target.value
                            }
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
              <button
                type="button"
                onClick={() => setIsNewSummitModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0E7C86] text-white font-bold cursor-pointer"
              >
                Create Summit
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
