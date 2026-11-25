import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar,
  Folder,
  Trophy,
  Bell,
  Users,
  Check,
  Loader2,
  Moon,
  Sun,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Layers,
  Award,
  ArrowLeft,
  SlidersHorizontal
} from 'lucide-react';
import {
  Hero,
  OverlapCard,
  Card,
  CardSkeleton,
  ListRow,
  Tag,
  MedalIcon,
  CountBadge,
  IconTile,
  AvatarRing,
  SectionHeader,
  SegmentedControl,
  PosterSlider,
  Sheet,
  EmptyState,
  GetStartedCard,
  AppShell
} from '@/components/ui';
import {
  ROLES,
  ROLE_LABELS,
  ROLE_NAV_CONFIG,
  getDefaultTabForRole,
  validateNavigationConfig
} from '@/config/navigation';
import {
  toastVariants,
  errorShakeVariants,
  triggerPrizeConfetti,
  useReducedMotionPreference,
  CountUp
} from '@/utils/motion';

const SAMPLE_LEADERS = [
  { id: 'l1', name: 'Ahmed Nihal', subtitle: 'Chairman', cicNo: '21201', hasRecentPost: true },
  { id: 'l2', name: 'Salmanul Farisi', subtitle: 'Gen. Secretary', cicNo: '21208', hasRecentPost: true },
  { id: 'l3', name: 'Muhammed Sinan', subtitle: 'Treasurer', cicNo: '22114', hasRecentPost: false },
  { id: 'l4', name: 'Fayas Rahman', subtitle: 'Fine Arts', cicNo: '22140', hasRecentPost: false }
];

const SAMPLE_COMING_UP = [
  { id: 'p1', day: '28', month: 'Nov', title: 'Arabic Elocution Finals', subtitle: 'Auditorium • 10:00 AM', wing: 'Literary' },
  { id: 'p2', day: '02', month: 'Dec', title: 'Calligraphy Workshop', subtitle: 'Hall 2 • 2:30 PM', wing: 'Fine Arts' },
  { id: 'p3', day: '06', month: 'Dec', title: 'Inter-Class Football', subtitle: 'College Ground • 4:00 PM', wing: 'Sports' }
];

const SAMPLE_POSTERS = [
  {
    id: 'ps1',
    title: 'Majlis Umariyya Wafy College Campus',
    subtitle: 'Academic year 2026–2027 • Affiliated to CIC',
    wingLabel: 'MUSF Union',
    imageUrl: '/amu-wafy-poster.jpg',
    actionLabel: 'Explore wings'
  },
  {
    id: 'ps2',
    title: 'Fine Arts Wing Summit 2026',
    subtitle: 'Registrations open across all academic wings',
    wingLabel: 'Fine Arts',
    imageUrl: '/college-campus.jpg',
    actionLabel: 'View programs'
  },
  {
    id: 'ps3',
    title: 'Union Annual Cultural Assembly',
    subtitle: 'Keynote address at College Auditorium',
    wingLabel: 'Literary Wing',
    actionLabel: 'See details'
  }
];

export const DesignSystemPage = ({ isDark, setIsDark }) => {
  const { reduceMotion, toggleReduceMotion } = useReducedMotionPreference();
  const [previewRole, setPreviewRole] = useState(ROLES.STUDENT);
  const [activeTab, setActiveTab] = useState(() => getDefaultTabForRole(ROLES.STUDENT));
  const [segment, setSegment] = useState('overview');
  const [registerState, setRegisterState] = useState('idle');
  const [sheetContent, setSheetContent] = useState(null); // null | { type: 'notifications' | 'leader' | 'poster', data?: any }
  const [toastMsg, setToastMsg] = useState('');
  const [errorShake, setErrorShake] = useState(false);
  const [unreadCount, setUnreadCount] = useState(3);
  const [isSkeletonDemo, setIsSkeletonDemo] = useState(false);

  const navCheck = validateNavigationConfig();

  const handleSelectRole = (roleKey) => {
    setPreviewRole(roleKey);
    setActiveTab(getDefaultTabForRole(roleKey));
  };

  const handleRegisterDemo = () => {
    if (registerState !== 'idle') return;
    setRegisterState('loading');
    setTimeout(() => {
      setRegisterState('done');
      setToastMsg('Registered for Story Writing');
      setTimeout(() => setToastMsg(''), 2800);
    }, 650);
  };

  const handleTriggerError = () => {
    setErrorShake(true);
    setTimeout(() => setErrorShake(false), 500);
  };

  const roleBadges = {
    pendingJoinRequests: 2,
    unpublishedWingResults: 1,
    unpublishedResults: 4,
    pendingEvaluations: 3
  };

  const isSettingsTab = activeTab === 'me' || activeTab === 'more';

  const renderSettingsPanel = () => (
    <div className="space-y-6 pb-8">
      <Hero
        variant="inner"
        title="Settings & design preview"
        subtitle="Theme, motion, role shell switcher & primitives"
        hasOverlap={false}
        onBack={() => setActiveTab(getDefaultTabForRole(previewRole))}
        action={
          <button
            type="button"
            onClick={() => {
              window.location.href = '/';
            }}
            className="px-3 py-1.5 rounded-[8px] bg-white/15 hover:bg-white/25 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Exit</span>
          </button>
        }
      />

      <div className="px-4 sm:px-6 space-y-6">
        {/* Preferences */}
        <div className="space-y-2.5">
          <SectionHeader title="Preferences" />
          <Card noPadding divided>
            {setIsDark && (
              <ListRow
                icon={isDark ? Sun : Moon}
                iconTone="amber"
                title="Appearance"
                subtitle={isDark ? 'Dark mode is active' : 'Light mode is active'}
                action={
                  <button
                    type="button"
                    onClick={() => setIsDark(!isDark)}
                    className="px-3 py-1.5 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.06] text-xs font-medium text-[#0F2A4A] dark:text-slate-200 cursor-pointer"
                  >
                    {isDark ? 'Switch to light' : 'Switch to dark'}
                  </button>
                }
              />
            )}
            <ListRow
              icon={SlidersHorizontal}
              iconTone="teal"
              title="Reduce animations"
              subtitle="Disables motion transforms and transitions app-wide"
              action={
                <button
                  type="button"
                  onClick={() => toggleReduceMotion()}
                  className={`px-3 py-1.5 rounded-[8px] text-xs font-medium cursor-pointer ${
                    reduceMotion
                      ? 'bg-[#FEF3E2] text-[#D97706] dark:bg-amber-500/15 dark:text-amber-300'
                      : 'bg-slate-100 text-[#0F2A4A] dark:bg-white/[0.06] dark:text-slate-200'
                  }`}
                >
                  {reduceMotion ? 'On' : 'Off'}
                </button>
              }
            />
          </Card>
        </div>

        {/* Shell Role Switcher (inside Settings / Me) */}
        <div className="space-y-2.5">
          <SectionHeader
            title="Switch role preview"
            subtitle={`Current: ${ROLE_LABELS[previewRole]?.en} • ${navCheck.valid ? '0 duplicate features' : navCheck.issues[0]}`}
          />
          <Card className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {Object.values(ROLES).map((roleKey) => {
                const selected = previewRole === roleKey;
                return (
                  <button
                    key={roleKey}
                    type="button"
                    onClick={() => handleSelectRole(roleKey)}
                    className={`px-3 py-1.5 rounded-[8px] text-xs font-medium cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#0E7C86] text-white'
                        : 'bg-slate-100 dark:bg-white/[0.06] text-[#0F2A4A] dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/[0.1]'
                    }`}
                  >
                    {ROLE_LABELS[roleKey].en}
                  </button>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Navigation Config Map */}
        <div className="space-y-2.5">
          <SectionHeader
            title="Role navigation map"
            count={Object.keys(ROLE_NAV_CONFIG).length}
          />
          <Card noPadding divided>
            {Object.entries(ROLE_NAV_CONFIG).map(([roleKey, cfg]) => (
              <ListRow
                key={roleKey}
                icon={roleKey === 'admin' ? Layers : roleKey === 'student' ? Award : Users}
                iconTone="teal"
                title={`${ROLE_LABELS[roleKey].en} (${cfg.tabs.length} tabs)`}
                subtitle={cfg.tabs.map((t) => t.label).join(' • ')}
                onClick={() => handleSelectRole(roleKey)}
              />
            ))}
          </Card>
        </div>

        {/* Interactive Component Controls */}
        <div className="space-y-2.5">
          <SectionHeader title="Component states & motion tools" />
          <Card className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => triggerPrizeConfetti()}
                className="px-3 py-1.5 rounded-[8px] bg-[#0E7C86] text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Confetti</span>
              </button>
              <button
                type="button"
                onClick={() => setIsSkeletonDemo((s) => !s)}
                className="px-3 py-1.5 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-xs font-medium text-[#0F2A4A] dark:text-slate-200 cursor-pointer"
              >
                {isSkeletonDemo ? 'Hide skeleton' : 'Toggle skeleton'}
              </button>
              <motion.button
                type="button"
                variants={reduceMotion ? undefined : errorShakeVariants}
                animate={errorShake && !reduceMotion ? 'shake' : 'idle'}
                onClick={handleTriggerError}
                className="px-3 py-1.5 rounded-[8px] bg-[#FDECEC] text-[#DC2626] dark:bg-rose-500/15 dark:text-rose-300 text-xs font-medium flex items-center gap-1 cursor-pointer"
              >
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Error shake</span>
              </motion.button>
              <button
                type="button"
                onClick={() => setUnreadCount((c) => (c > 0 ? 0 : 104))}
                className="px-3 py-1.5 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-xs font-medium text-[#0F2A4A] dark:text-slate-200 cursor-pointer"
              >
                Toggle badge (99+)
              </button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );

  return (
    <AppShell
      role={previewRole}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      badges={roleBadges}
      appTitle="MUSF Union"
    >
      {/* Top Floating Toast */}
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

      {isSettingsTab ? (
        renderSettingsPanel()
      ) : (
        <div className="space-y-6 pb-8">
          {/* 1. HERO + OVERLAP CARD (Mockup-Accurate Reference Frame) */}
          <div>
            <Hero
              variant="home"
              appTitle="MUSF Union"
              greeting="Good morning,"
              name="Ahmed Nihal"
              subtitleLine="CIC 21229 • Class 4 • Aliya"
              unreadCount={unreadCount}
              onOpenNotifications={() => setSheetContent({ type: 'notifications' })}
            />

            <OverlapCard>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <IconTile icon={Calendar} tone="teal" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-[#0E7C86] dark:text-teal-300">
                        Next up
                      </span>
                      <Tag variant="grey">Fine Arts</Tag>
                    </div>
                    <h3 className="text-[15px] font-medium text-[#0F2A4A] dark:text-slate-100 truncate mt-0.5">
                      Story Writing Competition
                    </h3>
                    <p className="text-[13px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                      Tomorrow • 10:30 AM • Auditorium
                    </p>
                  </div>
                </div>

                <motion.button
                  type="button"
                  onClick={handleRegisterDemo}
                  whileTap={reduceMotion ? undefined : { scale: 0.97 }}
                  className={`px-3.5 py-2 rounded-[10px] text-[13px] font-medium shrink-0 cursor-pointer flex items-center gap-1.5 transition-colors ${
                    registerState === 'done'
                      ? 'bg-[#E8F6EE] text-[#16A34A] dark:bg-emerald-500/15 dark:text-emerald-300'
                      : 'bg-[#0E7C86] hover:bg-[#0B666E] text-white'
                  }`}
                >
                  {registerState === 'loading' && <Loader2 className="w-4 h-4 animate-spin" />}
                  {registerState === 'done' && <Check className="w-4 h-4" />}
                  <span>
                    {registerState === 'loading'
                      ? 'Saving'
                      : registerState === 'done'
                        ? 'Registered'
                        : 'Register'}
                  </span>
                </motion.button>
              </div>
            </OverlapCard>
          </div>

          <div className="px-4 sm:px-6 space-y-6">
            {/* 2. POSTERS SLIDE (Clean Card Slider directly below Next up) */}
            <div className="space-y-2.5">
              <SectionHeader
                title="Posters"
                subtitle="Campus posters and announcements"
                actionLabel="Settings"
                onAction={() => setActiveTab(previewRole === ROLES.ADMIN ? 'more' : 'me')}
              />
              <PosterSlider
                slides={SAMPLE_POSTERS}
                onOpenPoster={(slide) => setSheetContent({ type: 'poster', data: slide })}
                onSlideAction={(slide) => setToastMsg(`Opened ${slide.title}`)}
              />
            </div>

            {/* 3. COMING UP (Grouped Card with 1px dividers + DateBlock) */}
            <div className="space-y-2.5">
              <SectionHeader
                title="Coming up"
                count={SAMPLE_COMING_UP.length}
                onAction={() => setToastMsg('Navigates to Programs tab')}
              />
              {isSkeletonDemo ? (
                <CardSkeleton rows={3} />
              ) : (
                <Card noPadding divided>
                  {SAMPLE_COMING_UP.map((item, idx) => (
                    <ListRow
                      key={item.id}
                      dateBlock={{ day: item.day, month: item.month }}
                      title={item.title}
                      subtitle={item.subtitle}
                      tags={[<Tag key="w" variant="grey">{item.wing}</Tag>]}
                      index={idx}
                      onClick={() => setToastMsg(`Opened ${item.title}`)}
                    />
                  ))}
                </Card>
              )}
            </div>

            {/* 4. UNION LEADERS PREVIEW ROW (AvatarRing) */}
            <div className="space-y-2.5">
              <SectionHeader
                title="Union leaders"
                subtitle="Rotating ring marks activity within 24 hours"
                onAction={() => setToastMsg('Navigates to Wings > Leaders')}
              />
              <Card>
                <div className="flex items-start gap-3 overflow-x-auto pb-1">
                  {SAMPLE_LEADERS.map((leader, idx) => (
                    <AvatarRing
                      key={leader.id}
                      name={leader.name}
                      subtitle={leader.subtitle}
                      hasRecentPost={leader.hasRecentPost}
                      index={idx}
                      onClick={() => setSheetContent({ type: 'leader', data: leader })}
                    />
                  ))}
                </div>
              </Card>
            </div>

            {/* 5. SEGMENTED CONTROL, TAGS & MEDALS SHOWCASE */}
            <div className="space-y-3">
              <SectionHeader title="Prizes & primitives" />
              <SegmentedControl
                layoutIdPrefix="dsDemoSeg"
                value={segment}
                onChange={setSegment}
                options={[
                  { id: 'overview', label: 'Primitives' },
                  { id: 'inner_hero', label: 'Inner hero' }
                ]}
              />

              {segment === 'overview' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card noPadding divided>
                    <ListRow
                      leading={<MedalIcon rank={1} />}
                      title="Essay Writing Arabic"
                      subtitle="1st place • Literary Wing"
                      trailingText="10 pts"
                    />
                    <ListRow
                      leading={<MedalIcon rank={2} />}
                      title="Elocution English"
                      subtitle="2nd place • Academic Wing"
                      trailingText="6 pts"
                    />
                    <ListRow
                      leading={<MedalIcon rank={3} />}
                      title="Watercolour Painting"
                      subtitle="3rd place • Fine Arts Wing"
                      trailingText="3 pts"
                    />
                  </Card>

                  <Card className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Tag variant="teal" showDot>Published</Tag>
                      <Tag variant="success" showDot>Approved</Tag>
                      <Tag variant="warning" showDot>Pending</Tag>
                      <Tag variant="danger" showDot>Rejected</Tag>
                      <Tag variant="grey" icon={Folder}>Fine Arts</Tag>
                      <CountBadge count={unreadCount} />
                    </div>

                    <div className="pt-2 border-t border-[#E2E8F0] dark:border-white/[0.08] flex items-center justify-between">
                      <div>
                        <span className="text-[13px] text-slate-500 dark:text-slate-400 block">
                          Tabular points counter
                        </span>
                        <span className="text-[22px] font-medium text-[#0F2A4A] dark:text-slate-100 tabular-nums">
                          <CountUp to={1240} suffix=" pts" />
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => triggerPrizeConfetti()}
                        className="px-3 py-1.5 rounded-[8px] bg-[#0E7C86] text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Confetti</span>
                      </button>
                    </div>
                  </Card>
                </div>
              ) : (
                <Card noPadding>
                  <Hero
                    variant="inner"
                    title="Fine Arts Wing"
                    subtitle="18 members • 6 active programs"
                    hasOverlap={false}
                    onBack={() => setSegment('overview')}
                    action={
                      <button
                        type="button"
                        onClick={() => setToastMsg('Single primary hero action')}
                        className="px-3 py-1.5 rounded-[8px] bg-white/15 hover:bg-white/25 text-white text-xs font-medium cursor-pointer"
                      >
                        Join wing
                      </button>
                    }
                  />
                </Card>
              )}
            </div>

            {/* 6. EMPTY STATE & GET STARTED */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2.5">
                <SectionHeader title="Compact empty state" />
                <EmptyState
                  icon={Bell}
                  title="No new notices right now"
                  actionLabel="View archive"
                  onAction={() => setToastMsg('Archive opened')}
                />
              </div>

              <div className="space-y-2.5">
                <SectionHeader title="New student onboarding" />
                <GetStartedCard
                  steps={[
                    { id: 's1', label: 'Complete profile', done: true },
                    { id: 's2', label: 'Join a union wing', done: false, onClick: () => setToastMsg('Opens Wings tab') },
                    { id: 's3', label: 'Register for a program', done: false, onClick: () => setToastMsg('Opens Programs tab') }
                  ]}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Draggable Bottom Sheet (Notifications / Leader / Full Poster) */}
      <Sheet
        isOpen={Boolean(sheetContent)}
        onClose={() => setSheetContent(null)}
        title={
          sheetContent?.type === 'leader'
            ? sheetContent.data?.name
            : sheetContent?.type === 'poster'
              ? sheetContent.data?.title
              : 'Notifications'
        }
        subtitle={
          sheetContent?.type === 'leader'
            ? `${sheetContent.data?.subtitle} • CIC ${sheetContent.data?.cicNo}`
            : sheetContent?.type === 'poster'
              ? sheetContent.data?.subtitle
              : 'All union notices & alerts live in one place'
        }
      >
        {sheetContent?.type === 'poster' ? (
          <div className="space-y-3">
            {sheetContent.data?.imageUrl && (
              <div className="rounded-[12px] overflow-hidden border border-[#E2E8F0] dark:border-white/[0.08] bg-slate-100 dark:bg-[#0B1320]">
                <img
                  src={sheetContent.data.imageUrl}
                  alt={sheetContent.data.title}
                  className="w-full max-h-[60dvh] object-contain mx-auto"
                />
              </div>
            )}
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {sheetContent.data?.subtitle}
            </p>
          </div>
        ) : sheetContent?.type === 'leader' ? (
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Swipe down or tap outside to close this draggable sheet.
          </p>
        ) : (
          <Card noPadding divided>
            <ListRow
              icon={Bell}
              iconTone="teal"
              title="Fine Arts Summit schedule published"
              subtitle="Fine Arts Wing • 10 mins ago"
            />
            <ListRow
              icon={Trophy}
              iconTone="amber"
              title="Arabic Elocution results ready"
              subtitle="Literary Wing • 2 hours ago"
            />
          </Card>
        )}
      </Sheet>
    </AppShell>
  );
};

export default DesignSystemPage;
