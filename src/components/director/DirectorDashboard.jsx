import React, { useState, useMemo } from 'react';
import {
  Users,
  Calendar,
  Award,
  TrendingUp,
  Search,
  BarChart3,
  CheckCircle2,
  MapPin,
  Clock,
  Sparkles,
  LogOut,
  Shield,
  ArrowUpDown,
  Lock,
  Image as ImageIcon,
  ClipboardCheck,
  ExternalLink,
  XCircle,
  ChevronRight,
  Trash2,
  Printer,
  FileText,
  FolderOpen,
  Layers,
  Palette,
  Trophy,
  BookOpen,
  HeartHandshake,
  Feather,
  Languages,
  Stethoscope,
  Microscope,
  Sprout,
  Landmark,
  Megaphone,
  ChevronLeft,
  CalendarDays,
  Wallet
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { AppShell } from '../ui/AppShell';
import { Sheet } from '../ui/Sheet';
import { PosterSlider } from '@/components/ui';
import { DriveAvatar } from '../common/DriveAvatar';
import { RoleSwitcherBar } from '../common/RoleSwitcherBar';
import { PosterViewerModal } from '../common/PosterViewerModal';
import { WingCalendarScheduler, getWingColor } from '../wing/WingCalendarScheduler';
import { WingDocumentsSection } from '../wing/WingDocumentsSection';
import { OfficialMalayalamReportModal } from '../reports/OfficialMalayalamReportModal';
import { ClassWiseActivityReportModal } from '../reports/ClassWiseActivityReportModal';
import { printHtmlDocument } from '../../utils/printHelper';
import { printSingleStudentReport } from '../../utils/studentReportPrint';
import { buildUnifiedUnionAccount } from '../../utils/unionAccount';
import { isWingProgramCompleted } from '../../utils/wingProgramRules';
import { formatWingDisplayName, toSentenceCase, toTitleCase } from '@/utils/format';
import { resolveDriveImageUrl, getDriveImageFallbackUrl } from '../../services/driveUploadService';
import {
  collectAllWingPosters,
  computeDirectorClassesInsights,
  computeDirectorUnionInsights,
  computeDirectorWingsInsights,
  getSuggestedActivityPoints
} from '../../utils/insightsCalculations';

const CLASS_METRIC_DEFINITIONS = {
  participation: 'Participation = students who took part in at least one program ÷ students in the class.',
  marks: 'Marks = average marks per student in the selected summit.',
  programs: 'Programs = average number of programs per student.',
  attendance: 'Attendance = average attendance across the 3 sessions.'
};

const DIRECTOR_FALLBACK_POSTERS = [
  {
    id: 'poster-campus-official',
    title: 'Majlis Umariyya Wafy College Campus',
    subtitle: 'Academic year 2026–2027 • Affiliated to CIC',
    wingLabel: 'MUSF Union',
    imageUrl: '/amu-wafy-poster.jpg'
  },
  {
    id: 'poster-campus-building',
    title: 'Union Sub Committees & Summit',
    subtitle: 'Registrations open across active sub committees',
    wingLabel: 'Student Life',
    imageUrl: '/college-campus.jpg'
  }
];

function getSubCommitteeIcon(wingOrName) {
  const raw =
    typeof wingOrName === 'string'
      ? wingOrName
      : `${wingOrName?.id || ''} ${wingOrName?.name || ''} ${wingOrName?.shortName || ''}`;
  const key = String(raw || '').toLowerCase();
  if (key.includes('fine') || key.includes('art')) return Palette;
  if (key.includes('sport') || key.includes('game')) return Trophy;
  if (key.includes('lib')) return BookOpen;
  if (key.includes('social') || key.includes('welfare') || key.includes('service')) return HeartHandshake;
  if (key.includes('lit')) return Feather;
  if (key.includes('lang') || key.includes('arab') || key.includes('eng') || key.includes('urdu')) return Languages;
  if (key.includes('med') || key.includes('health')) return Stethoscope;
  if (key.includes('res') || key.includes('sci')) return Microscope;
  if (key.includes('gard') || key.includes('eco') || key.includes('agri')) return Sprout;
  if (key.includes('bank') || key.includes('fin') || key.includes('fund')) return Landmark;
  if (key.includes('prd') || key.includes('media') || key.includes('pub')) return Megaphone;
  return Layers;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

function formatMonthDisplay(ym) {
  if (!ym || ym === 'all') return 'All time';
  const [y, m] = String(ym).split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return ym;
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

function shiftMonthKey(ym, delta) {
  const base = ym && ym !== 'all' ? ym : new Date().toISOString().slice(0, 7);
  const [y, m] = base.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const PosterCardTile = ({ poster, onOpen }) => {
  const [src, setSrc] = useState(poster.imageUrl);
  const [failed, setFailed] = useState(false);

  return (
    <button
      type="button"
      onClick={() => onOpen(poster)}
      className="group text-left rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] overflow-hidden shadow-2xs hover:border-[#0E7C86]/60 transition cursor-pointer flex flex-col"
    >
      <div className="w-full aspect-[3/4] bg-slate-100 dark:bg-[#0B1320] flex items-center justify-center overflow-hidden">
        {src && !failed ? (
          <img
            src={src}
            alt={poster.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
            onError={() => {
              if (poster.fallbackImageUrl && src !== poster.fallbackImageUrl) {
                setSrc(poster.fallbackImageUrl);
              } else {
                setFailed(true);
              }
            }}
          />
        ) : (
          <div className="p-4 text-center text-slate-400 space-y-1.5">
            <ImageIcon className="w-7 h-7 mx-auto opacity-60" />
            <span className="text-[11px] block">Poster preview</span>
          </div>
        )}
      </div>

      <div className="p-2.5 space-y-1">
        <div className="text-xs font-semibold text-[#0F2A4A] dark:text-white line-clamp-2 leading-snug [overflow-wrap:anywhere]">
          {poster.title}
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: poster.wingColor || '#0E7C86' }}
          />
          <span className="truncate">{poster.wingName}</span>
          {poster.date && (
            <>
              <span>&middot;</span>
              <span className="tabular-nums shrink-0">{poster.date}</span>
            </>
          )}
        </div>
      </div>
    </button>
  );
};

const RequestProofPreview = ({ url }) => {
  const primary = resolveDriveImageUrl(url);
  const fallback = getDriveImageFallbackUrl(url);
  const [src, setSrc] = useState(primary);
  const [failed, setFailed] = useState(false);

  if (!url) {
    return (
      <p className="text-xs text-slate-400 italic">No proof attachment provided.</p>
    );
  }

  const isImageLike =
    /\.(png|jpe?g|webp|gif)(\?|$)/i.test(url) ||
    /data:image\//i.test(url) ||
    /drive\.google\.com|googleusercontent\.com/i.test(url);

  return (
    <div className="space-y-2">
      {isImageLike && src && !failed && (
        <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#0B1320] max-h-56 flex items-center justify-center">
          <img
            src={src}
            alt="Student activity proof"
            referrerPolicy="no-referrer"
            className="max-h-56 w-full object-contain"
            onError={() => {
              if (fallback && src !== fallback) setSrc(fallback);
              else setFailed(true);
            }}
          />
        </div>
      )}
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-[#0E7C86] dark:text-teal-300 text-xs font-semibold hover:underline"
      >
        <ExternalLink className="w-3.5 h-3.5" />
        <span>Open proof link</span>
      </a>
    </div>
  );
};

export const DirectorDashboard = () => {
  const {
    students = [],
    teams = [],
    wings = [],
    summits = [],
    programs = [],
    wingPrograms = [],
    entries = [],
    marks = [],
    attendance = [],
    banners = [],
    instagramPosts = [],
    accountBook = [],
    payments = [],
    dues = [],
    subscriptions = [],
    unionOfficials = [],
    judges = [],
    classes = [],
    sections = [],
    fields = [],
    programResultsMap = {},
    classesMap = {},
    settings = {},
    activityRequests = [],
    insightsSummary = null,
    addWingProgram,
    updateWingProgram,
    reviewActivityRequest,
    deleteActivityRequest
  } = useApp();
  const { currentUser, logout } = useAuth();

  const [activeTab, setActiveTab] = useState('overview'); // overview | insights | requests | calendar | people
  const [insightsTab, setInsightsTab] = useState('classes'); // classes | union | wings
  const [insightsSummitId, setInsightsSummitId] = useState('all');
  const [classesMetric, setClassesMetric] = useState('participation'); // participation | marks | programs | attendance
  const [wingsMode, setWingsMode] = useState('wings'); // wings | posters | files
  const [wingsMetric, setWingsMetric] = useState('programs'); // programs | students_reached
  const [posterWingFilter, setPosterWingFilter] = useState('all');
  const [filesWingFilter, setFilesWingFilter] = useState('all');
  const [malayalamReportOpen, setMalayalamReportOpen] = useState(false);
  const [classReportOpen, setClassReportOpen] = useState(false);
  const [scopeMonth, setScopeMonth] = useState(() => new Date().toISOString().slice(0, 7)); // 'YYYY-MM' | 'all'
  const [scopeSelectedDates, setScopeSelectedDates] = useState([]);
  const [calendarPickerOpen, setCalendarPickerOpen] = useState(false);
  const [calendarNavMonth, setCalendarNavMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [financeSheetOpen, setFinanceSheetOpen] = useState(false);
  const [financeSubTab, setFinanceSubTab] = useState('classes'); // classes | students | expenses
  const [financeStudentFilter, setFinanceStudentFilter] = useState('pending'); // pending | paid
  const [financeClassFilter, setFinanceClassFilter] = useState('all');

  const [reqFilter, setReqFilter] = useState('pending'); // pending | approved | rejected
  const [selectedReq, setSelectedReq] = useState(null);
  const [awardPointsChip, setAwardPointsChip] = useState(5);
  const [customPointsInput, setCustomPointsInput] = useState('');
  const [verifierNoteInput, setVerifierNoteInput] = useState('');
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  const [peopleSubTab, setPeopleSubTab] = useState('students'); // students | officials
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState('all');
  const [selectedTeamFilter, setSelectedTeamFilter] = useState('all');
  const [selectedSummitFilter, setSelectedSummitFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('desc');

  const [selectedWingDetail, setSelectedWingDetail] = useState(null);
  const [selectedStudentDetail, setSelectedStudentDetail] = useState(null);
  const [viewingPoster, setViewingPoster] = useState(null);
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);

  const teamsMap = useMemo(() => Object.fromEntries((teams || []).map((t) => [t.id, t])), [teams]);
  const summitsMap = useMemo(() => Object.fromEntries((summits || []).map((s) => [s.id, s])), [summits]);
  const programsMap = useMemo(() => Object.fromEntries((programs || []).map((p) => [p.id, p])), [programs]);

  const activeSummit = useMemo(
    () => summits.find((s) => s.status === 'open') || summits[0] || null,
    [summits]
  );

  // Blind mode mask when Director also holds Judge role
  const myJudgeIds = useMemo(() => {
    const ids = new Set();
    if (currentUser?.judgeId) ids.add(currentUser.judgeId);
    if (currentUser?.officialId) {
      const linked = (judges || []).find((j) => j.officialId === currentUser.officialId);
      if (linked?.id) ids.add(linked.id);
    }
    if (currentUser?.username) {
      const byUser = (judges || []).find(
        (j) => j.username?.toLowerCase() === String(currentUser.username).toLowerCase()
      );
      if (byUser?.id) ids.add(byUser.id);
    }
    return ids;
  }, [currentUser, judges]);

  const isProgramBlindForMe = (prog) => {
    if (!prog || myJudgeIds.size === 0) return false;
    const sum = summitsMap[prog.summitId];
    const isPublished = prog.status === 'published' || Boolean(sum?.resultsPublished);
    if (isPublished) return false;
    const assignedIds = [
      ...(Array.isArray(prog.assignedJudges) ? prog.assignedJudges : []),
      ...(Array.isArray(prog.assignedJudgeIds) ? prog.assignedJudgeIds : []),
      ...(prog.judgeId ? [prog.judgeId] : [])
    ];
    return assignedIds.some((id) => myJudgeIds.has(id));
  };

  // Posters matching Student Home (banners + instagramPosts + fallback)
  const allPosters = useMemo(() => {
    const slides = [];
    const seenIds = new Set();

    (banners || []).forEach((b, idx) => {
      if (!b || !b.title) return;
      const slideId = b.id || `banner_${idx}`;
      if (seenIds.has(slideId)) return;
      seenIds.add(slideId);
      const wing = (wings || []).find((w) => w.id === b.wingId);
      slides.push({
        id: slideId,
        wingId: b.wingId || 'all',
        title: b.title,
        subtitle: b.subtitle || '',
        wingLabel: wing ? formatWingDisplayName(wing.shortName || wing.name) : (b.tag || 'MUSF Union'),
        imageUrl: resolveDriveImageUrl(b.imageUrl || '') || '/amu-wafy-poster.jpg',
        fallbackImageUrl: getDriveImageFallbackUrl(b.imageUrl || ''),
        rawImageUrl: b.imageUrl || '',
        linkUrl: b.linkUrl || ''
      });
    });

    (instagramPosts || []).forEach((post, idx) => {
      if (!post || !post.imageUrl) return;
      const slideId = post.id || `ig_${idx}`;
      if (seenIds.has(slideId)) return;
      seenIds.add(slideId);
      slides.push({
        id: slideId,
        wingId: 'all',
        title: post.title || post.categoryLabel || 'Campus Highlight',
        subtitle: post.caption || '',
        wingLabel: post.handle ? `@${post.handle}` : 'MUSF Campus',
        imageUrl: post.imageUrl,
        linkUrl: post.permalink || ''
      });
    });

    return slides.length > 0 ? slides : DIRECTOR_FALLBACK_POSTERS;
  }, [banners, instagramPosts, wings]);

  const unionFinance = useMemo(
    () =>
      buildUnifiedUnionAccount({
        accountBook,
        payments,
        dues,
        subscriptions,
        students: (students || []).filter((s) => !s.isArchived),
        wings,
        classesMap,
        openingBalance: Number(settings?.fundOpeningBalance) || 0
      }),
    [accountBook, payments, dues, subscriptions, students, wings, classesMap, settings?.fundOpeningBalance]
  );

  const annualSubFee = Number(settings?.annualSubscriptionFee) || 1000;

  const unionFinanceSummary = useMemo(() => {
    const activeStudents = (students || []).filter((s) => !s.isArchived);
    const stuAccMap = Object.fromEntries((unionFinance.studentAccounts || []).map((a) => [a.studentId, a]));

    let paidStudentsCount = 0;
    let totalSubscriptionTarget = 0;
    let totalCollectedFromStudents = 0;
    let totalPendingAll = 0;

    const studentRows = activeStudents.map((st) => {
      const acc = stuAccMap[st.id] || { paidAmount: 0, pendingAmount: 0, pendingItems: [] };
      const paid = Number(acc.paidAmount) || 0;
      const duesPending = Number(acc.pendingAmount) || 0;
      const subShortfall = Math.max(0, annualSubFee - paid);
      const effectivePending = duesPending > 0 ? duesPending : subShortfall;
      totalSubscriptionTarget += annualSubFee;
      totalCollectedFromStudents += paid;
      totalPendingAll += effectivePending;
      if (paid > 0) paidStudentsCount += 1;

      const clsName = (st.classId && classesMap?.[st.classId]?.name) || st.className || 'Class';
      return {
        studentId: st.id,
        name: st.name || 'Student',
        cicNo: st.cicNo || '',
        classId: st.classId || '',
        className: toSentenceCase(clsName),
        paidAmount: paid,
        pendingAmount: effectivePending,
        pendingItems: acc.pendingItems || []
      };
    });

    const classRows = (classes || []).map((cl) => {
      const clRows = studentRows.filter((r) => r.classId === cl.id);
      const paidCnt = clRows.filter((r) => r.paidAmount > 0).length;
      const pendCnt = clRows.filter((r) => r.pendingAmount > 0).length;
      const paidTotal = clRows.reduce((s, r) => s + r.paidAmount, 0);
      const pendingTotal = clRows.reduce((s, r) => s + r.pendingAmount, 0);
      const targetTotal = clRows.length * annualSubFee;
      return {
        classId: cl.id,
        className: toSentenceCase(cl.name || cl.id),
        totalStudents: clRows.length,
        paidCount: paidCnt,
        pendingStudentsCount: pendCnt,
        paidTotal,
        pendingTotal,
        targetTotal
      };
    });

    return {
      totalStudents: activeStudents.length,
      paidStudentsCount,
      pendingStudentsCount: studentRows.filter((r) => r.pendingAmount > 0).length,
      totalSubscriptionTarget,
      totalCollectedFromStudents,
      totalPendingAll,
      studentRows,
      classRows
    };
  }, [students, unionFinance.studentAccounts, annualSubFee, classesMap, classes]);

  const filteredFinanceStudentRows = useMemo(() => {
    return (unionFinanceSummary.studentRows || [])
      .filter((r) => (financeClassFilter === 'all' ? true : r.classId === financeClassFilter))
      .filter((r) => (financeStudentFilter === 'paid' ? r.paidAmount > 0 : r.pendingAmount > 0))
      .sort((a, b) =>
        financeStudentFilter === 'paid'
          ? b.paidAmount - a.paidAmount
          : b.pendingAmount - a.pendingAmount
      );
  }, [unionFinanceSummary.studentRows, financeClassFilter, financeStudentFilter]);

  const expenseRows = useMemo(
    () => [...(unionFinance.ledgerChrono || [])].filter((r) => (r.expenseAmount || 0) > 0).reverse(),
    [unionFinance.ledgerChrono]
  );

  const latestFourPosters = useMemo(() => allPosters.slice(0, 4), [allPosters]);
  const filteredPosters = useMemo(() => {
    if (posterWingFilter === 'all') return allPosters;
    return allPosters.filter((p) => p.wingId === posterWingFilter);
  }, [allPosters, posterWingFilter]);

  // Insights metrics (using same single source of truth as Reports + lightweight summary doc)
  const overviewInsights = useMemo(
    () =>
      computeDirectorUnionInsights({
        summitId: 'all',
        monthKey: scopeMonth,
        selectedDates: scopeSelectedDates,
        students,
        teams,
        summits,
        programs,
        entries,
        attendance,
        wingPrograms,
        wings,
        activityRequests,
        summaryDoc: scopeMonth === 'all' && scopeSelectedDates.length === 0 ? insightsSummary : null
      }),
    [scopeMonth, scopeSelectedDates, students, teams, summits, programs, entries, attendance, wingPrograms, wings, activityRequests, insightsSummary]
  );

  const classesInsights = useMemo(
    () =>
      computeDirectorClassesInsights({
        summitId: insightsSummitId,
        students,
        classes,
        teams,
        summits,
        programs,
        entries,
        marks,
        attendance,
        settings
      }),
    [insightsSummitId, students, classes, teams, summits, programs, entries, marks, attendance, settings]
  );

  const unionInsights = useMemo(
    () =>
      computeDirectorUnionInsights({
        summitId: insightsSummitId,
        monthKey: scopeMonth,
        selectedDates: scopeSelectedDates,
        students,
        teams,
        summits,
        programs,
        entries,
        attendance,
        wingPrograms,
        wings,
        activityRequests,
        summaryDoc: insightsSummitId === 'all' && scopeMonth === 'all' && scopeSelectedDates.length === 0 ? insightsSummary : null
      }),
    [insightsSummitId, scopeMonth, scopeSelectedDates, students, teams, summits, programs, entries, attendance, wingPrograms, wings, activityRequests, insightsSummary]
  );

  const wingsInsights = useMemo(
    () =>
      computeDirectorWingsInsights({
        wings,
        wingPrograms,
        monthKey: scopeMonth,
        selectedDates: scopeSelectedDates
      }),
    [wings, wingPrograms, scopeMonth, scopeSelectedDates]
  );

  const scopeLabel = useMemo(() => {
    if (scopeSelectedDates.length > 0) {
      return scopeSelectedDates.length === 1
        ? scopeSelectedDates[0]
        : `${scopeSelectedDates.length} dates (${formatMonthDisplay(calendarNavMonth)})`;
    }
    return formatMonthDisplay(scopeMonth);
  }, [scopeMonth, scopeSelectedDates, calendarNavMonth]);

  const programDatesInNavMonth = useMemo(() => {
    const map = new Map();
    (wingPrograms || []).forEach((wp) => {
      if (wp?.status === 'cancelled' || wp?.type === 'meeting') return;
      const d = String(wp?.date || '').slice(0, 10);
      if (d && d.startsWith(calendarNavMonth)) {
        const list = map.get(d) || [];
        list.push(wp.title || 'Program');
        map.set(d, list);
      }
    });
    return map;
  }, [wingPrograms, calendarNavMonth]);

  const calendarCells = useMemo(() => {
    const [y, m] = String(calendarNavMonth).split('-').map(Number);
    if (!y || !m) return [];
    const firstDay = new Date(y, m - 1, 1).getDay();
    const daysInMonth = new Date(y, m, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const evTitles = programDatesInNavMonth.get(iso) || [];
      cells.push({ day: d, iso, hasEvents: evTitles.length > 0, evTitles });
    }
    return cells;
  }, [calendarNavMonth, programDatesInNavMonth]);

  // Ranked classes for active metric
  const rankedClasses = useMemo(() => {
    const rows = [...classesInsights.classRows];
    const getVal = (r) => {
      if (classesMetric === 'marks') return r.avgMarksPerStudent;
      if (classesMetric === 'programs') return r.avgProgramsPerStudent;
      if (classesMetric === 'attendance') return r.attendancePct;
      return r.participationPct;
    };
    rows.sort((a, b) => getVal(b) - getVal(a));
    const maxVal = Math.max(0.01, ...rows.map(getVal));
    const topVal = rows.length > 0 ? getVal(rows[0]) : 0;
    return rows.map((r, idx) => ({
      ...r,
      metricVal: getVal(r),
      barPct: getVal(r) > 0 ? Math.max(6, Math.round((getVal(r) / maxVal) * 100)) : 0,
      isLeading: idx === 0 && topVal > 0
    }));
  }, [classesInsights.classRows, classesMetric]);

  // Ranked active wings
  const rankedActiveWings = useMemo(() => {
    const list = [...wingsInsights.activeWings];
    const getVal = (w) => (wingsMetric === 'students_reached' ? w.studentsReached : w.programsCount);
    list.sort((a, b) => getVal(b) - getVal(a));
    const maxVal = Math.max(1, ...list.map(getVal));
    const topVal = list.length > 0 ? getVal(list[0]) : 0;
    return list.map((w, idx) => ({
      ...w,
      metricVal: getVal(w),
      barPct: getVal(w) > 0 ? Math.max(8, Math.round((getVal(w) / maxVal) * 100)) : 0,
      isMostActive: idx === 0 && topVal > 0
    }));
  }, [wingsInsights.activeWings, wingsMetric]);

  // Activity Requests counts & filtered list
  const reqCounts = useMemo(() => {
    const pending = (activityRequests || []).filter((r) => r.status === 'pending').length;
    const approved = (activityRequests || []).filter((r) => r.status === 'approved').length;
    const rejected = (activityRequests || []).filter((r) => r.status === 'rejected').length;
    return { pending, approved, rejected };
  }, [activityRequests]);

  const filteredRequests = useMemo(() => {
    return (activityRequests || []).filter((r) => r.status === reqFilter);
  }, [activityRequests, reqFilter]);

  const openRequestSheet = (req) => {
    setSelectedReq(req);
    const suggested = getSuggestedActivityPoints(req.level, req.category, settings);
    if ([5, 10, 15, 20].includes(suggested)) {
      setAwardPointsChip(suggested);
      setCustomPointsInput('');
    } else {
      setAwardPointsChip('custom');
      setCustomPointsInput(String(suggested));
    }
    setVerifierNoteInput(req.verifierNote || '');
    setRejectionReasonInput(req.rejectionReason || '');
    setReviewError('');
  };

  const resolvedPointsToGive = useMemo(() => {
    if (awardPointsChip === 'custom') {
      const n = Number(customPointsInput);
      return Number.isNaN(n) || n < 0 ? 0 : Math.round(n);
    }
    return Number(awardPointsChip) || 0;
  }, [awardPointsChip, customPointsInput]);

  const handleApproveRequest = async () => {
    if (!selectedReq || reviewBusy) return;
    setReviewBusy(true);
    setReviewError('');
    try {
      await reviewActivityRequest?.(
        selectedReq.id,
        {
          decision: 'approved',
          points: resolvedPointsToGive,
          note: verifierNoteInput
        },
        {
          uid: currentUser?.uid || currentUser?.id,
          name: currentUser?.name || 'Union director'
        }
      );
      setSelectedReq(null);
    } catch (err) {
      setReviewError(err?.message || 'Failed to approve activity.');
    } finally {
      setReviewBusy(false);
    }
  };

  const handleRejectRequest = async () => {
    if (!selectedReq || reviewBusy) return;
    if (!rejectionReasonInput.trim()) {
      setReviewError('Please enter a reason for rejection.');
      return;
    }
    setReviewBusy(true);
    setReviewError('');
    try {
      await reviewActivityRequest?.(
        selectedReq.id,
        {
          decision: 'rejected',
          points: 0,
          note: verifierNoteInput,
          reason: rejectionReasonInput
        },
        {
          uid: currentUser?.uid || currentUser?.id,
          name: currentUser?.name || 'Union director'
        }
      );
      setSelectedReq(null);
    } catch (err) {
      setReviewError(err?.message || 'Failed to reject activity.');
    } finally {
      setReviewBusy(false);
    }
  };

  const handleDeleteRequest = async (reqToDelete) => {
    const target = reqToDelete || selectedReq;
    if (!target || reviewBusy) return;
    const isApprovedWithPts = target.status === 'approved' && Number(target.points) > 0;
    const msg = isApprovedWithPts
      ? `Delete this approved request "${target.title}"? This will also deduct ${target.points} activity points from ${toTitleCase(target.studentName || 'this student')}.`
      : `Delete this ${target.status || ''} activity request "${target.title}"?`;
    if (!window.confirm(msg)) return;
    setReviewBusy(true);
    setReviewError('');
    try {
      await deleteActivityRequest?.(target.id, currentUser?.name || 'Union director');
      if (selectedReq?.id === target.id) setSelectedReq(null);
    } catch (err) {
      setReviewError(err?.message || 'Failed to delete activity request.');
    } finally {
      setReviewBusy(false);
    }
  };

  // Student-wise participation rows for People > Students
  const studentParticipationRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sumProgIds =
      selectedSummitFilter === 'all'
        ? null
        : new Set(programs.filter((p) => p.summitId === selectedSummitFilter).map((p) => p.id));

    const list = (students || [])
      .filter((s) => !s.isArchived)
      .filter((s) => {
        if (selectedClassFilter !== 'all' && s.classId !== selectedClassFilter) return false;
        if (selectedTeamFilter !== 'all' && s.teamId !== selectedTeamFilter) return false;
        if (!q) return true;
        return (
          String(s.name || '').toLowerCase().includes(q) ||
          String(s.cicNo || '').toLowerCase().includes(q)
        );
      })
      .map((s) => {
        const sEntries = entries.filter((e) => {
          if (sumProgIds && !sumProgIds.has(e.programId)) return false;
          return (
            e.studentId === s.id ||
            (Array.isArray(e.members) && e.members.includes(s.id)) ||
            (Array.isArray(e.memberIds) && e.memberIds.includes(s.id))
          );
        });
        const sWingProgs =
          selectedSummitFilter === 'all'
            ? wingPrograms.filter(
                (wp) =>
                  (Array.isArray(wp.registeredStudents) && wp.registeredStudents.includes(s.id)) ||
                  (Array.isArray(wp.participants) &&
                    wp.participants.some((p) => (p?.studentId || p) === s.id))
              )
            : [];
        const totalCount = sEntries.length + sWingProgs.length;
        const activityPts = Number(s.activityPoints) || 0;
        const level =
          totalCount >= 5
            ? { label: 'High', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' }
            : totalCount >= 2
              ? { label: 'Medium', cls: 'bg-teal-100 text-[#0E7C86] dark:bg-teal-950/60 dark:text-teal-300' }
              : { label: 'Low', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' };

        return { student: s, sEntries, sWingProgs, totalCount, activityPts, level };
      });

    list.sort((a, b) => (sortOrder === 'desc' ? b.totalCount - a.totalCount : a.totalCount - b.totalCount));
    return list;
  }, [students, entries, wingPrograms, programs, searchQuery, selectedClassFilter, selectedTeamFilter, selectedSummitFilter, sortOrder]);

  const classOptions = useMemo(() => {
    const ids = Array.from(new Set(students.map((s) => s.classId).filter(Boolean)));
    return ids.map((id) => ({ id, name: classesMap[id]?.name || id }));
  }, [students, classesMap]);

  const openSeeAllPosters = () => {
    setActiveTab('insights');
    setInsightsTab('wings');
    setWingsMode('posters');
  };

  const openAllSubCommitteeFiles = (wingId = 'all') => {
    setFilesWingFilter(wingId);
    setActiveTab('insights');
    setInsightsTab('wings');
    setWingsMode('files');
  };

  const openSubCommitteeDetail = (row) => {
    const matchedWing = (wings || []).find((x) => x.id === row.id);
    setSelectedWingDetail({
      id: row.id,
      fullName: row.name,
      wingObj: matchedWing || null,
      conducted: row.conductedCount,
      upcoming: row.upcomingCount ?? Math.max(0, row.programsCount - row.conductedCount),
      filesCount: row.filesCount || 0,
      programs: (wingPrograms || []).filter(
        (wp) => wp.wingId === row.id && wp.status !== 'cancelled' && wp.type !== 'meeting'
      )
    });
  };

  const printAllSubCommitteesReport = () => {
    const rowsHtml = (wingsInsights.rows || [])
      .map((r, i) => {
        const upc = r.upcomingCount ?? Math.max(0, r.programsCount - r.conductedCount);
        return `
          <tr>
            <td style="text-align:center;">${i + 1}</td>
            <td><strong>${String(r.name || '').replace(/</g, '&lt;')}</strong></td>
            <td style="text-align:center;">${r.conductedCount}</td>
            <td style="text-align:center;">${upc}</td>
            <td style="text-align:center;">${r.programsCount}</td>
            <td style="text-align:center;">${r.studentsReached}</td>
            <td style="text-align:center;">${r.filesCount || 0}</td>
          </tr>
        `;
      })
      .join('');

    const html = `
      <div style="font-family:Inter,Arial,sans-serif;padding:8px 0;">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0E7C86;padding-bottom:10px;margin-bottom:14px;">
          <div>
            <h1 style="margin:0;font-size:18pt;color:#0F2A4A;">MUSF Union &bull; Sub committees performance report</h1>
            <p style="margin:4px 0 0;font-size:9.5pt;color:#475569;">All sub-committees programs, student reach &amp; uploaded files (Fine arts summit counted separately as 1 event)</p>
          </div>
          <div style="font-size:9pt;color:#475569;">Generated: ${new Date().toLocaleDateString('en-IN')}</div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:9.5pt;">
          <thead>
            <tr style="background:#E6F4F5;color:#0F2A4A;">
              <th style="padding:8px;border:1px solid #CBD5E1;width:40px;">No.</th>
              <th style="padding:8px;border:1px solid #CBD5E1;text-align:left;">Sub committee</th>
              <th style="padding:8px;border:1px solid #CBD5E1;">Conducted</th>
              <th style="padding:8px;border:1px solid #CBD5E1;">Upcoming</th>
              <th style="padding:8px;border:1px solid #CBD5E1;">Total programs</th>
              <th style="padding:8px;border:1px solid #CBD5E1;">Students reached</th>
              <th style="padding:8px;border:1px solid #CBD5E1;">Uploaded files</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colspan="7" style="padding:12px;text-align:center;color:#64748b;">No sub committees found.</td></tr>'}
          </tbody>
        </table>
      </div>
    `;
    printHtmlDocument({ title: 'MUSF Union - Sub committees report', contentHtml: html });
  };

  const handlePrintStudent = (student) => {
    if (!student) return;
    printSingleStudentReport({
      student,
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
  };

  const directorNameDisplay = toTitleCase(currentUser?.name || 'Union director');
  const maxMonthCount = Math.max(1, ...unionInsights.programsPerMonth.map((m) => m.count));

  return (
    <AppShell
      role="director"
      hideSidebar
      activeTab={activeTab}
      onTabChange={setActiveTab}
      badges={{ pendingRequests: reqCounts.pending > 0 ? reqCounts.pending : undefined }}
      appTitle={settings?.unionName || 'MUSF Union'}
      userName={directorNameDisplay}
      userRoleLabel="Union director"
    >
      <div className="max-w-5xl mx-auto px-3 sm:px-6 pt-3 pb-[calc(88px+env(safe-area-inset-bottom,0px))] space-y-5 w-full overflow-x-clip">
        {Array.isArray(currentUser?.availableRoles) && currentUser.availableRoles.length > 1 && (
          <div className="flex justify-end">
            <RoleSwitcherBar />
          </div>
        )}

        {/* Shared Compact Teal Header Card (No "read-only" wording anywhere) */}
        <div className="p-4 sm:p-5 rounded-[24px] bg-gradient-to-br from-[#0E7C86] via-[#0B5D66] to-[#0F2A4A] text-white shadow-lg shadow-teal-950/15 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <button
              type="button"
              onClick={() => setProfileSheetOpen(true)}
              className="flex items-start gap-3.5 min-w-0 flex-1 text-left cursor-pointer"
            >
              <DriveAvatar
                src={currentUser?.photoUrl || ''}
                name={directorNameDisplay}
                size="76"
                className="w-[76px] h-[76px] ring-2 ring-white border-2 border-white/90 shrink-0"
                imgClassName="w-full h-full object-cover object-top"
              />
              <div className="min-w-0 flex-1 pt-0.5 space-y-1.5">
                <h1 className="text-lg sm:text-xl font-bold text-white leading-snug line-clamp-2 [overflow-wrap:anywhere]">
                  {directorNameDisplay}
                </h1>
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
                  <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-teal-50">
                    Union director
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-teal-50">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span>{wings.length} sub committees</span>
                  </span>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setProfileSheetOpen(true)}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer"
            >
              <Shield className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Profile</span>
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <div className="px-2.5 py-2.5 rounded-2xl bg-white/10 border border-white/15">
              <div className="text-[10.5px] font-medium text-teal-100/90">Students</div>
              <div className="text-base sm:text-lg font-bold text-white tabular-nums mt-0.5">
                {overviewInsights.totalStudents}
              </div>
            </div>
            <div className="px-2.5 py-2.5 rounded-2xl bg-white/10 border border-white/15">
              <div className="text-[10.5px] font-medium text-teal-100/90">Conducted</div>
              <div className="text-base sm:text-lg font-bold text-white tabular-nums mt-0.5">
                {overviewInsights.wingProgramsConducted}
              </div>
            </div>
            <div className="px-2.5 py-2.5 rounded-2xl bg-white/10 border border-white/15">
              <div className="text-[10.5px] font-medium text-teal-100/90">Upcoming</div>
              <div className="text-base sm:text-lg font-bold text-white tabular-nums mt-0.5">
                {Math.max(0, overviewInsights.wingProgramsTotal - overviewInsights.wingProgramsConducted)}
              </div>
            </div>
            <div className="px-2.5 py-2.5 rounded-2xl bg-white/10 border border-white/15">
              <div className="text-[10.5px] font-medium text-teal-100/90">Requests</div>
              <div className="text-base sm:text-lg font-bold text-white tabular-nums mt-0.5">
                {reqCounts.pending}
              </div>
            </div>
          </div>
        </div>

        {/* 1. OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-4">
            {/* Month & Calendar Scope Bar (Defaults to Current Month) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  if (scopeMonth !== 'all') setCalendarNavMonth(scopeMonth);
                  setCalendarPickerOpen(true);
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] hover:border-[#0E7C86] text-xs font-semibold text-[#0F2A4A] dark:text-white inline-flex items-center gap-2 cursor-pointer shadow-2xs"
              >
                <CalendarDays className="w-4 h-4 text-[#0E7C86]" />
                <span>{scopeLabel}</span>
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const cur = new Date().toISOString().slice(0, 7);
                    setScopeMonth(cur);
                    setCalendarNavMonth(cur);
                    setScopeSelectedDates([]);
                  }}
                  className={`min-h-[36px] px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer transition ${
                    scopeMonth !== 'all' && scopeSelectedDates.length === 0
                      ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                      : 'bg-white dark:bg-[#0F1B2B] border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  This month
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScopeMonth('all');
                    setScopeSelectedDates([]);
                  }}
                  className={`min-h-[36px] px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer transition ${
                    scopeMonth === 'all' && scopeSelectedDates.length === 0
                      ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                      : 'bg-white dark:bg-[#0F1B2B] border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  All time
                </button>
              </div>
            </div>

            {/* 1. Posters Slider FIRST (Same clean slider as Student Home) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-[#0E7C86]" />
                  <h2 className="text-sm sm:text-base font-bold text-[#0F2A4A] dark:text-white">
                    Posters
                  </h2>
                </div>
                <span className="text-[11px] font-medium text-slate-400">
                  {allPosters.length} {allPosters.length === 1 ? 'poster' : 'posters'}
                </span>
              </div>

              {allPosters.length === 0 ? (
                <div className="p-6 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] text-center text-xs text-slate-400">
                  No posters uploaded yet.
                </div>
              ) : (
                <PosterSlider
                  slides={allPosters.map((p) => ({
                    ...p,
                    wingLabel: p.wingName,
                    subtitle: p.subtitle || p.description || p.date || ''
                  }))}
                  onOpenPoster={(slide) => setViewingPoster(slide)}
                />
              )}
            </div>

            {/* 2. Compact Icon Quick Actions (Files, Finance & Reports as clean icons) */}
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {[
                { id: 'files', label: 'Files', icon: FolderOpen, onClick: () => openAllSubCommitteeFiles('all') },
                { id: 'finance', label: 'Finance', icon: Wallet, onClick: () => setFinanceSheetOpen(true) },
                { id: 'print', label: 'Print', icon: Printer, onClick: printAllSubCommitteesReport },
                { id: 'class_rep', label: 'Class rep.', icon: FileText, onClick: () => setClassReportOpen(true) },
                { id: 'union_rep', label: 'Union rep.', icon: Layers, onClick: () => setMalayalamReportOpen(true) }
              ].map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={act.onClick}
                    className="min-h-[64px] p-2 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] hover:border-[#0E7C86]/60 flex flex-col items-center justify-center gap-1 text-center cursor-pointer shadow-2xs transition"
                  >
                    <span className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-[#0E7C86] dark:text-teal-300 flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-[10.5px] sm:text-[11px] font-semibold text-[#0F2A4A] dark:text-slate-200 leading-tight line-clamp-1">
                      {act.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 3. Minimal Bento Summary Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="p-3.5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] shadow-2xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Total students
                  </span>
                  <span className="w-7 h-7 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-[#0E7C86] flex items-center justify-center">
                    <Users className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-[#0F2A4A] dark:text-white tabular-nums">
                  {overviewInsights.totalStudents}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] shadow-2xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Sub-committee programs
                  </span>
                  <span className="w-7 h-7 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-[#0F2A4A] dark:text-white tabular-nums">
                  {overviewInsights.wingProgramsConducted}
                </div>
                <div className="text-[10.5px] text-slate-500 dark:text-slate-400">
                  {overviewInsights.wingProgramsTotal} total ({overviewInsights.summitProgramsConducted} summit items)
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] shadow-2xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Participation rate
                  </span>
                  <span className="w-7 h-7 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-[#0E7C86] flex items-center justify-center">
                    <TrendingUp className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-[#0E7C86] dark:text-teal-300 tabular-nums">
                  {overviewInsights.participationPct}%
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] shadow-2xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Activity points
                  </span>
                  <span className="w-7 h-7 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center">
                    <Award className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-[#0F2A4A] dark:text-white tabular-nums">
                  {overviewInsights.activityPointsGiven}
                </div>
              </div>

              <div className="col-span-2 sm:col-span-1 p-3.5 rounded-2xl bg-gradient-to-br from-[#0E7C86] to-[#0B5D66] text-white shadow-2xs flex flex-col justify-between">
                <span className="text-[11px] font-medium text-teal-100">Fine arts summit</span>
                <div className="text-sm font-bold leading-snug line-clamp-2 [overflow-wrap:anywhere] mt-1">
                  {activeSummit?.name || 'No active summit'}
                </div>
                <span className="inline-block w-fit mt-1.5 px-2 py-0.5 rounded-full bg-white/15 text-[11px] font-medium">
                  1 Fine arts program • {toSentenceCase(activeSummit?.status || 'open')}
                </span>
              </div>
            </div>

            {/* Quick Requests Banner when pending */}
            {reqCounts.pending > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('requests')}
                className="w-full min-h-[52px] p-3.5 rounded-2xl bg-teal-50/80 dark:bg-teal-950/30 border border-[#0E7C86]/30 flex items-center justify-between gap-3 text-left cursor-pointer hover:border-[#0E7C86]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-[#0E7C86] text-white flex items-center justify-center shrink-0">
                    <ClipboardCheck className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold text-[#0F2A4A] dark:text-white">
                      {reqCounts.pending} activity {reqCounts.pending === 1 ? 'request' : 'requests'} waiting for verification
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Review proof and award co-curricular points
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#0E7C86] shrink-0" />
              </button>
            )}

            {/* 4. Sub-Committees Ordered Icon Grid (Graphs stay inside Insights) */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] shadow-2xs space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-[#0F2A4A] dark:text-white">
                    Sub committees
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {scopeLabel} • Tap any sub committee to view programs &amp; files
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('insights');
                    setInsightsTab('union');
                  }}
                  className="min-h-[40px] px-2.5 py-1 rounded-xl text-xs font-semibold text-[#0E7C86] dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Union graph</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {wingsInsights.rows.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  No sub committees configured yet.
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {wingsInsights.rows.map((w) => {
                    const WingIcon = getSubCommitteeIcon(w);
                    const dotColor = getWingColor(w.id, wings).dot;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => openSubCommitteeDetail(w)}
                        className="p-3 rounded-2xl bg-slate-50/70 dark:bg-[#0B1320] border border-slate-200/80 dark:border-white/[0.08] hover:border-[#0E7C86]/60 transition flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer min-h-[96px]"
                      >
                        <span
                          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${dotColor}18`, color: dotColor }}
                        >
                          <WingIcon className="w-4 h-4" />
                        </span>
                        <span className="text-[11px] sm:text-xs font-bold text-[#0F2A4A] dark:text-white leading-tight line-clamp-1">
                          {w.shortName || w.name}
                        </span>
                        <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                          {w.conductedCount} prog &bull; {w.filesCount || 0} files
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2. INSIGHTS TAB (Classes | Union | Wings) */}
        {activeTab === 'insights' && (
          <div className="space-y-4">
            {/* Top Controls: Summit Selector + Classes | Union | Wings */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] w-full sm:w-auto">
                {[
                  { id: 'classes', label: 'Classes' },
                  { id: 'union', label: 'Union' },
                  { id: 'wings', label: 'Sub committees' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setInsightsTab(tab.id)}
                    className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      insightsTab === tab.id
                        ? 'bg-[#0E7C86] text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (scopeMonth !== 'all') setCalendarNavMonth(scopeMonth);
                    setCalendarPickerOpen(true);
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] hover:border-[#0E7C86] text-xs font-semibold text-[#0F2A4A] dark:text-white inline-flex items-center gap-2 cursor-pointer"
                >
                  <CalendarDays className="w-4 h-4 text-[#0E7C86]" />
                  <span>{scopeLabel}</span>
                </button>
              </div>
            </div>

            {/* INSIGHTS > CLASSES */}
            {insightsTab === 'classes' && (
              <div className="space-y-4">
                <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] shadow-2xs space-y-3.5">
                  <div className="space-y-1">
                    <h2 className="text-sm sm:text-base font-bold text-[#0F2A4A] dark:text-white">
                      Class rankings
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {CLASS_METRIC_DEFINITIONS[classesMetric]}
                    </p>
                  </div>

                  {/* Metric Chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'participation', label: 'Participation' },
                      { id: 'marks', label: 'Marks' },
                      { id: 'programs', label: 'Programs' },
                      { id: 'attendance', label: 'Attendance' }
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setClassesMetric(m.id)}
                        className={`min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                          classesMetric === m.id
                            ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                            : 'bg-slate-50 dark:bg-[#0B1320] border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {rankedClasses.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400">
                      No class data available for this selection yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5 pt-1">
                      {rankedClasses.map((clRow) => {
                        const valueLabel =
                          classesMetric === 'participation'
                            ? `${clRow.participationPct}% (${clRow.participatingCount}/${clRow.studentCount})`
                            : classesMetric === 'attendance'
                              ? clRow.hasAttendance
                                ? `${clRow.attendancePct}%`
                                : '-'
                              : String(clRow.metricVal);

                        return (
                          <div key={clRow.classId} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-semibold text-[#0F2A4A] dark:text-white truncate">
                                  {clRow.className}
                                </span>
                                {clRow.isLeading && (
                                  <span className="px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-[#0E7C86] dark:text-teal-300 text-[11px] font-semibold">
                                    Leading
                                  </span>
                                )}
                              </div>
                              <span className="font-semibold text-[#0F2A4A] dark:text-slate-200 tabular-nums shrink-0">
                                {valueLabel}
                              </span>
                            </div>
                            <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#0E7C86] transition-all"
                                style={{ width: `${clRow.barPct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Top Students Card (Most marks, Most programs, Best attendance) */}
                <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] shadow-2xs space-y-3.5">
                  <h2 className="text-sm sm:text-base font-bold text-[#0F2A4A] dark:text-white">
                    Top students
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      {
                        title: 'Most marks',
                        rows: classesInsights.topMarks,
                        formatVal: (r) => `${r.marksTotal}`
                      },
                      {
                        title: 'Most programs',
                        rows: classesInsights.topPrograms,
                        formatVal: (r) => `${r.programCount}`
                      },
                      {
                        title: 'Best attendance',
                        rows: classesInsights.topAttendance,
                        formatVal: (r) => `${r.attendancePct}%`
                      }
                    ].map((block) => (
                      <div
                        key={block.title}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B1320] border border-slate-200/70 dark:border-white/[0.06] space-y-2"
                      >
                        <div className="text-xs font-semibold text-[#0E7C86] dark:text-teal-300">
                          {block.title}
                        </div>
                        {block.rows.length === 0 ? (
                          <p className="text-xs text-slate-400 py-2">No data yet</p>
                        ) : (
                          <div className="space-y-1.5">
                            {block.rows.map((st, idx) => (
                              <div
                                key={st.studentId}
                                className="flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0 flex items-center gap-1.5">
                                  <span className="font-semibold text-slate-400 tabular-nums shrink-0">
                                    {idx + 1}.
                                  </span>
                                  <span className="font-medium text-[#0F2A4A] dark:text-white truncate">
                                    {st.name}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-white dark:bg-white/[0.06] text-[10px] text-slate-500 dark:text-slate-300 shrink-0">
                                    {st.className}
                                  </span>
                                </div>
                                <span className="font-bold text-[#0F2A4A] dark:text-white tabular-nums shrink-0">
                                  {block.formatVal(st)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* INSIGHTS > UNION */}
            {insightsTab === 'union' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3.5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08]">
                    <div className="text-[11px] font-medium text-slate-500">Participation %</div>
                    <div className="text-2xl font-bold text-[#0E7C86] mt-0.5 tabular-nums">
                      {unionInsights.participationPct}%
                    </div>
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      {unionInsights.participatedCount}/{unionInsights.totalStudents} students
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08]">
                    <div className="text-[11px] font-medium text-slate-500">Average attendance</div>
                    <div className="text-2xl font-bold text-[#0F2A4A] dark:text-white mt-0.5 tabular-nums">
                      {unionInsights.hasAttendance ? `${unionInsights.averageAttendancePct}%` : '-'}
                    </div>
                    <div className="text-[11px] text-slate-400">3 summit sessions</div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08]">
                    <div className="text-[11px] font-medium text-slate-500">Programs conducted</div>
                    <div className="text-2xl font-bold text-[#0F2A4A] dark:text-white mt-0.5 tabular-nums">
                      {unionInsights.wingProgramsConducted}
                    </div>
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      Sub-committee programs ({unionInsights.summitProgramsConducted} summit items)
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08]">
                    <div className="text-[11px] font-medium text-slate-500">Activity points given</div>
                    <div className="text-2xl font-bold text-[#0F2A4A] dark:text-white mt-0.5 tabular-nums">
                      {unionInsights.activityPointsGiven}
                    </div>
                    <div className="text-[11px] text-slate-400">Verified co-curricular</div>
                  </div>
                </div>

                {/* Column Chart: Programs per month (Wing programs ONLY) */}
                <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] space-y-3">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-[#0F2A4A] dark:text-white">
                      Programs per month
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Sub-committee programs conducted each month (Summit is counted as 1 separate Fine arts event).
                    </p>
                  </div>

                  {unionInsights.programsPerMonth.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400">
                      No conducted sub-committee programs recorded yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 items-end h-32 pt-4">
                      {unionInsights.programsPerMonth.map((m) => {
                        const hPct = Math.max(12, Math.round((m.count / maxMonthCount) * 100));
                        return (
                          <div
                            key={m.ym}
                            className="flex flex-col items-center justify-end h-full gap-1"
                            title={`${m.fullLabel}: ${m.count}`}
                          >
                            <span className="text-xs font-bold text-[#0E7C86] tabular-nums">
                              {m.count}
                            </span>
                            <div
                              className="w-full max-w-[38px] rounded-t-lg bg-[#0E7C86]"
                              style={{ height: `${hPct}%` }}
                            />
                            <span className="text-[11px] font-medium text-slate-500">{m.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Union Sub-Committees Graph (Shown in Insights > Union) */}
                <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm sm:text-base font-bold text-[#0F2A4A] dark:text-white">
                        Union sub-committees graph
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {scopeLabel} • Programs conducted &amp; student reach across every sub committee.
                      </p>
                    </div>
                  </div>
                  {(unionInsights.subCommitteeGraphRows || []).length === 0 ? (
                    <div className="py-4 text-center text-xs text-slate-400">
                      No sub committees configured yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {(() => {
                        const maxSc = Math.max(
                          1,
                          ...(unionInsights.subCommitteeGraphRows || []).map((r) => r.totalPrograms || r.conductedCount || 0)
                        );
                        return (unionInsights.subCommitteeGraphRows || []).map((sc) => {
                          const total = sc.totalPrograms || 0;
                          const pct = total > 0 ? Math.max(10, Math.round((total / maxSc) * 100)) : 0;
                          const ScIcon = getSubCommitteeIcon(sc);
                          const dotColor = getWingColor(sc.wingId, wings).dot;
                          return (
                            <div key={sc.wingId} className="space-y-1">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                                    style={{ backgroundColor: `${dotColor}18`, color: dotColor }}
                                  >
                                    <ScIcon className="w-3.5 h-3.5" />
                                  </span>
                                  <span className="font-semibold text-[#0F2A4A] dark:text-white truncate">
                                    {sc.name}
                                  </span>
                                </div>
                                <span className="font-semibold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                                  {sc.conductedCount} conducted &bull; {sc.upcomingCount} upcoming
                                </span>
                              </div>
                              <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{ width: `${pct}%`, backgroundColor: dotColor || '#0E7C86' }}
                                />
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  )}
                </div>

                {/* House teams participation bar list (Strictly shown only when a specific Summit is selected) */}
                {insightsSummitId !== 'all' && (
                  <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] space-y-3">
                    <h2 className="text-sm sm:text-base font-bold text-[#0F2A4A] dark:text-white">
                      Summit house teams
                    </h2>
                    {unionInsights.houseTeamRows.length === 0 ? (
                      <div className="py-4 text-center text-xs text-slate-400">
                        No house teams configured yet.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {unionInsights.houseTeamRows.map((tm) => (
                          <div key={tm.teamId} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: tm.color }}
                                />
                                <span className="font-semibold text-[#0F2A4A] dark:text-white truncate">
                                  {tm.name}
                                </span>
                              </div>
                              <span className="font-semibold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                                {tm.pct}% ({tm.participatingMembers}/{tm.totalMembers})
                              </span>
                            </div>
                            <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#0E7C86] transition-all"
                                style={{ width: `${tm.pct > 0 ? Math.max(6, tm.pct) : 0}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* INSIGHTS > SUB COMMITTEES (Sub committees | Files) */}
            {insightsTab === 'wings' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] max-w-xs">
                  {[
                    { id: 'wings', label: 'Sub committees' },
                    { id: 'files', label: 'Files' }
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setWingsMode(mode.id)}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        wingsMode === mode.id
                          ? 'bg-[#0E7C86] text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                {wingsMode === 'wings' ? (
                  <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] shadow-2xs space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm sm:text-base font-bold text-[#0F2A4A] dark:text-white">
                          Sub-committee activity
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Tracks all sub-committees and their programs (Fine arts summit is one separate small event).
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { id: 'programs', label: 'Programs' },
                          { id: 'students_reached', label: 'Students reached' }
                        ].map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setWingsMetric(m.id)}
                            className={`min-h-[40px] px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                              wingsMetric === m.id
                                ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                                : 'bg-slate-50 dark:bg-[#0B1320] border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={printAllSubCommitteesReport}
                          className="min-h-[40px] px-3 py-1.5 rounded-full text-xs font-semibold border border-[#0E7C86]/40 bg-teal-50/70 dark:bg-teal-950/30 text-[#0E7C86] dark:text-teal-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print report</span>
                        </button>
                      </div>
                    </div>

                    {wingsInsights.rows.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-400">
                        No sub committees configured yet.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {(rankedActiveWings.length > 0 ? rankedActiveWings : wingsInsights.rows.map((r) => ({ ...r, barPct: 0, isMostActive: false }))).map((w) => {
                          const WingIcon = getSubCommitteeIcon(w);
                          const dotColor = getWingColor(w.id, wings).dot;
                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() => openSubCommitteeDetail(w)}
                              className="w-full text-left space-y-1 cursor-pointer hover:opacity-90"
                            >
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                                    style={{ backgroundColor: `${dotColor}18`, color: dotColor }}
                                  >
                                    <WingIcon className="w-3.5 h-3.5" />
                                  </span>
                                  <span className="font-semibold text-[#0F2A4A] dark:text-white truncate">
                                    {w.name}
                                  </span>
                                  {w.isMostActive && (
                                    <span className="px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-[#0E7C86] dark:text-teal-300 text-[11px] font-semibold">
                                      Most active
                                    </span>
                                  )}
                                </div>
                                <span className="font-semibold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                                  {wingsMetric === 'students_reached'
                                    ? `${w.studentsReached} reached`
                                    : `${w.programsCount} programs • ${w.filesCount || 0} files`}
                                </span>
                              </div>
                              <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#0E7C86] transition-all"
                                  style={{ width: `${w.barPct}%` }}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {rankedActiveWings.length > 0 && wingsInsights.emptyWings.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 dark:border-white/[0.06] space-y-1.5">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Sub committees with 0 programs yet (tap to inspect files):
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {wingsInsights.emptyWings.map((ew) => (
                            <button
                              key={ew.id}
                              type="button"
                              onClick={() => openSubCommitteeDetail(ew)}
                              className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-[#0B1320] text-xs font-medium text-[#0F2A4A] dark:text-slate-200 hover:border-[#0E7C86] border border-slate-200 dark:border-white/[0.08] cursor-pointer"
                            >
                              {ew.name} ({ew.filesCount || 0} files)
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* INSIGHTS > SUB COMMITTEES > FILES (Ordered Sub-Committee Icon Grid) */
                  <div className="space-y-3.5">
                    <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">
                      <button
                        type="button"
                        onClick={() => setFilesWingFilter('all')}
                        className={`min-h-[64px] p-2 rounded-2xl text-[11px] font-semibold border flex flex-col items-center justify-center gap-1 text-center transition cursor-pointer ${
                          filesWingFilter === 'all'
                            ? 'bg-[#0E7C86] border-[#0E7C86] text-white shadow-2xs'
                            : 'bg-white dark:bg-[#0F1B2B] border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <Layers className="w-4 h-4 shrink-0" />
                        <span className="leading-tight line-clamp-1">All</span>
                      </button>
                      {(wings || []).map((w) => {
                        const dotColor = getWingColor(w.id, wings).dot;
                        const ChipIcon = getSubCommitteeIcon(w);
                        const isActive = filesWingFilter === w.id;
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => setFilesWingFilter(w.id)}
                            className={`min-h-[64px] p-2 rounded-2xl text-[11px] font-semibold border flex flex-col items-center justify-center gap-1 text-center transition cursor-pointer ${
                              isActive
                                ? 'bg-[#0E7C86] border-[#0E7C86] text-white shadow-2xs'
                                : 'bg-white dark:bg-[#0F1B2B] border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            <ChipIcon
                              className="w-4 h-4 shrink-0"
                              style={{ color: isActive ? '#FFFFFF' : dotColor }}
                            />
                            <span className="leading-tight line-clamp-1">
                              {formatWingDisplayName(w.shortName || w.name)}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <WingDocumentsSection
                      wings={wings}
                      wingPrograms={wingPrograms}
                      selectedWingId={filesWingFilter}
                      canManage={false}
                      compactHeader={false}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 3. REQUESTS TAB (Activity Verification) */}
        {activeTab === 'requests' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'pending', label: `Pending (${reqCounts.pending})` },
                { id: 'approved', label: `Approved (${reqCounts.approved})` },
                { id: 'rejected', label: `Rejected (${reqCounts.rejected})` }
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setReqFilter(f.id)}
                  className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                    reqFilter === f.id
                      ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                      : 'bg-white dark:bg-[#0F1B2B] border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredRequests.length === 0 ? (
              <div className="p-8 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] text-center space-y-2">
                <ClipboardCheck className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-sm font-semibold text-[#0F2A4A] dark:text-white">
                  No {reqFilter} requests
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Student co-curricular activity submissions appear here for verification.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredRequests.map((req) => (
                  <div
                    key={req.id}
                    className="w-full p-4 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] hover:border-[#0E7C86]/60 transition flex items-start justify-between gap-2.5 shadow-2xs"
                  >
                    <button
                      type="button"
                      onClick={() => openRequestSheet(req)}
                      className="min-w-0 flex-1 text-left space-y-1 cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-[#0F2A4A] dark:text-white">
                          {toTitleCase(req.studentName || 'Student')}
                        </span>
                        {req.className && (
                          <>
                            <span>&middot;</span>
                            <span>{req.className}</span>
                          </>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-[#0F2A4A] dark:text-white [overflow-wrap:anywhere]">
                        {req.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <span>{toSentenceCase(req.category)}</span>
                        <span>&middot;</span>
                        <span>{toSentenceCase(req.level)}</span>
                        {req.date && (
                          <>
                            <span>&middot;</span>
                            <span className="tabular-nums">{req.date}</span>
                          </>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          req.status === 'approved'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : req.status === 'rejected'
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {req.status === 'approved'
                          ? `+${Number(req.points) || 0} pts`
                          : toSentenceCase(req.status)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteRequest(req)}
                        disabled={reviewBusy}
                        aria-label={`Delete request ${req.title}`}
                        title="Delete request"
                        className="min-w-[40px] min-h-[40px] rounded-xl border border-rose-200 dark:border-rose-800/50 bg-rose-50/70 dark:bg-rose-950/30 text-rose-600 dark:text-rose-300 hover:bg-rose-100 inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openRequestSheet(req)}
                        aria-label="Review request"
                        className="min-w-[32px] min-h-[40px] rounded-xl text-slate-400 hover:text-[#0E7C86] inline-flex items-center justify-center cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 4. CALENDAR TAB */}
        {activeTab === 'calendar' && (
          <WingCalendarScheduler
            wings={wings}
            wingPrograms={wingPrograms}
            summits={summits}
            onAddWingProgram={addWingProgram}
            onUpdateWingProgram={updateWingProgram}
            actorName={currentUser?.name || 'Union director'}
            canScheduleAllWings
          />
        )}

        {/* 5. PEOPLE TAB (Students | Office bearers) */}
        {activeTab === 'people' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] max-w-xs">
              {[
                { id: 'students', label: `Students (${students.filter((s) => !s.isArchived).length})` },
                { id: 'officials', label: `Office bearers (${unionOfficials.length})` }
              ].map((pTab) => (
                <button
                  key={pTab.id}
                  type="button"
                  onClick={() => setPeopleSubTab(pTab.id)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    peopleSubTab === pTab.id
                      ? 'bg-[#0E7C86] text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {pTab.label}
                </button>
              ))}
            </div>

            {peopleSubTab === 'students' ? (
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm sm:text-base font-bold text-[#0F2A4A] dark:text-white">
                    Student participation ({studentParticipationRows.length})
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setClassReportOpen(true)}
                      className="min-h-[36px] px-3 py-1 rounded-xl border border-[#0E7C86]/35 bg-teal-50/70 dark:bg-teal-950/30 text-[#0E7C86] dark:text-teal-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Class-wise report</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMalayalamReportOpen(true)}
                      className="min-h-[36px] px-3 py-1 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B1320] text-[#0F2A4A] dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Union report</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                  <div className="relative lg:col-span-2">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search student or CIC..."
                      className="w-full min-h-[40px] pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B1320] text-xs"
                    />
                  </div>
                  <select
                    value={selectedClassFilter}
                    onChange={(e) => setSelectedClassFilter(e.target.value)}
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B1320] text-xs font-semibold"
                  >
                    <option value="all">All classes</option>
                    {classOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedTeamFilter}
                    onChange={(e) => setSelectedTeamFilter(e.target.value)}
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B1320] text-xs font-semibold"
                  >
                    <option value="all">All teams</option>
                    {(teams || []).map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={selectedSummitFilter}
                      onChange={(e) => setSelectedSummitFilter(e.target.value)}
                      className="flex-1 min-h-[40px] px-2.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B1320] text-xs font-semibold"
                    >
                      <option value="all">All summits</option>
                      {(summits || []).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                      className="min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B1320] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      title="Sort by participation count"
                    >
                      <ArrowUpDown className="w-3.5 h-3.5 text-[#0E7C86]" />
                      <span>{sortOrder === 'desc' ? 'High' : 'Low'}</span>
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {studentParticipationRows.slice(0, 100).map((row) => (
                    <button
                      key={row.student.id}
                      type="button"
                      onClick={() => setSelectedStudentDetail(row)}
                      className="w-full text-left py-3 px-1 hover:bg-slate-50/70 dark:hover:bg-white/[0.02] flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <DriveAvatar src={row.student.photoUrl || ''} name={row.student.name} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-semibold text-[#0F2A4A] dark:text-white truncate">
                            {toTitleCase(row.student.name)}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            CIC {row.student.cicNo || '—'} &bull; {classesMap[row.student.classId]?.name || 'Class'} &bull;{' '}
                            {teamsMap[row.student.teamId]?.name || 'House'}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                        <span className="px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/50 text-[#0E7C86] dark:text-teal-300 text-[11px] font-semibold tabular-nums">
                          {row.activityPts} pts
                        </span>
                        <span className="text-xs font-semibold text-[#0F2A4A] dark:text-white tabular-nums">
                          {row.totalCount} prog
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${row.level.cls}`}>
                          {row.level.label}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm sm:text-base font-bold text-[#0F2A4A] dark:text-white flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#0E7C86]" />
                    <span>Union office bearers &amp; staff directory</span>
                  </h2>
                  <span className="text-xs font-medium text-slate-500">{unionOfficials.length} listed</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {unionOfficials.map((off) => {
                    const rList = Array.isArray(off.roles) && off.roles.length > 0 ? off.roles : [off.role || 'official'];
                    return (
                      <div
                        key={off.id}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B1320] border border-slate-200/70 dark:border-white/[0.06] flex items-center gap-2.5 min-w-0"
                      >
                        <DriveAvatar src={off.photoUrl || off.photo || ''} name={off.name} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-[#0F2A4A] dark:text-white truncate">
                            {toTitleCase(off.name)}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {toSentenceCase(off.designation || (off.isStaff ? 'Staff' : 'Official'))}
                          </div>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {off.isStaff && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                                Staff
                              </span>
                            )}
                            {rList.map((r) => (
                              <span
                                key={r}
                                className="px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950/50 text-[#0E7C86] dark:text-teal-300 text-[10px] font-semibold"
                              >
                                {r === 'director' ? 'Union director' : toSentenceCase(r)}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Activity Request Verification Sheet */}
        <Sheet
          isOpen={Boolean(selectedReq)}
          onClose={() => setSelectedReq(null)}
          title={selectedReq?.title || 'Verify activity'}
          subtitle={
            selectedReq
              ? `${toTitleCase(selectedReq.studentName)} • ${selectedReq.className || 'Student'} • ${toSentenceCase(selectedReq.level)}`
              : ''
          }
        >
          {selectedReq && (
            <div className="space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B1320] border border-slate-200/70 dark:border-white/[0.06] space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">{toSentenceCase(selectedReq.category)}</span>
                  <span>&middot;</span>
                  <span>{toSentenceCase(selectedReq.level)}</span>
                  {selectedReq.date && (
                    <>
                      <span>&middot;</span>
                      <span className="tabular-nums">{selectedReq.date}</span>
                    </>
                  )}
                </div>
                {selectedReq.details && (
                  <p className="text-[#0F2A4A] dark:text-slate-200 leading-relaxed">
                    {selectedReq.details}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="font-semibold text-slate-700 dark:text-slate-200">Proof</div>
                <RequestProofPreview url={selectedReq.proofUrl} />
              </div>

              <div className="space-y-2">
                <div className="font-semibold text-slate-700 dark:text-slate-200">
                  Points to give
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[5, 10, 15, 20].map((pts) => (
                    <button
                      key={pts}
                      type="button"
                      onClick={() => setAwardPointsChip(pts)}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                        awardPointsChip === pts
                          ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                          : 'bg-white dark:bg-[#0B1320] border-slate-200 dark:border-white/[0.1] text-[#0F2A4A] dark:text-slate-200'
                      }`}
                    >
                      {pts}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setAwardPointsChip('custom')}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                      awardPointsChip === 'custom'
                        ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                        : 'bg-white dark:bg-[#0B1320] border-slate-200 dark:border-white/[0.1] text-[#0F2A4A] dark:text-slate-200'
                    }`}
                  >
                    Custom
                  </button>
                </div>
                {awardPointsChip === 'custom' && (
                  <input
                    type="number"
                    min="0"
                    max="200"
                    value={customPointsInput}
                    onChange={(e) => setCustomPointsInput(e.target.value)}
                    placeholder="Enter custom points..."
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B1320]"
                  />
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Note to student (optional)
                </label>
                <input
                  type="text"
                  value={verifierNoteInput}
                  onChange={(e) => setVerifierNoteInput(e.target.value)}
                  placeholder="Encouragement or verification note..."
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B1320]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Rejection reason (required if rejecting)
                </label>
                <input
                  type="text"
                  value={rejectionReasonInput}
                  onChange={(e) => setRejectionReasonInput(e.target.value)}
                  placeholder="Explain why the request cannot be verified..."
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B1320]"
                />
              </div>

              {reviewError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40 text-rose-700 dark:text-rose-300 font-medium">
                  {reviewError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={reviewBusy}
                  onClick={handleApproveRequest}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Approve and give {resolvedPointsToGive} points</span>
                </button>
                <button
                  type="button"
                  disabled={reviewBusy}
                  onClick={handleRejectRequest}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/50 font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Reject with reason</span>
                </button>
              </div>
              <button
                type="button"
                disabled={reviewBusy}
                onClick={() => handleDeleteRequest(selectedReq)}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-800/50 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>
                  {selectedReq.status === 'approved' && Number(selectedReq.points) > 0
                    ? `Delete request & deduct ${selectedReq.points} pts`
                    : 'Delete request'}
                </span>
              </button>
            </div>
          )}
        </Sheet>

        {/* Sub-committee Detail Sheet (Programs + Uploaded Files) */}
        <Sheet
          isOpen={Boolean(selectedWingDetail)}
          onClose={() => setSelectedWingDetail(null)}
          title={selectedWingDetail?.fullName || 'Sub committee programs'}
          subtitle={`${selectedWingDetail?.conducted || 0} conducted • ${selectedWingDetail?.upcoming || 0} upcoming • ${selectedWingDetail?.filesCount || 0} files`}
        >
          {selectedWingDetail && (
            <div className="space-y-4 text-xs">
              <div className="space-y-2">
                <h4 className="font-bold text-[#0F2A4A] dark:text-white text-xs">
                  Scheduled &amp; conducted programs
                </h4>
                {selectedWingDetail.programs.length === 0 ? (
                  <p className="text-slate-400 text-center py-3">No sub committee programs logged yet.</p>
                ) : (
                  selectedWingDetail.programs.map((wp) => {
                    const completed = isWingProgramCompleted(wp);
                    return (
                    <div key={wp.id} className="p-3 rounded-xl border border-slate-200 dark:border-white/[0.1] space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#0F2A4A] dark:text-white">{wp.title}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                            completed
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-teal-50 dark:bg-teal-950/40 text-[#0E7C86]'
                          }`}
                        >
                          {completed ? 'Completed' : toSentenceCase(wp.status || 'upcoming')}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> {wp.date}
                        </span>
                        {(wp.startTime || wp.time) && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {wp.startTime ? `${wp.startTime}${wp.endTime ? ` - ${wp.endTime}` : ''}` : wp.time}
                          </span>
                        )}
                        {wp.venue && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {wp.venue}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                  })
                )}
              </div>

              {selectedWingDetail.id && (
                <div className="pt-2 border-t border-slate-200 dark:border-white/[0.08]">
                  <WingDocumentsSection
                    wings={wings}
                    wingPrograms={wingPrograms}
                    selectedWingId={selectedWingDetail.id}
                    canManage={false}
                    compactHeader
                  />
                </div>
              )}
            </div>
          )}
        </Sheet>

        {/* Student Participation Detail Sheet (Blind Mode Aware + Print Report) */}
        <Sheet
          isOpen={Boolean(selectedStudentDetail)}
          onClose={() => setSelectedStudentDetail(null)}
          title={toTitleCase(selectedStudentDetail?.student?.name || 'Student participation')}
          subtitle={`Programs: ${selectedStudentDetail?.totalCount || 0} • Activity points: ${selectedStudentDetail?.activityPts || 0}`}
        >
          {selectedStudentDetail && (
            <div className="space-y-3 text-xs">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handlePrintStudent(selectedStudentDetail.student)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print student report</span>
                </button>
              </div>
              {selectedStudentDetail.sEntries.map((en) => {
                const prog = programsMap[en.programId];
                const sum = summitsMap[prog?.summitId];
                const blind = isProgramBlindForMe(prog);
                const markRec = marks.find(
                  (m) =>
                    m.programId === en.programId &&
                    (m.entryId === en.id || m.studentId === selectedStudentDetail.student.id)
                );
                const stAtt = attendance.filter(
                  (a) =>
                    a.studentId === selectedStudentDetail.student.id &&
                    (!a.summitId || a.summitId === prog?.summitId)
                );
                const attCount = stAtt.filter((a) => a.status === 'P' || a.status === 'present').length;

                return (
                  <div key={en.id} className="p-3 rounded-xl border border-slate-200 dark:border-white/[0.1] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#0F2A4A] dark:text-white">
                        {prog?.name || 'Summit program'}
                      </span>
                      {blind ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" /> Blind mode
                        </span>
                      ) : markRec ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-semibold">
                          {markRec.grade || `${markRec.finalMark ?? markRec.score ?? 0}/10`}
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-400 font-medium">Pending result</span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span>{sum?.name || 'Summit'}</span>
                      <span>&bull; {prog?.date || sum?.date || 'Date TBD'}</span>
                      <span>&bull; {blind ? 'Team hidden (blind mode)' : (teamsMap[en.teamId]?.name || 'House team')}</span>
                      {stAtt.length > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-emerald-600">
                          &bull; <CheckCircle2 className="w-3 h-3" /> Att: {attCount}/{stAtt.length}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              {selectedStudentDetail.sWingProgs.map((wp) => {
                const wingName = wings.find((w) => w.id === wp.wingId)?.name || 'Sub committee program';
                return (
                  <div key={wp.id} className="p-3 rounded-xl border border-slate-200 dark:border-white/[0.1] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#0F2A4A] dark:text-white">{wp.title}</span>
                      <span className="px-2 py-0.5 rounded-full bg-teal-50 text-[#0E7C86] text-[11px] font-medium">
                        {toSentenceCase(wp.status || 'participated')}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {formatWingDisplayName(wingName)} &bull; {wp.date} {wp.venue ? `• ${wp.venue}` : ''}
                    </div>
                  </div>
                );
              })}

              {selectedStudentDetail.totalCount === 0 && (
                <p className="text-slate-400 text-center py-4">No programs recorded for this student yet.</p>
              )}
            </div>
          )}
        </Sheet>

        {/* Director Profile Sheet */}
        <Sheet
          isOpen={profileSheetOpen}
          onClose={() => setProfileSheetOpen(false)}
          title={directorNameDisplay}
          subtitle={`Union director • ID: ${currentUser?.userId || currentUser?.username}`}
        >
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <DriveAvatar
                src={currentUser?.photoUrl || ''}
                name={directorNameDisplay}
                size="76"
                className="w-[76px] h-[76px] ring-2 ring-[#0E7C86]/30 shrink-0"
                imgClassName="w-full h-full object-cover object-top"
              />
              <div className="min-w-0 space-y-1">
                <div className="text-base font-bold text-[#0F2A4A] dark:text-white [overflow-wrap:anywhere]">
                  {directorNameDisplay}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Union director
                </div>
              </div>
            </div>

            {Array.isArray(currentUser?.availableRoles) && currentUser.availableRoles.length > 1 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-500">Switch dashboard role</div>
                <RoleSwitcherBar />
              </div>
            )}

            <button
              type="button"
              onClick={logout}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </button>
          </div>
        </Sheet>

        {/* Month & Calendar Date Picker Sheet */}
        <Sheet
          isOpen={calendarPickerOpen}
          onClose={() => setCalendarPickerOpen(false)}
          title="Select month or dates"
          subtitle="Filter Overview & Union insights by month or specific calendar dates"
        >
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  const prev = shiftMonthKey(calendarNavMonth, -1);
                  setCalendarNavMonth(prev);
                  setScopeMonth(prev);
                  setScopeSelectedDates([]);
                }}
                className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 dark:border-white/[0.1] flex items-center justify-center cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="text-sm font-bold text-[#0F2A4A] dark:text-white">
                {formatMonthDisplay(calendarNavMonth)}
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = shiftMonthKey(calendarNavMonth, 1);
                  setCalendarNavMonth(next);
                  setScopeMonth(next);
                  setScopeSelectedDates([]);
                }}
                className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 dark:border-white/[0.1] flex items-center justify-center cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-400">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1">{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell, idx) => {
                if (!cell) return <div key={`empty_${idx}`} />;
                const isSelected = scopeSelectedDates.includes(cell.iso);
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => {
                      setScopeMonth(calendarNavMonth);
                      setScopeSelectedDates((prev) =>
                        prev.includes(cell.iso)
                          ? prev.filter((x) => x !== cell.iso)
                          : [...prev, cell.iso].sort()
                      );
                    }}
                    className={`relative min-h-[54px] p-1 rounded-xl text-xs font-semibold flex flex-col items-center justify-start cursor-pointer transition border ${
                      isSelected
                        ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                        : cell.hasEvents
                          ? 'bg-emerald-500/15 border-emerald-500 text-emerald-800 dark:text-emerald-200'
                          : 'bg-slate-50 dark:bg-[#0B1320] border-slate-200/70 dark:border-white/[0.06] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="tabular-nums text-[11px]">{cell.day}</span>
                    {cell.hasEvents && (
                      <div className="w-full space-y-0.5 mt-0.5">
                        <div
                          className={`text-[8px] leading-tight font-semibold truncate w-full text-center ${
                            isSelected ? 'text-white/95' : 'text-emerald-800 dark:text-emerald-200'
                          }`}
                          title={cell.evTitles.join(', ')}
                        >
                          {cell.evTitles[0]}
                        </div>
                        {cell.evTitles.length > 1 && (
                          <div className={`text-[7.5px] leading-none text-center ${isSelected ? 'text-white/80' : 'text-emerald-700 dark:text-emerald-300'}`}>
                            +{cell.evTitles.length - 1}
                          </div>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-white/[0.08]">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setScopeMonth('all');
                    setScopeSelectedDates([]);
                    setCalendarPickerOpen(false);
                  }}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/[0.1] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  All time
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScopeMonth(calendarNavMonth);
                    setScopeSelectedDates([]);
                    setCalendarPickerOpen(false);
                  }}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#0E7C86]/40 text-[#0E7C86] dark:text-teal-300 font-semibold cursor-pointer"
                >
                  Full {formatMonthDisplay(calendarNavMonth)}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setCalendarPickerOpen(false)}
                className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#0E7C86] text-white font-semibold cursor-pointer"
              >
                Apply
              </button>
            </div>
          </div>
        </Sheet>

        {/* Union Finance & Payments Sheet (Subscription, Income, Expense, Class-wise & Paid/Pending) */}
        <Sheet
          isOpen={financeSheetOpen}
          onClose={() => setFinanceSheetOpen(false)}
          title="Union finance & subscription"
          subtitle={`Annual subscription: ₹${annualSubFee.toLocaleString('en-IN')}/student • ${unionFinanceSummary.paidStudentsCount}/${unionFinanceSummary.totalStudents} students paid`}
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25">
                <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">Total income</div>
                <div className="text-lg font-bold text-emerald-800 dark:text-emerald-200 tabular-nums mt-0.5">
                  ₹{(unionFinance.summary?.totalIncome || 0).toLocaleString('en-IN')}
                </div>
                <div className="text-[10px] text-emerald-700/80 dark:text-emerald-300/80 tabular-nums">
                  {unionFinanceSummary.paidStudentsCount}/{unionFinanceSummary.totalStudents} paid union fee
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/25">
                <div className="text-[11px] font-medium text-rose-700 dark:text-rose-300">Total expense</div>
                <div className="text-lg font-bold text-rose-800 dark:text-rose-200 tabular-nums mt-0.5">
                  ₹{(unionFinance.summary?.totalExpense || 0).toLocaleString('en-IN')}
                </div>
                <div className="text-[10px] text-rose-700/80 dark:text-rose-300/80 tabular-nums">
                  {expenseRows.length} expense entries
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-[#0E7C86]/25">
                <div className="text-[11px] font-medium text-[#0E7C86] dark:text-teal-300">Union balance</div>
                <div className="text-lg font-bold text-[#0F2A4A] dark:text-white tabular-nums mt-0.5">
                  ₹{(unionFinance.summary?.closingBalance || 0).toLocaleString('en-IN')}
                </div>
                <div className="text-[10px] text-slate-500 tabular-nums">
                  Available net balance
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25">
                <div className="text-[11px] font-medium text-amber-700 dark:text-amber-300">Total pending</div>
                <div className="text-lg font-bold text-amber-800 dark:text-amber-200 tabular-nums mt-0.5">
                  ₹{unionFinanceSummary.totalPendingAll.toLocaleString('en-IN')}
                </div>
                <div className="text-[10px] text-amber-700/80 dark:text-amber-300/80 tabular-nums">
                  {unionFinanceSummary.pendingStudentsCount} students pending
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-[#0B1320]">
              {[
                { id: 'classes', label: 'Class totals' },
                { id: 'students', label: 'Paid / Pending' },
                { id: 'expenses', label: `Expenses (${expenseRows.length})` }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFinanceSubTab(t.id)}
                  className={`min-h-[38px] px-2 py-1 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                    financeSubTab === t.id
                      ? 'bg-[#0E7C86] text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {financeSubTab === 'classes' && (
              <div className="space-y-2">
                {unionFinanceSummary.classRows.length === 0 ? (
                  <p className="text-center text-slate-400 py-4">No class payment data yet.</p>
                ) : (
                  unionFinanceSummary.classRows.map((row) => (
                    <button
                      key={row.classId}
                      type="button"
                      onClick={() => {
                        setFinanceClassFilter(row.classId);
                        setFinanceSubTab('students');
                      }}
                      className="w-full text-left p-3 rounded-2xl bg-slate-50 dark:bg-[#0B1320] border border-slate-200/80 dark:border-white/[0.08] hover:border-[#0E7C86]/60 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#0F2A4A] dark:text-white">{row.className}</div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {row.paidCount}/{row.totalStudents} paid &bull; Collected: ₹{row.paidTotal.toLocaleString('en-IN')} / ₹{row.targetTotal.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className={`font-bold tabular-nums ${row.pendingTotal > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600'}`}>
                          {row.pendingTotal > 0 ? `₹${row.pendingTotal.toLocaleString('en-IN')} pending` : 'Settled'}
                        </div>
                        {row.pendingStudentsCount > 0 && (
                          <div className="text-[10px] text-slate-400 tabular-nums">
                            {row.pendingStudentsCount} pending
                          </div>
                        )}
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}

            {financeSubTab === 'students' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0B1320]">
                  {[
                    { id: 'pending', label: 'Pending' },
                    { id: 'paid', label: 'Paid' }
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFinanceStudentFilter(f.id)}
                      className={`min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer ${
                        financeStudentFilter === f.id
                          ? 'bg-[#0E7C86] text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <select
                  value={financeClassFilter}
                  onChange={(e) => setFinanceClassFilter(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B1320] text-xs font-semibold"
                >
                  <option value="all">All classes</option>
                  {classOptions.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                {filteredFinanceStudentRows.length === 0 ? (
                  <p className="text-center text-slate-400 py-4">No students in this filter.</p>
                ) : (
                  filteredFinanceStudentRows.map((st) => (
                    <div
                      key={st.studentId}
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-[#0B1320] border border-slate-200/80 dark:border-white/[0.08] space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-[#0F2A4A] dark:text-white truncate">
                            {toTitleCase(st.name)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            CIC {st.cicNo || '—'} &bull; {st.className} &bull; Paid: ₹{st.paidAmount.toLocaleString('en-IN')}
                          </div>
                        </div>
                        {financeStudentFilter === 'paid' ? (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold tabular-nums shrink-0">
                            ₹{st.paidAmount.toLocaleString('en-IN')}
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold tabular-nums shrink-0">
                            ₹{st.pendingAmount.toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>
                      {Array.isArray(st.pendingItems) && st.pendingItems.length > 0 && financeStudentFilter === 'pending' && (
                        <div className="text-[10.5px] text-slate-500 pt-1 border-t border-slate-200/60 dark:border-white/[0.06]">
                          {st.pendingItems.map((it) => `${it.feeName} (₹${it.amount})`).join(', ')}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {financeSubTab === 'expenses' && (
              <div className="space-y-2">
                {expenseRows.length === 0 ? (
                  <p className="text-center text-slate-400 py-4">No expenses recorded yet.</p>
                ) : (
                  expenseRows.slice(0, 60).map((ex) => (
                    <div
                      key={ex.id}
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-[#0B1320] border border-slate-200/80 dark:border-white/[0.08] flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#0F2A4A] dark:text-white [overflow-wrap:anywhere]">
                          {ex.purpose || ex.remarks || 'Expense'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {ex.date || '—'} &bull; {ex.subcommittee || 'General'}
                        </div>
                      </div>
                      <span className="font-bold text-rose-600 dark:text-rose-400 tabular-nums shrink-0">
                        -₹{(ex.expenseAmount || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </Sheet>

        {/* Full-screen Poster Viewer Modal */}
        <PosterViewerModal poster={viewingPoster} onClose={() => setViewingPoster(null)} />

        {/* Reports Modals */}
        <OfficialMalayalamReportModal
          isOpen={malayalamReportOpen}
          onClose={() => setMalayalamReportOpen(false)}
        />
        <ClassWiseActivityReportModal
          isOpen={classReportOpen}
          onClose={() => setClassReportOpen(false)}
        />
      </div>
    </AppShell>
  );
};

export default DirectorDashboard;
