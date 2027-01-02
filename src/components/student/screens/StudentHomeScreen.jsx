import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar,
  Check,
  CheckCircle2,
  Loader2,
  Phone,
  MessageCircle,
  ExternalLink,
  Wallet
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useApp } from '../../../context/AppContext';
import { useLanguage } from '../../../context/LanguageContext';
import {
  Hero,
  OverlapCard,
  PosterSlider,
  Card,
  ListRow,
  Tag,
  IconTile,
  AvatarRing,
  SectionHeader,
  Sheet,
  EmptyState
} from '@/components/ui';
import { BannerSlideManagerModal } from '../../common/BannerSlideManagerModal';
import {
  toastVariants,
  pressCard,
  triggerPrizeConfetti,
  useReducedMotionPreference
} from '@/utils/motion';
import { getTimeGreeting, toTitleCase } from '@/utils/format';
import { isWingProgramCompleted } from '../../../utils/wingProgramRules';

const FALLBACK_POSTERS = [
  {
    id: 'poster-campus-official',
    title: 'Majlis Umariyya Wafy College Campus',
    subtitle: 'Academic year 2026–2027 • Affiliated to CIC',
    wingLabel: 'MUSF Union',
    imageUrl: '/amu-wafy-poster.jpg',
    actionLabel: 'Explore sub committees',
    actionTab: 'wings'
  },
  {
    id: 'poster-campus-building',
    title: 'Union Sub Committees & Summit',
    subtitle: 'Registrations open across active sub committees',
    wingLabel: 'Student Life',
    imageUrl: '/college-campus.jpg',
    actionLabel: 'View programs',
    actionTab: 'programs'
  }
];

function formatDateBadge(dateStr) {
  const dateObj = dateStr ? new Date(dateStr) : null;
  if (!dateObj || Number.isNaN(dateObj.getTime())) {
    return { day: '—', month: 'Event' };
  }
  return {
    day: String(dateObj.getDate()).padStart(2, '0'),
    month: dateObj.toLocaleDateString('en-GB', { month: 'short' })
  };
}

function formatProgramMeta(prog) {
  const parts = [];
  if (prog?.date) {
    const todayStr = new Date().toISOString().split('T')[0];
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
    if (prog.date === todayStr) parts.push('Today');
    else if (prog.date === tomorrowStr) parts.push('Tomorrow');
    else {
      const d = new Date(prog.date);
      parts.push(
        Number.isNaN(d.getTime())
          ? prog.date
          : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
      );
    }
  }
  if (prog?.time) parts.push(prog.time);
  if (prog?.venue) parts.push(prog.venue);
  return parts.join(' • ') || 'Campus union activity';
}

export const StudentHomeScreen = ({
  student,
  cl,
  sec,
  wings = [],
  wingPrograms = [],
  unionOfficials = [],
  students = [],
  unreadCount = 0,
  team,
  studentAttendanceSummary = null,
  myProgramsList = [],
  myAllSummitPrograms = [],
  mySummitHistory = [],
  activeHomeSummitId = null,
  banners = [],
  instagramPosts = [],
  addBanner,
  deleteBanner,
  currentUser: propCurrentUser,
  onNavigate,
  onOpenNotifications,
  onOpenWallet,
  hasPendingDue = false,
  pendingFeeAmount = 0,
  registerForWingProgram,
  cancelWingProgramRegistration
}) => {
  const { currentUser: authUser } = useAuth();
  const currentUser = authUser || propCurrentUser;
  const { lang, tr } = useLanguage();
  const { reduceMotion } = useReducedMotionPreference();

  const [nowTs] = useState(() => Date.now());
  const [todayStr] = useState(() => new Date().toISOString().split('T')[0]);
  const [selectedLeader, setSelectedLeader] = useState(null);
  const [selectedPoster, setSelectedPoster] = useState(null);
  const [selectedProgram, setSelectedProgram] = useState(null);
  const [isBannerModalOpen, setIsBannerModalOpen] = useState(false);
  const [registeringProgId, setRegisteringProgId] = useState(null);
  const [justRegisteredIds, setJustRegisteredIds] = useState(() => new Set());
  const [toastMsg, setToastMsg] = useState('');

  const canManageBanners =
    currentUser?.role === 'admin' ||
    currentUser?.role === 'executive' ||
    currentUser?.role === 'convener';

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3200);
  };

  // Localized greeting matching time of day
  const greetingText = useMemo(() => {
    const enGreeting = getTimeGreeting();
    if (lang !== 'ml') return enGreeting;
    if (enGreeting.includes('morning')) return 'സുപ്രഭാതം,';
    if (enGreeting.includes('afternoon')) return 'ശുഭ മധ്യാഹ്നം,';
    return 'ശുഭ സായാഹ്നം,';
  }, [lang]);

  // Build plain-text student identity line (no chips/levels)
  const studentSubtitleLine = useMemo(() => {
    const parts = [];
    if (student?.cicNo) parts.push(`CIC ${student.cicNo}`);
    if (cl?.name || student?.className) parts.push(cl?.name || student?.className);
    if (sec?.name) parts.push(sec.name);
    else if (team?.name) parts.push(team.name);
    return parts.join(' • ');
  }, [student, cl, sec, team]);

  // All upcoming non-meeting programs sorted by date (automatically excludes date+time passed)
  const allUpcomingPrograms = useMemo(() => {
    return [...(wingPrograms || [])]
      .filter((p) => p.type !== 'meeting' && p.status !== 'cancelled' && !isWingProgramCompleted(p))
      .sort((a, b) => String(a.date || '9999-12-31').localeCompare(String(b.date || '9999-12-31')));
  }, [wingPrograms]);

  const nextProgram = allUpcomingPrograms[0] || null;
  const comingUpPreview = useMemo(() => {
    if (allUpcomingPrograms.length > 0) {
      return allUpcomingPrograms.slice(0, 4);
    }
    return [];
  }, [allUpcomingPrograms]);

  const isStudentRegistered = (prog) => {
    if (!prog) return false;
    return (
      justRegisteredIds.has(prog.id) ||
      (prog.registeredStudents || []).some(
        (r) =>
          (student?.id && r.studentId === student.id) ||
          (student?.cicNo && r.cicNo === student.cicNo)
      )
    );
  };

  const handleToggleProgramRegistration = async (prog) => {
    if (!prog || registeringProgId) return;
    const registered = isStudentRegistered(prog);
    setRegisteringProgId(prog.id);
    try {
      if (registered) {
        if (typeof cancelWingProgramRegistration === 'function') {
          await cancelWingProgramRegistration(prog.id, student?.id || student?.cicNo);
        }
        setJustRegisteredIds((prev) => {
          const next = new Set(prev);
          next.delete(prog.id);
          return next;
        });
        showToast(tr(`Registration cancelled for "${prog.title}"`, `"${prog.title}" രജിസ്ട്രേഷൻ റദ്ദാക്കി`));
      } else {
        if (typeof registerForWingProgram === 'function') {
          await registerForWingProgram(prog.id, student);
        }
        setJustRegisteredIds((prev) => new Set([...prev, prog.id]));
        triggerPrizeConfetti();
        showToast(tr(`Registered for "${prog.title}"`, `"${prog.title}" രജിസ്റ്റർ ചെയ്തു`));
      }
    } catch (err) {
      console.error(err);
      showToast(tr('Could not update registration. Please try again.', 'രജിസ്ട്രേഷൻ പരാജയപ്പെട്ടു. വീണ്ടും ശ്രമിക്കുക.'));
    } finally {
      setRegisteringProgId(null);
    }
  };

  // PosterSlider items built from Firestore banners + Instagram image posts
  const posterSlides = useMemo(() => {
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
        title: b.title,
        subtitle: b.subtitle || '',
        wingLabel: wing?.shortName || b.tag || 'MUSF Union',
        imageUrl: b.imageUrl || '/amu-wafy-poster.jpg',
        actionLabel: b.actionText || (b.actionTab ? tr('View details', 'വിവരങ്ങൾ') : ''),
        actionTab: b.actionTab || '',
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
        title: post.title || post.categoryLabel || 'Campus Highlight',
        subtitle: post.caption || '',
        wingLabel: post.handle ? `@${post.handle}` : 'MUSF Campus',
        imageUrl: post.imageUrl,
        actionLabel: post.permalink ? tr('Open post', 'പോസ്റ്റ് കാണുക') : '',
        linkUrl: post.permalink || ''
      });
    });

    return slides.length > 0 ? slides : FALLBACK_POSTERS;
  }, [banners, instagramPosts, wings, tr]);

  const handlePosterAction = (slide) => {
    if (!slide) return;
    if (slide.linkUrl) {
      window.open(slide.linkUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (slide.actionTab && typeof onNavigate === 'function') {
      onNavigate(slide.actionTab);
      return;
    }
    setSelectedPoster(slide);
  };

  // Executive Council & Union Directors preview row (sorted by Admin drag-order in settings.unionLeadersOrder)
  const { settings = {} } = useApp();
  const executiveOfficials = useMemo(() => {
    const filtered = (unionOfficials || []).filter(
      (o) =>
        o.category === 'executive' ||
        o.role === 'executive' ||
        o.role === 'director' ||
        (Array.isArray(o.roles) && (o.roles.includes('executive') || o.roles.includes('director'))) ||
        o.assignedWingId === 'all' ||
        !o.assignedWingId
    );
    const orderIds = Array.isArray(settings?.unionLeadersOrder) ? settings.unionLeadersOrder : [];
    if (orderIds.length === 0) return filtered;
    const rankMap = new Map(orderIds.map((id, i) => [id, i]));
    return [...filtered].sort((a, b) => {
      const ra = rankMap.has(a.id) ? rankMap.get(a.id) : 9999;
      const rb = rankMap.has(b.id) ? rankMap.get(b.id) : 9999;
      return ra - rb;
    });
  }, [unionOfficials, settings?.unionLeadersOrder]);

  const nextWing = nextProgram ? (wings || []).find((w) => w.id === nextProgram.wingId) : null;
  const nextIsRegistered = isStudentRegistered(nextProgram);
  const nextIsLoading = nextProgram && registeringProgId === nextProgram.id;

  const leaderStudentObj = selectedLeader
    ? (students || []).find((s) => s.id === selectedLeader.studentId || s.cicNo === selectedLeader.cicNo)
    : null;
  const rawLeaderPhone = selectedLeader?.phone || selectedLeader?.contact || leaderStudentObj?.phone || '';
  const cleanLeaderPhone = String(rawLeaderPhone).replace(/[^0-9+]/g, '');

  return (
    <div className="space-y-6 pb-8 select-none">
      {/* Floating feedback toast */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            variants={reduceMotion ? undefined : toastVariants}
            initial={reduceMotion ? false : 'initial'}
            animate="animate"
            exit="exit"
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[120] px-4 py-2.5 rounded-[12px] bg-[#0F2A4A] text-white text-[13px] font-medium border border-white/15 flex items-center gap-2 max-w-[92vw]"
          >
            <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
            <span className="truncate">{toastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 1. TEAL HERO + 26px OVERLAP CARD */}
      <div>
        <Hero
          variant="home"
          appTitle="MUSF Union"
          greeting={greetingText}
          name={student?.name || currentUser?.name || 'Student'}
          subtitleLine={studentSubtitleLine}
          photoUrl={student?.photoUrl || student?.photo || currentUser?.photoUrl || currentUser?.photo || ''}
          unreadCount={unreadCount}
          onOpenNotifications={onOpenNotifications}
          onOpenWallet={onOpenWallet}
          hasPendingDue={hasPendingDue}
        />

        <OverlapCard>
          {nextProgram ? (
            <div className="flex items-center justify-between gap-3">
              <div
                onClick={() => setSelectedProgram(nextProgram)}
                className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
              >
                <IconTile icon={Calendar} tone="teal" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-[#0E7C86] dark:text-teal-300">
                      {tr('Next up', 'അടുത്ത പരിപാടി')}
                    </span>
                    <Tag variant="grey">
                      {nextWing?.shortName || nextWing?.name || 'Union'}
                    </Tag>
                  </div>
                  <h3 className="text-[15px] font-medium text-[#0F2A4A] dark:text-slate-100 truncate mt-0.5">
                    {nextProgram.title}
                  </h3>
                  <p className="text-[13px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                    {formatProgramMeta(nextProgram)}
                  </p>
                </div>
              </div>

              {nextIsRegistered ? (
                <button
                  type="button"
                  onClick={() => setSelectedProgram(nextProgram)}
                  className="px-3.5 py-2 rounded-[10px] bg-[#E8F6EE] text-[#16A34A] dark:bg-emerald-500/15 dark:text-emerald-300 text-[13px] font-medium shrink-0 cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>{tr('Registered', 'രജിസ്റ്റർ ചെയ്തു')}</span>
                </button>
              ) : nextProgram.isRegistrationOpen ? (
                <motion.button
                  type="button"
                  disabled={nextIsLoading}
                  onClick={() => handleToggleProgramRegistration(nextProgram)}
                  whileTap={reduceMotion ? undefined : { scale: 0.97 }}
                  className="px-3.5 py-2 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium shrink-0 cursor-pointer flex items-center gap-1.5 transition-colors disabled:opacity-60"
                >
                  {nextIsLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{nextIsLoading ? tr('Saving', 'സേവ് ചെയ്യുന്നു') : tr('Register', 'രജിസ്റ്റർ')}</span>
                </motion.button>
              ) : (
                <motion.button
                  type="button"
                  onClick={() => setSelectedProgram(nextProgram)}
                  whileTap={reduceMotion ? undefined : pressCard}
                  className="px-3.5 py-2 rounded-[10px] bg-slate-100 dark:bg-white/[0.06] text-[#0F2A4A] dark:text-slate-200 text-[13px] font-medium shrink-0 cursor-pointer"
                >
                  {tr('Details', 'വിവരങ്ങൾ')}
                </motion.button>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <IconTile icon={Calendar} tone="teal" />
                <div className="min-w-0">
                  <span className="text-xs font-medium text-[#0E7C86] dark:text-teal-300">
                    {tr('MUSF Union', 'എം.യു.എസ്.എഫ്')}
                  </span>
                  <h3 className="text-[15px] font-medium text-[#0F2A4A] dark:text-slate-100 truncate mt-0.5">
                    {tr('Explore sub committees and campus events', 'സബ് കമ്മിറ്റികളും പരിപാടികളും കാണുക')}
                  </h3>
                  <p className="text-[13px] text-slate-500 dark:text-slate-400 truncate">
                    {tr('Join activities across student sub committees', 'സബ് കമ്മിറ്റികളിൽ പങ്കാളിയാകൂ')}
                  </p>
                </div>
              </div>
              <motion.button
                type="button"
                whileTap={reduceMotion ? undefined : pressCard}
                onClick={() => onNavigate('wings')}
                className="px-3.5 py-2 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium shrink-0 cursor-pointer"
              >
                {tr('Explore', 'കാണുക')}
              </motion.button>
            </div>
          )}
        </OverlapCard>
      </div>

      {/* Main Content Stack */}
      <div className="px-4 sm:px-6 space-y-6">
        {/* 2. POSTERS SLIDE (Clean Card Carousel right below Next up) */}
        <div className="space-y-2.5">
          <SectionHeader
            title={tr('Posters', 'പോസ്റ്ററുകൾ')}
            subtitle={tr('Campus posters and announcements', 'ക്യാമ്പസ് പോസ്റ്ററുകളും അറിയിപ്പുകളും')}
            actionLabel={canManageBanners ? tr('Manage', 'മാനേജ്') : tr('Settings', 'സെറ്റിംഗ്സ്')}
            onAction={() => (canManageBanners ? setIsBannerModalOpen(true) : onNavigate('me'))}
          />
          <PosterSlider
            slides={posterSlides}
            onOpenPoster={(slide) => setSelectedPoster(slide)}
            onSlideAction={handlePosterAction}
          />
        </div>

        {/* 2.5 SUMMIT ATTENDANCE & MY EVENTS (Current/latest active Summit only; past summits stay in Summit History) */}
        {(() => {
          const targetHomeSummitId = activeHomeSummitId || studentAttendanceSummary?.activeSummitId || null;
          const scopedSummitPrograms = targetHomeSummitId
            ? (myAllSummitPrograms || []).filter((i) => i.summitId === targetHomeSummitId)
            : (myAllSummitPrograms || []);
          const homeSummitPrograms =
            scopedSummitPrograms.length > 0
              ? [
                  ...scopedSummitPrograms.filter((i) => !i.isCompletedOrPast),
                  ...scopedSummitPrograms.filter((i) => i.isCompletedOrPast)
                ]
              : (myProgramsList || []).filter((i) => !targetHomeSummitId || i.summitId === targetHomeSummitId);
          if (!studentAttendanceSummary?.firstAttendanceTaken && homeSummitPrograms.length === 0) return null;
          return (
          <div className="space-y-2.5">
            <SectionHeader
              title={tr('Summit attendance & my events', 'സമ്മിറ്റ് ഹാജറും എന്റെ മത്സരങ്ങളും')}
              actionLabel={tr('View all', 'എല്ലാം കാണുക')}
              onAction={() => onNavigate('programs', { segment: 'my_programs' })}
            />
            <Card className="space-y-3">
              {studentAttendanceSummary && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#0F2A4A] dark:text-white">
                      {studentAttendanceSummary.activeSummitName || 'Summit Attendance'}
                    </p>
                    <span className="text-xs font-bold text-[#0E7C86] dark:text-teal-300 tabular-nums">
                      {tr('Total', 'ആകെ')}: {studentAttendanceSummary.summitPresent}/3 (
                      {studentAttendanceSummary.summitPctDisplay || (studentAttendanceSummary.summitPresent > 0 ? `${studentAttendanceSummary.summitPercentage}%` : '-')})
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    {[
                      { key: 'START', label: '1st' },
                      { key: 'MID', label: '2nd' },
                      { key: 'END', label: '3rd' }
                    ].map((ses) => {
                      const st = studentAttendanceSummary.sessionStatusMap?.[ses.key];
                      const isMarked = Boolean(st);
                      const isPres = st && String(st).toLowerCase() !== 'absent';
                      return (
                        <div
                          key={ses.key}
                          className={`px-2 py-1.5 rounded-xl border text-center font-semibold ${
                            isMarked
                              ? isPres
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                                : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
                              : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/[0.08] text-slate-500'
                          }`}
                        >
                          <span>{ses.label}: </span>
                          <strong>{st || '-'}</strong>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {homeSummitPrograms.length > 0 && (
                <div className="divide-y divide-slate-100 dark:divide-white/[0.06] border-t border-slate-100 dark:border-white/[0.06] pt-2">
                  {homeSummitPrograms.slice(0, 6).map((item, idx) => (
                    <button
                      key={item.program?.id || idx}
                      type="button"
                      onClick={() => onNavigate('programs', { segment: 'my_programs' })}
                      className="w-full py-2.5 flex items-start justify-between gap-2.5 text-left cursor-pointer hover:opacity-85 transition"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#0F2A4A] dark:text-white truncate">
                          {item.programName || item.program?.name || 'Summit Competition'}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {[item.summitName, item.timeVenue].filter(Boolean).join(' • ')}
                        </p>
                        {item.topic && (
                          <div className="mt-1 inline-flex items-center px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/50 border border-teal-200/70 dark:border-teal-800/60 text-[10px] font-bold text-[#0E7C86] dark:text-teal-300 max-w-full">
                            <span dir="auto" className="whitespace-normal break-words text-start">Topic: {item.topic}</span>
                          </div>
                        )}
                      </div>
                      <Tag
                        variant={
                          item.isAbsent
                            ? 'danger'
                            : item.completionStatus === 'Attended' || item.timeStatus === 'Live Now'
                              ? 'success'
                              : 'teal'
                        }
                      >
                        {item.isAbsent
                          ? 'Registered • Absent'
                          : item.isPublished && item.obtainedMark != null
                            ? `${Number(item.obtainedMark).toFixed(1)}/${item.maxMarks}${item.grade && item.grade !== '-' ? ` (${item.grade})` : ''}`
                            : item.completionStatus || item.timeStatus || 'Upcoming'}
                      </Tag>
                    </button>
                  ))}
                </div>
              )}
            </Card>
          </div>
          );
        })()}

        {/* 3. COMING UP (1px-bordered Card with hairline-divided DateBlock rows) */}
        <div className="space-y-2.5">
          <SectionHeader
            title={tr('Coming up', 'വരാനിരിക്കുന്നവ')}
            count={allUpcomingPrograms.length}
            actionLabel={tr('View all', 'എല്ലാം കാണുക')}
            onAction={() => onNavigate('programs')}
          />

          {comingUpPreview.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title={tr('No upcoming programs scheduled yet', 'വരാനിരിക്കുന്ന പരിപാടികൾ ഒന്നും ചേർത്തിട്ടില്ല')}
              actionLabel={tr('Browse programs', 'പരിപാടികൾ')}
              onAction={() => onNavigate('programs')}
            />
          ) : (
            <Card noPadding divided>
              {comingUpPreview.map((prog, idx) => {
                const wing = (wings || []).find((w) => w.id === prog.wingId);
                const dateBlock = formatDateBadge(prog.date);
                const registered = isStudentRegistered(prog);
                return (
                  <ListRow
                    key={prog.id || idx}
                    dateBlock={dateBlock}
                    title={prog.title}
                    subtitle={formatProgramMeta(prog)}
                    tags={[
                      <Tag key="w" variant="grey">
                        {wing?.shortName || wing?.name || 'Union'}
                      </Tag>
                    ]}
                    statusBadge={
                      registered ? (
                        <Tag variant="success">{tr('Registered', 'രജിസ്റ്റർഡ്')}</Tag>
                      ) : null
                    }
                    index={idx}
                    onClick={() => setSelectedProgram(prog)}
                  />
                );
              })}
            </Card>
          )}
        </div>

        {/* 4. UNION LEADERS PREVIEW ROW (AvatarRing) */}
        {executiveOfficials.length > 0 && (
          <div className="space-y-2.5">
            <SectionHeader
              title={tr('Union leaders', 'യൂണിയൻ ഭാരവാഹികൾ')}
              subtitle={tr('Executive council leading student affairs', 'കേന്ദ്ര എക്സിക്യൂട്ടീവ് കൗൺസിൽ')}
              actionLabel={tr('View all', 'എല്ലാവരും')}
              onAction={() => onNavigate('wings', { segment: 'leaders' })}
            />
            <Card>
              <div className="flex items-start gap-3 overflow-x-auto pb-1 no-scrollbar">
                {executiveOfficials.map((official, idx) => {
                  const sObj = (students || []).find(
                    (s) => s.id === official.studentId || s.cicNo === official.cicNo
                  );
                  const photo = official.photoUrl || official.photo || sObj?.photoUrl || sObj?.photo || '';
                  return (
                    <AvatarRing
                      key={official.id || idx}
                      name={official.name}
                      subtitle={official.designation || 'Union Official'}
                      photoUrl={photo}
                      hasRecentPost={true}
                      index={idx}
                      onClick={() => setSelectedLeader(official)}
                    />
                  );
                })}
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Leader Profile Sheet */}
      <Sheet
        isOpen={Boolean(selectedLeader)}
        onClose={() => setSelectedLeader(null)}
        title={selectedLeader ? toTitleCase(selectedLeader.name) : ''}
        subtitle={selectedLeader?.designation || 'Union Official'}
        footer={
          cleanLeaderPhone ? (
            <div className="flex gap-2">
              <a
                href={`tel:${cleanLeaderPhone}`}
                className="flex-1 py-2.5 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#0F2A4A] dark:text-slate-100 text-[13px] font-medium flex items-center justify-center gap-1.5"
              >
                <Phone className="w-4 h-4 text-[#0E7C86]" />
                <span>{tr('Call', 'വിളിക്കുക')}</span>
              </a>
              <a
                href={`https://wa.me/${cleanLeaderPhone.replace('+', '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2.5 rounded-[10px] bg-[#0E7C86] text-white text-[13px] font-medium flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp</span>
              </a>
            </div>
          ) : null
        }
      >
        {selectedLeader && (
          <div className="space-y-3 text-[13px] text-slate-600 dark:text-slate-300">
            <Card noPadding divided>
              <ListRow
                title={tr('Role', 'പദവി')}
                trailingText={selectedLeader.designation || 'Union Official'}
                showChevron={false}
              />
              {(selectedLeader.cicNo || leaderStudentObj?.cicNo) && (
                <ListRow
                  title="CIC"
                  trailingText={selectedLeader.cicNo || leaderStudentObj?.cicNo}
                  showChevron={false}
                />
              )}
              {cleanLeaderPhone && (
                <ListRow
                  title={tr('Phone', 'ഫോൺ')}
                  trailingText={cleanLeaderPhone}
                  showChevron={false}
                />
              )}
            </Card>
          </div>
        )}
      </Sheet>

      {/* Poster Lightbox Sheet */}
      <Sheet
        isOpen={Boolean(selectedPoster)}
        onClose={() => setSelectedPoster(null)}
        title={selectedPoster?.title || 'Poster'}
        subtitle={selectedPoster?.wingLabel || 'MUSF Union'}
        footer={
          selectedPoster && (selectedPoster.linkUrl || selectedPoster.actionTab) ? (
            <button
              type="button"
              onClick={() => {
                const target = selectedPoster;
                setSelectedPoster(null);
                handlePosterAction(target);
              }}
              className="w-full py-2.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>{selectedPoster.actionLabel || tr('Open', 'തുറക്കുക')}</span>
              {selectedPoster.linkUrl && <ExternalLink className="w-3.5 h-3.5" />}
            </button>
          ) : null
        }
      >
        {selectedPoster && (
          <div className="space-y-3">
            {selectedPoster.imageUrl && (
              <div className="rounded-[12px] overflow-hidden border border-[#E2E8F0] dark:border-white/[0.08] bg-slate-100 dark:bg-[#0B1320]">
                <img
                  src={selectedPoster.imageUrl}
                  alt={selectedPoster.title}
                  className="w-full max-h-[55vh] object-contain"
                />
              </div>
            )}
            {selectedPoster.subtitle && (
              <p className="text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                {selectedPoster.subtitle}
              </p>
            )}
          </div>
        )}
      </Sheet>

      {/* Program Details & Registration Sheet */}
      <Sheet
        isOpen={Boolean(selectedProgram)}
        onClose={() => setSelectedProgram(null)}
        title={selectedProgram?.title || ''}
        subtitle={formatProgramMeta(selectedProgram)}
        footer={
          selectedProgram && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSelectedProgram(null)}
                className="flex-1 py-2.5 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#0F2A4A] dark:text-slate-200 text-[13px] font-medium cursor-pointer"
              >
                {tr('Close', 'അടയ്ക്കുക')}
              </button>
              {(selectedProgram.isRegistrationOpen || isStudentRegistered(selectedProgram)) && (
                <button
                  type="button"
                  disabled={registeringProgId === selectedProgram.id}
                  onClick={async () => {
                    await handleToggleProgramRegistration(selectedProgram);
                    setSelectedProgram(null);
                  }}
                  className={`flex-1 py-2.5 rounded-[10px] text-[13px] font-medium cursor-pointer flex items-center justify-center gap-1.5 ${
                    isStudentRegistered(selectedProgram)
                      ? 'bg-[#E8F6EE] text-[#16A34A] dark:bg-emerald-500/15 dark:text-emerald-300'
                      : 'bg-[#0E7C86] hover:bg-[#0B666E] text-white'
                  }`}
                >
                  {registeringProgId === selectedProgram.id && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  <span>
                    {isStudentRegistered(selectedProgram)
                      ? tr('Unregister', 'ഒഴിവാക്കുക')
                      : tr('Register now', 'രജിസ്റ്റർ ചെയ്യുക')}
                  </span>
                </button>
              )}
            </div>
          )
        }
      >
        {selectedProgram && (
          <div className="space-y-3 text-[13px]">
            <div className="flex flex-wrap gap-2">
              <Tag variant="teal">
                {(wings || []).find((w) => w.id === selectedProgram.wingId)?.name || 'MUSF Union'}
              </Tag>
              {selectedProgram.type === 'competition' && (
                <Tag variant="warning">{tr('Competition', 'മത്സരം')}</Tag>
              )}
              {isStudentRegistered(selectedProgram) && (
                <Tag variant="success">{tr('Registered', 'രജിസ്റ്റർഡ്')}</Tag>
              )}
            </div>
            {selectedProgram.description && (
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {selectedProgram.description}
              </p>
            )}
            <Card noPadding divided>
              {selectedProgram.date && (
                <ListRow title={tr('Date', 'തീയതി')} trailingText={selectedProgram.date} showChevron={false} />
              )}
              {selectedProgram.time && (
                <ListRow title={tr('Time', 'സമയം')} trailingText={selectedProgram.time} showChevron={false} />
              )}
              {selectedProgram.venue && (
                <ListRow title={tr('Venue', 'വേദി')} trailingText={selectedProgram.venue} showChevron={false} />
              )}
            </Card>
          </div>
        )}
      </Sheet>

      {/* Banner Slide Manager Modal (for dual-role executives/conveners) */}
      {canManageBanners && (
        <BannerSlideManagerModal
          isOpen={isBannerModalOpen}
          onClose={() => setIsBannerModalOpen(false)}
          banners={banners}
          onAddBanner={addBanner}
          onDeleteBanner={deleteBanner}
          wings={wings}
          currentUser={currentUser}
        />
      )}
    </div>
  );
};

export default StudentHomeScreen;
