import React, { useMemo } from 'react';
import { Calendar, Trophy, Users, Plus, FileText, Receipt, Wallet, TrendingUp, TrendingDown, BookOpen, Image as ImageIcon } from 'lucide-react';
import {
  Hero,
  OverlapCard,
  Card,
  ListRow,
  Tag,
  IconTile,
  MedalIcon,
  SectionHeader,
  EmptyState,
  PosterSlider
} from '@/components/ui';
import { getTimeGreeting, toTitleCase, formatWingDisplayName } from '@/utils/format';
import { isFineArtsWing, isFineArtsWingConvener } from '../../utils/wingHelper';
import { useLanguage } from '../../context/LanguageContext';
import { AIWingAssistant } from './AIWingAssistant';

function formatDateBadge(dateStr) {
  const d = dateStr ? new Date(dateStr) : null;
  if (!d || Number.isNaN(d.getTime())) return { day: '—', month: 'Event' };
  return {
    day: String(d.getDate()).padStart(2, '0'),
    month: d.toLocaleDateString('en-GB', { month: 'short' })
  };
}

export const WingHomeScreen = ({
  currentUser,
  roleLabel,
  activeWingLabel,
  isTreasurer = false,
  treasuryStats = null,
  unreadCount = 0,
  membersCount = 0,
  upcomingPrograms = [],
  todayProgram = null,
  resultsDuePrograms = [],
  recentResultsPrograms = [],
  pendingJoinRequests = [],
  wings = [],
  banners = [],
  selectedWingId = 'all',
  wingSwitcher = null,
  canAddProgram = false,
  canAccessSummit = false,
  isExecutive = false,
  canViewPrivateMinutes = false,
  onOpenNotifications,
  onOpenAddProgram,
  onOpenMinutes,
  onOpenSummit,
  onOpenProgramDetail,
  onOpenBannerManager,
  onNavigateTab
}) => {
  const { lang, tr } = useLanguage();

  const greetingText = useMemo(() => {
    const en = getTimeGreeting();
    if (lang !== 'ml') return en;
    if (en.includes('morning')) return 'സുപ്രഭാതം,';
    if (en.includes('afternoon')) return 'ശുഭ മധ്യാഹ്നം,';
    return 'ശുഭ സായാഹ്നം,';
  }, [lang]);

  const subtitleLine = `${roleLabel} - ${formatWingDisplayName(activeWingLabel)}`;
  const wingsMap = useMemo(() => Object.fromEntries((wings || []).map((w) => [w.id, w])), [wings]);

  const wingBanners = useMemo(() => {
    return (banners || []).filter(
      (b) => selectedWingId === 'all' || !b.wingId || b.wingId === 'all' || b.wingId === selectedWingId
    );
  }, [banners, selectedWingId]);

  const needsActionCount = resultsDuePrograms.length + pendingJoinRequests.length;

  return (
    <div className="space-y-6 pb-8 select-none">
      {/* 1. TEAL HERO + OVERLAPPING CARD */}
      <div>
        <Hero
          variant="home"
          appTitle="MUSF Union"
          greeting={greetingText}
          name={currentUser?.name || 'Member'}
          subtitleLine={subtitleLine}
          photoUrl={currentUser?.photoUrl || currentUser?.photo}
          unreadCount={unreadCount}
          onOpenNotifications={onOpenNotifications}
        />

        <OverlapCard>
          {isTreasurer ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <span className="text-xs text-[#0E7C86] dark:text-teal-300 font-medium block mb-2">
                  {tr('Central treasury & account book', 'സെൻട്രൽ ട്രഷറി & അക്കൗണ്ട് ബുക്ക്')}
                </span>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 block">
                      {tr('Reserve Balance', 'നീക്കിയിരിപ്പ്')}
                    </span>
                    <span className="text-lg font-semibold text-[#0E7C86] dark:text-teal-300 tabular-nums">
                      ₹{(treasuryStats?.closingBalance || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 block">
                      {tr('Collections', 'വരവ്')}
                    </span>
                    <span className="text-lg font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                      ₹{(treasuryStats?.totalIncome || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 block">
                      {tr('Pending Dues', 'കുടിശ്ശിക')}
                    </span>
                    <span className="text-lg font-medium text-amber-600 dark:text-amber-400 tabular-nums">
                      ₹{(treasuryStats?.pendingDues || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigateTab('finance', { financeTab: 'ledger' })}
                className="min-h-[44px] px-4 py-2 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer shadow-sm"
              >
                <Receipt className="w-4 h-4" />
                <span>{tr('Account book', 'അക്കൗണ്ട് ബുക്ക്')}</span>
              </button>
            </div>
          ) : todayProgram ? (
            <div className="space-y-3">
              {/* Plain stat numbers at a glance */}
              <div className="grid grid-cols-3 gap-2 pb-3 border-b border-[#E2E8F0] dark:border-white/[0.08] text-center">
                <div>
                  <span className="text-xs text-slate-500 dark:text-slate-400 block">
                    {tr('Members', 'അംഗങ്ങൾ')}
                  </span>
                  <span className="text-lg font-medium text-[#0F2A4A] dark:text-slate-100 tabular-nums">
                    {membersCount}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 dark:text-slate-400 block">
                    {tr('Upcoming', 'വരാനിരിക്കുന്നവ')}
                  </span>
                  <span className="text-lg font-medium text-[#0F2A4A] dark:text-slate-100 tabular-nums">
                    {upcomingPrograms.length}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 dark:text-slate-400 block">
                    {tr('Results due', 'ഫലങ്ങൾ')}
                  </span>
                  <span className="text-lg font-medium text-[#0F2A4A] dark:text-slate-100 tabular-nums">
                    {resultsDuePrograms.length}
                  </span>
                </div>
              </div>

              {/* Happening now */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <IconTile icon={Calendar} tone="teal" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Tag variant="success" showDot>
                        {tr('Happening now', 'ഇപ്പോൾ നടക്കുന്നത്')}
                      </Tag>
                    </div>
                    <h3 className="text-[15px] font-medium text-[#0F2A4A] dark:text-slate-100 truncate mt-0.5">
                      {todayProgram.title}
                    </h3>
                    <p className="text-[13px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                      {[todayProgram.time, todayProgram.venue].filter(Boolean).join(' • ') || 'Scheduled today'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenProgramDetail(todayProgram, 'spot')}
                    className="flex-1 sm:flex-initial min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium cursor-pointer"
                  >
                    {tr('Spot register', 'സ്പോട്ട് രജിസ്റ്റർ')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenProgramDetail(todayProgram, 'attendance')}
                    className="flex-1 sm:flex-initial min-h-[44px] px-3.5 py-2 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#0F2A4A] dark:text-slate-100 text-[13px] font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-white/[0.04]"
                  >
                    {tr('Attendance', 'ഹാജർ')}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <span className="text-xs text-[#0E7C86] dark:text-teal-300 font-medium block mb-2">
                  {tr('Sub committee at a glance', 'സബ് കമ്മിറ്റി വിവരങ്ങൾ')}
                </span>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 block">
                      {tr('Members', 'അംഗങ്ങൾ')}
                    </span>
                    <span className="text-lg font-medium text-[#0F2A4A] dark:text-slate-100 tabular-nums">
                      {membersCount}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 block">
                      {tr('Upcoming', 'വരാനിരിക്കുന്നവ')}
                    </span>
                    <span className="text-lg font-medium text-[#0F2A4A] dark:text-slate-100 tabular-nums">
                      {upcomingPrograms.length}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 block">
                      {tr('Results due', 'ഫലങ്ങൾ')}
                    </span>
                    <span className="text-lg font-medium text-[#0F2A4A] dark:text-slate-100 tabular-nums">
                      {resultsDuePrograms.length}
                    </span>
                  </div>
                </div>
              </div>

              {canAddProgram && (
                <button
                  type="button"
                  onClick={onOpenAddProgram}
                  className="min-h-[44px] px-4 py-2 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{tr('Add program', 'പരിപാടി ചേർക്കുക')}</span>
                </button>
              )}
            </div>
          )}
        </OverlapCard>
      </div>

      <div className="px-4 sm:px-6 space-y-6">
        {/* Multi-wing / Chairman-Secretary Switcher */}
        {wingSwitcher}

        {/* Free Inbuilt AI Wing Assistant (Authorized Wing / Executive / Admin roles only) */}
        {(canAddProgram || isExecutive || currentUser?.role === 'convener' || currentUser?.role === 'admin') && (
          <AIWingAssistant wingName={activeWingLabel} />
        )}

        {/* Wing Poster Slides Carousel */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {tr('Announcements & posters', 'പോസ്റ്ററുകൾ & അറിയിപ്പുകൾ')}
            </span>
            {onOpenBannerManager && (
              <button
                type="button"
                onClick={onOpenBannerManager}
                className="text-xs text-[#0E7C86] dark:text-teal-400 font-medium hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{wingBanners.length > 0 ? tr('Add / Manage', 'പോസ്റ്റർ ചേർക്കുക') : tr('Upload poster', 'പോസ്റ്റർ ചേർക്കുക')}</span>
              </button>
            )}
          </div>
          {wingBanners.length > 0 ? (
            <PosterSlider
              slides={wingBanners}
              onSlideAction={(slide) => {
                if (slide?.linkUrl) window.open(slide.linkUrl, '_blank');
              }}
            />
          ) : (
            <Card className="flex items-center justify-between gap-3 p-3.5 bg-teal-50/50 dark:bg-teal-950/20 border-dashed border-[#0E7C86]/30 dark:border-teal-800/40">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-[10px] bg-[#0E7C86]/10 dark:bg-[#0E7C86]/25 text-[#0E7C86] dark:text-teal-300 flex items-center justify-center shrink-0">
                  <ImageIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-[13px] font-medium text-[#0F2A4A] dark:text-slate-100 truncate">
                    {tr('No sub committee posters yet', 'പോസ്റ്ററുകൾ ചേർത്തിട്ടില്ല')}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {tr('Upload event posters & slides for this sub committee', 'ഈ സബ് കമ്മിറ്റിക്കായി പുതിയ പോസ്റ്റർ ചേർക്കാം')}
                  </p>
                </div>
              </div>
              {onOpenBannerManager && (
                <button
                  type="button"
                  onClick={onOpenBannerManager}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-[8px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-medium shrink-0 cursor-pointer inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{tr('Upload', 'ചേർക്കുക')}</span>
                </button>
              )}
            </Card>
          )}
        </div>

        {/* Executive & Fine Arts Quick Actions: Wing Members + Private Minutes */}
        {(isExecutive || canViewPrivateMinutes) && (
          <div className="space-y-2.5">
            <SectionHeader
              title={tr('Executive & sub committee governance', 'എക്സിക്യൂട്ടീവ് & സബ് കമ്മിറ്റി പ്രവർത്തനങ്ങൾ')}
            />
            <Card noPadding divided>
              <ListRow
                icon={Users}
                iconTone="teal"
                title={tr('Sub committee leaders & asst. leaders', 'സബ് കമ്മിറ്റി ലീഡർ & അസിസ്റ്റന്റ് ലീഡർ')}
                subtitle={tr('Appoint, edit or replace leader & assistant leader for existing sub committees', 'സബ് കമ്മിറ്റി ലീഡർമാരെ നിയമിക്കാനും മാറ്റാനും')}
                onClick={() => onNavigateTab?.('my_wing', { segment: 'leaders' })}
              />
              {canViewPrivateMinutes && (
                <ListRow
                  icon={FileText}
                  iconTone="amber"
                  title={tr('Private Executive Meeting Minutes', 'സ്വകാര്യ എക്സിക്യൂട്ടീവ് മിനിറ്റ്സ്')}
                  subtitle={tr('Visible only to Union Executives & Admin / Fine Arts', 'എക്സിക്യൂട്ടീവുകൾക്കും അഡ്മിനും മാത്രം')}
                  statusBadge={<Tag variant="warning">Private</Tag>}
                  onClick={onOpenMinutes}
                />
              )}
            </Card>
          </div>
        )}

        {/* Fine Arts Summit Direct Deep Link (Strictly Fine Arts wing or Admin — never Union Executives) */}
        {canAccessSummit && onOpenSummit && (
            <Card noPadding>
              <ListRow
                icon={Trophy}
                iconTone="teal"
                title={tr('Fine Arts Summit', 'ഫൈൻ ആർട്സ് സമ്മിറ്റ്')}
                subtitle={tr(
                  'Manage 101 events, house teams, judging & 3-tier attendance',
                  '101 ഇനങ്ങളും വിധികർത്താക്കളും ഹൗസ് പോയിന്റുകളും'
                )}
                statusBadge={<Tag variant="teal">Summit</Tag>}
                onClick={onOpenSummit}
              />
            </Card>
          )}

        {/* Central Treasury Desk (Prioritized for Treasurer) */}
        {isTreasurer && (
          <div className="space-y-3">
            <SectionHeader
              title={tr('Central Treasury & Finance', 'സെൻട്രൽ ട്രഷറി & ഫിനാൻസ്')}
            />
            <Card noPadding divided>
              <ListRow
                icon={Receipt}
                iconTone="teal"
                title={tr('Central Treasury Account Book', 'സെൻട്രൽ ട്രഷറി അക്കൗണ്ട് ബുക്ക്')}
                subtitle={tr('Official cashbook ledger, receipts, vouchers & daily transactions', 'ഔദ്യോഗിക ലെഡ്ജർ, വൗച്ചറുകൾ, സ്റ്റേറ്റ്മെന്റ്')}
                statusBadge={<Tag variant="teal">{tr('Ledger Active', 'ലെഡ്ജർ')}</Tag>}
                trailingText={`${treasuryStats?.cleanTxnsCount || 0} entries`}
                onClick={() => onNavigateTab('finance', { financeTab: 'ledger' })}
              />
              <ListRow
                icon={Wallet}
                iconTone="amber"
                title={tr('Student Annual Subscriptions', 'വാർഷിക സബ്സ്ക്രിപ്ഷൻ')}
                subtitle={tr('Target ₹1,000 per student annual subscription desk & receipts', 'വിദ്യാർത്ഥി വാർഷിക സബ്സ്ക്രിപ്ഷൻ കൗണ്ടർ')}
                trailingText={`${treasuryStats?.subCount || 0} collected`}
                onClick={() => onNavigateTab('finance', { financeTab: 'payments' })}
              />
            </Card>
          </div>
        )}

        {/* Minutes Shortcut */}
        {onOpenMinutes && (
          <Card noPadding>
            <ListRow
              icon={FileText}
              iconTone="blue"
              title={tr('Sub committee meeting minutes', 'സബ് കമ്മിറ്റി മീറ്റിംഗ് മിനിറ്റ്സ്')}
              subtitle={tr('Record official sub committee meetings, decisions & resolutions', 'ഔദ്യോഗിക മീറ്റിംഗ് രേഖകളും തീരുമാനങ്ങളും')}
              onClick={onOpenMinutes}
            />
          </Card>
        )}

        {/* 2. NEEDS ACTION (Hidden at zero) */}
        {needsActionCount > 0 && (
          <div className="space-y-2.5">
            <SectionHeader title={tr('Needs action', 'ശ്രദ്ധിക്കേണ്ടവ')} count={needsActionCount} />
            <Card noPadding divided>
              {resultsDuePrograms.length > 0 && (
                <ListRow
                  icon={Trophy}
                  iconTone="amber"
                  title={tr('Enter competition results', 'മത്സര ഫലങ്ങൾ നൽകുക')}
                  subtitle={`${resultsDuePrograms.length} program${resultsDuePrograms.length > 1 ? 's' : ''} awaiting results`}
                  statusBadge={<Tag variant="warning">{resultsDuePrograms.length} due</Tag>}
                  onClick={() => onNavigateTab('results')}
                />
              )}
              {pendingJoinRequests.length > 0 && (
                <ListRow
                  icon={Users}
                  iconTone="teal"
                  title={tr('Wing join requests', 'വിംഗ് അപേക്ഷകൾ')}
                  subtitle={`${pendingJoinRequests.length} student request${pendingJoinRequests.length > 1 ? 's' : ''} pending review`}
                  statusBadge={<Tag variant="teal">{pendingJoinRequests.length} pending</Tag>}
                  onClick={() => onNavigateTab('my_wing', { segment: 'requests' })}
                />
              )}
            </Card>
          </div>
        )}

        {/* 3. UPCOMING PROGRAMS (Omitted for Treasurer who focuses on Accounts) */}
        {!isTreasurer && (
          <div className="space-y-2.5">
            <SectionHeader
              title={tr('Upcoming programs', 'വരാനിരിക്കുന്ന പരിപാടികൾ')}
              count={upcomingPrograms.length}
              actionLabel={tr('View all', 'എല്ലാം കാണുക')}
              onAction={() => onNavigateTab('programs')}
            />

            {upcomingPrograms.length === 0 ? (
              <EmptyState
                icon={Calendar}
                title={tr('No upcoming programs scheduled', 'വരാനിരിക്കുന്ന പരിപാടികൾ ഇല്ല')}
                actionLabel={canAddProgram ? tr('Add program', 'ചേർക്കുക') : ''}
                onAction={canAddProgram ? onOpenAddProgram : undefined}
              />
            ) : (
              <Card noPadding divided>
                {upcomingPrograms.slice(0, 4).map((prog, idx) => {
                  const wing = wingsMap[prog.wingId];
                  const regCount = Array.isArray(prog.registeredStudents) ? prog.registeredStudents.length : 0;
                  const statusTag = prog.spotRegistrationOpen ? (
                    <Tag variant="teal">{tr('Spot open', 'സ്പോട്ട് ഓപ്പൺ')}</Tag>
                  ) : prog.isRegistrationOpen ? (
                    <Tag variant="success">{tr('Open', 'തുറന്നു')}</Tag>
                  ) : null;

                  return (
                    <ListRow
                      key={prog.id || idx}
                      dateBlock={formatDateBadge(prog.date)}
                      title={prog.title}
                      subtitle={[prog.time, prog.venue, wing ? formatWingDisplayName(wing.shortName || wing.name) : ''].filter(Boolean).join(' • ') || 'Campus event'}
                      statusBadge={statusTag}
                      trailingText={`${regCount} entries`}
                      index={idx}
                      onClick={() => onOpenProgramDetail(prog, 'entries')}
                    />
                  );
                })}
              </Card>
            )}
          </div>
        )}

        {/* 4. RECENT RESULTS */}
        {recentResultsPrograms.length > 0 && (
          <div className="space-y-2.5">
            <SectionHeader
              title={tr('Recent results', 'സമീപകാല ഫലങ്ങൾ')}
              count={recentResultsPrograms.length}
              actionLabel={tr('All results', 'എല്ലാം')}
              onAction={() => onNavigateTab('results')}
            />
            <Card noPadding divided>
              {recentResultsPrograms.slice(0, 3).map((prog, idx) => {
                const firstName =
                  prog.winners?.firstPlaces?.[0]?.name ||
                  prog.winners?.firstPlace?.name ||
                  'Winners declared';
                const wing = wingsMap[prog.wingId];

                return (
                  <ListRow
                    key={prog.id || idx}
                    leading={<MedalIcon rank={1} />}
                    title={prog.title}
                    subtitle={`1st: ${toTitleCase(firstName)}${wing ? ` • ${formatWingDisplayName(wing.shortName || wing.name)}` : ''}`}
                    statusBadge={<Tag variant="success">{tr('Published', 'പ്രസിദ്ധീകരിച്ചു')}</Tag>}
                    index={idx}
                    onClick={() => onOpenProgramDetail(prog, 'results')}
                  />
                );
              })}
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

export default WingHomeScreen;
