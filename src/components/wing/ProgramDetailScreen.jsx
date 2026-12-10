import React, { useState, useMemo, useRef } from 'react';
import {
  UserPlus,
  QrCode,
  Check,
  X,
  Lock,
  Unlock,
  Edit2,
  RotateCcw,
  Award,
  Users,
  Trash2,
  AlertTriangle
} from 'lucide-react';
import {
  Hero,
  OverlapCard,
  Card,
  ListRow,
  Tag,
  SectionHeader,
  SegmentedControl,
  Sheet,
  EmptyState,
  QrScannerSheet
} from '@/components/ui';
import { SpotRegistrationSheet } from './SpotRegistrationSheet';
import { CertificateTemplateEditorSheet } from './CertificateTemplateEditorSheet';
import {
  resolveCertificateTemplate,
  applyCitationTemplate,
  generateCertificatePDF,
  bulkGenerateCertificatesPDF
} from '../../utils/certificate';
import { toTitleCase } from '@/utils/format';
import { useLanguage } from '../../context/LanguageContext';
import { useApp } from '../../context/AppContext';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { findCrossWingDateClashes, formatDateClashMessage } from '../../utils/dateClash';

export const ProgramDetailScreen = ({
  program,
  wing = null,
  wings = [],
  students = [],
  classes = [],
  teams = [],
  classesMap = {},
  sections = [],
  sectionsMap = {},
  certificates = [],
  initialTab = 'entries',
  canManageProgram = false,
  canToggleSpot = false,
  canSpotRegister = false,
  canOverrideLimits = false,
  canCollectFee = false,
  canMarkAttendance = false,
  canOverrideAttendance = false,
  canEnterResults = false,
  canPublishResults = false,
  actorName = 'Official',
  onBack,
  onUpdateProgram,
  onDeleteProgram,
  onToggleSpot,
  onSpotRegister,
  onOpenSpotSheet,
  onOpenQrScan,
  onUndoSpot,
  onMarkAttendance,
  onMarkAllPresent,
  onToggleAttendanceLock,
  onSaveResults,
  onAddCertificate
}) => {
  const { tr } = useLanguage();
  const { wingPrograms = [], wings: allWings = [] } = useApp();
  const [editClashConfirmOpen, setEditClashConfirmOpen] = useState(false);
  const editDateInputRef = useRef(null);
  const [tab, setTab] = useState(initialTab || 'entries');
  const [attendanceFilter, setAttendanceFilter] = useState('all'); // 'all' | 'present' | 'absent' | 'unmarked'
  const [attendanceSearch, setAttendanceSearch] = useState('');
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [spotSheetOpen, setSpotSheetOpen] = useState(false);
  const [spotPreselect, setSpotPreselect] = useState(null);
  const [spotWalkInPresent, setSpotWalkInPresent] = useState(false);
  const [qrMode, setQrMode] = useState(null); // null | 'spot' | 'attendance'
  const [scanFeedback, setScanFeedback] = useState('');

  const [todayStr] = useState(() => new Date().toISOString().split('T')[0]);
  const [nowMs] = useState(() => Date.now());

  const [editForm, setEditForm] = useState(() => ({
    title: program?.title || '',
    date: program?.date || todayStr,
    time: program?.time || '10:00 AM',
    venue: program?.venue || '',
    status: program?.status || 'upcoming',
    maxRegistrations: program?.maxRegistrations || 0,
    maxPerWing: program?.maxPerWing || 0,
    entryFee: program?.entryFee || 0,
    allowedSections: Array.isArray(program?.allowedSections) ? program.allowedSections : [],
    isRegistrationOpen: program?.isRegistrationOpen !== false,
    spotRegistrationOpen: Boolean(program?.spotRegistrationOpen),
    description: program?.description || ''
  }));

  const editDateClashes = useMemo(
    () =>
      findCrossWingDateClashes({
        date: editForm.date,
        wingId: program?.wingId,
        excludeProgramId: program?.id,
        wingPrograms,
        wings: allWings.length > 0 ? allWings : wings
      }),
    [editForm.date, program?.wingId, program?.id, wingPrograms, allWings, wings]
  );

  // Results state (with ties support)
  const srcResults = program?.winnersDraft || program?.winners || {};
  const extractIds = (arr, single) => {
    if (Array.isArray(arr) && arr.length > 0) return arr.map((x) => x.studentId || x.id).filter(Boolean);
    if (single?.studentId || single?.id) return [single.studentId || single.id];
    return [];
  };
  const [firstIds, setFirstIds] = useState(() => extractIds(srcResults.firstPlaces, srcResults.firstPlace));
  const [secondIds, setSecondIds] = useState(() => extractIds(srcResults.secondPlaces, srcResults.secondPlace));
  const [thirdIds, setThirdIds] = useState(() => extractIds(srcResults.thirdPlaces, srcResults.thirdPlace));
  const [juryIds, setJuryIds] = useState(() => extractIds(srcResults.juryPlaces, null));
  const [pointsCfg, setPointsCfg] = useState(() => ({
    first: Number(srcResults.prizeConfig?.first ?? srcResults.firstPlaces?.[0]?.points ?? 10),
    second: Number(srcResults.prizeConfig?.second ?? srcResults.secondPlaces?.[0]?.points ?? 7),
    third: Number(srcResults.prizeConfig?.third ?? srcResults.thirdPlaces?.[0]?.points ?? 5),
    jury: Number(srcResults.prizeConfig?.jury ?? srcResults.juryPlaces?.[0]?.points ?? 2)
  }));
  const [prizeCfg, setPrizeCfg] = useState(() => ({
    first: srcResults.prizeConfig?.prizeFirst || srcResults.firstPlaces?.[0]?.prize || '',
    second: srcResults.prizeConfig?.prizeSecond || srcResults.secondPlaces?.[0]?.prize || '',
    third: srcResults.prizeConfig?.prizeThird || srcResults.thirdPlaces?.[0]?.prize || '',
    jury: srcResults.prizeConfig?.prizeJury || srcResults.juryPlaces?.[0]?.prize || ''
  }));
  const [autoIssueWinnerCerts, setAutoIssueWinnerCerts] = useState(true);
  const [templateSheetOpen, setTemplateSheetOpen] = useState(false);
  const [resultRemarks, setResultRemarks] = useState(srcResults.remarks || '');

  const registered = useMemo(
    () => (Array.isArray(program?.registeredStudents) ? program.registeredStudents : []),
    [program]
  );

  const presentCount = useMemo(
    () => registered.filter((r) => r.attended === true).length,
    [registered]
  );
  const absentCount = useMemo(
    () => registered.filter((r) => r.attended === false).length,
    [registered]
  );
  const unmarkedCount = useMemo(
    () => registered.filter((r) => r.attended === null || r.attended === undefined).length,
    [registered]
  );

  const spotEntries = useMemo(
    () => registered.filter((r) => r.source === 'spot'),
    [registered]
  );
  const onlineEntries = useMemo(
    () => registered.filter((r) => r.source !== 'spot'),
    [registered]
  );
  const todaySpotEntries = useMemo(
    () =>
      spotEntries.filter(
        (r) => !r.registeredAt || String(r.registeredAt).startsWith(todayStr)
      ),
    [spotEntries, todayStr]
  );

  const filteredAttendance = useMemo(() => {
    const q = attendanceSearch.toLowerCase().trim();
    return registered.filter((r) => {
      if (attendanceFilter === 'present' && r.attended !== true) return false;
      if (attendanceFilter === 'absent' && r.attended !== false) return false;
      if (attendanceFilter === 'unmarked' && r.attended !== null && r.attended !== undefined) {
        return false;
      }
      if (q) {
        return (
          (r.name || '').toLowerCase().includes(q) ||
          String(r.cicNo || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [registered, attendanceFilter, attendanceSearch]);

  const isCompletedOrLocked = program?.status === 'completed' || program?.status === 'locked';
  const spotOpen = Boolean(program?.spotRegistrationOpen) && !isCompletedOrLocked;
  const canDoWalkInSpot = !isCompletedOrLocked && canSpotRegister;

  // Walk-in candidates when searching a student NOT registered yet
  const walkInCandidates = useMemo(() => {
    const q = attendanceSearch.toLowerCase().trim();
    if (!q || !canDoWalkInSpot) return [];
    const registeredIds = new Set(registered.map((r) => r.studentId));
    return (students || [])
      .filter((s) => !registeredIds.has(s.id))
      .filter(
        (s) =>
          (s.name || '').toLowerCase().includes(q) ||
          String(s.cicNo || '').toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [students, registered, attendanceSearch, canDoWalkInSpot]);

  const studentsMap = useMemo(
    () => Object.fromEntries((students || []).map((s) => [s.id, s])),
    [students]
  );

  if (!program) return null;

  const handleOpenSpot = (preStudent = null, walkInPresent = false) => {
    if (isCompletedOrLocked) {
      setScanFeedback('Spot registration is closed because this program is completed or locked.');
      setTimeout(() => setScanFeedback(''), 3000);
      return;
    }
    if (!spotOpen && canToggleSpot && onToggleSpot) {
      onToggleSpot(program.id, true, actorName);
    }
    if (onOpenSpotSheet) {
      onOpenSpotSheet(program, preStudent, walkInPresent);
      return;
    }
    setSpotPreselect(preStudent);
    setSpotWalkInPresent(Boolean(walkInPresent));
    setSpotSheetOpen(true);
  };

  const handleOpenQr = (mode) => {
    if (onOpenQrScan) {
      onOpenQrScan(mode);
      return;
    }
    setQrMode(mode);
  };

  const handleQrDetected = async (cicStr) => {
    const mode = qrMode;
    setQrMode(null);
    const matchedStudent = (students || []).find(
      (s) =>
        String(s.cicNo || '').trim().toLowerCase() === String(cicStr).trim().toLowerCase() ||
        s.id === cicStr
    );
    if (!matchedStudent) {
      setScanFeedback(`No student found for CIC ${cicStr}`);
      setTimeout(() => setScanFeedback(''), 3000);
      return;
    }
    if (mode === 'attendance') {
      const reg = registered.find((r) => r.studentId === matchedStudent.id);
      if (reg) {
        onMarkAttendance?.(program.id, matchedStudent.id, true, actorName, {
          isOverride: Boolean(program.attendanceLocked) && canOverrideAttendance
        });
        setScanFeedback(`Marked ${toTitleCase(matchedStudent.name)} present`);
        setTimeout(() => setScanFeedback(''), 3000);
      } else if (spotOpen && canSpotRegister) {
        handleOpenSpot(matchedStudent, true);
      } else {
        setScanFeedback(`${toTitleCase(matchedStudent.name)} is not registered`);
        setTimeout(() => setScanFeedback(''), 3000);
      }
    } else if (mode === 'spot') {
      handleOpenSpot(matchedStudent, false);
    }
  };

  const slotsLeft =
    Number(program.maxRegistrations) > 0
      ? Math.max(0, Number(program.maxRegistrations) - registered.length)
      : null;

  const wingName =
    wing?.shortName ||
    wing?.name ||
    (wings || []).find((w) => w.id === program.wingId)?.shortName ||
    'Union Wing';

  const commitSaveEdit = () => {
    onUpdateProgram?.(
      program.id,
      {
        ...editForm,
        maxRegistrations: Number(editForm.maxRegistrations) || 0,
        maxPerWing: Number(editForm.maxPerWing) || 0,
        entryFee: Number(editForm.entryFee) || 0
      },
      actorName
    );
    setEditClashConfirmOpen(false);
    setIsEditOpen(false);
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (editDateClashes.length > 0) {
      setEditClashConfirmOpen(true);
      return;
    }
    commitSaveEdit();
  };

  const buildWinnerEntries = (ids, pts, prize) =>
    ids
      .map((sId) => {
        const reg = registered.find((r) => r.studentId === sId || r.cicNo === sId);
        const st = studentsMap[sId];
        const name = reg?.name || st?.name;
        if (!name) return null;
        return {
          studentId: reg?.studentId || st?.id || sId,
          cicNo: reg?.cicNo || st?.cicNo || '',
          name,
          teamName: reg?.teamId || st?.teamId || '',
          points: Number(pts) || 0,
          prize: prize || ''
        };
      })
      .filter(Boolean);

  const resolvedWingObj = wing || (wings || []).find((w) => w.id === program.wingId) || null;
  const activeCertTemplate = resolveCertificateTemplate(program, resolvedWingObj);
  const programCertificates = (certificates || []).filter((c) => c.programId === program.id);

  const handleSaveProgramResults = (isDraft) => {
    const firstEntries = buildWinnerEntries(firstIds, pointsCfg.first, prizeCfg.first);
    const secondEntries = buildWinnerEntries(secondIds, pointsCfg.second, prizeCfg.second);
    const thirdEntries = buildWinnerEntries(thirdIds, pointsCfg.third, prizeCfg.third);
    const juryEntries = buildWinnerEntries(juryIds, pointsCfg.jury, prizeCfg.jury);

    onSaveResults?.(
      program.id,
      {
        firstPlaces: firstEntries,
        secondPlaces: secondEntries,
        thirdPlaces: thirdEntries,
        juryPlaces: juryEntries,
        prizeConfig: {
          first: Number(pointsCfg.first) || 0,
          second: Number(pointsCfg.second) || 0,
          third: Number(pointsCfg.third) || 0,
          jury: Number(pointsCfg.jury) || 0,
          prizeFirst: prizeCfg.first,
          prizeSecond: prizeCfg.second,
          prizeThird: prizeCfg.third,
          prizeJury: prizeCfg.jury
        },
        remarks: resultRemarks
      },
      actorName,
      { isDraft }
    );

    if (!isDraft && autoIssueWinnerCerts && onAddCertificate) {
      const teamsMap = Object.fromEntries((teams || []).map((t) => [t.id, t]));
      const classesById = Object.fromEntries((classes || []).map((c) => [c.id, c]));
      const tiers = [
        { list: firstEntries, place: '1st', prize: prizeCfg.first },
        { list: secondEntries, place: '2nd', prize: prizeCfg.second },
        { list: thirdEntries, place: '3rd', prize: prizeCfg.third },
        { list: juryEntries, place: 'Special Jury', prize: prizeCfg.jury }
      ];
      let issuedCount = 0;
      tiers.forEach(({ list, place, prize }) => {
        list.forEach((entry) => {
          if (programCertificates.some((c) => c.studentId === entry.studentId && c.place === place)) {
            return;
          }
          const st = studentsMap[entry.studentId];
          const clsName = classesById[st?.classId]?.name || classesMap[st?.classId]?.name || 'Class';
          const tmName = teamsMap[st?.teamId]?.name || entry.teamName || 'House Team';
          const issueDate = program.date || todayStr;
          const awardTitle = `${place} Prize — ${program.title}`;
          const citation = activeCertTemplate?.citationTemplate
            ? applyCitationTemplate(activeCertTemplate.citationTemplate, {
                studentName: entry.name,
                programTitle: program.title,
                place,
                wingName,
                cicNo: entry.cicNo,
                className: clsName,
                teamName: tmName,
                prizeLabel: prize,
                issueDate
              })
            : '';

          onAddCertificate(
            {
              studentId: entry.studentId,
              studentName: entry.name,
              cicNo: entry.cicNo,
              classId: st?.classId || '',
              className: clsName,
              teamId: st?.teamId || '',
              teamName: tmName,
              wingId: program.wingId,
              wingName: resolvedWingObj?.name || wingName,
              wingShortName: resolvedWingObj?.shortName || wingName,
              programId: program.id,
              programTitle: program.title,
              category: 'WING_WINNER',
              place,
              prizeLabel: prize || '',
              awardTitle,
              citation,
              template: activeCertTemplate || null,
              issueDate,
              isPublished: true
            },
            actorName
          );
          issuedCount += 1;
        });
      });
      if (issuedCount > 0) {
        setScanFeedback(`Allocated ${issuedCount} certificate(s) with program template`);
        setTimeout(() => setScanFeedback(''), 3000);
      }
    }
  };

  const toggleRankId = (setFn, id) => {
    setFn((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-6 pb-8 select-none">
      {/* 1. TEAL HERO + OVERLAPPING STATS CARD */}
      <div>
        <Hero
          variant="inner"
          hasOverlap
          title={program.title}
          subtitle={[wingName, program.date, program.venue].filter(Boolean).join(' • ')}
          onBack={onBack}
          action={
            canManageProgram ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsEditOpen(true)}
                  className="min-h-[40px] px-3 py-1.5 rounded-[10px] bg-white/15 hover:bg-white/25 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>{tr('Edit', 'തിരുത്തുക')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="min-h-[40px] px-2.5 py-1.5 rounded-[10px] bg-rose-500/20 hover:bg-rose-500/35 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                  title={tr('Delete program', 'പ്രോഗ്രാം നീക്കം ചെയ്യുക')}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{tr('Delete', 'ഡിലീറ്റ്')}</span>
                </button>
              </div>
            ) : null
          }
        />

        <OverlapCard>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="grid grid-cols-3 gap-3 flex-1 min-w-0">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block">
                  {tr('Registered', 'രജിസ്റ്റർ')}
                </span>
                <span className="text-lg font-medium text-[#0F2A4A] dark:text-slate-100 tabular-nums">
                  {registered.length}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block">
                  {tr('Present', 'ഹാജർ')}
                </span>
                <span className="text-lg font-medium text-[#16A34A] dark:text-emerald-300 tabular-nums">
                  {presentCount}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block">
                  {tr('Spot entries', 'സ്പോട്ട്')}
                </span>
                <span className="text-lg font-medium text-[#0E7C86] dark:text-teal-300 tabular-nums">
                  {spotEntries.length}
                </span>
              </div>
            </div>

            {canSpotRegister && !isCompletedOrLocked ? (
              <button
                type="button"
                onClick={() => handleOpenSpot(null, false)}
                className="min-h-[44px] px-4 py-2 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{tr('Spot register', 'സ്പോട്ട് രജിസ്റ്റർ')}</span>
              </button>
            ) : canSpotRegister && isCompletedOrLocked ? (
              <Tag variant="grey">
                {tr('Completed', 'പൂർത്തിയായി')}
              </Tag>
            ) : null}
          </div>
        </OverlapCard>
      </div>

      <div className="px-4 sm:px-6 space-y-5">
        <SegmentedControl
          layoutIdPrefix="programDetailSeg"
          value={tab}
          onChange={setTab}
          options={[
            { id: 'entries', label: tr('Entries', 'അംഗങ്ങൾ'), count: registered.length },
            { id: 'spot', label: tr('Spot', 'സ്പോട്ട്'), count: spotEntries.length },
            { id: 'attendance', label: tr('Attendance', 'ഹാജർ') },
            { id: 'results', label: tr('Results', 'ഫലം') }
          ]}
        />

        {/* TAB 1: ENTRIES */}
        {tab === 'entries' && (
          <div className="space-y-3">
            <SectionHeader
              title={tr('Registered participants', 'രജിസ്റ്റർ ചെയ്തവർ')}
              subtitle={`Online: ${onlineEntries.length} • Spot: ${spotEntries.length}${slotsLeft !== null ? ` • ${slotsLeft} slots left` : ''}`}
            />
            {registered.length === 0 ? (
              <EmptyState
                icon={Users}
                title={tr('No participants registered yet', 'ഇതുവരെ ആരും രജിസ്റ്റർ ചെയ്തിട്ടില്ല')}
              />
            ) : (
              <Card noPadding divided>
                {registered.map((r, idx) => (
                  <ListRow
                    key={r.studentId || idx}
                    avatarName={r.name}
                    title={toTitleCase(r.name)}
                    subtitle={[r.cicNo ? `CIC ${r.cicNo}` : null, r.className || classesMap[r.classId]?.name]
                      .filter(Boolean)
                      .join(' • ')}
                    tags={
                      r.source === 'spot'
                        ? [<Tag key="spot" variant="grey">Spot</Tag>]
                        : []
                    }
                    trailingText={
                      r.attended === true
                        ? tr('Present', 'ഹാജർ')
                        : r.attended === false
                          ? tr('Absent', 'ഇല്ല')
                          : ''
                    }
                    showChevron={false}
                    index={idx}
                  />
                ))}
              </Card>
            )}
          </div>
        )}

        {/* TAB 2: SPOT */}
        {tab === 'spot' && (
          <div className="space-y-4">
            <Card className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-[14px] font-medium text-[#0F2A4A] dark:text-slate-100">
                    {tr('Spot registration desk', 'സ്പോട്ട് രജിസ്ട്രേഷൻ')}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isCompletedOrLocked
                      ? tr('Closed automatically because program is completed', 'പരിപാടി പൂർത്തിയായതിനാൽ അടച്ചു')
                      : `${slotsLeft !== null ? `${slotsLeft} slots left • ` : ''}${Number(program.entryFee) > 0 ? `Entry fee ₹${program.entryFee}` : 'No entry fee'} • Student online reg: ${program.isRegistrationOpen !== false ? 'Open' : 'Closed (spot still allowed)'}`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canManageProgram && !isCompletedOrLocked && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProgram?.(
                          program.id,
                          { isRegistrationOpen: program.isRegistrationOpen === false },
                          actorName
                        )
                      }
                      className={`min-h-[44px] px-3 py-2 rounded-[10px] text-xs font-medium cursor-pointer border ${
                        program.isRegistrationOpen !== false
                          ? 'bg-[#E6F4F5] text-[#0E7C86] border-[#0E7C86]/20'
                          : 'bg-slate-100 text-slate-700 border-[#E2E8F0] dark:bg-white/[0.06] dark:text-slate-200 dark:border-white/[0.1]'
                      }`}
                    >
                      {program.isRegistrationOpen !== false
                        ? tr('Online: Open', 'ഓൺലൈൻ: തുറന്നു')
                        : tr('Online: Closed', 'ഓൺലൈൻ: അടച്ചു')}
                    </button>
                  )}

                  {canToggleSpot && !isCompletedOrLocked && (
                    <button
                      type="button"
                      onClick={() => onToggleSpot?.(program.id, !spotOpen, actorName)}
                      className={`min-h-[44px] px-3.5 py-2 rounded-[10px] text-xs font-medium cursor-pointer border ${
                        spotOpen
                          ? 'bg-[#E8F6EE] text-[#16A34A] border-[#16A34A]/20 dark:bg-emerald-500/15 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-700 border-[#E2E8F0] dark:bg-white/[0.06] dark:text-slate-200 dark:border-white/[0.1]'
                      }`}
                    >
                      {spotOpen ? tr('Spot: Open', 'സ്പോട്ട്: തുറന്നു') : tr('Spot: Closed', 'സ്പോട്ട്: അടച്ചു')}
                    </button>
                  )}

                  {canSpotRegister && !isCompletedOrLocked && (
                    <button
                      type="button"
                      onClick={() => handleOpenSpot(null, false)}
                      className="min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{tr('Add spot', 'സ്പോട്ട് ചേർക്കുക')}</span>
                    </button>
                  )}

                  {canSpotRegister && !isCompletedOrLocked && (
                    <button
                      type="button"
                      onClick={() => handleOpenQr('spot')}
                      className="min-h-[44px] px-3 py-2 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#0F2A4A] dark:text-slate-100 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <QrCode className="w-4 h-4 text-[#0E7C86]" />
                      <span>{tr('Scan', 'സ്കാൻ')}</span>
                    </button>
                  )}
                </div>
              </div>
            </Card>

            <SectionHeader
              title={tr("Today's spot entries", 'ഇന്നത്തെ സ്പോട്ട് എൻട്രികൾ')}
              count={todaySpotEntries.length}
            />

            {todaySpotEntries.length === 0 ? (
              <EmptyState
                icon={UserPlus}
                title={tr('No spot entries recorded today', 'ഇന്ന് സ്പോട്ട് എൻട്രികൾ ഒന്നും ഇല്ല')}
              />
            ) : (
              <Card noPadding divided>
                {todaySpotEntries.map((r, idx) => {
                  const elapsed = nowMs - new Date(r.registeredAt || 0).getTime();
                  const canUndo = canSpotRegister && elapsed <= 5 * 60 * 1000;
                  const timeStr = r.registeredAt
                    ? new Date(r.registeredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : '';

                  return (
                    <ListRow
                      key={r.studentId || idx}
                      avatarName={r.name}
                      title={toTitleCase(r.name)}
                      subtitle={`CIC ${r.cicNo || '—'} • Added ${timeStr}${r.registeredBy ? ` by ${r.registeredBy}` : ''}`}
                      showChevron={false}
                      action={
                        canUndo && onUndoSpot ? (
                          <button
                            type="button"
                            onClick={() => onUndoSpot(program.id, r.studentId, actorName)}
                            className="min-h-[36px] px-2.5 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-xs font-medium text-[#DC2626] dark:text-rose-300 inline-flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{tr('Undo', 'തിരുത്തുക')}</span>
                          </button>
                        ) : null
                      }
                      index={idx}
                    />
                  );
                })}
              </Card>
            )}
          </div>
        )}

        {/* TAB 3: ATTENDANCE */}
        {tab === 'attendance' && (
          <div className="space-y-4">
            {/* Toolbar */}
            <Card className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                <span>
                  Present: <strong>{presentCount}</strong> • Absent: <strong>{absentCount}</strong> • Not marked: <strong>{unmarkedCount}</strong>
                </span>
                <div className="flex items-center gap-2">
                  {canMarkAttendance && !program.attendanceLocked && registered.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onMarkAllPresent?.(program.id, true, actorName)}
                      className="text-xs font-medium text-[#0E7C86] dark:text-teal-300 hover:underline cursor-pointer"
                    >
                      {tr('Mark all present', 'എല്ലാവർക്കും ഹാജർ')}
                    </button>
                  )}
                  {canMarkAttendance && (
                    <button
                      type="button"
                      onClick={() =>
                        onToggleAttendanceLock?.(program.id, !program.attendanceLocked, actorName)
                      }
                      className={`min-h-[36px] px-3 py-1 rounded-[8px] text-xs font-medium inline-flex items-center gap-1 cursor-pointer border ${
                        program.attendanceLocked
                          ? 'bg-[#FEF3E2] text-[#D97706] border-[#D97706]/20'
                          : 'bg-slate-50 dark:bg-white/[0.06] border-[#E2E8F0] dark:border-white/[0.1]'
                      }`}
                    >
                      {program.attendanceLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      <span>{program.attendanceLocked ? tr('Locked', 'ലോക്ക് ചെയ്തു') : tr('Lock', 'ലോക്ക്')}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={attendanceSearch}
                  onChange={(e) => setAttendanceSearch(e.target.value)}
                  placeholder={tr('Search name or CIC (walk-ins included)...', 'പേര് അല്ലെങ്കിൽ CIC തിരയുക...')}
                  className="flex-1 px-3.5 py-2 min-h-[44px] rounded-[10px] bg-slate-50 dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1] text-[13px]"
                />
                {canMarkAttendance && (
                  <button
                    type="button"
                    onClick={() => handleOpenQr('attendance')}
                    className="min-h-[44px] px-3.5 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <QrCode className="w-4 h-4 text-[#0E7C86]" />
                    <span>{tr('Scan', 'സ്കാൻ')}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {[
                  { id: 'all', label: `All (${registered.length})` },
                  { id: 'present', label: `Present (${presentCount})` },
                  { id: 'absent', label: `Absent (${absentCount})` },
                  { id: 'unmarked', label: `Not marked (${unmarkedCount})` }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAttendanceFilter(f.id)}
                    className={`min-h-[36px] px-3 py-1 rounded-[8px] text-xs font-medium whitespace-nowrap cursor-pointer ${
                      attendanceFilter === f.id
                        ? 'bg-[#0E7C86] text-white'
                        : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </Card>

            {/* Walk-in helper: unregistered search match when spot is open */}
            {walkInCandidates.length > 0 && (
              <Card noPadding divided>
                {walkInCandidates.map((st) => (
                  <ListRow
                    key={st.id}
                    avatarName={st.name}
                    title={toTitleCase(st.name)}
                    subtitle={`Not registered • CIC ${st.cicNo || '—'}`}
                    showChevron={false}
                    action={
                      canSpotRegister && (!program.attendanceLocked || canOverrideAttendance) ? (
                        <button
                          type="button"
                          onClick={() => handleOpenSpot(st, true)}
                          className="min-h-[44px] px-3 py-1.5 rounded-[10px] bg-[#0E7C86] text-white text-xs font-medium cursor-pointer shrink-0"
                        >
                          {tr('Spot register & mark present', 'സ്പോട്ട് + ഹാജർ')}
                        </button>
                      ) : null
                    }
                  />
                ))}
              </Card>
            )}

            {filteredAttendance.length === 0 ? (
              <EmptyState title={tr('No participants match this filter', 'അംഗങ്ങളെ കണ്ടെത്തിയില്ല')} />
            ) : (
              <Card noPadding divided>
                {filteredAttendance.map((r, idx) => {
                  const lockedForUser = Boolean(program.attendanceLocked) && !canOverrideAttendance;
                  return (
                    <ListRow
                      key={r.studentId || idx}
                      avatarName={r.name}
                      title={toTitleCase(r.name)}
                      subtitle={`CIC ${r.cicNo || '—'}${r.source === 'spot' ? ' • Spot' : ''}`}
                      showChevron={false}
                      action={
                        canMarkAttendance ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={lockedForUser}
                              onClick={() =>
                                onMarkAttendance?.(program.id, r.studentId, true, actorName, {
                                  isOverride: Boolean(program.attendanceLocked) && canOverrideAttendance
                                })
                              }
                              aria-label="Mark present"
                              className={`min-w-[44px] min-h-[44px] px-3 rounded-[10px] text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 ${
                                r.attended === true
                                  ? 'bg-[#16A34A] text-white'
                                  : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              <Check className="w-4 h-4" />
                              <span className="hidden sm:inline">Present</span>
                            </button>
                            <button
                              type="button"
                              disabled={lockedForUser}
                              onClick={() =>
                                onMarkAttendance?.(program.id, r.studentId, false, actorName, {
                                  isOverride: Boolean(program.attendanceLocked) && canOverrideAttendance
                                })
                              }
                              aria-label="Mark absent"
                              className={`min-w-[44px] min-h-[44px] px-3 rounded-[10px] text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 ${
                                r.attended === false
                                  ? 'bg-[#DC2626] text-white'
                                  : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              <X className="w-4 h-4" />
                              <span className="hidden sm:inline">Absent</span>
                            </button>
                          </div>
                        ) : (
                          <Tag variant={r.attended === true ? 'success' : r.attended === false ? 'danger' : 'grey'}>
                            {r.attended === true ? 'Present' : r.attended === false ? 'Absent' : 'Pending'}
                          </Tag>
                        )
                      }
                      index={idx}
                    />
                  );
                })}
              </Card>
            )}
          </div>
        )}

        {/* TAB 4: RESULTS, PRIZE ALLOCATION & PROGRAM CERTIFICATE TEMPLATE */}
        {tab === 'results' && (
          <div className="space-y-4">
            {/* Program Certificate Template & Quick Download Bar */}
            <Card className="flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <div className="text-[13px] font-medium text-[#0F2A4A] dark:text-slate-100">
                  {tr('Program certificate template', 'പ്രോഗ്രാം സർട്ടിഫിക്കറ്റ് ടെംപ്ലേറ്റ്')}
                </div>
                <div className="text-xs text-slate-500">
                  {program.certificateTemplate
                    ? `Custom template (${program.certificateTemplate.style || 'custom'})`
                    : resolvedWingObj?.certificateTemplate
                      ? `Inheriting ${wingName} default template`
                      : 'Standard MUSF template'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {programCertificates.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      programCertificates.length === 1
                        ? generateCertificatePDF({
                            ...programCertificates[0],
                            template: programCertificates[0].template || activeCertTemplate
                          })
                        : bulkGenerateCertificatesPDF(
                            programCertificates.map((c) => ({
                              ...c,
                              template: c.template || activeCertTemplate
                            }))
                          )
                    }
                    className="min-h-[38px] px-3 py-1.5 rounded-[9px] border border-[#E2E8F0] dark:border-white/[0.1] text-xs font-medium text-[#0E7C86] dark:text-teal-300 cursor-pointer"
                  >
                    Download PDF ({programCertificates.length})
                  </button>
                )}
                {canManageProgram && (
                  <button
                    type="button"
                    onClick={() => setTemplateSheetOpen(true)}
                    className="min-h-[38px] px-3 py-1.5 rounded-[9px] bg-[#E6F4F5] dark:bg-[#0E7C86]/20 text-xs font-medium text-[#0E7C86] dark:text-teal-300 cursor-pointer"
                  >
                    Customize template
                  </button>
                )}
              </div>
            </Card>

            {program.resultsPublished && (
              <Tag variant="success">Published results</Tag>
            )}
            {program.type !== 'competition' ? (
              <EmptyState icon={Award} title="Results apply to competitions" />
            ) : !canEnterResults ? (
              <EmptyState icon={Award} title={program.resultsPublished ? 'Results published' : 'Results pending'} />
            ) : (
              <Card className="space-y-4">
                {[
                  { label: '1st place', key: 'first', list: firstIds, setList: setFirstIds },
                  { label: '2nd place', key: 'second', list: secondIds, setList: setSecondIds },
                  { label: '3rd place', key: 'third', list: thirdIds, setList: setThirdIds },
                  { label: 'Special Jury / Consolation', key: 'jury', list: juryIds, setList: setJuryIds }
                ].map((tier) => (
                  <div key={tier.key} className="space-y-2 p-3 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.08]">
                    <SectionHeader title={`${tier.label} (ties allowed)`} count={tier.list.length} />
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="number"
                        min="0"
                        value={pointsCfg[tier.key]}
                        onChange={(e) =>
                          setPointsCfg((prev) => ({ ...prev, [tier.key]: Number(e.target.value) || 0 }))
                        }
                        placeholder="Points"
                        className="px-2.5 py-2 min-h-[38px] rounded-[8px] bg-slate-50 dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1] text-xs"
                      />
                      <input
                        type="text"
                        value={prizeCfg[tier.key]}
                        onChange={(e) =>
                          setPrizeCfg((prev) => ({ ...prev, [tier.key]: e.target.value }))
                        }
                        placeholder="Prize (e.g. Medal / ₹500)"
                        className="col-span-2 px-2.5 py-2 min-h-[38px] rounded-[8px] bg-slate-50 dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1] text-xs"
                      />
                    </div>
                    {registered.length === 0 ? (
                      <p className="text-xs text-slate-500">Register participants first</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {registered.map((r) => {
                          const active = tier.list.includes(r.studentId);
                          return (
                            <button
                              key={r.studentId}
                              type="button"
                              onClick={() => toggleRankId(tier.setList, r.studentId)}
                              className={`px-3 py-1.5 rounded-[8px] text-xs font-medium cursor-pointer border ${
                                active
                                  ? 'bg-[#0E7C86] text-white border-[#0E7C86]'
                                  : 'bg-slate-50 dark:bg-white/[0.04] border-[#E2E8F0] dark:border-white/[0.1]'
                              }`}
                            >
                              {toTitleCase(r.name)}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}

                {onAddCertificate && canPublishResults && (
                  <label className="flex items-center gap-2 p-2.5 rounded-[10px] bg-[#E6F4F5] dark:bg-[#0E7C86]/20 text-xs font-medium text-[#0E7C86] dark:text-teal-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoIssueWinnerCerts}
                      onChange={(e) => setAutoIssueWinnerCerts(e.target.checked)}
                    />
                    <span>Issue templated certificates for winners when publishing</span>
                  </label>
                )}

                <input
                  type="text"
                  value={resultRemarks}
                  onChange={(e) => setResultRemarks(e.target.value)}
                  placeholder="Remarks / prize allocation note (optional)"
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-slate-50 dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1] text-[13px]"
                />

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleSaveProgramResults(true)}
                    className="flex-1 min-h-[44px] py-2.5 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] text-[13px] font-medium cursor-pointer"
                  >
                    {tr('Save draft', 'ഡ്രാഫ്റ്റ്')}
                  </button>
                  {canPublishResults && (
                    <button
                      type="button"
                      onClick={() => handleSaveProgramResults(false)}
                      className="flex-1 min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium cursor-pointer"
                    >
                      {tr('Publish results', 'പ്രസിദ്ധീകരിക്കുക')}
                    </button>
                  )}
                </div>
              </Card>
            )}
          </div>
        )}
      </div>

      {/* Edit Program Sheet */}
      <Sheet
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        title={tr('Edit program', 'പരിപാടി തിരുത്തുക')}
      >
        <form onSubmit={handleSaveEdit} className="space-y-3 text-[13px]">
          <input
            type="text"
            required
            value={editForm.title}
            onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <input
              ref={editDateInputRef}
              type="date"
              value={editForm.date}
              onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
            <input
              type="text"
              value={editForm.time}
              onChange={(e) => setEditForm({ ...editForm, time: e.target.value })}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
          </div>
          {editDateClashes.length > 0 && (
            <div className="p-3 rounded-[10px] bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{formatDateClashMessage(editDateClashes, editForm.date)}</span>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              value={editForm.venue}
              onChange={(e) => setEditForm({ ...editForm, venue: e.target.value })}
              placeholder="Venue"
              className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
            <select
              value={editForm.status}
              onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            >
              <option value="upcoming">Upcoming</option>
              <option value="completed">Completed</option>
              <option value="locked">Locked</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              min="0"
              value={editForm.maxRegistrations}
              onChange={(e) => setEditForm({ ...editForm, maxRegistrations: e.target.value })}
              placeholder="Max"
              className="w-full px-3 py-2 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
            <input
              type="number"
              min="0"
              value={editForm.maxPerWing}
              onChange={(e) => setEditForm({ ...editForm, maxPerWing: e.target.value })}
              placeholder="Wing cap"
              className="w-full px-3 py-2 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
            <input
              type="number"
              min="0"
              value={editForm.entryFee}
              onChange={(e) => setEditForm({ ...editForm, entryFee: e.target.value })}
              placeholder="Fee ₹"
              className="w-full px-3 py-2 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
          </div>
          {sections.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {sections.map((s) => {
                const checked = editForm.allowedSections.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() =>
                      setEditForm((prev) => ({
                        ...prev,
                        allowedSections: checked
                          ? prev.allowedSections.filter((x) => x !== s.id)
                          : [...prev.allowedSections, s.id]
                      }))
                    }
                    className={`px-3 py-1 rounded-[8px] text-xs font-medium cursor-pointer border ${
                      checked
                        ? 'bg-[#0E7C86] text-white border-[#0E7C86]'
                        : 'bg-slate-50 dark:bg-white/[0.04] border-[#E2E8F0] dark:border-white/[0.1]'
                    }`}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          )}
          <div className="flex flex-wrap gap-4 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={editForm.isRegistrationOpen}
                onChange={(e) =>
                  setEditForm({ ...editForm, isRegistrationOpen: e.target.checked })
                }
              />
              <span>{tr('Online student registration open', 'ഓൺലൈൻ രജിസ്ട്രേഷൻ')}</span>
            </label>
            {canToggleSpot &&
              editForm.status !== 'completed' &&
              editForm.status !== 'locked' && (
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.spotRegistrationOpen}
                    onChange={(e) =>
                      setEditForm({ ...editForm, spotRegistrationOpen: e.target.checked })
                    }
                  />
                  <span>{tr('Spot registration open', 'സ്പോട്ട് രജിസ്ട്രേഷൻ')}</span>
                </label>
              )}
          </div>
          <div className="pt-3 border-t border-[#E2E8F0] dark:border-white/[0.08] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setIsEditOpen(false);
                setConfirmDeleteOpen(true);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-[10px] bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 text-rose-600 dark:text-rose-300 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>{tr('Delete program', 'പ്രോഗ്രാം നീക്കം ചെയ്യുക')}</span>
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white font-medium text-sm cursor-pointer"
            >
              {tr('Save changes', 'മാറ്റങ്ങൾ സേവ് ചെയ്യുക')}
            </button>
          </div>
        </form>
      </Sheet>

      {scanFeedback && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[150] px-4 py-2.5 rounded-[10px] bg-[#0F2A4A] text-white text-[13px] font-medium border border-white/15">
          {scanFeedback}
        </div>
      )}

      <SpotRegistrationSheet
        isOpen={spotSheetOpen}
        onClose={() => {
          setSpotSheetOpen(false);
          setSpotPreselect(null);
          setSpotWalkInPresent(false);
        }}
        program={program}
        students={students}
        classesMap={classesMap}
        sectionsMap={sectionsMap}
        canOverrideLimits={canOverrideLimits || canOverrideAttendance}
        canCollectFee={canCollectFee}
        canToggleSpot={canToggleSpot}
        actorName={actorName}
        initialPreselectedStudent={spotPreselect}
        initialMarkPresent={spotWalkInPresent}
        onSpotRegister={onSpotRegister}
        onToggleSpot={onToggleSpot}
        onOpenQrScan={() => {
          setSpotSheetOpen(false);
          setQrMode('spot');
        }}
      />

      <QrScannerSheet
        isOpen={Boolean(qrMode)}
        onClose={() => setQrMode(null)}
        onDetectedCic={handleQrDetected}
        title={qrMode === 'attendance' ? tr('Scan Attendance QR', 'ഹാജർ QR സ്കാൻ') : tr('Scan for Spot Registration', 'സ്പോട്ട് QR സ്കാൻ')}
      />

      <CertificateTemplateEditorSheet
        key={`prog_tpl_${program.id}`}
        isOpen={templateSheetOpen}
        onClose={() => setTemplateSheetOpen(false)}
        title={`Certificate template • ${program.title}`}
        subtitle="Tailor template frame, citation & signatories for this program"
        wingName={resolvedWingObj?.name || wingName}
        programTitle={program.title}
        initialTemplate={program.certificateTemplate || resolvedWingObj?.certificateTemplate || null}
        onSave={(tpl) => {
          onUpdateProgram?.(program.id, { certificateTemplate: tpl }, actorName);
          setScanFeedback('Saved certificate template for this program');
          setTimeout(() => setScanFeedback(''), 3000);
        }}
        onResetToDefault={
          program.certificateTemplate
            ? () => {
                onUpdateProgram?.(program.id, { certificateTemplate: null }, actorName);
                setScanFeedback('Reset program template to wing default');
                setTimeout(() => setScanFeedback(''), 3000);
              }
            : null
        }
      />

      <ConfirmDialog
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          if (!onDeleteProgram || !program?.id) return;
          setIsDeleting(true);
          try {
            await onDeleteProgram(program.id, actorName);
            setConfirmDeleteOpen(false);
            onBack?.();
          } catch (err) {
            console.error('Failed to delete program', err);
          } finally {
            setIsDeleting(false);
          }
        }}
        title={tr('Delete Program', 'പ്രോഗ്രാം നീക്കം ചെയ്യുക')}
        message={tr(
          `Are you sure you want to permanently delete "${program.title}"? All entries and published results for this program will be removed.`,
          `"${program.title}" എന്ന പ്രോഗ്രാം പൂർണ്ണമായും നീക്കം ചെയ്യണോ? ഇതിലെ രജിസ്ട്രേഷനുകളും ഫലങ്ങളും നഷ്ടപ്പെടും.`
        )}
        confirmLabel={isDeleting ? tr('Deleting...', 'നീക്കം ചെയ്യുന്നു...') : tr('Delete Program', 'നീക്കം ചെയ്യുക')}
        isDestructive
      />

      <ConfirmDialog
        isOpen={editClashConfirmOpen}
        onClose={() => {
          setEditClashConfirmOpen(false);
          setTimeout(() => editDateInputRef.current?.focus(), 60);
        }}
        onConfirm={commitSaveEdit}
        title="Date Clash Warning"
        message={formatDateClashMessage(editDateClashes, editForm.date)}
        confirmLabel="Proceed Anyway"
        cancelLabel="Change Date"
      />
    </div>
  );
};

export default ProgramDetailScreen;
