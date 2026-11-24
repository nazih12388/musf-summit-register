import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { routeVariants } from './motion';
import { Hero } from './ui/Hero';
import { Modal } from '../common/Modal';
import {
  LayoutDashboard,
  Receipt,
  Folder,
  Calendar,
  Trophy,
  User,
  Check,
  Clock,
  Eye,
  Printer,
  ShieldCheck
} from 'lucide-react';

// Modular Student Screens
import { StudentHomeScreen } from './screens/StudentHomeScreen';
import { WingsListScreen } from './screens/WingsListScreen';
import { ProgramsScreen } from './screens/ProgramsScreen';
import { MyPrizesScreen } from './screens/MyPrizesScreen';
import { CertificatesScreen } from './screens/CertificatesScreen';
import { UnionLeadersScreen } from './screens/UnionLeadersScreen';
import { NoticesScreen } from './screens/NoticesScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { FineArtsSummitScreen } from './screens/FineArtsSummitScreen';
import { StudentPersonalActivityReport } from './StudentPersonalActivityReport';

export { StudentPersonalActivityReport } from './StudentPersonalActivityReport';

export const StudentDashboard = ({ activeTab, setActiveTab }) => {
  const { currentUser } = useAuth();
  const { lang, tr, t } = useLanguage();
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
    addBanner,
    deleteBanner,
    registerForWingProgram,
    cancelWingProgramRegistration,
    markNotificationRead,
    subscriptions = []
  } = useApp();

  // Screen navigation state (synced with activeTab prop if provided)
  const [internalTab, setInternalTab] = useState('overview');
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));
  const [viewingReceipt, setViewingReceipt] = useState(null);

  // Normalizer for screen keys across bottom dock, tabs, and quick access tiles
  const normalizeTabKey = (key) => {
    if (!key) return 'overview';
    if (key === 'dashboard') return 'overview';
    if (key === 'fees' || key === 'subscription' || key === 'subscriptions' || key === 'treasury') return 'subscriptions';
    if (key === 'union_prizes') return 'prizes';
    if (key === 'fine_arts_summit') return 'summit';
    if (key === 'executives' || key === 'officials') return 'leaders';
    if (key === 'college_sports') return 'sports';
    if (key === 'report' || key === 'personal_report' || key === 'activity_report') return 'activity_report';
    return key;
  };

  // Sync internalTab when activeTab prop changes
  useEffect(() => {
    if (activeTab) {
      setInternalTab(normalizeTabKey(activeTab));
    }
  }, [activeTab]);

  const handleNavigate = (targetScreen) => {
    const screenKey = normalizeTabKey(targetScreen);
    setInternalTab(screenKey);
    if (typeof setActiveTab === 'function') {
      setActiveTab(screenKey === 'overview' ? 'dashboard' : screenKey);
    }
  };

  const handleToggleDark = () => {
    const next = !isDark;
    setIsDark(next);
    if (next) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('musf_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('musf_theme', 'light');
    }
  };

  // Resolve Student Record
  const student = useMemo(() => {
    return (students || []).find(s =>
      s?.id === currentUser?.id ||
      s?.id === currentUser?.studentId ||
      s?.cicNo === currentUser?.username ||
      s?.cicNo === currentUser?.cicNo
    ) || students[0] || null;
  }, [students, currentUser]);

  const studentCic = student?.cicNo || currentUser?.cicNo || '';
  const studentId = student?.id || currentUser?.studentId || '';

  const myReceipts = useMemo(() => {
    return (subscriptions || []).filter(sub => {
      const matchCic = studentCic && (sub.studentCicNo === studentCic || sub.studentCic === studentCic);
      const matchId = studentId && (sub.studentId === studentId);
      const matchName = student?.name && sub.studentName && sub.studentName.toLowerCase().trim() === student.name.toLowerCase().trim();
      return matchCic || matchId || matchName;
    });
  }, [subscriptions, studentCic, studentId, student?.name]);

  const totalPaid = useMemo(() => {
    return myReceipts.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  }, [myReceipts]);

  // Annual Subscription target: ₹1,000 per year
  const totalTarget = 1000;
  const balanceDue = Math.max(0, totalTarget - totalPaid);

  const upcomingCount = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return (wingPrograms || []).filter(p => p.type !== 'meeting' && (p.status === 'upcoming' || p.date >= today)).length;
  }, [wingPrograms]);

  const studentDockTabs = useMemo(() => [
    { id: 'overview', label: tr('Home', 'ഹോം'), icon: LayoutDashboard },
    { id: 'wings', label: tr('Wings', 'വിംഗുകൾ'), icon: Folder, badge: wings.length || undefined },
    { id: 'programs', label: tr('Programs', 'പരിപാടികൾ'), icon: Calendar, badge: upcomingCount || undefined },
    { id: 'subscriptions', label: tr('Me & Receipts', 'വരിസംഖ്യ / മീ'), icon: Receipt, badge: balanceDue > 0 ? `₹${balanceDue}` : undefined }
  ], [tr, wings.length, upcomingCount, balanceDue]);

  const team = useMemo(() => (teams || []).find(t => t?.id === student?.teamId), [teams, student]);
  const cl = useMemo(() => (classes || []).find(c => c?.id === student?.classId), [classes, student]);
  const sec = useMemo(() => (sections || []).find(s => s?.id === (cl?.sectionId || student?.sectionId)), [sections, cl, student]);
  const fieldsMap = useMemo(() => Object.fromEntries((fields || []).map(f => [f?.id, f])), [fields]);
  const summitsMap = useMemo(() => Object.fromEntries((summits || []).map(s => [s?.id, s])), [summits]);

  // Programs the student has registered for across Union Wings
  const myRegisteredWingPrograms = useMemo(() => {
    if (!student) return [];
    const list = [];
    (wingPrograms || []).forEach(p => {
      const reg = (p.registeredStudents || []).find(r => r.studentId === student.id || r.cicNo === student.cicNo);
      if (reg) {
        const wing = (wings || []).find(w => w.id === p.wingId);
        list.push({
          program: p,
          wing,
          registration: reg
        });
      }
    });
    return list;
  }, [wingPrograms, wings, student]);

  // My competition wins across all union wings
  const myUnionWins = useMemo(() => {
    if (!student) return [];
    const wins = [];

    (wingPrograms || []).forEach(p => {
      if (!p.winners) return;
      const wing = (wings || []).find(w => w.id === p.wingId);

      if (p.winners.firstPlace && (p.winners.firstPlace.studentId === student.id || p.winners.firstPlace.cicNo === student.cicNo)) {
        wins.push({
          program: p,
          wing,
          place: '1st',
          placeLabel: 'First place',
          points: p.winners.firstPlace.points || 10,
          remarks: p.winners.remarks
        });
      } else if (p.winners.secondPlace && (p.winners.secondPlace.studentId === student.id || p.winners.secondPlace.cicNo === student.cicNo)) {
        wins.push({
          program: p,
          wing,
          place: '2nd',
          placeLabel: 'Second place',
          points: p.winners.secondPlace.points || 7,
          remarks: p.winners.remarks
        });
      } else if (p.winners.thirdPlace && (p.winners.thirdPlace.studentId === student.id || p.winners.thirdPlace.cicNo === student.cicNo)) {
        wins.push({
          program: p,
          wing,
          place: '3rd',
          placeLabel: 'Third place',
          points: p.winners.thirdPlace.points || 5,
          remarks: p.winners.remarks
        });
      }
    });

    return wins;
  }, [wingPrograms, wings, student]);

  // Official Merit Certificates from Wings, Summits & Direct Certs
  const myCertificates = useMemo(() => {
    if (!student) return [];

    // 1. Direct certificates
    const directCerts = (certificates || [])
      .filter(c => {
        const matchesStudent = c.studentId === student.id || (student.cicNo && c.cicNo === student.cicNo);
        const isPublished = c.isPublished !== false;
        return matchesStudent && isPublished;
      })
      .map(c => ({
        ...c,
        awardTitle: c.awardTitle || c.title || `${c.wingName || 'Union'} Certificate`,
        issueDate: c.issueDate || c.issuedDate || c.createdAt || new Date().toISOString().slice(0, 10)
      }));

    // 2. Wing competitions prizes / winners
    const wingPrizes = [];
    (wingPrograms || []).forEach(p => {
      const w = (wings || []).find(x => x.id === p.wingId);
      const wName = w?.name || 'Union Wing';
      const wShort = w?.shortName || w?.name || 'Wing';

      if (p.winners) {
        const checkWinner = (entry, place) => {
          if (!entry) return;
          const isMatch = entry.studentId === student.id ||
            (entry.cicNo && entry.cicNo === student.cicNo) ||
            (entry.name && student.name && entry.name.toLowerCase().trim() === student.name.toLowerCase().trim());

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
              place: place,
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
    wingPrizes.forEach(wp => {
      const exists = combined.some(c =>
        c.id === wp.id ||
        (c.programId && c.programId === wp.programId && c.place === wp.place)
      );
      if (!exists) {
        combined.push(wp);
      }
    });

    return combined;
  }, [certificates, wingPrograms, wings, student, cl, team]);

  // Fine Arts Summit Registered programs & published results
  const myProgramsList = useMemo(() => {
    const list = [];
    (programs || []).forEach(prog => {
      const sm = summitsMap[prog.summitId];
      if (prog.status === 'draft' || prog.status === 'planned') return;
      if (sm && sm.status === 'planned') return;

      const progEntries = entries.filter(e => e.programId === prog.id);
      const isEnrolled = progEntries.some(e => e.studentId === student?.id || (e.memberIds && e.memberIds.includes(student?.id)));

      if (isEnrolled) {
        const results = programResultsMap[prog.id] || [];
        const res = results.find(r => r.studentId === student?.id || (r.memberIds && r.memberIds.includes(student?.id)));
        const isPublished = prog.status === 'published';
        const fld = fieldsMap[prog.fieldId];

        list.push({
          program: prog,
          fieldName: fld?.name || prog.category || 'General',
          summitName: sm?.name || 'Summit',
          isPublished,
          obtainedMark: isPublished ? res?.finalMark : null,
          maxMarks: prog.maxMarks || 10,
          marksPercentage: isPublished && res ? res.percentage : null,
          grade: isPublished ? res?.grade : '-',
          position: isPublished ? res?.position : '-',
          rank: isPublished ? res?.rank : null
        });
      }
    });
    return list;
  }, [programs, entries, programResultsMap, student, fieldsMap, summitsMap]);

  // Unread notifications calculation
  const unreadCount = useMemo(() => {
    return (notifications || []).filter(n => {
      const isTargeted = !n.userId ||
        n.userId === 'all' ||
        n.userId === currentUser?.id ||
        n.userId === currentUser?.studentId ||
        n.userId === currentUser?.username ||
        (n.userId === 'students' && currentUser?.role === 'student');

      if (!isTargeted) return false;
      const readBy = Array.isArray(n.readBy) ? n.readBy : [];
      const hasRead = readBy.includes(currentUser?.id) ||
        readBy.includes(currentUser?.studentId) ||
        readBy.includes(currentUser?.username);

      return !n.read && !hasRead;
    }).length;
  }, [notifications, currentUser]);

  if (!student) {
    return (
      <div className="p-8 text-center bg-white dark:bg-[#0F1B2B] rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 max-w-md mx-auto my-12">
        <p className="text-slate-800 dark:text-slate-200 font-bold text-sm">No student account found</p>
        <p className="text-xs text-slate-500">Please enroll students in the Admin Console or log in with a valid student CIC number.</p>
      </div>
    );
  }

  // Active Screen View
  const renderCurrentScreen = () => {
    switch (internalTab) {
      case 'wings':
        return (
          <WingsListScreen
            wings={wings}
            wingPrograms={wingPrograms}
            unionOfficials={unionOfficials}
            onBack={() => handleNavigate('overview')}
            onOpenDrawer={() => setDrawerOpen(true)}
            onNavigate={handleNavigate}
          />
        );

      case 'sports':
        return (
          <WingsListScreen
            wings={wings}
            wingPrograms={wingPrograms}
            unionOfficials={unionOfficials}
            initialWingId="sports"
            onBack={() => handleNavigate('overview')}
            onOpenDrawer={() => setDrawerOpen(true)}
            onNavigate={handleNavigate}
          />
        );

      case 'programs':
        return (
          <ProgramsScreen
            student={student}
            wings={wings}
            wingPrograms={wingPrograms}
            onBack={() => handleNavigate('overview')}
            registerForWingProgram={registerForWingProgram}
            cancelWingProgramRegistration={cancelWingProgramRegistration}
          />
        );

      case 'prizes':
        return (
          <MyPrizesScreen
            student={student}
            myUnionWins={myUnionWins}
            myProgramsList={myProgramsList}
            onBack={() => handleNavigate('overview')}
            onNavigate={handleNavigate}
          />
        );

      case 'certificates':
        return (
          <CertificatesScreen
            student={student}
            certificates={myCertificates}
            cl={cl}
            team={team}
            onBack={() => handleNavigate('overview')}
          />
        );

      case 'leaders':
        return (
          <UnionLeadersScreen
            unionOfficials={unionOfficials}
            wings={wings}
            onBack={() => handleNavigate('overview')}
          />
        );

      case 'notices':
        return (
          <NoticesScreen
            notices={notices}
            notifications={notifications}
            wings={wings}
            currentUser={currentUser}
            onBack={() => handleNavigate('overview')}
            markNotificationRead={markNotificationRead}
          />
        );

      case 'summit':
        return (
          <FineArtsSummitScreen
            summits={summits}
            student={student}
            team={team}
            teamStandings={teamStandings}
            studentStandings={studentStandings}
            myProgramsList={myProgramsList}
            onBack={() => handleNavigate('overview')}
            onNavigate={handleNavigate}
          />
        );

      case 'profile':
        return (
          <ProfileScreen
            student={student}
            cl={cl}
            sec={sec}
            team={team}
            myRegisteredWingPrograms={myRegisteredWingPrograms}
            myProgramsList={myProgramsList}
            onBack={() => handleNavigate('overview')}
            onNavigate={handleNavigate}
          />
        );

      case 'subscriptions':
        return (
          <div className="space-y-6 pb-28 select-none">
            <Hero
              variant="inner"
              title={tr('Union Monthly Subscription', 'യൂണിയൻ പ്രതിമാസ വരിസംഖ്യ')}
              subtitle={tr('Official Fees & Verified Receipts : 2026–2027', 'വരിസംഖ്യയും രസീതുകളും')}
              onBack={() => handleNavigate('overview')}
            />
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
              {/* Subscription Overview Card */}
              <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-br from-white via-teal-50/20 to-amber-50/20 dark:from-[#0C1929] dark:via-[#0F2238] dark:to-[#142334] border border-teal-200/80 dark:border-teal-800/60 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-teal-100 dark:border-teal-900/40">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-[#0E7C86] text-white flex items-center justify-center font-bold shadow-xs">
                      <Receipt className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base sm:text-lg font-black text-[#07244C] dark:text-white leading-tight">
                        {tr('Student Subscription Status', 'വിദ്യാർത്ഥി വരിസംഖ്യാ വിവരങ്ങൾ')}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {tr('Academic Term 2026–2027 • Annual ₹1,000 Subscription Requirement', 'പ്രതിവർഷ വരിസംഖ്യ: ₹1,000')}
                      </p>
                    </div>
                  </div>

                  <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider self-start sm:self-center ${
                    balanceDue === 0
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                  }`}>
                    {balanceDue === 0 ? tr('All Cleared', 'പൂർത്തിയായി') : tr('Pending Due', 'ബാക്കി ഉണ്ട്')}
                  </span>
                </div>

                {/* Prominent Paid & Due Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="p-4 rounded-2xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-300/80 dark:border-emerald-700/60 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 block">
                        {tr('എത്ര കൊടുത്തു (Total Paid)', 'എത്ര കൊടുത്തു')}
                      </span>
                      <span className="text-2xl sm:text-3xl font-black text-emerald-900 dark:text-emerald-200 font-mono tracking-tight mt-1 block">
                        ₹{totalPaid.toLocaleString('en-IN')}
                      </span>
                      <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium mt-0.5 block">
                        {myReceipts.length} {tr('verified receipt vouchers', 'അംഗീകൃത രസീതുകൾ')}
                      </span>
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                      <Check className="w-6 h-6 stroke-[3]" />
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-amber-500/10 dark:bg-amber-500/15 border border-amber-300/80 dark:border-amber-700/60 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-amber-800 dark:text-amber-300 block">
                        {tr('എത്ര കൊടുക്കാൻ ഉണ്ട് (Remaining Due)', 'എത്ര കൊടുക്കാൻ ഉണ്ട്')}
                      </span>
                      <span className="text-2xl sm:text-3xl font-black text-amber-900 dark:text-amber-200 font-mono tracking-tight mt-1 block">
                        ₹{balanceDue.toLocaleString('en-IN')}
                      </span>
                      <span className="text-[11px] text-amber-700 dark:text-amber-400 font-medium mt-0.5 block">
                        {balanceDue === 0 ? tr('No pending dues', 'ബാക്കി തുകയില്ല') : tr('2026-2027 Academic Commitment', '2026-2027 വരിസംഖ്യ')}
                      </span>
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                      <Clock className="w-6 h-6" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Unlocked Receipts List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-[#0F2A4A] dark:text-white flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-[#0E7C86]" />
                    <span>{tr('Unlocked & Verified Official Receipts', 'അംഗീകൃത രസീതുകൾ')}</span>
                  </h3>
                  <span className="text-xs text-slate-400 font-mono">
                    {myReceipts.length} {tr('issued', 'രസീതുകൾ')}
                  </span>
                </div>

                {myReceipts.length === 0 ? (
                  <div className="p-8 rounded-3xl bg-white dark:bg-[#0D1929] border border-slate-200 dark:border-slate-800 text-center space-y-2">
                    <Receipt className="w-10 h-10 text-slate-300 mx-auto" />
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      {tr('No subscription receipts unlocked yet.', 'ഇതുവരെ രസീതുകൾ ലഭ്യമായിട്ടില്ല.')}
                    </p>
                    <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                      {tr('Pay your annual ₹1,000 subscription to the designated Union Treasurer to record your payment and unlock official receipts.', 'നിങ്ങളുടെ വാർഷിക ₹1,000 വരിസംഖ്യ യൂണിയൻ ട്രഷററെ ഏൽപ്പിച്ച് രസീത് ലഭ്യമാക്കുക.')}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {myReceipts.map(rec => (
                      <div
                        key={rec.id}
                        className="p-4 rounded-2xl bg-white dark:bg-[#0D1929] border border-slate-200 dark:border-slate-800 shadow-2xs hover:shadow-xs transition space-y-3 flex flex-col justify-between"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-mono font-bold text-[#0E7C86] uppercase">
                              Receipt #{rec.receiptNo || rec.id}
                            </span>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                              {Array.isArray(rec.months) ? rec.months.join(', ') : (rec.month || 'Monthly Subscription')}
                            </h4>
                            <span className="text-[11px] text-slate-400 font-mono block">
                              Date: {rec.date} &bull; Mode: {rec.paymentMethod || 'Cash'}
                            </span>
                          </div>
                          <span className="text-lg font-black font-mono text-emerald-600 dark:text-emerald-400">
                            ₹{Number(rec.amount).toLocaleString('en-IN')}
                          </span>
                        </div>

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                          <span className="text-[10px] text-slate-400">
                            Issued by: <strong className="text-slate-600 dark:text-slate-300">{rec.issuedBy || 'Treasurer'}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => setViewingReceipt(rec)}
                            className="px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 text-[#0E7C86] dark:text-teal-300 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{tr('View Voucher', 'രസീത് കാണുക')}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );

      case 'activity_report':
        return (
          <div className="space-y-6 pb-28 select-none">
            <Hero
              variant="inner"
              title="Participation & Activity Report"
              subtitle="Monthly participation history across wings and summits"
              onBack={() => handleNavigate('overview')}
            />
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
              <StudentPersonalActivityReport
                student={student}
                currentClass={cl}
                currentTeam={team}
              />
            </div>
          </div>
        );

      case 'overview':
      default:
        return (
          <div className="pb-28">
            <StudentHomeScreen
              student={student}
              cl={cl}
              sec={sec}
              wings={wings}
              wingPrograms={wingPrograms}
              unionOfficials={unionOfficials}
              students={students}
              myRegisteredWingPrograms={myRegisteredWingPrograms}
              myUnionWins={myUnionWins}
              myCertificates={myCertificates}
              mySummitEntries={myProgramsList}
              notifications={notifications}
              unreadCount={unreadCount}
              team={team}
              banners={banners}
              addBanner={addBanner}
              deleteBanner={deleteBanner}
              currentUser={currentUser}
              subscriptions={subscriptions}
              onNavigate={handleNavigate}
              onOpenDrawer={() => handleNavigate('profile')}
              onOpenNotifications={() => handleNavigate('notices')}
              registerForWingProgram={registerForWingProgram}
              cancelWingProgramRegistration={cancelWingProgramRegistration}
            />
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FB] dark:bg-[#080E18] text-slate-800 dark:text-slate-100 transition-colors duration-200">
      {/* Route animated screen switcher */}
      <AnimatePresence mode="wait">
        <motion.div
          key={internalTab}
          variants={routeVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          className="w-full max-w-5xl mx-auto"
        >
          {renderCurrentScreen()}
        </motion.div>
      </AnimatePresence>

      {/* FLOATING BOTTOM PILL DOCK FOR STUDENTS (Standard App Navigation) */}
      <nav
        aria-label="Student Floating Dock"
        className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 select-none pointer-events-auto"
      >
        <div className="relative flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full bg-white/92 dark:bg-[#0B1522]/92 backdrop-blur-2xl border border-slate-200/90 dark:border-slate-700/80 shadow-[0_12px_36px_rgba(15,42,74,0.18)] dark:shadow-[0_14px_40px_rgba(0,0,0,0.6)]">
          {studentDockTabs.map(tab => {
            const Icon = tab.icon;
            const isActive = internalTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleNavigate(tab.id)}
                className={`relative flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full text-xs font-bold transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800/60'
                }`}
                title={tab.label}
              >
                {isActive && (
                  <motion.div
                    layoutId="studentActiveDockPill"
                    className="absolute inset-0 rounded-full bg-gradient-to-r from-[#0F2A4A] to-[#0E7C86] shadow-md shadow-blue-950/25"
                    transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                  />
                )}
                <Icon className={`relative z-10 w-4 h-4 shrink-0 ${isActive ? 'text-teal-300' : 'text-slate-500 dark:text-slate-400'}`} strokeWidth={isActive ? 2.5 : 2} />
                <span className={`relative z-10 hidden md:inline leading-none ${isActive ? 'text-white' : ''}`}>
                  {tab.label}
                </span>
                {tab.badge !== undefined && (
                  <span className={`relative z-10 text-[9px] px-1.5 py-0.2 rounded-full font-black leading-tight ${
                    isActive ? 'bg-white/20 text-white' : 'bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-300'
                  }`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* OFFICIAL PRINTABLE VOUCHER MODAL */}
      {viewingReceipt && (
        <Modal
          isOpen={Boolean(viewingReceipt)}
          onClose={() => setViewingReceipt(null)}
          title="Official MUSF Subscription Receipt"
        >
          <div className="space-y-4 print:p-0">
            <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-b from-[#F7FAFD] to-white border-2 border-[#0E7C86]/30 text-slate-800 space-y-4 shadow-xs">
              <div className="text-center pb-3 border-b border-slate-200 space-y-1">
                <span className="text-[10px] font-mono tracking-widest text-[#0E7C86] font-extrabold uppercase">
                  MAJLIS UMARIYYA STUDENTS' FEDERATION (MUSF)
                </span>
                <h3 className="text-base font-black text-[#07244C] tracking-tight">
                  OFFICIAL UNION SUBSCRIPTION RECEIPT
                </h3>
                <p className="text-[11px] text-slate-500 font-medium">
                  Majlis Umariyya Wafy College &bull; Puramannur
                </p>
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <div>
                  <span className="text-slate-400 block text-[10px]">Receipt No.</span>
                  <span className="font-mono font-black text-slate-900 text-sm">
                    #{viewingReceipt.receiptNo || viewingReceipt.id}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 block text-[10px]">Date of Issue</span>
                  <span className="font-mono font-semibold text-slate-800">
                    {viewingReceipt.date}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Student Name:</span>
                  <span className="font-bold text-slate-900">{viewingReceipt.studentName || student?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">CIC Number:</span>
                  <span className="font-mono font-bold text-slate-900">{viewingReceipt.studentCic || student?.cicNo}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Months Credited:</span>
                  <span className="font-bold text-[#0E7C86]">
                    {Array.isArray(viewingReceipt.months) ? viewingReceipt.months.join(', ') : viewingReceipt.month}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-emerald-800 font-bold block uppercase tracking-wider">
                    Amount Received
                  </span>
                  <span className="text-xs text-emerald-700 italic">
                    Rupees {Number(viewingReceipt.amount).toLocaleString('en-IN')} Only
                  </span>
                </div>
                <span className="text-2xl font-black text-emerald-900 font-mono">
                  ₹{Number(viewingReceipt.amount).toLocaleString('en-IN')}
                </span>
              </div>

              <div className="pt-4 flex items-end justify-between text-xs border-t border-slate-200">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-teal-50 border border-teal-200 text-[#0E7C86] text-[10px] font-bold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Unlocked &amp; Verified</span>
                  </div>
                  <p className="text-[10px] text-slate-400">Payment: {viewingReceipt.paymentMethod || 'Cash'}</p>
                </div>

                <div className="text-right space-y-1">
                  <span className="text-xs font-bold text-slate-900 block">
                    {viewingReceipt.issuedBy || 'Union Treasurer'}
                  </span>
                  <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">
                    Union Treasurer &bull; MUSF
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setViewingReceipt(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#14919D] active:scale-95 text-white text-xs font-bold transition shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Voucher</span>
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
export default StudentDashboard;
