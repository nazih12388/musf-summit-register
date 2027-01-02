import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { Modal } from '../common/Modal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { sortSummitsLatestFirst } from '../../utils/summitSchedule';
import {
  Gavel,
  UserPlus,
  Edit,
  Trash2,
  Calendar,
  CheckCircle,
  KeyRound,
  ShieldCheck,
  Lock,
  Unlock,
  Sparkles,
  CheckSquare,
  Square,
  Search,
  AlertCircle,
  FileText,
  Clock,
  Check,
  Eye,
  EyeOff,
  X,
  Plus,
  Printer
} from 'lucide-react';
import { getSectionDisplayName } from '../../utils/classSection';
import { printJudgeCredentials } from '../../utils/programListPrint';
import { DrivePhotoField } from '../common/DrivePhotoField';
import { DriveAvatar } from '../common/DriveAvatar';

export const JudgeManagement = () => {
  const {
    judges = [],
    unionOfficials = [],
    students = [],
    programs = [],
    summits = [],
    sections = [],
    settings = {},
    updateSettings,
    addJudge,
    updateJudge,
    updateUnionOfficial,
    deleteJudge,
    toggleJudgeRestrictions
  } = useApp();
  const { currentUser } = useAuth();

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingJudge, setEditingJudge] = useState(null);
  const [deletingJudgeId, setDeletingJudgeId] = useState(null);
  const [selectedSummitId, setSelectedSummitId] = useState('all');

  // Add form
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('judge123');
  const [unrestricted, setUnrestricted] = useState(false);
  const [assignedSummits, setAssignedSummits] = useState([]);
  const [assignedPrograms, setAssignedPrograms] = useState([]);
  const [allowMarkEditing, setAllowMarkEditing] = useState(true);
  const [programSearch, setProgramSearch] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [directoryPickMode, setDirectoryPickMode] = useState('new'); // 'new' | 'directory'
  const [directorySearch, setDirectorySearch] = useState('');
  const [selectedDirectoryEntry, setSelectedDirectoryEntry] = useState(null);

  const displayedJudges = useMemo(() => {
    const map = new Map();
    (judges || []).forEach((j) => {
      const key = j.officialId || (j.username ? `u:${j.username.toLowerCase()}` : j.id);
      if (!map.has(key)) map.set(key, j);
    });
    (unionOfficials || []).forEach((o) => {
      const rolesArr = Array.isArray(o.roles) ? o.roles : (o.role ? [o.role] : []);
      if (!rolesArr.includes('judge') && o.role !== 'judge') return;
      const key = o.id || (o.username ? `u:${o.username.toLowerCase()}` : `judge_${o.id}`);
      const linked = (judges || []).find(
        (j) => j.id === o.judgeId || j.officialId === o.id || (o.username && j.username?.toLowerCase() === o.username.toLowerCase())
      );
      if (!linked && !map.has(key)) {
        map.set(key, {
          id: o.judgeId || `judge_${o.id}`,
          officialId: o.id,
          name: o.name,
          username: o.username || o.userId,
          password: o.password || o.initialPassword || '',
          initialPassword: o.initialPassword || o.password || '',
          photoUrl: o.photoUrl || o.photo || '',
          role: 'judge',
          roles: rolesArr,
          unrestricted: false,
          allowMarkEditing: true,
          assignedPrograms: [],
          assignedSummits: []
        });
      } else if (linked) {
        map.set(key, {
          ...linked,
          password: linked.password || linked.initialPassword || o.password || o.initialPassword || '',
          initialPassword: linked.initialPassword || o.initialPassword || linked.password || '',
          roles: rolesArr
        });
      }
    });
    return Array.from(map.values());
  }, [judges, unionOfficials]);

  // Edit form
  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editUnrestricted, setEditUnrestricted] = useState(false);
  const [editAssignedSummits, setEditAssignedSummits] = useState([]);
  const [editAssignedPrograms, setEditAssignedPrograms] = useState([]);
  const [editAllowMarkEditing, setEditAllowMarkEditing] = useState(true);
  const [editProgramSearch, setEditProgramSearch] = useState('');
  const [editPhotoUrl, setEditPhotoUrl] = useState('');

  const globalRestrictionsEnforced = settings?.enforceJudgeRestrictions !== false;
  const globalMarkEditingAllowed = settings?.allowJudgeMarkEditing !== false;
  const fairJudgingModeActive = Boolean(settings?.fairJudgingMode);
  const maxProgramsLimit = settings?.maxProgramsPerStudent || 0;

  const handleToggleGlobalRestrictions = () => {
    const nextVal = !globalRestrictionsEnforced;
    updateSettings({ enforceJudgeRestrictions: nextVal }, currentUser?.username || 'admin');
  };

  const handleToggleGlobalMarkEditing = () => {
    const nextVal = !globalMarkEditingAllowed;
    updateSettings({ allowJudgeMarkEditing: nextVal }, currentUser?.username || 'admin');
  };

  const handleToggleFairJudging = () => {
    const nextVal = !fairJudgingModeActive;
    updateSettings({
      fairJudgingMode: nextVal,
      hideTeamFromJudges: nextVal
    }, currentUser?.username || 'fine_arts');
  };

  const handleMaxProgramsChange = (val) => {
    const num = Math.max(0, Math.min(10, Number(val) || 0));
    updateSettings({ maxProgramsPerStudent: num }, currentUser?.username || 'fine_arts');
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    if (!name || !username) return;
    if (directoryPickMode === 'directory' && selectedDirectoryEntry?.kind === 'official') {
      const off = selectedDirectoryEntry.data;
      const prevRoles = Array.isArray(off.roles) ? off.roles : (off.role ? [off.role] : []);
      const nextRoles = Array.from(new Set([...prevRoles, 'judge']));
      const targetJudgeId = off.judgeId || `judge_${off.id}`;
      if (typeof updateUnionOfficial === 'function') {
        await updateUnionOfficial(off.id, {
          roles: nextRoles,
          judgeId: targetJudgeId,
          ...(photoUrl.trim() ? { photoUrl: photoUrl.trim() } : {})
        }, currentUser?.username);
      }
      await addJudge({
        id: targetJudgeId,
        officialId: off.id,
        name,
        username,
        password: password || off.initialPassword || 'judge123',
        photoUrl: photoUrl.trim(),
        unrestricted,
        assignedSummits: unrestricted ? [] : assignedSummits,
        assignedPrograms: unrestricted ? [] : assignedPrograms,
        allowMarkEditing
      }, currentUser?.username);
    } else {
      await addJudge({
        name,
        username,
        password,
        studentId: selectedDirectoryEntry?.kind === 'student' ? selectedDirectoryEntry.data?.id : undefined,
        photoUrl: photoUrl.trim(),
        unrestricted,
        assignedSummits: unrestricted ? [] : assignedSummits,
        assignedPrograms: unrestricted ? [] : assignedPrograms,
        allowMarkEditing
      }, currentUser?.username);
    }
    setIsAddOpen(false);
    setName('');
    setUsername('');
    setPassword('judge123');
    setPhotoUrl('');
    setUnrestricted(false);
    setAssignedSummits([]);
    setAssignedPrograms([]);
    setAllowMarkEditing(true);
    setProgramSearch('');
    setDirectoryPickMode('new');
    setDirectorySearch('');
    setSelectedDirectoryEntry(null);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingJudge) return;
    const updates = {
      name: editName,
      username: editUsername,
      photoUrl: editPhotoUrl.trim(),
      unrestricted: editUnrestricted,
      assignedSummits: editUnrestricted ? [] : editAssignedSummits,
      assignedPrograms: editUnrestricted ? [] : editAssignedPrograms,
      allowMarkEditing: editAllowMarkEditing
    };
    if (editPassword) updates.password = editPassword;

    await updateJudge(editingJudge.id, updates, currentUser?.username);
    setEditingJudge(null);
  };

  const getJudgeAssignedProgramIds = (judge) => {
    if (!judge) return [];
    return Array.from(
      new Set([
        ...(Array.isArray(judge.assignedPrograms) ? judge.assignedPrograms : []),
        ...programs
          .filter(
            (p) =>
              p.assignedJudges?.includes(judge.id) ||
              p.assignedJudgeIds?.includes(judge.id) ||
              p.judgeId === judge.id
          )
          .map((p) => p.id)
      ])
    );
  };

  const openEditModal = (judge) => {
    setEditingJudge(judge);
    setEditName(judge.name);
    setEditUsername(judge.username);
    setEditPassword('');
    setEditPhotoUrl(judge.photoUrl || judge.photo || '');
    setEditUnrestricted(Boolean(judge.unrestricted));
    setEditAssignedSummits(judge.assignedSummits || []);
    setEditAssignedPrograms(getJudgeAssignedProgramIds(judge));
    setEditAllowMarkEditing(judge.allowMarkEditing !== false);
    setEditProgramSearch('');
  };

  const filteredProgramsAdd = programs.filter(p => {
    // If specific summits are selected, only show programs of those summits
    if (assignedSummits.length > 0 && !assignedSummits.includes(p.summitId)) return false;
    return (
      p.name.toLowerCase().includes(programSearch.toLowerCase()) ||
      (p.code && p.code.toLowerCase().includes(programSearch.toLowerCase()))
    );
  });

  const filteredProgramsEdit = programs.filter(p => {
    if (editAssignedSummits.length > 0 && !editAssignedSummits.includes(p.summitId)) return false;
    return (
      p.name.toLowerCase().includes(editProgramSearch.toLowerCase()) ||
      (p.code && p.code.toLowerCase().includes(editProgramSearch.toLowerCase()))
    );
  });

  return (
    <div className="space-y-6">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Gavel className="w-5 h-5 text-emerald-600" />
            <span>Judges &amp; evaluators</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {judges.length} active
            </span>
          </h3>
          <p className="text-xs text-slate-500">
            Allocate summits and events to judges, manage scoring permissions, and restrict/unrestrict score editing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() =>
              printJudgeCredentials({
                judges: displayedJudges,
                programs,
                summits,
                selectedSummitId,
                unionOfficials
              })
            }
            className="min-h-[40px] py-2 px-3.5 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white font-semibold text-xs flex items-center gap-1.5 transition shadow-xs cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print jury credentials</span>
          </button>

          <button
            onClick={() => {
              setIsAddOpen(true);
              setUnrestricted(false);
              setAssignedSummits([]);
              setAssignedPrograms([]);
              setAllowMarkEditing(true);
            }}
            className="min-h-[44px] py-2 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center gap-1.5 transition shadow-xs cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add judge</span>
          </button>
        </div>
      </div>

      {/* Global Judge Policy Banners (Restrictions & Mark Editing) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Policy 1: Program & Summit Allocation Enforcement */}
        <div className={`p-4 rounded-2xl border transition flex flex-col justify-between gap-3 ${
          globalRestrictionsEnforced
            ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/50'
            : 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/50'
        }`}>
          <div className="flex items-start gap-3">
            <div className={`p-2 rounded-xl shrink-0 ${
              globalRestrictionsEnforced
                ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300'
                : 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300'
            }`}>
              {globalRestrictionsEnforced ? <Lock className="w-5 h-5" /> : <Unlock className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                  Summit &amp; Program Restriction
                </h4>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                  globalRestrictionsEnforced
                    ? 'bg-amber-200 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200'
                    : 'bg-emerald-200 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200'
                }`}>
                  {globalRestrictionsEnforced ? 'Restricted' : 'Unrestricted'}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {globalRestrictionsEnforced
                  ? 'Judges can only see and score summits & events explicitly allocated to their account.'
                  : 'All judges are permitted to evaluate any summit and program without restrictions.'}
              </p>
            </div>
          </div>

          <button
            onClick={handleToggleGlobalRestrictions}
            className={`self-end px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition shadow-xs ${
              globalRestrictionsEnforced
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-amber-600 hover:bg-amber-700 text-white'
            }`}
          >
            {globalRestrictionsEnforced ? (
              <>
                <Unlock className="w-4 h-4" />
                <span>Lift Restrictions Globally</span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" />
                <span>Enforce Restrictions Globally</span>
              </>
            )}
          </button>
        </div>

        {/* Policy 2: Score Edit Permission (Restrict vs Unrestrict Edit) */}
        <div className={`p-4 rounded-2xl border transition flex flex-col justify-between gap-3 ${
          !globalMarkEditingAllowed
            ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/50'
            : 'bg-teal-50/70 dark:bg-teal-950/20 border-teal-200 dark:border-teal-800/50'
        }`}>
          <div className="flex items-start gap-3">
            <div className={`p-2 rounded-xl shrink-0 ${
              !globalMarkEditingAllowed
                ? 'bg-rose-100 dark:bg-rose-900/40 text-rose-800 dark:text-rose-300'
                : 'bg-teal-100 dark:bg-teal-900/40 text-teal-800 dark:text-teal-300'
            }`}>
              {!globalMarkEditingAllowed ? <Lock className="w-5 h-5 text-rose-600" /> : <Edit className="w-5 h-5 text-teal-600" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                  Judge Score Edit Policy
                </h4>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                  !globalMarkEditingAllowed
                    ? 'bg-rose-200 dark:bg-rose-900/60 text-rose-900 dark:text-rose-200'
                    : 'bg-teal-200 dark:bg-teal-900/60 text-teal-900 dark:text-teal-200'
                }`}>
                  {!globalMarkEditingAllowed ? 'Editing Restricted' : 'Editing Allowed'}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {!globalMarkEditingAllowed
                  ? 'Judges CANNOT edit marks once saved. Scores are locked upon initial submission.'
                  : 'Judges CAN re-edit and update previously submitted marks anytime.'}
              </p>
            </div>
          </div>

          <button
            onClick={handleToggleGlobalMarkEditing}
            className={`self-end px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition shadow-xs ${
              !globalMarkEditingAllowed
                ? 'bg-teal-600 hover:bg-teal-700 text-white'
                : 'bg-rose-600 hover:bg-rose-700 text-white'
            }`}
          >
            {!globalMarkEditingAllowed ? (
              <>
                <Unlock className="w-4 h-4" />
                <span>Unrestrict Mark Editing (Allow Updates)</span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" />
                <span>Restrict Mark Editing (Lock on Save)</span>
              </>
            )}
          </button>
        </div>

        {/* Policy 3: Fair Judging Mode (Blind Evaluation - Mask Team Names) */}
        <div className={`p-4 rounded-2xl border transition flex flex-col justify-between gap-3 ${
          fairJudgingModeActive
            ? 'bg-teal-50/70 dark:bg-teal-950/20 border-teal-200 dark:border-teal-800/50'
            : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800'
        }`}>
          <div className="flex items-start gap-3">
            <div className={`p-2 rounded-xl shrink-0 ${
              fairJudgingModeActive
                ? 'bg-teal-100 dark:bg-teal-900/40 text-teal-800 dark:text-teal-300'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
            }`}>
              {fairJudgingModeActive ? <EyeOff className="w-5 h-5 text-[#0E7C86]" /> : <Eye className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                  Fair Judging Mode (Mask Team Names)
                </h4>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                  fairJudgingModeActive
                    ? 'bg-teal-200 dark:bg-teal-900/60 text-teal-900 dark:text-teal-200'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}>
                  {fairJudgingModeActive ? 'Active (Blind)' : 'Disabled'}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {fairJudgingModeActive
                  ? 'Judges ONLY see chest numbers on their scoring console. House team names and colors are fully hidden.'
                  : 'Judges see student team names and colors during event evaluation.'}
              </p>
            </div>
          </div>

          <button
            onClick={handleToggleFairJudging}
            className={`self-end px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition shadow-xs ${
              fairJudgingModeActive
                ? 'bg-slate-700 hover:bg-slate-800 text-white'
                : 'bg-[#0E7C86] hover:bg-[#0c6b73] text-white'
            }`}
          >
            {fairJudgingModeActive ? (
              <>
                <Eye className="w-4 h-4" />
                <span>Disable Blind Judging</span>
              </>
            ) : (
              <>
                <EyeOff className="w-4 h-4" />
                <span>Enable Fair Judging (Mask Teams)</span>
              </>
            )}
          </button>
        </div>

        {/* Policy 4: Maximum Programs per Student Nomination Cap */}
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/30 flex flex-col justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-purple-100 dark:bg-purple-900/40 text-purple-800 dark:text-purple-300 shrink-0">
              <FileText className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                  Max Events Limit per Student
                </h4>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-200">
                  {maxProgramsLimit === 0 ? 'Unlimited' : `${maxProgramsLimit} Events Max`}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Limits how many summit programs a single student can be nominated for. Set to 0 for unlimited entries.
              </p>
            </div>
          </div>

          <div className="self-end flex items-center gap-2">
            <input
              type="number"
              min="0"
              max="10"
              value={maxProgramsLimit}
              onChange={(e) => handleMaxProgramsChange(e.target.value)}
              className="w-16 p-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-center font-bold font-mono text-xs"
            />
            <span className="text-[11px] text-slate-400 font-semibold">
              {maxProgramsLimit === 0 ? '(No Limit)' : 'Per Student'}
            </span>
          </div>
        </div>
      </div>

      {/* Summit Filter Bar for Jury Assignment */}
      {summits.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-[#FFFDF9] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0F2A4A] dark:text-white">
            <Calendar className="w-4 h-4 text-[#0E7C86]" />
            <span>Filter Assigned Events by Summit:</span>
          </div>
          <select
            value={selectedSummitId}
            onChange={(e) => setSelectedSummitId(e.target.value)}
            aria-label="Filter Jury Events by Summit"
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#0E7C86]/35 bg-white dark:bg-slate-800 text-xs font-bold text-[#0F2A4A] dark:text-white cursor-pointer"
          >
            <option value="all">All Summits</option>
            {sortSummitsLatestFirst(summits).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Judges Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {displayedJudges.map(judge => {
          const isJudgeUnrestricted = Boolean(judge.unrestricted) || !globalRestrictionsEnforced;
          const allJudgeAssignedIds = getJudgeAssignedProgramIds(judge);
          const assignedList = programs.filter((p) => allJudgeAssignedIds.includes(p.id));
          const defaultSummitId = summits?.[0]?.id || '';
          const summitAssignedEvents =
            selectedSummitId === 'all'
              ? assignedList
              : assignedList.filter((p) => (p.summitId || defaultSummitId) === selectedSummitId);
          const allocatedSummitsList = summits.filter(s => judge.assignedSummits?.includes(s.id));
          const isMarkEditingAllowed = globalMarkEditingAllowed && judge.allowMarkEditing !== false;

          return (
            <div
              key={judge.id}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <DriveAvatar
                    src={judge.photoUrl || judge.photo}
                    name={judge.name || 'Judge'}
                    alt={judge.name}
                    className="w-11 h-11 rounded-full bg-[#0F2A4A] text-white border border-slate-200 dark:border-slate-700 flex items-center justify-center font-bold text-sm overflow-hidden shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-base text-slate-900 dark:text-white">
                        {judge.name}
                      </h4>
                    {isJudgeUnrestricted ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">
                        <Sparkles className="w-3 h-3" />
                        <span>All Summits &amp; Programs</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-medium">
                        <Lock className="w-3 h-3 text-slate-500" />
                        <span>Restricted Access</span>
                      </span>
                    )}

                    {/* Mark Editing Badge */}
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      isMarkEditingAllowed
                        ? 'bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                        : 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
                    }`}>
                      {isMarkEditingAllowed ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                      <span>{isMarkEditingAllowed ? 'Edit Allowed' : 'Edit Restricted'}</span>
                    </span>
                  </div>

                  <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-1">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400 font-mono">
                      @{judge.username}
                    </span>
                    <span>•</span>
                    <span>
                      {isJudgeUnrestricted
                        ? 'Full Directorate Access'
                        : `${allocatedSummitsList.length} Summits • ${assignedList.length} Events`}
                    </span>
                  </div>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEditModal(judge)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                    title="Edit Judge, Summits &amp; Restrictions"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeletingJudgeId(judge.id)}
                    className="p-1.5 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950 text-rose-600"
                    title="Delete Judge"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Assigned Events Breakdown (Scoped to Selected Summit) */}
              <div className="p-3 rounded-xl bg-[#FFFDF9] dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Gavel className="w-3 h-3 text-[#0E7C86]" />
                    <span>Assigned events</span>
                    <span className="px-2 py-0.5 rounded-full bg-teal-500/15 text-[#0E7C86] dark:text-teal-300 font-extrabold">
                      {summitAssignedEvents.length} {summitAssignedEvents.length === 1 ? 'event' : 'events'} assigned
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditModal(judge)}
                    className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Assign Events</span>
                  </button>
                </div>

                {summitAssignedEvents.length === 0 ? (
                  <p className="text-slate-400 dark:text-slate-500 italic text-[11px]">
                    No events assigned yet
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {summitAssignedEvents.map((prog) => {
                      const divLabel = prog.sectionId
                        ? getSectionDisplayName(prog.sectionId, sections)
                        : prog.division || 'All';
                      const fmtLabel = prog.type === 'group' || prog.isGroup ? 'Group' : 'Individual';
                      return (
                        <span
                          key={prog.id}
                          className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-[#0E7C86]/25 text-[11px] font-bold text-[#0F2A4A] dark:text-teal-100"
                        >
                          <span>{prog.name}</span>
                          <span className="text-[10px] font-medium text-[#0E7C86] dark:text-teal-300">
                            ({divLabel} &bull; {fmtLabel})
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const nextIds = allJudgeAssignedIds.filter((pid) => pid !== prog.id);
                              updateJudge(
                                judge.id,
                                { assignedPrograms: nextIds },
                                currentUser?.username || 'convener'
                              );
                            }}
                            title={`Remove ${prog.name}`}
                            aria-label={`Remove ${prog.name}`}
                            className="w-4 h-4 rounded-full hover:bg-rose-500/20 text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 inline-flex items-center justify-center transition cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Allocated Summits Breakdown */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
                <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-[#0E7C86]" />
                  <span>Allocated summits:</span>
                </span>
                {isJudgeUnrestricted ? (
                  <span className="text-slate-600 dark:text-slate-300 font-semibold">
                    All Published Summits Available
                  </span>
                ) : allocatedSummitsList.length === 0 ? (
                  <span className="text-rose-600 dark:text-rose-400 italic text-[11px]">
                    No summits explicitly allocated yet (Click Edit to assign).
                  </span>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {allocatedSummitsList.map(s => (
                      <span
                        key={s.id}
                        className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold text-[11px] text-[#0F2A4A] dark:text-white"
                      >
                        {s.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Quick Action Buttons: Restriction & Mark Editing Toggle */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => toggleJudgeRestrictions(judge.id, currentUser?.username || 'admin')}
                  className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition ${
                    judge.unrestricted
                      ? 'bg-amber-100 hover:bg-amber-200 dark:bg-amber-950 dark:hover:bg-amber-900 text-amber-800 dark:text-amber-300'
                      : 'bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950 dark:hover:bg-emerald-900 text-emerald-800 dark:text-emerald-300'
                  }`}
                >
                  {judge.unrestricted ? (
                    <>
                      <Lock className="w-3 h-3" />
                      <span>Restrict Summits</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="w-3 h-3" />
                      <span>Allow All Summits</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => updateJudge(judge.id, { allowMarkEditing: judge.allowMarkEditing === false }, currentUser?.username || 'admin')}
                  className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition ${
                    judge.allowMarkEditing === false
                      ? 'bg-teal-100 hover:bg-teal-200 dark:bg-teal-950 dark:hover:bg-teal-900 text-teal-800 dark:text-teal-300'
                      : 'bg-rose-100 hover:bg-rose-200 dark:bg-rose-950 dark:hover:bg-rose-900 text-rose-800 dark:text-rose-300'
                  }`}
                  title={judge.allowMarkEditing === false ? "Click to allow this judge to edit submitted marks" : "Click to lock marks upon submission"}
                >
                  {judge.allowMarkEditing === false ? (
                    <>
                      <Unlock className="w-3 h-3" />
                      <span>Unrestrict Editing</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3 h-3" />
                      <span>Restrict Editing</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Judge Modal */}
      <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Add judge" maxWidth="max-w-lg">
        <form onSubmit={handleAddSubmit} className="space-y-4 text-xs">
          {/* Source toggle: Pick from Directory (Judge role, including Staff) vs Create New */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setDirectoryPickMode('directory')}
              className={`min-h-[44px] px-2 rounded-lg font-bold transition cursor-pointer ${
                directoryPickMode === 'directory'
                  ? 'bg-white dark:bg-slate-900 text-[#0E7C86] shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Pick from directory (Judge)
            </button>
            <button
              type="button"
              onClick={() => {
                setDirectoryPickMode('new');
                setSelectedDirectoryEntry(null);
              }}
              className={`min-h-[44px] px-2 rounded-lg font-bold transition cursor-pointer ${
                directoryPickMode === 'new'
                  ? 'bg-white dark:bg-slate-900 text-[#0E7C86] shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Create new judge
            </button>
          </div>

          {directoryPickMode === 'directory' && (
            <div className="space-y-2 p-3 rounded-xl bg-teal-50/60 dark:bg-teal-950/20 border border-[#0E7C86]/25">
              <input
                type="text"
                value={directorySearch}
                onChange={(e) => setDirectorySearch(e.target.value)}
                placeholder="Search directory judges (including staff & dual-role)..."
                className="w-full p-2.5 min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
              <div className="max-h-40 overflow-y-auto space-y-1">
                {(() => {
                  const seenKeys = new Set();
                  const items = [];
                  (unionOfficials || []).forEach((o) => {
                    const rList = Array.isArray(o.roles) && o.roles.length > 0 ? o.roles : [o.role].filter(Boolean);
                    if (!rList.includes('judge')) return;
                    const uname = String(o.username || o.userId || o.cicNo || o.id || '').trim().toLowerCase();
                    if ((uname && seenKeys.has(uname)) || seenKeys.has(o.id)) return;
                    if (uname) seenKeys.add(uname);
                    seenKeys.add(o.id);
                    const roleText = Array.from(new Set(rList))
                      .map((r) => (r === 'director' ? 'Union director' : r === 'judge' ? 'Judge' : r === 'convener' ? 'Sub committee convener' : r === 'executive' ? 'Executive' : r))
                      .join(', ');
                    items.push({
                      key: `off:${o.id}`,
                      kind: 'official',
                      data: o,
                      label: `${o.name} (${roleText}${o.isStaff ? ' • Staff' : ''})`,
                      user: o.username || o.userId || o.cicNo || '',
                      photo: o.photoUrl || o.photo || ''
                    });
                  });
                  const q = directorySearch.trim().toLowerCase();
                  const filtered = items
                    .filter((item) => !q || item.label.toLowerCase().includes(q) || item.user.toLowerCase().includes(q))
                    .slice(0, 25);
                  if (filtered.length === 0) {
                    return (
                      <p className="text-[11px] text-slate-500 py-2 text-center">
                        No directory person with the Judge role matches. Assign Judge in Union directory or use Create new judge.
                      </p>
                    );
                  }
                  return filtered.map((item) => {
                    const isSelected = selectedDirectoryEntry?.key === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setSelectedDirectoryEntry(item);
                          setName(item.data.name || '');
                          setUsername(item.user || '');
                          setPhotoUrl(item.photo || '');
                        }}
                        className={`w-full text-left px-3 py-2 min-h-[44px] rounded-lg border text-[11px] font-semibold flex items-center justify-between gap-2 cursor-pointer ${
                          isSelected
                            ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  });
                })()}
              </div>
            </div>
          )}

          <div>
            <label className="block font-semibold mb-1">Judge full name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Usthad Abdul Hameed Al-Wafy"
              className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
            />
          </div>

          <DrivePhotoField
            value={photoUrl}
            onChange={setPhotoUrl}
            name={name}
            label="Judge photo (Google Drive)"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Login username</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. judge_hameed"
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Initial password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="judge123"
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
              />
            </div>
          </div>

          {/* Unrestricted Toggle */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
            <div>
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <span>Allow access to all summits &amp; programs</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Judge can evaluate any program across all summits without requiring individual summit allocation.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUnrestricted(!unrestricted)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                unrestricted ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  unrestricted ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Mark Editing Permission Toggle */}
          <div className="p-3.5 rounded-xl bg-teal-50/60 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800/50 flex items-center justify-between gap-3">
            <div>
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Edit className="w-4 h-4 text-[#0E7C86]" />
                <span>Allow re-editing submitted marks</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                When enabled, judge can re-edit scores anytime. When disabled, scores are locked upon saving.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAllowMarkEditing(!allowMarkEditing)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                allowMarkEditing ? 'bg-[#0E7C86]' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  allowMarkEditing ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Summit & Program Allocation (When restricted) */}
          {!unrestricted && (
            <div className="space-y-3 pt-1 border-t border-slate-200 dark:border-slate-700">
              {/* 1. Allocate Summits */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#0E7C86]" />
                    <span>Allocate Summits ({assignedSummits.length} Selected):</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAssignedSummits(summits.map(s => s.id))}
                      className="text-[11px] text-emerald-600 font-bold hover:underline"
                    >
                      Select All
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => setAssignedSummits([])}
                      className="text-[11px] text-rose-600 font-bold hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="max-h-36 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl p-2 space-y-1 bg-slate-50 dark:bg-slate-900">
                  {summits.length === 0 ? (
                    <div className="text-slate-400 p-2 italic text-center">No summits scheduled yet.</div>
                  ) : (
                    summits.map(s => {
                      const checked = assignedSummits.includes(s.id);
                      return (
                        <label key={s.id} className="flex items-center justify-between p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer">
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) setAssignedSummits(prev => [...prev, s.id]);
                                else setAssignedSummits(prev => prev.filter(id => id !== s.id));
                              }}
                              className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                            />
                            <span className="font-semibold text-slate-800 dark:text-slate-200">{s.name}</span>
                          </div>
                          <span className="text-[10px] text-slate-400">{s.date || 'Scheduled'}</span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              {/* 2. Allocate Programs */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Gavel className="w-3.5 h-3.5 text-[#0E7C86]" />
                    <span>Assign Specific Programs ({assignedPrograms.length} Selected):</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAssignedPrograms(filteredProgramsAdd.map(p => p.id))}
                      className="text-[11px] text-emerald-600 font-bold hover:underline"
                    >
                      Select All
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => setAssignedPrograms([])}
                      className="text-[11px] text-rose-600 font-bold hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search programs..."
                    value={programSearch}
                    onChange={(e) => setProgramSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>

                <div className="max-h-36 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl p-2 space-y-1 bg-slate-50 dark:bg-slate-900">
                  {filteredProgramsAdd.length === 0 ? (
                    <div className="text-slate-400 p-2 italic text-center">No programs matching filter.</div>
                  ) : (
                    filteredProgramsAdd.map(p => {
                      const checked = assignedPrograms.includes(p.id);
                      return (
                        <label key={p.id} className="flex items-center justify-between p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer">
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) setAssignedPrograms(prev => [...prev, p.id]);
                                else setAssignedPrograms(prev => prev.filter(id => id !== p.id));
                              }}
                              className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                            />
                            <span className="font-semibold text-slate-800 dark:text-slate-200">{p.name}</span>
                          </div>
                          <span className="text-[10px] font-mono text-slate-400">{p.sectionId}</span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl mt-4 shadow-xs"
          >
            Create judge
          </button>
        </form>
      </Modal>

      {/* Edit Judge Modal */}
      {editingJudge && (
        <Modal isOpen={Boolean(editingJudge)} onClose={() => setEditingJudge(null)} title="Configure Judge, Summits &amp; Restrictions" maxWidth="max-w-lg">
          <form onSubmit={handleEditSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">Judge Name</label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
              />
            </div>

            <DrivePhotoField
              value={editPhotoUrl}
              onChange={setEditPhotoUrl}
              name={editName}
              label="Judge Photo (Google Drive)"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Username</label>
                <input
                  type="text"
                  required
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Reset Password (empty = keep)</label>
                <input
                  type="password"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Leave blank to keep current"
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                />
              </div>
            </div>

            {/* Unrestricted Toggle */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
              <div>
                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                  <span>Allow Access to ALL Summits &amp; Programs</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  When enabled, this judge can evaluate any summit and program.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditUnrestricted(!editUnrestricted)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  editUnrestricted ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                    editUnrestricted ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Mark Editing Permission Toggle */}
            <div className="p-3.5 rounded-xl bg-teal-50/60 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800/50 flex items-center justify-between gap-3">
              <div>
                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Edit className="w-4 h-4 text-[#0E7C86]" />
                  <span>Allow Re-Editing Submitted Marks (Unrestricted Editing)</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  When enabled, this judge can update scores. When disabled, scores are locked once submitted.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditAllowMarkEditing(!editAllowMarkEditing)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  editAllowMarkEditing ? 'bg-[#0E7C86]' : 'bg-slate-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                    editAllowMarkEditing ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Summit & Program Allocation (When restricted) */}
            {!editUnrestricted && (
              <div className="space-y-3 pt-1 border-t border-slate-200 dark:border-slate-700">
                {/* 1. Allocate Summits */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#0E7C86]" />
                      <span>Allocate Summits ({editAssignedSummits.length} Selected):</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditAssignedSummits(summits.map(s => s.id))}
                        className="text-[11px] text-emerald-600 font-bold hover:underline"
                      >
                        Select All
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={() => setEditAssignedSummits([])}
                        className="text-[11px] text-rose-600 font-bold hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="max-h-36 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl p-2 space-y-1 bg-slate-50 dark:bg-slate-900">
                    {summits.length === 0 ? (
                      <div className="text-slate-400 p-2 italic text-center">No summits scheduled yet.</div>
                    ) : (
                      summits.map(s => {
                        const checked = editAssignedSummits.includes(s.id);
                        return (
                          <label key={s.id} className="flex items-center justify-between p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer">
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) setEditAssignedSummits(prev => [...prev, s.id]);
                                  else setEditAssignedSummits(prev => prev.filter(id => id !== s.id));
                                }}
                                className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                              />
                              <span className="font-semibold text-slate-800 dark:text-slate-200">{s.name}</span>
                            </div>
                            <span className="text-[10px] text-slate-400">{s.date || 'Scheduled'}</span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* 2. Assign Specific Programs */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <Gavel className="w-3.5 h-3.5 text-[#0E7C86]" />
                      <span>Assigned Programs ({editAssignedPrograms.length} Selected):</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditAssignedPrograms(filteredProgramsEdit.map(p => p.id))}
                        className="text-[11px] text-emerald-600 font-bold hover:underline"
                      >
                        Select All
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={() => setEditAssignedPrograms([])}
                        className="text-[11px] text-rose-600 font-bold hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      placeholder="Filter programs..."
                      value={editProgramSearch}
                      onChange={(e) => setEditProgramSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    />
                  </div>

                  <div className="max-h-36 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl p-2 space-y-1 bg-slate-50 dark:bg-slate-900">
                    {filteredProgramsEdit.length === 0 ? (
                      <div className="text-slate-400 p-2 italic text-center">No programs matching filter.</div>
                    ) : (
                      filteredProgramsEdit.map(p => {
                        const checked = editAssignedPrograms.includes(p.id);
                        return (
                          <label key={p.id} className="flex items-center justify-between p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer">
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) setEditAssignedPrograms(prev => [...prev, p.id]);
                                  else setEditAssignedPrograms(prev => prev.filter(id => id !== p.id));
                                }}
                                className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                              />
                              <span className="font-semibold text-slate-800 dark:text-slate-200">{p.name}</span>
                            </div>
                            <span className="text-[10px] font-mono text-slate-400">{p.sectionId}</span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="w-full min-h-[44px] py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl mt-4 shadow-xs"
            >
              Update judge &amp; allocations
            </button>
          </form>
        </Modal>
      )}

      {/* Delete Judge Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deletingJudgeId)}
        onClose={() => setDeletingJudgeId(null)}
        onConfirm={() => {
          if (deletingJudgeId) {
            deleteJudge(deletingJudgeId, currentUser?.username);
            setDeletingJudgeId(null);
          }
        }}
        title="Delete Judge"
        message="Are you sure you want to remove this judge? Their assignments will be unlinked."
      />
    </div>
  );
};
