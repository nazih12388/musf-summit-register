import React, { useState, useMemo } from 'react';
import {
  Globe,
  Moon,
  Sun,
  SlidersHorizontal,
  LogOut,
  Receipt,
  Eye,
  FileText,
  Medal,
  ArrowRightLeft,
  Check
} from 'lucide-react';
import {
  Hero,
  Card,
  ListRow,
  Tag,
  SectionHeader,
  Sheet,
  EmptyState,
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
  myReceipts = [],
  totalPaid = 0,
  balanceDue = 1000,
  isDark,
  setIsDark,
  onViewReceipt,
  onOpenActivityReport,
  onBack
}) => {
  const { tr, lang, toggleLanguage } = useLanguage();
  const { currentUser, logout, switchRole } = useAuth();
  const { reduceMotion, toggleReduceMotion } = useReducedMotionPreference();
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);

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

        {/* 2. Union Subscription & Verified Receipts (Canonical Home) */}
        <div className="space-y-2.5">
          <SectionHeader
            title={tr('Union subscription', 'യൂണിയൻ വരിസംഖ്യ')}
            subtitle={tr('Annual ₹1,000 subscription & verified receipts', 'വാർഷിക വരിസംഖ്യയും രസീതുകളും')}
            count={myReceipts.length}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Card className="flex items-center justify-between gap-3">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block">
                  {tr('Total paid', 'അടച്ച തുക')}
                </span>
                <span className="text-xl font-semibold text-[#16A34A] dark:text-emerald-300 tabular-nums mt-0.5 block">
                  ₹{Number(totalPaid).toLocaleString('en-IN')}
                </span>
              </div>
              <Tag variant="success" icon={Check}>
                {myReceipts.length} {tr('receipts', 'രസീത്')}
              </Tag>
            </Card>

            <Card className="flex items-center justify-between gap-3">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block">
                  {tr('Remaining due', 'ബാക്കി തുക')}
                </span>
                <span className="text-xl font-semibold text-[#0F2A4A] dark:text-slate-100 tabular-nums mt-0.5 block">
                  ₹{Number(balanceDue).toLocaleString('en-IN')}
                </span>
              </div>
              <Tag variant={balanceDue === 0 ? 'success' : 'warning'}>
                {balanceDue === 0 ? tr('Cleared', 'പൂർത്തിയായി') : tr('Pending', 'ബാക്കി')}
              </Tag>
            </Card>
          </div>

          {myReceipts.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title={tr('No verified receipts unlocked yet', 'ഇതുവരെ രസീതുകൾ ലഭ്യമായിട്ടില്ല')}
            />
          ) : (
            <Card noPadding divided>
              {myReceipts.map((rec, idx) => (
                <ListRow
                  key={rec.id || idx}
                  icon={Receipt}
                  iconTone="teal"
                  title={
                    Array.isArray(rec.months)
                      ? rec.months.join(', ')
                      : rec.month || 'Subscription Receipt'
                  }
                  subtitle={`#${rec.receiptNo || rec.id} • ${rec.date || ''} • ${rec.paymentMethod || 'Cash'}`}
                  trailingText={`₹${Number(rec.amount).toLocaleString('en-IN')}`}
                  showChevron={false}
                  action={
                    <button
                      type="button"
                      onClick={() => onViewReceipt && onViewReceipt(rec)}
                      className="px-2.5 py-1.5 rounded-[8px] bg-[#E6F4F5] dark:bg-[#0E7C86]/20 text-[#0E7C86] dark:text-teal-300 text-xs font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{tr('Voucher', 'രസീത്')}</span>
                    </button>
                  }
                  index={idx}
                />
              ))}
            </Card>
          )}
        </div>

        {/* 3. Engagement & Activity Report */}
        <div className="space-y-2.5">
          <SectionHeader title={tr('Records & achievements', 'പ്രവർത്തന രേഖകൾ')} />
          <Card noPadding divided>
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

        {/* 4. Role Switcher (if student also holds an official position) */}
        {canSwitchConsole && (
          <div className="space-y-2.5">
            <SectionHeader title={tr('Official role console', 'ഭാരവാഹി കൺസോൾ')} />
            <Card noPadding divided>
              <ListRow
                icon={ArrowRightLeft}
                iconTone="teal"
                title={currentUser.unionOfficial?.designation || tr('Switch to official console', 'ഭാരവാഹി പേജിലേക്ക് മാറുക')}
                subtitle={tr('Switch out of student mode to manage union duties', 'യൂണിയൻ ചുമതലകൾ നിർവഹിക്കാൻ മാറുക')}
                onClick={() => switchRole && switchRole(currentUser.unionRole || 'convener')}
              />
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
