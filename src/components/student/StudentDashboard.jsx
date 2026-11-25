import React, { useState, useMemo } from 'react';
import { Printer, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { AppShell, Hero, EmptyState } from '@/components/ui';
import { Modal } from '../common/Modal';

// Canonical Student Screens
import { StudentHomeScreen } from './screens/StudentHomeScreen';
import { WingsListScreen } from './screens/WingsListScreen';
import { ProgramsScreen } from './screens/ProgramsScreen';
import { MyPrizesScreen } from './screens/MyPrizesScreen';
import { NoticesScreen } from './screens/NoticesScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { StudentPersonalActivityReport } from './StudentPersonalActivityReport';

export { StudentPersonalActivityReport } from './StudentPersonalActivityReport';

export const StudentDashboard = ({ activeTab, setActiveTab, isDark, setIsDark }) => {
  const { currentUser } = useAuth();
  const { tr } = useLanguage();
  const {
    students = [],
    teams = [],
    classes = [],
    sections = [],
    fields = [],
    programs = [],
    entries = [],
    summits = [],
    notices = [],
    notifications = [],
    programResultsMap = {},
    studentStandings = [],
    teamStandings = [],
    certificates = [],
    unionOfficials = [],
    wingPrograms = [],
    wings = [],
    banners = [],
    instagramPosts = [],
    addBanner,
    deleteBanner,
    registerForWingProgram,
    cancelWingProgramRegistration,
    markNotificationRead,
    subscriptions = []
  } = useApp();

  // Canonical tabs: home | wings | programs | prizes | me
  // Overlay views without extra bottom-bar tabs: notices | activity_report
  const [internalTab, setInternalTab] = useState(() => normalizeRoute(activeTab).tab);
  const [prevActiveTabProp, setPrevActiveTabProp] = useState(activeTab);
  const [wingSegment, setWingSegment] = useState(() => normalizeRoute(activeTab).wingSegment || 'wings');
  const [initialWingId, setInitialWingId] = useState(() => normalizeRoute(activeTab).initialWingId || null);
  const [programSegment, setProgramSegment] = useState(() => normalizeRoute(activeTab).programSegment || 'upcoming');
  const [prizeSegment, setPrizeSegment] = useState(() => normalizeRoute(activeTab).prizeSegment || 'prizes');
  const [viewingReceipt, setViewingReceipt] = useState(null);
  const [todayStr] = useState(() => new Date().toISOString().split('T')[0]);

  function normalizeRoute(key, opts = {}) {
    if (!key || key === 'overview' || key === 'dashboard' || key === 'home') {
      return { tab: 'home' };
    }
    if (key === 'wings') {
      return { tab: 'wings', wingSegment: opts.segment || 'wings', initialWingId: opts.wingId || null };
    }
    if (key === 'sports' || key === 'college_sports') {
      return { tab: 'wings', wingSegment: 'wings', initialWingId: 'sports' };
    }
    if (key === 'leaders' || key === 'executives' || key === 'officials') {
      return { tab: 'wings', wingSegment: 'leaders', initialWingId: null };
    }
    if (key === 'programs') {
      return { tab: 'programs', programSegment: opts.segment || 'upcoming' };
    }
    if (key === 'summit' || key === 'fine_arts_summit') {
      return { tab: 'programs', programSegment: 'summit' };
    }
    if (key === 'prizes' || key === 'union_prizes') {
      return { tab: 'prizes', prizeSegment: opts.segment || 'prizes' };
    }
    if (key === 'certificates') {
      return { tab: 'prizes', prizeSegment: 'certificates' };
    }
    if (
      key === 'me' ||
      key === 'profile' ||
      key === 'subscriptions' ||
      key === 'fees' ||
      key === 'subscription' ||
      key === 'treasury'
    ) {
      return { tab: 'me' };
    }
    if (key === 'report' || key === 'personal_report' || key === 'activity_report') {
      return { tab: 'activity_report' };
    }
    if (key === 'notices') {
      return { tab: 'notices' };
    }
    return { tab: 'home' };
  }

  if (activeTab !== prevActiveTabProp) {
    setPrevActiveTabProp(activeTab);
    if (activeTab) {
      const next = normalizeRoute(activeTab);
      setInternalTab(next.tab);
      if (next.wingSegment) setWingSegment(next.wingSegment);
      if (next.initialWingId !== undefined) setInitialWingId(next.initialWingId);
      if (next.programSegment) setProgramSegment(next.programSegment);
      if (next.prizeSegment) setPrizeSegment(next.prizeSegment);
    }
  }

  const handleNavigate = (targetScreen, opts = {}) => {
    const next = normalizeRoute(targetScreen, opts);
    setInternalTab(next.tab);
    if (next.wingSegment) setWingSegment(next.wingSegment);
    if (next.initialWingId !== undefined) setInitialWingId(next.initialWingId);
    if (next.programSegment) setProgramSegment(next.programSegment);
    if (next.prizeSegment) setPrizeSegment(next.prizeSegment);

    if (typeof setActiveTab === 'function') {
      setActiveTab(next.tab);
    }
  };

  const handleShellTabChange = (shellTabId) => {
    if (shellTabId === 'wings') {
      handleNavigate('wings', { segment: 'wings', wingId: null });
    } else if (shellTabId === 'programs') {
      handleNavigate('programs', { segment: 'upcoming' });
    } else if (shellTabId === 'prizes') {
      handleNavigate('prizes', { segment: 'prizes' });
    } else {
      handleNavigate(shellTabId);
    }
  };

  // Resolve Student Record
  const student = useMemo(() => {
    return (
      (students || []).find(
        (s) =>
          s?.id === currentUser?.id ||
          s?.id === currentUser?.studentId ||
          s?.cicNo === currentUser?.username ||
          s?.cicNo === currentUser?.cicNo
      ) ||
      students[0] ||
      null
    );
  }, [students, currentUser]);

  const studentCic = student?.cicNo || currentUser?.cicNo || '';
  const studentId = student?.id || currentUser?.studentId || '';

  const myReceipts = useMemo(() => {
    return (subscriptions || []).filter((sub) => {
      const matchCic =
        studentCic && (sub.studentCicNo === studentCic || sub.studentCic === studentCic);
      const matchId = studentId && sub.studentId === studentId;
      const matchName =
        student?.name &&
        sub.studentName &&
        sub.studentName.toLowerCase().trim() === student.name.toLowerCase().trim();
      return matchCic || matchId || matchName;
    });
  }, [subscriptions, studentCic, studentId, student]);

  const totalPaid = useMemo(
    () => myReceipts.reduce((sum, r) => sum + (Number(r.amount) || 0), 0),
    [myReceipts]
  );

  const totalTarget = 1000;
  const balanceDue = Math.max(0, totalTarget - totalPaid);

  const upcomingCount = useMemo(() => {
    return (wingPrograms || []).filter(
      (p) => p.type !== 'meeting' && (p.status === 'upcoming' || p.date >= todayStr)
    ).length;
  }, [wingPrograms, todayStr]);

  const team = useMemo(() => (teams || []).find((t) => t?.id === student?.teamId), [teams, student]);
  const cl = useMemo(() => (classes || []).find((c) => c?.id === student?.classId), [classes, student]);
  const sec = useMemo(
    () => (sections || []).find((s) => s?.id === (cl?.sectionId || student?.sectionId)),
    [sections, cl, student]
  );
  const fieldsMap = useMemo(() => Object.fromEntries((fields || []).map((f) => [f?.id, f])), [fields]);
  const summitsMap = useMemo(() => Object.fromEntries((summits || []).map((s) => [s?.id, s])), [summits]);

  const myRegisteredWingPrograms = useMemo(() => {
    if (!student) return [];
    const list = [];
    (wingPrograms || []).forEach((p) => {
      const reg = (p.registeredStudents || []).find(
        (r) => r.studentId === student.id || r.cicNo === student.cicNo
      );
      if (reg) {
        const wing = (wings || []).find((w) => w.id === p.wingId);
        list.push({ program: p, wing, registration: reg });
      }
    });
    return list;
  }, [wingPrograms, wings, student]);

  const myUnionWins = useMemo(() => {
    if (!student) return [];
    const wins = [];
    (wingPrograms || []).forEach((p) => {
      if (!p.winners) return;
      const wing = (wings || []).find((w) => w.id === p.wingId);
      if (
        p.winners.firstPlace &&
        (p.winners.firstPlace.studentId === student.id || p.winners.firstPlace.cicNo === student.cicNo)
      ) {
        wins.push({
          program: p,
          wing,
          place: '1st',
          points: p.winners.firstPlace.points || 10,
          remarks: p.winners.remarks
        });
      } else if (
        p.winners.secondPlace &&
        (p.winners.secondPlace.studentId === student.id || p.winners.secondPlace.cicNo === student.cicNo)
      ) {
        wins.push({
          program: p,
          wing,
          place: '2nd',
          points: p.winners.secondPlace.points || 7,
          remarks: p.winners.remarks
        });
      } else if (
        p.winners.thirdPlace &&
        (p.winners.thirdPlace.studentId === student.id || p.winners.thirdPlace.cicNo === student.cicNo)
      ) {
        wins.push({
          program: p,
          wing,
          place: '3rd',
          points: p.winners.thirdPlace.points || 5,
          remarks: p.winners.remarks
        });
      }
    });
    return wins;
  }, [wingPrograms, wings, student]);

  const myCertificates = useMemo(() => {
    if (!student) return [];
    const directCerts = (certificates || [])
      .filter((c) => {
        const matchesStudent = c.studentId === student.id || (student.cicNo && c.cicNo === student.cicNo);
        const isPublished = c.isPublished !== false;
        return matchesStudent && isPublished;
      })
      .map((c) => ({
        ...c,
        awardTitle: c.awardTitle || c.title || `${c.wingName || 'Union'} Certificate`,
        issueDate: c.issueDate || c.issuedDate || c.createdAt || new Date().toISOString().slice(0, 10)
      }));

    const wingPrizes = [];
    (wingPrograms || []).forEach((p) => {
      const w = (wings || []).find((x) => x.id === p.wingId);
      const wName = w?.name || 'Union Wing';
      const wShort = w?.shortName || w?.name || 'Wing';
      if (p.winners) {
        const checkWinner = (entry, place) => {
          if (!entry) return;
          const isMatch =
            entry.studentId === student.id ||
            (entry.cicNo && entry.cicNo === student.cicNo) ||
            (entry.name &&
              student.name &&
              entry.name.toLowerCase().trim() === student.name.toLowerCase().trim());
          if (isMatch) {
            wingPrizes.push({
              id: `wing_cert_${p.id}_${String(place).replace(/\s+/g, '_')}`,
              studentId: student.id,
              studentName: student.name,
              cicNo: student.cicNo,
              className: cl?.name || student.className || 'Class',
              teamName: team?.name || student.teamName || 'House',
              wingId: p.wingId,
              wingName: wName,
              wingShortName: wShort,
              programId: p.id,
              programTitle: p.title,
              category: 'WING_WINNER',
              place,
              rank: place === '1st' ? 1 : place === '2nd' ? 2 : place === '3rd' ? 3 : null,
              awardTitle: `${place} Prize - ${p.title}`,
              citation: `Conferred with honor for securing ${place} position in "${p.title}" organized by ${wName}.`,
              issueDate: p.date || new Date().toISOString().slice(0, 10),
              isPublished: true
            });
          }
        };
        checkWinner(p.winners.firstPlace, '1st');
        checkWinner(p.winners.secondPlace, '2nd');
        checkWinner(p.winners.thirdPlace, '3rd');
      }
    });

    const combined = [...directCerts];
    wingPrizes.forEach((wp) => {
      const exists = combined.some(
        (c) => c.id === wp.id || (c.programId && c.programId === wp.programId && c.place === wp.place)
      );
      if (!exists) combined.push(wp);
    });
    return combined;
  }, [certificates, wingPrograms, wings, student, cl, team]);

  const myProgramsList = useMemo(() => {
    const list = [];
    (programs || []).forEach((prog) => {
      const sm = summitsMap[prog.summitId];
      if (prog.status === 'draft' || prog.status === 'planned') return;
      if (sm && sm.status === 'planned') return;

      const progEntries = entries.filter((e) => e.programId === prog.id);
      const isEnrolled = progEntries.some(
        (e) => e.studentId === student?.id || (e.memberIds && e.memberIds.includes(student?.id))
      );

      if (isEnrolled) {
        const results = programResultsMap[prog.id] || [];
        const res = results.find(
          (r) => r.studentId === student?.id || (r.memberIds && r.memberIds.includes(student?.id))
        );
        const isPublished = prog.status === 'published';
        const fld = fieldsMap[prog.fieldId];

        list.push({
          program: prog,
          fieldName: fld?.name || prog.category || 'General',
          summitName: sm?.name || 'Summit',
          isPublished,
          obtainedMark: isPublished ? res?.finalMark : null,
          maxMarks: prog.maxMarks || 10,
          grade: isPublished ? res?.grade : '-',
          position: isPublished ? res?.position : '-'
        });
      }
    });
    return list;
  }, [programs, entries, programResultsMap, student, fieldsMap, summitsMap]);

  const unreadCount = useMemo(() => {
    return (notifications || []).filter((n) => {
      const isTargeted =
        !n.userId ||
        n.userId === 'all' ||
        n.userId === currentUser?.id ||
        n.userId === currentUser?.studentId ||
        n.userId === currentUser?.username ||
        (n.userId === 'students' && currentUser?.role === 'student');

      if (!isTargeted) return false;
      const readBy = Array.isArray(n.readBy) ? n.readBy : [];
      const hasRead =
        readBy.includes(currentUser?.id) ||
        readBy.includes(currentUser?.studentId) ||
        readBy.includes(currentUser?.username);

      return !n.read && !hasRead;
    }).length;
  }, [notifications, currentUser]);

  const activeShellTab =
    internalTab === 'notices'
      ? 'home'
      : internalTab === 'activity_report'
        ? 'me'
        : internalTab;

  const studentBadges = useMemo(
    () => ({
      programs: upcomingCount > 0 ? upcomingCount : undefined
    }),
    [upcomingCount]
  );

  if (!student) {
    return (
      <div className="min-h-[100dvh] bg-[#F6F8FB] dark:bg-[#0B1320] flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <EmptyState
            title={tr('No student account found', 'വിദ്യാർത്ഥി അക്കൗണ്ട് കണ്ടെത്തിയില്ല')}
          />
        </div>
      </div>
    );
  }

  const renderScreen = () => {
    switch (internalTab) {
      case 'wings':
        return (
          <WingsListScreen
            wings={wings}
            wingPrograms={wingPrograms}
            unionOfficials={unionOfficials}
            students={students}
            activeSegment={wingSegment}
            onSegmentChange={setWingSegment}
            initialWingId={initialWingId}
            onBack={() => handleNavigate('home')}
            onNavigate={handleNavigate}
          />
        );

      case 'programs':
        return (
          <ProgramsScreen
            student={student}
            team={team}
            wings={wings}
            wingPrograms={wingPrograms}
            summits={summits}
            teamStandings={teamStandings}
            studentStandings={studentStandings}
            myRegisteredWingPrograms={myRegisteredWingPrograms}
            myProgramsList={myProgramsList}
            activeSegment={programSegment}
            onSegmentChange={setProgramSegment}
            onBack={() => handleNavigate('home')}
            onNavigate={handleNavigate}
            registerForWingProgram={registerForWingProgram}
            cancelWingProgramRegistration={cancelWingProgramRegistration}
          />
        );

      case 'prizes':
        return (
          <MyPrizesScreen
            student={student}
            cl={cl}
            team={team}
            myUnionWins={myUnionWins}
            myProgramsList={myProgramsList}
            certificates={myCertificates}
            activeSegment={prizeSegment}
            onSegmentChange={setPrizeSegment}
            onBack={() => handleNavigate('home')}
            onNavigate={handleNavigate}
          />
        );

      case 'me':
        return (
          <ProfileScreen
            student={student}
            cl={cl}
            sec={sec}
            team={team}
            myRegisteredWingPrograms={myRegisteredWingPrograms}
            myProgramsList={myProgramsList}
            myUnionWins={myUnionWins}
            myCertificates={myCertificates}
            myReceipts={myReceipts}
            totalPaid={totalPaid}
            balanceDue={balanceDue}
            isDark={isDark}
            setIsDark={setIsDark}
            onViewReceipt={(rec) => setViewingReceipt(rec)}
            onOpenActivityReport={() => handleNavigate('activity_report')}
            onBack={() => handleNavigate('home')}
          />
        );

      case 'notices':
        return (
          <NoticesScreen
            notices={notices}
            notifications={notifications}
            wings={wings}
            currentUser={currentUser}
            onBack={() => handleNavigate('home')}
            markNotificationRead={markNotificationRead}
          />
        );

      case 'activity_report':
        return (
          <div className="space-y-6 pb-8 select-none">
            <Hero
              variant="inner"
              hasOverlap={false}
              title={tr('Participation Report', 'പ്രതിമാസ റിപ്പോർട്ട്')}
              subtitle={tr('Monthly activity history across wings and summits', 'വിവിധ വിംഗുകളിലെ പങ്കാളിത്ത രേഖകൾ')}
              onBack={() => handleNavigate('me')}
            />
            <div className="px-4 sm:px-6">
              <StudentPersonalActivityReport
                student={student}
                currentClass={cl}
                currentTeam={team}
              />
            </div>
          </div>
        );

      case 'home':
      default:
        return (
          <StudentHomeScreen
            student={student}
            cl={cl}
            sec={sec}
            wings={wings}
            wingPrograms={wingPrograms}
            unionOfficials={unionOfficials}
            students={students}
            unreadCount={unreadCount}
            team={team}
            banners={banners}
            instagramPosts={instagramPosts}
            addBanner={addBanner}
            deleteBanner={deleteBanner}
            currentUser={currentUser}
            onNavigate={handleNavigate}
            onOpenNotifications={() => handleNavigate('notices')}
            registerForWingProgram={registerForWingProgram}
            cancelWingProgramRegistration={cancelWingProgramRegistration}
          />
        );
    }
  };

  return (
    <>
      <AppShell
        role="student"
        activeTab={activeShellTab}
        onTabChange={handleShellTabChange}
        badges={studentBadges}
        appTitle="MUSF Union"
      >
        {renderScreen()}
      </AppShell>

      {/* Printable Official MUSF Subscription Voucher Modal */}
      {viewingReceipt && (
        <Modal
          isOpen={Boolean(viewingReceipt)}
          onClose={() => setViewingReceipt(null)}
          title="Official MUSF Subscription Receipt"
        >
          <div className="space-y-4 print:p-0">
            <div className="p-5 sm:p-6 rounded-[12px] bg-[#F7FAFD] border border-[#0E7C86]/30 text-slate-800 space-y-4">
              <div className="text-center pb-3 border-b border-slate-200 space-y-1">
                <span className="text-xs text-[#0E7C86] font-medium block">
                  Majlis Umariyya Students&apos; Federation (MUSF)
                </span>
                <h3 className="text-base font-semibold text-[#0F2A4A]">
                  Official Union Subscription Receipt
                </h3>
                <p className="text-xs text-slate-500">
                  Majlis Umariyya Wafy College • Puramannur
                </p>
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <div>
                  <span className="text-slate-500 block">Receipt no.</span>
                  <span className="font-semibold text-slate-900 text-sm tabular-nums">
                    #{viewingReceipt.receiptNo || viewingReceipt.id}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500 block">Date of issue</span>
                  <span className="font-medium text-slate-800 tabular-nums">
                    {viewingReceipt.date}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-[10px] bg-white border border-[#E2E8F0] space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Student name</span>
                  <span className="font-medium text-slate-900">
                    {viewingReceipt.studentName || student?.name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">CIC number</span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    {viewingReceipt.studentCic || student?.cicNo}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Months credited</span>
                  <span className="font-medium text-[#0E7C86]">
                    {Array.isArray(viewingReceipt.months)
                      ? viewingReceipt.months.join(', ')
                      : viewingReceipt.month}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-[10px] bg-[#E8F6EE] border border-[#16A34A]/20 flex items-center justify-between">
                <div>
                  <span className="text-xs text-[#16A34A] font-medium block">
                    Amount received
                  </span>
                  <span className="text-xs text-slate-600">
                    Rupees {Number(viewingReceipt.amount).toLocaleString('en-IN')} Only
                  </span>
                </div>
                <span className="text-2xl font-semibold text-[#16A34A] tabular-nums">
                  ₹{Number(viewingReceipt.amount).toLocaleString('en-IN')}
                </span>
              </div>

              <div className="pt-3 flex items-end justify-between text-xs border-t border-slate-200">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-[#E6F4F5] text-[#0E7C86] text-xs font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Verified voucher</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Payment: {viewingReceipt.paymentMethod || 'Cash'}
                  </p>
                </div>

                <div className="text-right space-y-0.5">
                  <span className="text-xs font-medium text-slate-900 block">
                    {viewingReceipt.issuedBy || 'Union Treasurer'}
                  </span>
                  <span className="text-xs text-slate-500 block">
                    Union Treasurer • MUSF
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setViewingReceipt(null)}
                className="px-4 py-2 rounded-[10px] border border-[#E2E8F0] text-slate-700 text-xs font-medium hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Voucher</span>
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
};

export default StudentDashboard;
