import React, { useState, useMemo } from 'react';
import { AppShell } from '@/components/ui';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import {
  getUserWingIds,
  hasPermission,
  isChairmanOrSecretary,
  isTreasurerUser,
  resolvePositionKey
} from '../../config/permissions';
import { isFineArtsWing, isFineArtsWingConvener } from '../../utils/wingHelper';
import { WingHomeScreen } from './WingHomeScreen';
import { MyWingScreen } from './MyWingScreen';
import { WingProgramsScreen } from './WingProgramsScreen';
import { ProgramDetailScreen } from './ProgramDetailScreen';
import { WingResultsScreen } from './WingResultsScreen';
import { WingMeScreen } from './WingMeScreen';
import { FinanceConsole } from '../finance/FinanceConsole';
import { NoticesScreen } from '../student/screens/NoticesScreen';
import { OfficialMalayalamReportModal } from '../reports/OfficialMalayalamReportModal';
import { BannerSlideManagerModal } from '../common/BannerSlideManagerModal';
import { RoleSwitcherBar } from '../common/RoleSwitcherBar';

export const WingWorkspace = ({ activeTab: _activeTab, setActiveTab, isDark, setIsDark }) => {
  const { currentUser, logout, switchRole } = useAuth();
  const {
    wings = [],
    wingPrograms = [],
    executiveMinutes = [],
    students = [],
    classes = [],
    teams = [],
    sections = [],
    classesMap = {},
    sectionsMap = {},
    unionOfficials = [],
    certificates = [],
    notices = [],
    notifications = [],
    wingJoinRequests = [],
    settings = {},
    accountBook = [],
    subscriptions = [],
    addWingProgram,
    addWing,
    updateWing,
    deleteWing,
    updateWingProgram,
    deleteWingProgram,
    toggleSpotRegistration,
    spotRegisterStudent,
    undoSpotRegistration,
    markWingProgramAttendance,
    markAllWingProgramAttendance,
    toggleProgramAttendanceLock,
    saveCompetitionResults,
    addCertificate,
    updateCertificate,
    deleteCertificate,
    togglePublishCertificate,
    approveWingJoinRequest,
    declineWingJoinRequest,
    addWingMember,
    removeWingMember,
    addNotice,
    banners = [],
    addBanner,
    deleteBanner,
    markNotificationRead,
    addExecutiveMinute,
    updateExecutiveMinute,
    deleteExecutiveMinute,
    appointUnionOfficial,
    updateUnionOfficial,
    removeUnionOfficial
  } = useApp();

  const posKey = resolvePositionKey(currentUser, unionOfficials);
  const isExecutive =
    currentUser?.role === 'executive' ||
    currentUser?.category === 'executive' ||
    ['chairman', 'general_secretary', 'treasurer', 'vice_chairman', 'joint_secretary', 'executive'].includes(posKey) ||
    isChairmanOrSecretary(currentUser, unionOfficials);
  const roleKey = isExecutive ? 'executive' : 'convener';
  const roleLabel = currentUser?.designation || (isExecutive ? 'Executive Council' : 'Wing Member');

  const assignedWingIds = useMemo(
    () => getUserWingIds(currentUser, wings, unionOfficials),
    [currentUser, wings, unionOfficials]
  );

  // Scoped wing switcher: Executives see 'all' + all wings; Multi-wing members see 'all' (their wings) + theirs
  const availableSwitchWings = useMemo(() => {
    if (isExecutive || hasPermission(currentUser, 'editAllWings', { settings, unionOfficials })) {
      return wings;
    }
    return (wings || []).filter((w) => assignedWingIds.includes(w.id));
  }, [isExecutive, currentUser, settings, unionOfficials, wings, assignedWingIds]);

  const [selectedWingId, setSelectedWingId] = useState(() =>
    isExecutive ? 'all' : availableSwitchWings[0]?.id || 'all'
  );
  const [internalTab, setInternalTab] = useState('home'); // home | my_wing | programs | results | me | notices | finance
  const [programsModeInit, setProgramsModeInit] = useState({ mode: 'wing', nonce: 0 });
  const [financeInitialTab, setFinanceInitialTab] = useState('payments');
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [bannerModalOpen, setBannerModalOpen] = useState(false);
  const canViewMinutes = Boolean(isExecutive || currentUser?.role === 'admin' || canManageMinutes || isFineArtsWingConvener(currentUser, wings, unionOfficials));
  const [myWingSegment, setMyWingSegment] = useState(() => (canViewMinutes ? 'minutes' : 'members'));
  const [detailProgramId, setDetailProgramId] = useState(null);
  const [detailInitialTab, setDetailInitialTab] = useState('entries');
  const [todayStr] = useState(() => new Date().toISOString().split('T')[0]);

  // Keep wing filter valid when wings load
  const effectiveSelectedWingId = useMemo(() => {
    if (selectedWingId === 'all') {
      if (isExecutive || availableSwitchWings.length > 1) return 'all';
      return availableSwitchWings[0]?.id || 'all';
    }
    if (availableSwitchWings.some((w) => w.id === selectedWingId)) return selectedWingId;
    return isExecutive ? 'all' : availableSwitchWings[0]?.id || 'all';
  }, [selectedWingId, isExecutive, availableSwitchWings]);

  const scopedWings = useMemo(() => {
    if (effectiveSelectedWingId === 'all') return availableSwitchWings;
    return (availableSwitchWings || []).filter((w) => w.id === effectiveSelectedWingId);
  }, [effectiveSelectedWingId, availableSwitchWings]);

  const scopedWingIds = useMemo(() => new Set(scopedWings.map((w) => w.id)), [scopedWings]);

  const activeWingLabel = useMemo(() => {
    if (effectiveSelectedWingId === 'all') return 'All wings';
    return scopedWings[0]?.shortName || scopedWings[0]?.name || 'Union Wing';
  }, [effectiveSelectedWingId, scopedWings]);

  const scopedPrograms = useMemo(
    () =>
      (wingPrograms || []).filter((p) =>
        p.type !== 'meeting' && (effectiveSelectedWingId === 'all' ? scopedWingIds.has(p.wingId) || isExecutive : p.wingId === effectiveSelectedWingId)
      ),
    [wingPrograms, effectiveSelectedWingId, scopedWingIds, isExecutive]
  );

  const upcomingPrograms = useMemo(
    () =>
      scopedPrograms
        .filter((p) => p.status !== 'completed' && (!p.date || p.date >= todayStr))
        .sort((a, b) => String(a.date || '').localeCompare(String(b.date || ''))),
    [scopedPrograms, todayStr]
  );

  const todayProgram = useMemo(
    () => scopedPrograms.find((p) => p.date === todayStr && p.status !== 'completed') || null,
    [scopedPrograms, todayStr]
  );

  const resultsDuePrograms = useMemo(
    () =>
      scopedPrograms.filter(
        (p) =>
          p.type === 'competition' &&
          !p.resultsPublished &&
          !p.winners?.firstPlace &&
          !p.winners?.firstPlaces?.length
      ),
    [scopedPrograms]
  );

  const recentResultsPrograms = useMemo(
    () =>
      scopedPrograms.filter(
        (p) => p.resultsPublished || p.winners?.firstPlace || p.winners?.firstPlaces?.length
      ),
    [scopedPrograms]
  );

  const pendingJoinRequests = useMemo(
    () =>
      (wingJoinRequests || []).filter(
        (r) => r.status === 'pending' && (isExecutive || scopedWingIds.has(r.wingId))
      ),
    [wingJoinRequests, isExecutive, scopedWingIds]
  );

  const membersCount = useMemo(() => {
    const uniq = new Set();
    scopedWings.forEach((w) => {
      (w.memberIds || []).forEach((id) => uniq.add(id));
    });
    return uniq.size;
  }, [scopedWings]);

  const unreadCount = useMemo(() => {
    return (notifications || []).filter((n) => {
      const readBy = Array.isArray(n.readBy) ? n.readBy : [];
      return !n.read && !readBy.includes(currentUser?.id);
    }).length;
  }, [notifications, currentUser]);

  const permTargetWingId = effectiveSelectedWingId === 'all' ? null : effectiveSelectedWingId;
  const permOpts = { settings, unionOfficials, wings, wingId: permTargetWingId };
  const canAddProgram = hasPermission(currentUser, 'managePrograms', permOpts);
  const canToggleSpot = hasPermission(currentUser, 'spotRegisterToggle', permOpts);
  const canEnterResults = hasPermission(currentUser, 'enterResults', permOpts);
  const canPublishResults = hasPermission(currentUser, 'publishResults', permOpts);
  const canManageRequests = hasPermission(currentUser, 'manageJoinRequests', permOpts);
  const canPostNotice = hasPermission(currentUser, 'postWingNotices', permOpts);
  const isTreasurer =
    currentUser?.role !== 'admin' &&
    (currentUser?.role === 'treasurer' ||
      resolvePositionKey(currentUser, unionOfficials) === 'treasurer' ||
      String(currentUser?.designation || '').toLowerCase().includes('treasur') ||
      isTreasurerUser(currentUser, unionOfficials));

  const treasuryStats = useMemo(() => {
    const cleanAccountBook = (accountBook || []).filter(item => {
      if (!item) return false;
      if (['ab_1', 'ab_2', 'ab_3', 'ab_4', 'ab_5', 'ab_6', 'ab_7', 'demo_1', 'demo_2'].includes(item.id)) return false;
      if (item.id?.startsWith('demo') || item.isDemo) return false;
      if (/demo|sample|dummy|test transaction/i.test(item.purpose || '')) return false;
      if (/demo|sample|dummy|test/i.test(item.remarks || '')) return false;
      return true;
    });

    const cleanSubscriptions = (subscriptions || []).filter(sub => {
      if (!sub) return false;
      if (['rec_2601', 'rec_2602', 'rec_2603', 'rec_2604', 'rec_2605'].includes(sub.id)) return false;
      if (sub.id?.startsWith('demo') || sub.isDemo) return false;
      if (/demo|sample|test/i.test(sub.remarks || '')) return false;
      return true;
    });

    const openingBalance = Number(settings?.fundOpeningBalance) || 0;
    const ledgerIncome = cleanAccountBook.reduce((acc, t) => acc + (t.type === 'INCOME' ? Number(t.amount || 0) : 0), 0);
    const subIncome = cleanSubscriptions.reduce((acc, s) => acc + Number(s.amount || 0), 0);
    const totalIncome = openingBalance + ledgerIncome + subIncome;
    const totalExpense = cleanAccountBook.reduce((acc, t) => acc + (t.type === 'EXPENSE' || Number(t.expenseAmount) > 0 ? Number(t.amount || t.expenseAmount || 0) : 0), 0);
    const closingBalance = totalIncome - totalExpense;

    const studentTarget = Number(settings?.studentSubscriptionTarget || settings?.annualSubscriptionAmount) || 1000;
    const totalTarget = (students || []).length * studentTarget;
    const pendingDues = Math.max(0, totalTarget - subIncome);

    return {
      openingBalance,
      totalIncome,
      totalExpense,
      closingBalance,
      pendingDues,
      studentTarget,
      cleanTxnsCount: cleanAccountBook.length,
      subCount: cleanSubscriptions.length
    };
  }, [accountBook, subscriptions, settings?.fundOpeningBalance, settings?.studentSubscriptionTarget, settings?.annualSubscriptionAmount, students]);

  const userWingIds = useMemo(() => getUserWingIds(currentUser, wings, unionOfficials), [currentUser, wings, unionOfficials]);
  const isConvenerUser =
    currentUser?.role === 'convener' ||
    currentUser?.role === 'wing_convenor' ||
    String(currentUser?.designation || '').toLowerCase().includes('conven') ||
    userWingIds.length > 0;
  const canManageMinutes =
    currentUser?.role === 'admin' ||
    isExecutive ||
    canAddProgram ||
    canPostNotice ||
    isConvenerUser;

  const canAccessTreasurerFinance =
    currentUser?.role === 'admin' ||
    currentUser?.role === 'treasurer' ||
    isTreasurer ||
    isTreasurerUser(currentUser, unionOfficials);
  const showFinance = canAccessTreasurerFinance;
  const showLedgerBook = canAccessTreasurerFinance;
  // Summit editing/management is strictly restricted to Admin & Fine Arts Convenor/Members ONLY (never Union Executives)
  const canAccessSummit =
    currentUser?.role === 'admin' ||
    (!isExecutive && (
      scopedWings.some(isFineArtsWing) ||
      availableSwitchWings.some(isFineArtsWing) ||
      isFineArtsWingConvener(currentUser, wings, unionOfficials)
    ));

  const handleOpenTab = (tabId, opts = {}) => {
    setDetailProgramId(null);
    if (opts.segment || opts.myWingSegment) setMyWingSegment(opts.segment || opts.myWingSegment);
    if (opts.financeTab) setFinanceInitialTab(opts.financeTab);
    if (tabId === 'programs') {
      setProgramsModeInit((prev) => ({
        mode: opts.programMode || 'wing',
        nonce: prev.nonce + 1
      }));
    }
    const normalizedTab = tabId === 'myWing' ? 'my_wing' : tabId;
    setInternalTab(normalizedTab);
    if (typeof setActiveTab === 'function') setActiveTab(normalizedTab);
  };

  const handleOpenProgramDetail = (prog, targetTab = 'entries') => {
    if (!prog) return;
    setDetailProgramId(prog.id);
    setDetailInitialTab(targetTab);
    setInternalTab('programs');
  };

  // Multi-wing / Chairman-Secretary Switcher strip
  const showSwitcher = isExecutive || availableSwitchWings.length > 1;
  const wingSwitcher = showSwitcher ? (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
      <button
        type="button"
        onClick={() => setSelectedWingId('all')}
        className={`min-h-[36px] px-3 py-1 rounded-[10px] text-xs font-medium whitespace-nowrap cursor-pointer ${effectiveSelectedWingId === 'all'
          ? 'bg-[#0E7C86] text-white'
          : 'bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] text-slate-600 dark:text-slate-300'
          }`}
      >
        {isExecutive ? 'All wings' : 'All my wings'}
      </button>
      {availableSwitchWings.map((w) => (
        <button
          key={w.id}
          type="button"
          onClick={() => setSelectedWingId(w.id)}
          className={`min-h-[36px] px-3 py-1 rounded-[10px] text-xs font-medium whitespace-nowrap cursor-pointer ${effectiveSelectedWingId === w.id
            ? 'bg-[#0E7C86] text-white'
            : 'bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] text-slate-600 dark:text-slate-300'
            }`}
        >
          {w.shortName || w.name}
        </button>
      ))}
    </div>
  ) : null;

  const activeDetailProgram = useMemo(
    () => (detailProgramId ? (wingPrograms || []).find((p) => p.id === detailProgramId) || null : null),
    [detailProgramId, wingPrograms]
  );

  const actorName = currentUser?.name || currentUser?.username || 'Official';
  const badges = {
    pendingJoinRequests: pendingJoinRequests.length > 0 ? pendingJoinRequests.length : undefined,
    resultsDue: resultsDuePrograms.length > 0 ? resultsDuePrograms.length : undefined
  };

  const renderScreen = () => {
    if (internalTab === 'finance') {
      return (
        <FinanceConsole
          key={`finance_${financeInitialTab}`}
          initialTab={financeInitialTab}
          onBack={() => handleOpenTab('me')}
        />
      );
    }

    if (internalTab === 'notices') {
      return (
        <NoticesScreen
          notices={notices}
          notifications={notifications}
          wings={wings}
          currentUser={currentUser}
          onBack={() => handleOpenTab('home')}
          markNotificationRead={markNotificationRead}
        />
      );
    }

    if (internalTab === 'programs' && activeDetailProgram) {
      const progWing = (wings || []).find((w) => w.id === activeDetailProgram.wingId);
      const progOpts = { settings, unionOfficials, wings, wingId: activeDetailProgram.wingId };
      return (
        <ProgramDetailScreen
          key={`${activeDetailProgram.id}_${detailInitialTab}`}
          program={activeDetailProgram}
          wing={progWing}
          wings={wings}
          students={students}
          classes={classes}
          teams={teams}
          classesMap={classesMap}
          sections={sections}
          sectionsMap={sectionsMap}
          certificates={certificates}
          initialTab={detailInitialTab}
          canManageProgram={hasPermission(currentUser, 'managePrograms', progOpts)}
          canToggleSpot={hasPermission(currentUser, 'spotRegisterToggle', progOpts)}
          canSpotRegister={hasPermission(currentUser, 'spotRegistration', progOpts)}
          canOverrideLimits={hasPermission(currentUser, 'overrideLockedAttendance', progOpts)}
          canCollectFee={hasPermission(currentUser, 'recordPayments', progOpts)}
          canMarkAttendance={hasPermission(currentUser, 'markAttendance', progOpts)}
          canOverrideAttendance={hasPermission(currentUser, 'overrideLockedAttendance', progOpts)}
          canEnterResults={hasPermission(currentUser, 'enterResults', progOpts)}
          canPublishResults={hasPermission(currentUser, 'publishResults', progOpts)}
          actorName={actorName}
          onBack={() => setDetailProgramId(null)}
          onUpdateProgram={updateWingProgram}
          onToggleSpot={toggleSpotRegistration}
          onSpotRegister={spotRegisterStudent}
          onUndoSpot={undoSpotRegistration}
          onMarkAttendance={markWingProgramAttendance}
          onMarkAllPresent={markAllWingProgramAttendance}
          onToggleAttendanceLock={toggleProgramAttendanceLock}
          onSaveResults={saveCompetitionResults}
          onAddCertificate={addCertificate}
          onDeleteProgram={deleteWingProgram}
        />
      );
    }

    switch (internalTab) {
      case 'my_wing':
      case 'myWing':
        return (
          <MyWingScreen
            currentUser={currentUser}
            wings={availableSwitchWings}
            students={students}
            classesMap={classesMap}
            sections={sections}
            teams={teams}
            wingPrograms={wingPrograms}
            executiveMinutes={executiveMinutes}
            unionOfficials={unionOfficials}
            notices={notices}
            banners={banners}
            pendingJoinRequests={pendingJoinRequests}
            selectedWingId={effectiveSelectedWingId}
            activeSegment={myWingSegment}
            onSegmentChange={setMyWingSegment}
            wingSwitcher={wingSwitcher}
            canManageRequests={canManageRequests}
            canPostNotice={canPostNotice}
            canEditMembers={canManageRequests || isExecutive}
            canManageMinutes={canManageMinutes || isExecutive || isFineArtsWingConvener(currentUser, wings, unionOfficials)}
            canViewPrivateMinutes={isExecutive || currentUser?.role === 'admin' || isFineArtsWingConvener(currentUser, wings, unionOfficials) || canManageMinutes}
            isExecutiveMinutesScope={Boolean(isExecutive || currentUser?.role === 'admin')}
            canManageWingLeaders={isExecutive || currentUser?.role === 'admin'}
            canManageWings={isExecutive || currentUser?.role === 'admin'}
            canAccessSummit={canAccessSummit}
            actorName={actorName}
            onAddWing={addWing}
            onUpdateWing={updateWing}
            onDeleteWing={deleteWing}
            onApproveJoinRequest={approveWingJoinRequest}
            onDeclineJoinRequest={declineWingJoinRequest}
            onAddWingMember={addWingMember}
            onRemoveWingMember={removeWingMember}
            onAppointWingLeader={appointUnionOfficial}
            onUpdateWingLeader={updateUnionOfficial}
            onRemoveWingLeader={removeUnionOfficial}
            onAddMinute={addExecutiveMinute}
            onUpdateMinute={updateExecutiveMinute}
            onDeleteMinute={deleteExecutiveMinute}
            onAddNotice={addNotice}
            onAddProgram={addWingProgram}
            onUpdateProgram={updateWingProgram}
            onDeleteProgram={deleteWingProgram}
            onOpenBannerManager={() => setBannerModalOpen(true)}
            onDeleteBanner={deleteBanner}
          />
        );

      case 'programs':
        return (
          <WingProgramsScreen
            currentUser={currentUser}
            key={`wing_progs_${programsModeInit.nonce}`}
            initialMode={programsModeInit.mode}
            wingPrograms={wingPrograms}
            wings={availableSwitchWings}
            sections={sections}
            selectedWingId={effectiveSelectedWingId}
            canManagePrograms={canAddProgram}
            canToggleSpot={canToggleSpot}
            canAccessSummit={canAccessSummit}
            actorName={actorName}
            wingSwitcher={wingSwitcher}
            onSelectProgram={handleOpenProgramDetail}
            onAddProgram={addWingProgram}
          />
        );

      case 'results':
        return (
          <WingResultsScreen
            wingPrograms={scopedPrograms}
            wings={availableSwitchWings}
            allWings={wings}
            students={students}
            classes={classes}
            teams={teams}
            classesMap={classesMap}
            certificates={certificates}
            selectedWingId={effectiveSelectedWingId}
            canEnterResults={canEnterResults}
            canPublishResults={canPublishResults}
            actorName={actorName}
            wingSwitcher={wingSwitcher}
            onSaveCompetitionResults={saveCompetitionResults}
            onAddCertificate={addCertificate}
            onUpdateCertificate={updateCertificate}
            onDeleteCertificate={deleteCertificate}
            onTogglePublishCertificate={togglePublishCertificate}
            onUpdateWing={updateWing}
            onUpdateProgram={updateWingProgram}
          />
        );

      case 'me':
        return (
          <WingMeScreen
            currentUser={currentUser}
            roleLabel={roleLabel}
            activeWingLabel={activeWingLabel}
            isDark={isDark}
            setIsDark={setIsDark}
            showFinanceEntry={showFinance}
            showLedgerEntry={showLedgerBook}
            canAccessSummit={canAccessSummit}
            onOpenFinance={(fTab = 'payments') =>
              handleOpenTab('finance', { financeTab: fTab })
            }
            onOpenOfficialReport={() => setReportModalOpen(true)}
            onOpenBannerManager={() => setBannerModalOpen(true)}
            onOpenMinutes={() => handleOpenTab('my_wing', { segment: 'minutes' })}
            onOpenSummit={() => handleOpenTab('programs', { programMode: 'summit' })}
            onSwitchRole={switchRole}
            onLogout={logout}
          />
        );

      case 'home':
      default:
        return (
          <WingHomeScreen
            currentUser={currentUser}
            roleLabel={roleLabel}
            activeWingLabel={activeWingLabel}
            isTreasurer={isTreasurer}
            treasuryStats={treasuryStats}
            unreadCount={unreadCount}
            membersCount={membersCount}
            upcomingPrograms={upcomingPrograms}
            todayProgram={todayProgram}
            resultsDuePrograms={resultsDuePrograms}
            recentResultsPrograms={recentResultsPrograms}
            pendingJoinRequests={pendingJoinRequests}
            wings={wings}
            banners={banners}
            selectedWingId={effectiveSelectedWingId}
            wingSwitcher={wingSwitcher}
            canAddProgram={canAddProgram}
            canAccessSummit={canAccessSummit}
            isExecutive={isExecutive}
            canViewPrivateMinutes={isExecutive || currentUser?.role === 'admin' || isFineArtsWingConvener(currentUser, wings, unionOfficials)}
            onOpenNotifications={() => handleOpenTab('notices')}
            onOpenAddProgram={() => handleOpenTab('programs')}
            onOpenMinutes={() => handleOpenTab('my_wing', { segment: 'minutes' })}
            onOpenSummit={() => handleOpenTab('programs', { programMode: 'summit' })}
            onOpenProgramDetail={handleOpenProgramDetail}
            onOpenBannerManager={() => setBannerModalOpen(true)}
            onNavigateTab={handleOpenTab}
          />
        );
    }
  };

  return (
    <>
      <AppShell
        role={roleKey}
        activeTab={
          internalTab === 'notices'
            ? 'home'
            : internalTab === 'finance'
              ? 'me'
              : internalTab === 'myWing'
                ? 'my_wing'
                : internalTab
        }
        onTabChange={(id) => handleOpenTab(id)}
        badges={badges}
        appTitle="MUSF Union"
        userName={currentUser?.name || currentUser?.username}
        userRoleLabel={isExecutive ? 'Executive Council' : (activeWingLabel !== 'All wings' ? activeWingLabel : roleLabel)}
        isDark={isDark}
        setIsDark={setIsDark}
      >
        {Array.isArray(currentUser?.availableRoles) && currentUser.availableRoles.length > 1 && (
          <div className="px-4 sm:px-6 pt-3 flex justify-end">
            <RoleSwitcherBar />
          </div>
        )}
        {renderScreen()}
      </AppShell>

      <OfficialMalayalamReportModal
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        defaultWingId={
          effectiveSelectedWingId !== 'all'
            ? effectiveSelectedWingId
            : isExecutive
              ? 'all'
              : availableSwitchWings[0]?.id || 'all'
        }
        restrictToWingId={
          !isExecutive && availableSwitchWings.length === 1
            ? availableSwitchWings[0].id
            : null
        }
        allowedWingIds={
          isExecutive ? null : availableSwitchWings.map((w) => w.id)
        }
      />

      <BannerSlideManagerModal
        isOpen={bannerModalOpen}
        onClose={() => setBannerModalOpen(false)}
        banners={banners}
        onAddBanner={addBanner}
        onDeleteBanner={deleteBanner}
        wings={wings && wings.length > 0 ? wings : availableSwitchWings}
        currentUser={currentUser}
        defaultWingId={effectiveSelectedWingId !== 'all' ? effectiveSelectedWingId : undefined}
      />
    </>
  );
};

export default WingWorkspace;
