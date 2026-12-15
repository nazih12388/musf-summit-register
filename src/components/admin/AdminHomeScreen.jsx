import React, { useState, useMemo } from 'react';
import {
  Trophy,
  Users,
  FolderPlus,
  UserPlus,
  Calendar,
  Wallet,
  Clock,
  Shield,
  Folder
} from 'lucide-react';
import {
  Hero,
  OverlapCard,
  Card,
  ListRow,
  Tag,
  IconTile,
  SectionHeader,
  EmptyState
} from '@/components/ui';
import { getTimeGreeting, toTitleCase } from '@/utils/format';
import { useLanguage } from '../../context/LanguageContext';

export const AdminHomeScreen = ({
  currentUser,
  students = [],
  wings = [],
  wingPrograms = [],
  wingJoinRequests = [],
  dues = [],
  payments = [],
  auditLogs = [],
  academicYear = '2026–2027',
  unreadCount = 0,
  onOpenNotifications,
  onNavigateTab,
  onQuickAdd
}) => {
  const { lang, tr } = useLanguage();
  const [todayStr] = useState(() => new Date().toISOString().split('T')[0]);
  const monthPrefix = todayStr.slice(0, 7);

  const greetingText = useMemo(() => {
    const en = getTimeGreeting();
    if (lang !== 'ml') return en;
    if (en.includes('morning')) return 'സുപ്രഭാതം,';
    if (en.includes('afternoon')) return 'ശുഭ മധ്യാഹ്നം,';
    return 'ശുഭ സായാഹ്നം,';
  }, [lang]);

  // Attention calculations
  const programsWithoutResults = useMemo(
    () =>
      (wingPrograms || []).filter(
        (p) =>
          p.type === 'competition' &&
          !p.resultsPublished &&
          !p.winners?.firstPlace &&
          !p.winners?.firstPlaces?.length
      ).length,
    [wingPrograms]
  );

  const pendingJoinCount = useMemo(
    () => (wingJoinRequests || []).filter((r) => r.status === 'pending').length,
    [wingJoinRequests]
  );

  const emptyWingsCount = useMemo(
    () => (wings || []).filter((w) => !Array.isArray(w.memberIds) || w.memberIds.length === 0).length,
    [wings]
  );

  const pendingDuesCount = useMemo(
    () => (dues || []).filter((d) => d.status === 'pending').length,
    [dues]
  );

  const attentionItems = useMemo(() => {
    const list = [];
    if (programsWithoutResults > 0) {
      list.push({
        id: 'results',
        icon: Trophy,
        tone: 'amber',
        title: tr('Programs without results', 'ഫലങ്ങൾ നൽകാനുള്ള മത്സരങ്ങൾ'),
        count: programsWithoutResults,
        onClick: () => onNavigateTab('programs')
      });
    }
    if (pendingJoinCount > 0) {
      list.push({
        id: 'requests',
        icon: Users,
        tone: 'teal',
        title: tr('Sub committee join requests', 'സബ് കമ്മിറ്റി അംഗത്വ അപേക്ഷകൾ'),
        count: pendingJoinCount,
        onClick: () => onNavigateTab('wings')
      });
    }
    if (emptyWingsCount > 0) {
      list.push({
        id: 'empty_wings',
        icon: Folder,
        tone: 'grey',
        title: tr('Sub committees with no members', 'അംഗങ്ങളില്ലാത്ത സബ് കമ്മിറ്റികൾ'),
        count: emptyWingsCount,
        onClick: () => onNavigateTab('wings')
      });
    }
    if (pendingDuesCount > 0) {
      list.push({
        id: 'dues',
        icon: Wallet,
        tone: 'amber',
        title: tr('Pending dues', 'ബാക്കി തുകകൾ'),
        count: pendingDuesCount,
        onClick: () => onNavigateTab('more', { sub: 'finance' })
      });
    }
    return list;
  }, [programsWithoutResults, pendingJoinCount, emptyWingsCount, pendingDuesCount, tr, onNavigateTab]);

  // Overview 2x2 metrics
  const programsThisMonth = useMemo(
    () =>
      (wingPrograms || []).filter(
        (p) => p.type !== 'meeting' && String(p.date || p.createdAt || '').startsWith(monthPrefix)
      ).length,
    [wingPrograms, monthPrefix]
  );

  const collectedThisMonth = useMemo(
    () =>
      (payments || [])
        .filter((p) => p.status !== 'void' && String(p.date || p.createdAt || '').startsWith(monthPrefix))
        .reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
    [payments, monthPrefix]
  );

  return (
    <div className="space-y-6 pb-8 select-none">
      {/* 1. TEAL HERO + OVERLAPPING "NEEDS YOUR ATTENTION" */}
      <div>
        <Hero
          variant="home"
          appTitle="MUSF Union"
          greeting={greetingText}
          name={currentUser?.name || 'Administrator'}
          subtitleLine={`Central Administrator • ${academicYear}`}
          unreadCount={unreadCount}
          onOpenNotifications={onOpenNotifications}
        />

        <OverlapCard noPadding={attentionItems.length > 0}>
          {attentionItems.length === 0 ? (
            <div className="flex items-center gap-3">
              <IconTile icon={Shield} tone="teal" />
              <div>
                <h3 className="text-[15px] font-medium text-[#0F2A4A] dark:text-slate-100">
                  {tr('Needs your attention', 'ശ്രദ്ധിക്കേണ്ടവ')}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {tr('Everything is up to date across sub committees and finances', 'എല്ലാം കൃത്യമാണ്')}
                </p>
              </div>
            </div>
          ) : (
            <div>
              <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-white/[0.08] flex items-center justify-between">
                <span className="text-[15px] font-medium text-[#0F2A4A] dark:text-slate-100">
                  {tr('Needs your attention', 'ശ്രദ്ധിക്കേണ്ടവ')}
                </span>
                <Tag variant="warning">{attentionItems.length} items</Tag>
              </div>
              <div className="divide-y divide-[#E2E8F0] dark:divide-white/[0.08]">
                {attentionItems.map((item) => (
                  <ListRow
                    key={item.id}
                    icon={item.icon}
                    iconTone={item.tone}
                    title={item.title}
                    trailingText={String(item.count)}
                    onClick={item.onClick}
                  />
                ))}
              </div>
            </div>
          )}
        </OverlapCard>
      </div>

      <div className="px-4 sm:px-6 space-y-6">
        {/* 2. QUICK ADD */}
        <div className="space-y-2.5">
          <SectionHeader title={tr('Quick add', 'വേഗത്തിൽ ചേർക്കുക')} />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { id: 'student', label: tr('Student', 'വിദ്യാർത്ഥി'), icon: UserPlus, tone: 'teal' },
              { id: 'wing', label: tr('Sub committee', 'സബ് കമ്മിറ്റി'), icon: FolderPlus, tone: 'amber' },
              { id: 'appoint', label: tr('Appoint', 'നിയമിക്കുക'), icon: Shield, tone: 'navy' },
              { id: 'program', label: tr('Program', 'പരിപാടി'), icon: Calendar, tone: 'teal' }
            ].map((act) => (
              <Card
                key={act.id}
                onClick={() => onQuickAdd?.(act.id)}
                className="flex items-center gap-3 min-h-[56px]"
              >
                <IconTile icon={act.icon} tone={act.tone} size="sm" />
                <span className="text-[14px] font-medium text-[#0F2A4A] dark:text-slate-100 truncate">
                  {act.label}
                </span>
              </Card>
            ))}
          </div>
        </div>

        {/* 3. OVERVIEW 2x2 GRID */}
        <div className="space-y-2.5">
          <SectionHeader title={tr('Overview', 'വിവരങ്ങൾ')} />
          <div className="grid grid-cols-2 gap-3">
            <Card onClick={() => onNavigateTab('people')}>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">
                {tr('Students', 'വിദ്യാർത്ഥികൾ')}
              </span>
              <span className="text-2xl font-medium text-[#0F2A4A] dark:text-slate-100 tabular-nums mt-1 block">
                {students.length}
              </span>
            </Card>

            <Card onClick={() => onNavigateTab('wings')}>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">
                {tr('Sub committees', 'സബ് കമ്മിറ്റികൾ')}
              </span>
              <span className="text-2xl font-medium text-[#0F2A4A] dark:text-slate-100 tabular-nums mt-1 block">
                {wings.length}
              </span>
            </Card>

            <Card onClick={() => onNavigateTab('programs')}>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">
                {tr('Programs this month', 'ഈ മാസത്തെ പരിപാടികൾ')}
              </span>
              <span className="text-2xl font-medium text-[#0F2A4A] dark:text-slate-100 tabular-nums mt-1 block">
                {programsThisMonth}
              </span>
            </Card>

            <Card onClick={() => onNavigateTab('more', { sub: 'account' })}>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">
                {tr('Collected this month (Account)', 'ഈ മാസത്തെ വരവ് (അക്കൗണ്ട്)')}
              </span>
              <span className="text-2xl font-medium text-[#0E7C86] dark:text-teal-300 tabular-nums mt-1 block">
                ₹{collectedThisMonth.toLocaleString('en-IN')}
              </span>
            </Card>
          </div>
        </div>

        {/* 4. RECENT ACTIVITY FROM AUDIT LOG */}
        <div className="space-y-2.5">
          <SectionHeader
            title={tr('Recent activity', 'സമീപകാല പ്രവർത്തനങ്ങൾ')}
            actionLabel={tr('View all', 'എല്ലാം കാണുക')}
            onAction={() => onNavigateTab('more', { sub: 'audit' })}
          />
          {auditLogs.length === 0 ? (
            <EmptyState
              icon={Clock}
              title={tr('No recent audit activity yet', 'പ്രവർത്തന രേഖകൾ ഒന്നും ഇല്ല')}
            />
          ) : (
            <Card noPadding divided>
              {auditLogs.slice(0, 6).map((log, idx) => (
                <ListRow
                  key={log.id || idx}
                  icon={Clock}
                  iconTone="grey"
                  title={log.details || log.action}
                  subtitle={`${toTitleCase(log.actor || 'System')} • ${log.action}`}
                  trailingText={
                    log.timestamp
                      ? new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : ''
                  }
                  showChevron={false}
                  index={idx}
                />
              ))}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminHomeScreen;
