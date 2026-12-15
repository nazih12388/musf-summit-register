import React, { useState, useMemo } from 'react';
import {
  BellRing,
  Globe,
  Moon,
  Sun,
  SlidersHorizontal,
  LogOut,
  FileText,
  Medal,
  ArrowRightLeft,
  Wallet,
  History,
  BookOpen,
  Printer
} from 'lucide-react';
import { printHtmlDocument } from '../../../utils/printHelper';
import {
  Hero,
  Card,
  ListRow,
  Tag,
  SectionHeader,
  Sheet,
  StudentQrCard
} from '@/components/ui';
import { toTitleCase } from '@/utils/format';
import { useReducedMotionPreference } from '@/utils/motion';
import { computeStudentAchievements } from '../achievementsConfig';
import { ConfirmDialog } from '../../common/ConfirmDialog';
import { DriveAvatar } from '../../common/DriveAvatar';
import { useLanguage } from '../../../context/LanguageContext';
import { useAuth } from '../../../context/AuthContext';
import {
  enablePushNotifications,
  getNotificationPermissionState
} from '../../../services/fcmService';

export const ProfileScreen = ({
  student,
  cl,
  sec,
  team,
  myRegisteredWingPrograms = [],
  myProgramsList = [],
  myUnionWins = [],
  myCertificates = [],
  summitHistoryCount = 0,
  studentAttendanceSummary = { percentage: 0, present: 0, total: 0, logs: [] },
  isDark,
  setIsDark,
  onOpenActivityReport,
  onOpenActivity,
  onOpenSummitHistory,
  onOpenWallet,
  pendingFeeAmount = 0,
  activityPoints = 0,
  onBack
}) => {
  const { tr, lang, toggleLanguage } = useLanguage();
  const { currentUser, logout, switchRole } = useAuth();
  const { reduceMotion, toggleReduceMotion } = useReducedMotionPreference();
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [attendanceOpen, setAttendanceOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [pushPerm, setPushPerm] = useState(() => getNotificationPermissionState());
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMessage, setPushMessage] = useState('');

  const handleEnablePush = async () => {
    setPushBusy(true);
    setPushMessage('');
    try {
      const res = await enablePushNotifications({ role: currentUser?.role });
      setPushPerm(res.permission || getNotificationPermissionState());
      if (res.ok) {
        setPushMessage(tr('Push notifications enabled', 'നോട്ടിഫിക്കേഷനുകൾ ഓണാക്കി'));
      } else if (res.reason === 'denied') {
        setPushMessage(tr('Blocked in browser settings', 'ബ്രൗസർ സെറ്റിംഗ്സിൽ അനുവദിക്കുക'));
      } else if (res.reason === 'unsupported') {
        setPushMessage(tr('Not supported on this browser', 'ഈ ബ്രൗസറിൽ പിന്തുണയില്ല'));
      }
    } finally {
      setPushBusy(false);
    }
  };

  const localDark = isDark !== undefined ? isDark : document.documentElement.classList.contains('dark');

  const handleToggleDark = () => {
    const next = !localDark;
    if (typeof setIsDark === 'function') {
      setIsDark(next);
    } else if (next) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('musf_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('musf_theme', 'light');
    }
  };

  const earnedAchievements = useMemo(() => {
    return computeStudentAchievements({
      student,
      myRegisteredWingPrograms,
      myUnionWins,
      myCertificates,
      mySummitEntries: myProgramsList,
      team
    }).filter((a) => a.earned);
  }, [student, myRegisteredWingPrograms, myUnionWins, myCertificates, myProgramsList, team]);

  const canSwitchConsole = Array.isArray(currentUser?.availableRoles) && currentUser.availableRoles.length > 1;

  return (
    <div className="space-y-6 pb-8 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={tr('Me & Settings', 'ഞാനും ക്രമീകരണങ്ങളും')}
        subtitle={`${toTitleCase(student?.name || currentUser?.name || 'Student')} • CIC ${student?.cicNo || '—'}`}
        onBack={onBack}
      />

      <div className="px-4 sm:px-6 space-y-6">
        {/* 1. Academic Identity */}
        <Card className="space-y-4">
          <div className="flex items-center gap-3.5">
            <DriveAvatar
              src={student?.photoUrl || student?.photo}
              name={student?.name || 'Student'}
              alt={student?.name}
              className="w-14 h-14 rounded-full bg-[#0E7C86] text-white font-medium text-lg flex items-center justify-center border border-[#E2E8F0] dark:border-white/[0.1] overflow-hidden shrink-0"
            />

            <div className="min-w-0 space-y-1">
              <h2 className="text-base font-medium text-[#0F2A4A] dark:text-slate-100 truncate">
                {toTitleCase(student?.name || 'Student')}
              </h2>
              <p className="text-[13px] text-[#0E7C86] dark:text-teal-300 tabular-nums">
                CIC {student?.cicNo || 'Unassigned'}
              </p>
              <div className="flex items-center gap-1.5 flex-wrap">
                <Tag variant="grey">{cl?.name || student?.className || 'Class'}</Tag>
                {sec?.name && <Tag variant="grey">Sec {sec.name}</Tag>}
                {team?.name && <Tag variant="teal">{team.name}</Tag>}
                <Tag variant="success">Activity points: {activityPoints}</Tag>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-3 border-t border-[#E2E8F0] dark:border-white/[0.08] text-[13px]">
            <div className="p-2.5 rounded-[10px] bg-slate-50 dark:bg-white/[0.04]">
              <span className="text-xs text-slate-500 dark:text-slate-400 block">
                {tr('Class', 'ക്ലാസ്')}
              </span>
              <span className="font-medium text-[#0F2A4A] dark:text-slate-100 truncate block mt-0.5">
                {cl?.name || '—'}
              </span>
            </div>
            <div className="p-2.5 rounded-[10px] bg-slate-50 dark:bg-white/[0.04]">
              <span className="text-xs text-slate-500 dark:text-slate-400 block">
                {tr('Section', 'വിഭാഗം')}
              </span>
              <span className="font-medium text-[#0F2A4A] dark:text-slate-100 truncate block mt-0.5">
                {sec?.name || 'A'}
              </span>
            </div>
            <div className="p-2.5 rounded-[10px] bg-slate-50 dark:bg-white/[0.04]">
              <span className="text-xs text-slate-500 dark:text-slate-400 block">
                {tr('House', 'ഹൗസ്')}
              </span>
              <span className="font-medium text-[#0F2A4A] dark:text-slate-100 truncate block mt-0.5">
                {team?.name || '—'}
              </span>
            </div>
            <div className="p-2.5 rounded-[10px] bg-slate-50 dark:bg-white/[0.04]">
              <span className="text-xs text-slate-500 dark:text-slate-400 block">
                {tr('Roll no', 'റോൾ നം.')}
              </span>
              <span className="font-medium text-[#0F2A4A] dark:text-slate-100 tabular-nums block mt-0.5">
                {student?.rollNo || '—'}
              </span>
            </div>
            <div className="p-2.5 rounded-[10px] bg-teal-50/70 dark:bg-teal-950/30">
              <span className="text-xs text-[#0E7C86] dark:text-teal-300 block">
                {tr('Activity points', 'ആക്റ്റിവിറ്റി പോയിന്റ്')}
              </span>
              <span className="font-semibold text-[#0F2A4A] dark:text-white tabular-nums block mt-0.5">
                {activityPoints}
              </span>
            </div>
          </div>
        </Card>

        {/* 1b. Student QR Pass for Spot Desk & Attendance Check-in */}
        <StudentQrCard cicNo={student?.cicNo} studentName={toTitleCase(student?.name || '')} />

        {/* 2. Engagement & Activity Report */}
        <div className="space-y-2.5">
          <SectionHeader title={tr('Records & achievements', 'പ്രവർത്തന രേഖകൾ')} />
          <Card noPadding divided>
            {onOpenWallet && (
              <ListRow
                icon={Wallet}
                iconTone={pendingFeeAmount > 0 ? 'amber' : 'teal'}
                title={tr('Fees & Pending Balance', 'ഫീസും ബാക്കി തുകയും')}
                subtitle={
                  pendingFeeAmount > 0
                    ? tr(`Pending balance: ₹${pendingFeeAmount.toLocaleString('en-IN')}`, `ബാക്കി തുക: ₹${pendingFeeAmount.toLocaleString('en-IN')}`)
                    : tr('All union fees settled • View receipts', 'എല്ലാ ഫീസും അടച്ചു • രസീതുകൾ കാണുക')
                }
                statusBadge={
                  pendingFeeAmount > 0
                    ? <Tag variant="warning">₹{pendingFeeAmount.toLocaleString('en-IN')} Pending</Tag>
                    : <Tag variant="success">Settled</Tag>
                }
                onClick={onOpenWallet}
              />
            )}
            <ListRow
              icon={Medal}
              iconTone="teal"
              title={tr('Activity points & requests', 'ആക്റ്റിവിറ്റി പോയിന്റുകൾ')}
              subtitle={tr('Submit external or co-curricular achievements for verification', 'പാഠ്യേതര പ്രവർത്തനങ്ങൾ സമർപ്പിക്കുക')}
              trailingText={`${activityPoints} pts`}
              onClick={onOpenActivity}
            />
            <ListRow
              icon={History}
              iconTone="teal"
              title={tr('Summit Attendance', 'സമ്മിറ്റ് ഹാജർ')}
              subtitle={tr(
                `Total: ${studentAttendanceSummary.summitPresent ?? 0} / 3`,
                `ആകെ: ${studentAttendanceSummary.summitPresent ?? 0} / 3`
              )}
              trailingText={
                studentAttendanceSummary.summitPctDisplay ||
                (studentAttendanceSummary.summitPresent > 0 ? `${studentAttendanceSummary.summitPercentage}%` : '-')
              }
              onClick={() => setAttendanceOpen((prev) => !prev)}
            />
            {attendanceOpen && (
              <div className="px-4 py-3 bg-slate-50/70 dark:bg-white/[0.02] space-y-2">
                <div className="grid grid-cols-4 gap-2 text-[11px]">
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
                            : 'bg-white dark:bg-white/[0.03] border-slate-200 dark:border-white/[0.08] text-slate-500'
                        }`}
                      >
                        <div>{ses.label}</div>
                        <div className="text-[10px] font-bold mt-0.5">{st || '-'}</div>
                      </div>
                    );
                  })}
                  <div className="px-2 py-1.5 rounded-xl border bg-teal-50/70 dark:bg-teal-950/30 border-[#0E7C86]/30 text-center font-bold text-[#0F2A4A] dark:text-white">
                    <div>Total</div>
                    <div className="text-[10px] text-[#0E7C86] dark:text-teal-300 mt-0.5">
                      {studentAttendanceSummary.summitPresent ?? 0}/3 (
                      {studentAttendanceSummary.summitPctDisplay ||
                        (studentAttendanceSummary.summitPresent > 0 ? `${studentAttendanceSummary.summitPercentage}%` : '-')})
                    </div>
                  </div>
                </div>
              </div>
            )}
            <ListRow
              icon={Medal}
              iconTone="teal"
              title={tr('Activity points & requests', 'ആക്റ്റിവിറ്റി പോയിന്റുകൾ')}
              subtitle={tr('Submit external or co-curricular achievements for verification', 'പാഠ്യേതര പ്രവർത്തനങ്ങൾ സമർപ്പിക്കുക')}
              trailingText={`${activityPoints} pts`}
              onClick={onOpenActivity}
            />
            <ListRow
              icon={History}
              iconTone="teal"
              title={tr('Summit History', 'സമ്മിറ്റ് ചരിത്രം')}
              subtitle={tr(
                'View all past & attended summit programs across summits',
                'മുൻ സമ്മിറ്റ് പരിപാടികളും ഫലങ്ങളും കാണുക'
              )}
              trailingText={summitHistoryCount > 0 ? `${summitHistoryCount}` : undefined}
              onClick={onOpenSummitHistory}
            />
            <ListRow
              icon={FileText}
              iconTone="teal"
              title={tr('Monthly participation report', 'പ്രതിമാസ പ്രവർത്തന റിപ്പോർട്ട്')}
              subtitle={tr('Download or print your verified participation records', 'പങ്കാളിത്ത രേഖകൾ പ്രിന്റ് ചെയ്യുക')}
              onClick={onOpenActivityReport}
            />
            {earnedAchievements.length > 0 && (
              <ListRow
                icon={Medal}
                iconTone="amber"
                title={tr('Earned badges', 'ലഭിച്ച ബാഡ്ജുകൾ')}
                subtitle={earnedAchievements.map((b) => b.title).slice(0, 2).join(', ')}
                trailingText={`${earnedAchievements.length}`}
                onClick={() => setAchievementsOpen(true)}
              />
            )}
          </Card>
        </div>

        {/* 4. Role Switcher (Student / Team Leader / Office Bearer) */}
        {canSwitchConsole && (
          <div className="space-y-2.5">
            <SectionHeader title={tr('Switch dashboard role', 'റോൾ മാറ്റുക')} />
            <Card noPadding divided>
              {(currentUser?.availableRoles || [])
                .filter((r) => r !== 'student')
                .map((r) => {
                  const isLeaderRole = r === 'leader';
                  return (
                    <ListRow
                      key={r}
                      icon={ArrowRightLeft}
                      iconTone="teal"
                      title={
                        isLeaderRole
                          ? tr('Team Leader Dashboard', 'ടീം ലീഡർ ഡാഷ്ബോർഡ്')
                          : currentUser.unionOfficial?.designation || tr('Office Bearer Console', 'ഭാരവാഹി കൺസോൾ')
                      }
                      subtitle={
                        isLeaderRole
                          ? tr('Manage team schedule, attendance, nominations & marks', 'ടീം ഷെഡ്യൂളും ഹാജരും നിയന്ത്രിക്കുക')
                          : tr('Switch out of student mode to manage union duties', 'യൂണിയൻ ചുമതലകൾ നിർവഹിക്കാൻ മാറുക')
                      }
                      onClick={() => switchRole && switchRole(r)}
                    />
                  );
                })}
            </Card>
          </div>
        )}

        {/* 5. Preferences (Matching Settings Design System) */}
        <div className="space-y-2.5">
          <SectionHeader title={tr('Preferences', 'ക്രമീകരണങ്ങൾ')} />
          <Card noPadding divided>
            <ListRow
              icon={Globe}
              iconTone="teal"
              title={tr('Language', 'ഭാഷ')}
              subtitle={lang === 'ml' ? 'മലയാളം' : 'English'}
              showChevron={false}
              action={
                <button
                  type="button"
                  onClick={toggleLanguage}
                  className="px-3 py-1.5 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.06] text-xs font-medium text-[#0F2A4A] dark:text-slate-200 cursor-pointer"
                >
                  {lang === 'ml' ? 'English' : 'മലയാളം'}
                </button>
              }
            />

            <ListRow
              icon={localDark ? Sun : Moon}
              iconTone="amber"
              title={tr('Appearance', 'തീം')}
              subtitle={localDark ? tr('Dark mode is active', 'ഡാർക്ക് മോഡ്') : tr('Light mode is active', 'ലൈറ്റ് മോഡ്')}
              showChevron={false}
              action={
                <button
                  type="button"
                  onClick={handleToggleDark}
                  className="px-3 py-1.5 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.06] text-xs font-medium text-[#0F2A4A] dark:text-slate-200 cursor-pointer"
                >
                  {localDark ? tr('Switch to light', 'ലൈറ്റ് ആക്കുക') : tr('Switch to dark', 'ഡാർക്ക് ആക്കുക')}
                </button>
              }
            />

            <ListRow
              icon={BellRing}
              iconTone="teal"
              title={tr('Push notifications', 'പുഷ് നോട്ടിഫിക്കേഷനുകൾ')}
              subtitle={
                pushMessage ||
                (pushPerm === 'granted'
                  ? tr('Instant alerts enabled on this device', 'ഈ ഉപകരണത്തിൽ അലർട്ടുകൾ ഓണാണ്')
                  : pushPerm === 'denied'
                    ? tr('Blocked in browser settings', 'ബ്രൗസർ സെറ്റിംഗ്സിൽ അനുവദിക്കുക')
                    : pushPerm === 'unsupported'
                      ? tr('Not supported on this browser', 'ഈ ബ്രൗസറിൽ പിന്തുണയില്ല')
                      : tr('Get instant updates for events and notices', 'പ്രധാന അറിയിപ്പുകൾ ഉടൻ ലഭിക്കാൻ'))
              }
              showChevron={false}
              action={
                pushPerm === 'granted' ? (
                  <span className="px-3 py-1.5 rounded-[8px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                    {tr('Enabled', 'ഓൺ')}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={pushBusy || pushPerm === 'unsupported'}
                    onClick={handleEnablePush}
                    className="px-3 py-1.5 rounded-[8px] bg-[#0E7C86] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                  >
                    {pushBusy ? tr('Enabling...', 'കാത്തിരിക്കുക...') : tr('Enable notifications', 'അനുവദിക്കുക')}
                  </button>
                )
              }
            />

            <ListRow
              icon={SlidersHorizontal}
              iconTone="teal"
              title={tr('Reduce animations', 'ആനിമേഷനുകൾ കുറയ്ക്കുക')}
              subtitle={tr('Disables motion transforms and transitions app-wide', 'ചലനങ്ങൾ കുറയ്ക്കുന്നു')}
              showChevron={false}
              action={
                <button
                  type="button"
                  onClick={toggleReduceMotion}
                  className={`px-3 py-1.5 rounded-[8px] text-xs font-medium cursor-pointer ${
                    reduceMotion
                      ? 'bg-[#FEF3E2] text-[#D97706] dark:bg-amber-500/15 dark:text-amber-300'
                      : 'bg-slate-100 text-[#0F2A4A] dark:bg-white/[0.06] dark:text-slate-200'
                  }`}
                >
                  {reduceMotion ? tr('On', 'ഓൺ') : tr('Off', 'ഓഫ്')}
                </button>
              }
            />

            <ListRow
              icon={BookOpen}
              iconTone="teal"
              title={tr('Student Dashboard Manual', 'സ്റ്റുഡന്റ് ഡാഷ്ബോർഡ് മാനുവൽ')}
              subtitle={tr('Complete guide to Home, Sub committees, Programs, Prizes, Fees & Reports', 'എല്ലാ ഫീച്ചറുകളും ഉപയോഗിക്കേണ്ട വിധം')}
              onClick={() => setManualOpen(true)}
            />

            <ListRow
              icon={LogOut}
              iconTone="red"
              title={tr('Sign out', 'ലോഗൗട്ട്')}
              subtitle={tr('End current student session', 'സെഷൻ അവസാനിപ്പിക്കുക')}
              showChevron={false}
              action={
                <button
                  type="button"
                  onClick={() => setConfirmLogoutOpen(true)}
                  className="px-3 py-1.5 rounded-[8px] bg-[#FDECEC] text-[#DC2626] dark:bg-rose-500/15 dark:text-rose-300 text-xs font-medium cursor-pointer"
                >
                  {tr('Sign out', 'പുറത്തിറങ്ങുക')}
                </button>
              }
            />
          </Card>
        </div>
      </div>

      {/* Earned Badges Sheet */}
      <Sheet
        isOpen={achievementsOpen}
        onClose={() => setAchievementsOpen(false)}
        title={tr('Earned badges', 'ലഭിച്ച ബാഡ്ജുകൾ')}
        subtitle={`${earnedAchievements.length} unlocked`}
      >
        <Card noPadding divided>
          {earnedAchievements.map((badge, idx) => (
            <ListRow
              key={badge.id || idx}
              icon={Medal}
              iconTone="amber"
              title={badge.title}
              subtitle={badge.description}
              statusBadge={<Tag variant="success">Unlocked</Tag>}
              showChevron={false}
              index={idx}
            />
          ))}
        </Card>
      </Sheet>

      {/* Student Dashboard Manual Sheet */}
      <Sheet
        isOpen={manualOpen}
        onClose={() => setManualOpen(false)}
        title={tr('Student Dashboard Manual', 'സ്റ്റുഡന്റ് ഡാഷ്ബോർഡ് മാനുവൽ')}
        subtitle={tr('Complete guide to every feature in your student portal', 'സ്റ്റുഡന്റ് പോർട്ടലിലെ എല്ലാ വിവരങ്ങളും')}
        footer={
          <button
            type="button"
            onClick={() => {
              printHtmlDocument({
                title: 'MUSF_Student_Dashboard_Manual',
                orientation: 'portrait',
                contentHtml: `
                  <div style="font-family: system-ui, -apple-system, sans-serif; color: #0f172a; padding: 18px 22px; line-height: 1.5; font-size: 10pt;">
                    <div style="border-bottom: 2px solid #0E7C86; padding-bottom: 10px; margin-bottom: 14px;">
                      <div style="font-size: 14pt; font-weight: 800; color: #0F2A4A;">MUSF Union App — Student Dashboard Manual</div>
                      <div style="font-size: 9pt; color: #475569;">Complete Student Guide • Home, Sub committees, Programs, Summit, Prizes, Fees & Reports</div>
                    </div>
                    <h3 style="color:#0E7C86; margin:10px 0 4px;">1. Bottom Navigation (5 Tabs)</h3>
                    <p style="margin:0 0 8px;"><strong>Home:</strong> Greeting, next program, posters, live summit attendance, upcoming events, and union leaders.<br/>
                    <strong>Sub committees:</strong> Browse all sub committees and contact Union Leaders (Call / WhatsApp).<br/>
                    <strong>Programs:</strong> Register for Sub committee programs, view My Programs, and track Fine Arts Summit & House Standings.<br/>
                    <strong>Prizes:</strong> View won prizes/points and download PDF or PNG certificates.<br/>
                    <strong>Me:</strong> Identity card, Student QR Pass, Fees & Receipts, Attendance Log, Summit History, Printable Report, Language/Theme, and Sign Out.</p>
                    <h3 style="color:#0E7C86; margin:10px 0 4px;">2. Home Tab Details</h3>
                    <p style="margin:0 0 8px;">• <strong>Top-right Wallet & Bell:</strong> Check pending union fees (amber dot) and notifications (unread badge).<br/>
                    • <strong>Next Up Card:</strong> One-tap registration for the next upcoming campus event.<br/>
                    • <strong>Summit Attendance & My Events:</strong> Live progress (0/0 Not Marked, 1st Attendance Taken, or 3/3 Attended) and active summit events.</p>
                    <h3 style="color:#0E7C86; margin:10px 0 4px;">3. Programs & Fine Arts Summit</h3>
                    <p style="margin:0 0 8px;">• <strong>Upcoming:</strong> Search by name/venue or filter by sub committee to register/cancel.<br/>
                    • <strong>My Programs:</strong> Active sub committee registrations and upcoming summit competitions (past/attended ones auto-move to Summit History).<br/>
                    • <strong>Summit:</strong> View House Standings comparison graphs (Points, Performance %, Attendance %) across Team A, B, and C.</p>
                    <h3 style="color:#0E7C86; margin:10px 0 4px;">4. Prizes & Certificates</h3>
                    <p style="margin:0 0 8px;">• View 1st/2nd/3rd prize totals and house points earned.<br/>
                    • Download official Merit and Participation certificates as <strong>PDF</strong> or <strong>PNG</strong>.</p>
                    <h3 style="color:#0E7C86; margin:10px 0 4px;">5. Me, Fees, Attendance & Reports</h3>
                    <p style="margin:0 0 8px;">• <strong>Student QR Pass:</strong> Show at spot desks or attendance check-in.<br/>
                    • <strong>Fees & Pending Balance:</strong> Track your ₹1,000 Annual Subscription and download Payment Receipt PDFs or Full Statement PDF.<br/>
                    • <strong>Summit History & Participation Report:</strong> Print your 2-section A4 report (Section 1: Summit Attendance & Results, Section 2: Regular/Sub committee Programs).<br/>
                    • <strong>Preferences:</strong> Switch between English & മലയാളം, Light & Dark mode, Reduce Animations, or switch roles if you are also a Team Leader / Office Bearer.</p>
                  </div>
                `
              });
            }}
            className="w-full py-2.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>{tr('Print / Save Manual PDF', 'മാനുവൽ പ്രിന്റ് / PDF')}</span>
          </button>
        }
      >
        <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <div className="p-3 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-800/50 space-y-1">
            <p className="font-bold text-[#0F2A4A] dark:text-teal-200">1. Bottom Navigation Bar (5 Tabs)</p>
            <p><strong>Home:</strong> Overview, Next Up registration, Posters, Live Summit Attendance, and Union Leaders.</p>
            <p><strong>Sub committees:</strong> Explore sub committees and view Leaders with Call/WhatsApp.</p>
            <p><strong>Programs:</strong> Search & register for Sub committee events, manage <em>My Programs</em>, and view <em>Summit</em> House Standings.</p>
            <p><strong>Prizes:</strong> Track total points, 1st/2nd/3rd wins, and download PDF/PNG certificates.</p>
            <p><strong>Me:</strong> Academic ID, QR Pass, Fees & Receipts, Attendance Log, Summit History, Printable Report, and Settings.</p>
          </div>

          <div className="p-3 rounded-xl bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] space-y-1">
            <p className="font-bold text-[#0F2A4A] dark:text-white">2. Home Screen & Notifications</p>
            <p><strong>Top-Right Icons:</strong> Tap the <strong>Wallet</strong> icon for Fees & Receipts (amber dot = pending balance) or the <strong>Bell</strong> icon for targeted alerts and announcements.</p>
            <p><strong>Summit Attendance:</strong> Shows <em>Not Marked (0/0)</em>, <em>1st Attendance Taken</em>, or <em>3/3 Attended</em> in real time as officials mark attendance.</p>
          </div>

          <div className="p-3 rounded-xl bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] space-y-1">
            <p className="font-bold text-[#0F2A4A] dark:text-white">3. Programs, Summit & History</p>
            <p><strong>Upcoming:</strong> Filter by sub committee or search by venue/title to register in one tap.</p>
            <p><strong>Summit:</strong> View live House Standings comparison graphs (House Points, Performance %, and Team Attendance %) across Team A, B, and C.</p>
            <p><strong>Auto History:</strong> Once a summit program is attended or its scheduled time passes, it moves cleanly to <strong>Summit History</strong>.</p>
          </div>

          <div className="p-3 rounded-xl bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] space-y-1">
            <p className="font-bold text-[#0F2A4A] dark:text-white">4. Fees, QR Pass & Printable Reports</p>
            <p><strong>Student QR Pass:</strong> Present your QR code in <strong>Me</strong> for fast spot registration & attendance.</p>
            <p><strong>Fees & Receipts:</strong> Download individual Receipt PDFs or your complete Statement PDF.</p>
            <p><strong>Monthly Participation Report:</strong> Print your A4 report with <strong>Section 1 (Summit Attendance & Results)</strong> and <strong>Section 2 (Regular / Sub committee Programs)</strong>.</p>
          </div>

          <div className="p-3 rounded-xl bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] space-y-1">
            <p className="font-bold text-[#0F2A4A] dark:text-white">5. Role Switcher & Preferences</p>
            <p>If you are also a <strong>Team Leader</strong> or <strong>Office Bearer</strong>, use <strong>Switch dashboard role</strong> at the top or in <strong>Me</strong>. You can also toggle <strong>English / മലയാളം</strong>, <strong>Light / Dark mode</strong>, and <strong>Reduce animations</strong>.</p>
          </div>
        </div>
      </Sheet>

      <ConfirmDialog
        isOpen={confirmLogoutOpen}
        onClose={() => setConfirmLogoutOpen(false)}
        onConfirm={() => logout && logout()}
        title={tr('Sign out', 'ലോഗൗട്ട്')}
        message={tr('Are you sure you want to end this student session?', 'ലോഗൗട്ട് ചെയ്യണോ?')}
        confirmLabel={tr('Sign out', 'ലോഗൗട്ട്')}
        isDestructive
      />
    </div>
  );
};

export default ProfileScreen;
