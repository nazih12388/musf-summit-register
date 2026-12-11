import React, { useState, useMemo } from 'react';
import { AppShell } from '@/components/ui';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { DEFAULT_POSITIONS } from '../../config/permissions';
import { AdminHomeScreen } from './AdminHomeScreen';
import { AdminPeopleScreen } from './AdminPeopleScreen';
import { AdminWingsScreen } from './AdminWingsScreen';
import { AdminProgramsScreen } from './AdminProgramsScreen';
import { AdminMoreScreen } from './AdminMoreScreen';
import { NoticesScreen } from '../student/screens/NoticesScreen';

export const AdminDashboard = ({ activeTab: _activeTab, setActiveTab, isDark, setIsDark }) => {
  const { currentUser, logout } = useAuth();
  const {
    students = [],
    classes = [],
    sections = [],
    teams = [],
    classesMap = {},
    sectionsMap = {},
    wings = [],
    wingPrograms = [],
    executiveMinutes = [],
    wingJoinRequests = [],
    unionOfficials = [],
    certificates = [],
    notices = [],
    notifications = [],
    banners = [],
    auditLogs = [],
    dues = [],
    payments = [],
    settings = {},
    addStudent,
    updateStudent,
    deleteStudent,
    bulkImportStudents,
    addClass,
    updateClass,
    deleteClass,
    addSection,
    addWing,
    updateWing,
    deleteWing,
    addWingMember,
    removeWingMember,
    approveWingJoinRequest,
    declineWingJoinRequest,
    appointUnionOfficial,
    updateUnionOfficial,
    removeUnionOfficial,
    addWingProgram,
    updateWingProgram,
    deleteWingProgram,
    addExecutiveMinute,
    updateExecutiveMinute,
    deleteExecutiveMinute,
    toggleSpotRegistration,
    spotRegisterStudent,
    undoSpotRegistration,
    markWingProgramAttendance,
    markAllWingProgramAttendance,
    toggleProgramAttendanceLock,
    saveCompetitionResults,
    addCertificate,
    addBanner,
    deleteBanner,
    markNotificationRead,
    updateSettings,
    updatePermissionsMatrix,
    updatePositions,
    loadMoreAuditLogs
  } = useApp();

  const [internalTab, setInternalTab] = useState('home'); // home | people | wings | programs | more | notices
  const [peopleInit, setPeopleInit] = useState({ segment: 'students', sheet: null, nonce: 0 });
  const [wingsInit, setWingsInit] = useState({ openAdd: false, nonce: 0 });
  const [programsInit, setProgramsInit] = useState({
    openAdd: false,
    programId: null,
    programTab: 'entries',
    nonce: 0
  });
  const [moreInit, setMoreInit] = useState({ sub: null, nonce: 0 });

  const actorName = currentUser?.name || currentUser?.username || 'admin';
  const positions = useMemo(
    () => (Array.isArray(settings?.positions) && settings.positions.length > 0 ? settings.positions : DEFAULT_POSITIONS),
    [settings?.positions]
  );

  const unreadCount = useMemo(() => {
    return (notifications || []).filter((n) => {
      if (!n || n.id?.startsWith('notif_0')) return false;
      const readBy = Array.isArray(n.readBy) ? n.readBy : [];
      return !n.read && !readBy.includes(currentUser?.id || 'admin');
    }).length;
  }, [notifications, currentUser]);

  const handleNavigateTab = (tabId, opts = {}) => {
    if (tabId === 'more') {
      setMoreInit((prev) => ({ sub: opts.sub || null, nonce: prev.nonce + 1 }));
    } else if (tabId === 'people') {
      setPeopleInit((prev) => ({ segment: 'students', sheet: null, nonce: prev.nonce + 1 }));
    } else if (tabId === 'wings') {
      setWingsInit((prev) => ({ openAdd: false, nonce: prev.nonce + 1 }));
    } else if (tabId === 'programs') {
      setProgramsInit((prev) => ({
        openAdd: false,
        programId: opts.programId || null,
        programTab: opts.programTab || 'entries',
        nonce: prev.nonce + 1
      }));
    }
    setInternalTab(tabId);
    if (typeof setActiveTab === 'function') setActiveTab(tabId);
  };

  const handleQuickAdd = (actionId) => {
    if (actionId === 'student') {
      setPeopleInit((prev) => ({ segment: 'students', sheet: 'student', nonce: prev.nonce + 1 }));
      setInternalTab('people');
      return;
    }
    if (actionId === 'appoint') {
      setPeopleInit((prev) => ({ segment: 'officials', sheet: 'appoint', nonce: prev.nonce + 1 }));
      setInternalTab('people');
      return;
    }
    if (actionId === 'wing') {
      setWingsInit((prev) => ({ openAdd: true, nonce: prev.nonce + 1 }));
      setInternalTab('wings');
      return;
    }
    if (actionId === 'program') {
      setProgramsInit((prev) => ({
        openAdd: true,
        programId: null,
        programTab: 'entries',
        nonce: prev.nonce + 1
      }));
      setInternalTab('programs');
    }
  };

  const pendingJoinCount = useMemo(
    () => (wingJoinRequests || []).filter((r) => r.status === 'pending').length,
    [wingJoinRequests]
  );
  const resultsDueCount = useMemo(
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

  const badges = {
    pendingJoinRequests: pendingJoinCount > 0 ? pendingJoinCount : undefined,
    resultsDue: resultsDueCount > 0 ? resultsDueCount : undefined
  };

  const renderScreen = () => {
    if (internalTab === 'notices') {
      return (
        <NoticesScreen
          notices={notices}
          notifications={notifications}
          wings={wings}
          currentUser={currentUser}
          onBack={() => handleNavigateTab('home')}
          markNotificationRead={markNotificationRead}
        />
      );
    }

    if (internalTab === 'people') {
      return (
        <AdminPeopleScreen
          key={`people_${peopleInit.nonce}`}
          initialSegment={peopleInit.segment}
          initialOpenSheet={peopleInit.sheet}
          students={students}
          classes={classes}
          sections={sections}
          teams={teams}
          wings={wings}
          unionOfficials={unionOfficials}
          positions={positions}
          settings={settings}
          onUpdateSettings={updateSettings}
          classesMap={classesMap}
          actorName={actorName}
          onAddStudent={addStudent}
          onUpdateStudent={updateStudent}
          onDeleteStudent={deleteStudent}
          onBulkImportStudents={bulkImportStudents}
          onAddClass={addClass}
          onUpdateClass={updateClass}
          onDeleteClass={deleteClass}
          onAddSection={addSection}
          onAppointOfficial={appointUnionOfficial}
          onUpdateOfficial={updateUnionOfficial}
          onRemoveOfficial={removeUnionOfficial}
        />
      );
    }

    if (internalTab === 'wings') {
      return (
        <AdminWingsScreen
          key={`wings_${wingsInit.nonce}`}
          initialOpenAdd={wingsInit.openAdd}
          wings={wings}
          banners={banners}
          students={students}
          wingPrograms={wingPrograms}
          executiveMinutes={executiveMinutes}
          wingJoinRequests={wingJoinRequests}
          classesMap={classesMap}
          actorName={actorName}
          onAddWing={addWing}
          onUpdateWing={updateWing}
          onDeleteWing={deleteWing}
          onAddWingMember={addWingMember}
          onRemoveWingMember={removeWingMember}
          onApproveJoinRequest={approveWingJoinRequest}
          onDeclineJoinRequest={declineWingJoinRequest}
          onOpenProgramDetail={(prog, tab = 'entries') =>
            handleNavigateTab('programs', { programId: prog.id, programTab: tab })
          }
          onAddProgram={addWingProgram}
          onUpdateProgram={updateWingProgram}
          onDeleteProgram={deleteWingProgram}
          onAddMinute={addExecutiveMinute}
          onUpdateMinute={updateExecutiveMinute}
          onDeleteMinute={deleteExecutiveMinute}
          onAddBanner={addBanner}
          onDeleteBanner={deleteBanner}
        />
      );
    }

    if (internalTab === 'programs') {
      return (
        <AdminProgramsScreen
          key={`programs_${programsInit.nonce}`}
          initialOpenAdd={programsInit.openAdd}
          initialProgramId={programsInit.programId}
          initialProgramTab={programsInit.programTab}
          wingPrograms={wingPrograms}
          wings={wings}
          students={students}
          classes={classes}
          teams={teams}
          sections={sections}
          classesMap={classesMap}
          sectionsMap={sectionsMap}
          certificates={certificates}
          actorName={actorName}
          onAddProgram={addWingProgram}
          onUpdateProgram={updateWingProgram}
          onDeleteProgram={deleteWingProgram}
          onToggleSpot={toggleSpotRegistration}
          onSpotRegister={spotRegisterStudent}
          onUndoSpot={undoSpotRegistration}
          onMarkAttendance={markWingProgramAttendance}
          onMarkAllPresent={markAllWingProgramAttendance}
          onToggleAttendanceLock={toggleProgramAttendanceLock}
          onSaveResults={saveCompetitionResults}
          onAddCertificate={addCertificate}
        />
      );
    }

    if (internalTab === 'more') {
      return (
        <AdminMoreScreen
          key={`more_${moreInit.nonce}`}
          initialSubView={moreInit.sub}
          currentUser={currentUser}
          wings={wings}
          wingPrograms={wingPrograms}
          students={students}
          banners={banners}
          auditLogs={auditLogs}
          settings={settings}
          isDark={isDark}
          setIsDark={setIsDark}
          actorName={actorName}
          onAddBanner={addBanner}
          onDeleteBanner={deleteBanner}
          onUpdateSettings={updateSettings}
          onUpdatePermissionsMatrix={updatePermissionsMatrix}
          onUpdatePositions={updatePositions}
          onLoadMoreAuditLogs={loadMoreAuditLogs}
          onLogout={logout}
        />
      );
    }

    return (
      <AdminHomeScreen
        currentUser={currentUser}
        students={students}
        wings={wings}
        wingPrograms={wingPrograms}
        wingJoinRequests={wingJoinRequests}
        dues={dues}
        payments={payments}
        auditLogs={auditLogs}
        academicYear={settings?.academicYear || '2026–2027'}
        unreadCount={unreadCount}
        onOpenNotifications={() => setInternalTab('notices')}
        onNavigateTab={handleNavigateTab}
        onQuickAdd={handleQuickAdd}
      />
    );
  };

  const activeShellTab = internalTab === 'notices' ? 'home' : internalTab;

  return (
    <AppShell
      role="admin"
      activeTab={activeShellTab}
      onTabChange={handleNavigateTab}
      badges={badges}
      userName={currentUser?.name || 'Administrator'}
      userRoleLabel="Central Administrator"
      isDark={isDark}
      setIsDark={setIsDark}
      onOpenSettings={() => handleNavigateTab('more')}
    >
      {renderScreen()}
    </AppShell>
  );
};

export default AdminDashboard;
