import React, { useState, useMemo } from 'react';
import {
  Globe,
  Moon,
  Sun,
  SlidersHorizontal,
  LogOut,
  FileText,
  Medal,
  ArrowRightLeft,
  Wallet,
  History
} from 'lucide-react';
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
import { useLanguage } from '../../../context/LanguageContext';
import { useAuth } from '../../../context/AuthContext';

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
  onOpenSummitHistory,
  onOpenWallet,
  pendingFeeAmount = 0,
  onBack
}) => {
  const { tr, lang, toggleLanguage } = useLanguage();
  const { currentUser, logout, switchRole } = useAuth();
  const { reduceMotion, toggleReduceMotion } = useReducedMotionPreference();
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [attendanceOpen, setAttendanceOpen] = useState(false);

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
            {student?.photoUrl ? (
              <img
                src={student.photoUrl}
                alt={student.name}
                className="w-14 h-14 rounded-full object-cover border border-[#E2E8F0] dark:border-white/[0.1] shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-[#0E7C86] text-white font-medium text-lg flex items-center justify-center shrink-0">
                {(student?.name || 'S').charAt(0).toUpperCase()}
              </div>
            )}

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
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-[#E2E8F0] dark:border-white/[0.08] text-[13px]">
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
              icon={History}
              iconTone="teal"
              title={tr('Attendance Summary & Log', 'ഹാജർ നിലയും ചരിത്രവും')}
              subtitle={
                studentAttendanceSummary.total > 0
                  ? `${studentAttendanceSummary.present} of ${studentAttendanceSummary.total} sessions attended (${studentAttendanceSummary.percentage}%)`
                  : tr('No attendance sessions recorded yet', 'ഹാജർ രേഖപ്പെടുത്തിയിട്ടില്ല')
              }
              trailingText={studentAttendanceSummary.total > 0 ? `${studentAttendanceSummary.percentage}%` : undefined}
              onClick={() => setAttendanceOpen((prev) => !prev)}
            />
            {attendanceOpen && studentAttendanceSummary.logs.length > 0 && (
              <div className="px-4 py-3 bg-slate-50/70 dark:bg-white/[0.02] space-y-2 max-h-60 overflow-y-auto">
                {studentAttendanceSummary.logs.map((log, i) => (
                  <div key={log.id || i} className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0F2A4A] dark:text-white truncate">{log.title}</p>
                      <p className="text-[11px] text-slate-500">{log.date || 'Scheduled'}</p>
                    </div>
                    <Tag variant={log.status === 'Present' ? 'success' : log.status === 'Absent' ? 'danger' : 'warning'}>
                      {log.status}
                    </Tag>
                  </div>
                ))}
              </div>
            )}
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
