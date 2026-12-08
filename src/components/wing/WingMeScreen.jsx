import React, { useState } from 'react';
import {
  Globe,
  Moon,
  Sun,
  SlidersHorizontal,
  LogOut,
  ArrowRightLeft,
  Wallet,
  BookOpen,
  FileText,
  Trophy,
  Image as ImageIcon
} from 'lucide-react';
import { Hero, Card, ListRow, Tag, SectionHeader } from '@/components/ui';
import { toTitleCase } from '@/utils/format';
import { useReducedMotionPreference } from '@/utils/motion';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { useLanguage } from '../../context/LanguageContext';

export const WingMeScreen = ({
  currentUser,
  roleLabel,
  activeWingLabel,
  isDark,
  setIsDark,
  showFinanceEntry = false,
  showLedgerEntry = false,
  canAccessSummit = false,
  onOpenFinance,
  onOpenOfficialReport,
  onOpenBannerManager,
  onOpenMinutes,
  onOpenSummit,
  onSwitchRole,
  onLogout
}) => {
  const { tr, lang, toggleLanguage } = useLanguage();
  const { reduceMotion, toggleReduceMotion } = useReducedMotionPreference();
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);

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

  const canSwitchToStudent =
    Array.isArray(currentUser?.availableRoles) && currentUser.availableRoles.includes('student');

  return (
    <div className="space-y-6 pb-8 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={tr('Me & Settings', 'ഞാനും ക്രമീകരണങ്ങളും')}
        subtitle={`${toTitleCase(currentUser?.name || 'Official')} • ${roleLabel}`}
      />

      <div className="px-4 sm:px-6 space-y-6">
        {/* Identity */}
        <Card className="flex items-center gap-3.5">
          {currentUser?.photoUrl ? (
            <img
              src={currentUser.photoUrl}
              alt={currentUser.name}
              className="w-14 h-14 rounded-full object-cover border border-[#E2E8F0] dark:border-white/[0.1] shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-[#0E7C86] text-white font-medium text-lg flex items-center justify-center shrink-0">
              {(currentUser?.name || 'O').charAt(0).toUpperCase()}
            </div>
          )}

          <div className="min-w-0 space-y-1">
            <h2 className="text-base font-medium text-[#0F2A4A] dark:text-slate-100 truncate">
              {toTitleCase(currentUser?.name || 'Official')}
            </h2>
            <p className="text-[13px] text-slate-500 dark:text-slate-400 truncate">
              {roleLabel} • {activeWingLabel}
            </p>
            {currentUser?.cicNo && <Tag variant="grey">CIC {currentUser.cicNo}</Tag>}
          </div>
        </Card>

        {/* Finance / Treasurer Ledger Entry when permitted */}
        {(showFinanceEntry || showLedgerEntry) && onOpenFinance && (
          <div className="space-y-2.5">
            <SectionHeader title={tr('Finance & treasury accounts', 'ധനകാര്യ അക്കൗണ്ടുകൾ')} />
            <Card noPadding divided>
              <ListRow
                icon={BookOpen}
                iconTone="amber"
                title={tr('Union Account Statement & Ledger', 'യൂണിയൻ അക്കൗണ്ട് ബുക്ക് & സ്റ്റേറ്റ്‌മെന്റ്')}
                subtitle={tr('Opening balance, student fee incomes, receipts, balance pending & statements', 'വരവ്, ചെലവ്, ബാക്കി തുക, ഔദ്യോഗിക സ്റ്റേറ്റ്‌മെന്റ്')}
                onClick={() => onOpenFinance('ledger')}
              />
              <ListRow
                icon={Wallet}
                iconTone="teal"
                title={tr('Union payments & receipts desk', 'പേയ്മെന്റുകളും രസീതുകളും')}
                subtitle={tr('Collect fees, issue receipts & export reports', 'ഫീസ് ശേഖരണവും റിപ്പോർട്ടുകളും')}
                onClick={() => onOpenFinance('payments')}
              />
            </Card>
          </div>
        )}

        {/* Fine Arts Summit Festival Entry */}
        {canAccessSummit && onOpenSummit && (
          <div className="space-y-2.5">
            <SectionHeader title={tr('Fine Arts Summit Festival', 'ഫൈൻ ആർട്സ് സമ്മിറ്റ് കലോത്സവം')} />
            <Card noPadding divided>
              <ListRow
                icon={Trophy}
                iconTone="teal"
                title={tr('Fine Arts Summit Operations', 'ഫൈൻ ആർട്സ് സമ്മിറ്റ് കൺസോൾ')}
                subtitle={tr(
                  'Manage 101 events, house teams, judging, marks & certificates',
                  '101 ഇനങ്ങൾ, ഹൗസ് ടീമുകൾ, വിധിനിർണ്ണയം, സർട്ടിഫിക്കറ്റുകൾ'
                )}
                statusBadge={<Tag variant="teal">Summit</Tag>}
                onClick={onOpenSummit}
              />
            </Card>
          </div>
        )}

        {/* Wing Meeting Minutes Entry */}
        {onOpenMinutes && (
          <div className="space-y-2.5">
            <SectionHeader title={tr('Meeting minutes & records', 'മീറ്റിംഗ് മിനിറ്റ്സുകൾ & രേഖകൾ')} />
            <Card noPadding divided>
              <ListRow
                icon={FileText}
                iconTone="blue"
                title={tr('Wing Meeting Minutes & Resolutions', 'വിംഗ് മീറ്റിംഗ് മിനിറ്റ്സുകൾ')}
                subtitle={tr('Record meeting discussions, decisions, agendas & resolutions', 'ഔദ്യോഗിക മീറ്റിംഗ് ചർച്ചകളും തീരുമാനങ്ങളും രേഖപ്പെടുത്തുക')}
                onClick={onOpenMinutes}
              />
            </Card>
          </div>
        )}

        {/* Wing Official Reports (Word & Print across ALL wings) */}
        {onOpenOfficialReport && (
          <div className="space-y-2.5">
            <SectionHeader title={tr('Reports & exports', 'റിപ്പോർട്ടുകൾ')} />
            <Card noPadding divided>
              <ListRow
                icon={FileText}
                iconTone="teal"
                title={tr('Wing official report (Word / Print)', 'വിംഗ് റിപ്പോർട്ട് (Word / Print)')}
                subtitle={tr('Multi-month & section filter • Download Word (.doc) or Print', 'മാസവും സെക്ഷനും തിരഞ്ഞെടുക്കാം')}
                onClick={onOpenOfficialReport}
              />
            </Card>
          </div>
        )}

        {/* Wing Posters & Slide Banners */}
        {onOpenBannerManager && (
          <div className="space-y-2.5">
            <SectionHeader title={tr('Posters & media', 'പോസ്റ്ററുകൾ & മീഡിയ')} />
            <Card noPadding divided>
              <ListRow
                icon={ImageIcon}
                iconTone="teal"
                title={tr('Wing posters & slide banners', 'വിംഗ് പോസ്റ്ററുകളും ബാനറുകളും')}
                subtitle={tr('Upload promotional event posters & slide banners', 'പോസ്റ്ററുകൾ ചേർക്കാനും ക്രമീകരിക്കാനും')}
                onClick={onOpenBannerManager}
              />
            </Card>
          </div>
        )}

        {/* Multi-Role Switch */}
        {(currentUser?.availableRoles || []).filter((r) => r !== currentUser?.role).length > 0 && (
          <div className="space-y-2.5">
            <SectionHeader title={tr('Switch account view', 'അക്കൗണ്ട് മാറ്റുക')} />
            <Card noPadding divided>
              {(currentUser?.availableRoles || [])
                .filter((r) => r !== currentUser?.role)
                .map((r) => (
                  <ListRow
                    key={r}
                    icon={ArrowRightLeft}
                    iconTone="teal"
                    title={
                      r === 'leader'
                        ? tr('Switch to Team Leader dashboard', 'ടീം ലീഡർ പേജിലേക്ക് മാറുക')
                        : tr('Switch to Student dashboard', 'വിദ്യാർത്ഥി പേജിലേക്ക് മാറുക')
                    }
                    subtitle={
                      r === 'leader'
                        ? tr('Manage team schedule, attendance & nominations', 'ടീം ഷെഡ്യൂളും ഹാജരും നിയന്ത്രിക്കുക')
                        : tr('View your programs, prizes & personal payments', 'സ്വന്തം പരിപാടികളും രസീതുകളും കാണുക')
                    }
                    onClick={() => onSwitchRole?.(r)}
                  />
                ))}
            </Card>
          </div>
        )}

        {/* Preferences */}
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
                  {localDark ? tr('Switch to light', 'ലൈറ്റ്') : tr('Switch to dark', 'ഡാർക്ക്')}
                </button>
              }
            />

            <ListRow
              icon={SlidersHorizontal}
              iconTone="teal"
              title={tr('Reduce animations', 'ആനിമേഷനുകൾ കുറയ്ക്കുക')}
              subtitle={tr('Disables motion transforms app-wide', 'ചലനങ്ങൾ കുറയ്ക്കുന്നു')}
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
              subtitle={tr('End current official session', 'ലോഗൗട്ട് ചെയ്യുക')}
              showChevron={false}
              action={
                <button
                  type="button"
                  onClick={() => setConfirmLogoutOpen(true)}
                  className="px-3 py-1.5 rounded-[8px] bg-[#FDECEC] text-[#DC2626] dark:bg-rose-500/15 dark:text-rose-300 text-xs font-medium cursor-pointer"
                >
                  {tr('Sign out', 'ലോഗൗട്ട്')}
                </button>
              }
            />
          </Card>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmLogoutOpen}
        onClose={() => setConfirmLogoutOpen(false)}
        onConfirm={() => onLogout?.()}
        title={tr('Sign out', 'ലോഗൗട്ട്')}
        message={tr('Are you sure you want to end this session?', 'ലോഗൗട്ട് ചെയ്യണോ?')}
        confirmLabel={tr('Sign out', 'ലോഗൗട്ട്')}
        isDestructive
      />
    </div>
  );
};

export default WingMeScreen;
