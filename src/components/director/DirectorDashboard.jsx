import React, { useState, useMemo } from 'react';
import {
  Users,
  Calendar,
  Award,
  TrendingUp,
  Search,
  BarChart3,
  Layers,
  CheckCircle2,
  FileText,
  Sparkles,
  LogOut
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { AppShell } from '../ui/AppShell';
import { DriveAvatar } from '../common/DriveAvatar';

export const DirectorDashboard = () => {
  const {
    students = [],
    teams = [],
    wings = [],
    programs = [],
    wingPrograms = [],
    entries = [],
    marks = [],
    attendance = [],
    classesMap = {},
    settings = {}
  } = useApp();
  const { currentUser, logout } = useAuth();

  const [activeTab, setActiveTab] = useState('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState('all');

  // 1. Union KPIs
  const kpis = useMemo(() => {
    const totalStudents = students.length;
    const totalPrograms = programs.length + wingPrograms.length;

    const participatingIds = new Set();
    entries.forEach((e) => {
      if (e.studentId) participatingIds.add(e.studentId);
      if (Array.isArray(e.members)) e.members.forEach((m) => participatingIds.add(m));
      if (Array.isArray(e.memberIds)) e.memberIds.forEach((m) => participatingIds.add(m));
    });
    wingPrograms.forEach((wp) => {
      (wp.participants || []).forEach((p) => {
        if (p?.studentId) participatingIds.add(p.studentId);
        else if (typeof p === 'string') participatingIds.add(p);
      });
    });

    const participationRate =
      totalStudents > 0 ? Math.round((participatingIds.size / totalStudents) * 100) : 0;

    // Leading Team
    const teamPoints = {};
    (teams || []).forEach((t) => {
      teamPoints[t.id] = 0;
    });
    marks.forEach((m) => {
      if (m.teamId && teamPoints[m.teamId] !== undefined) {
        teamPoints[m.teamId] += Number(m.points || m.finalMark || 0);
      }
    });
    let leadingTeam = teams[0]?.name || '—';
    let maxTeamPts = -1;
    (teams || []).forEach((t) => {
      if ((teamPoints[t.id] || 0) > maxTeamPts) {
        maxTeamPts = teamPoints[t.id] || 0;
        leadingTeam = t.name;
      }
    });

    // Wing Performance
    const wingStats = (wings || []).map((w) => {
      const wProgs = wingPrograms.filter((wp) => wp.wingId === w.id);
      const isFineArts = w.isSummitModule || w.id === 'fine_arts' || String(w.name || '').toLowerCase().includes('fine art');
      const progCount = wProgs.length + (isFineArts ? programs.length : 0);
      const partCount =
        wProgs.reduce((acc, wp) => acc + (Array.isArray(wp.participants) ? wp.participants.length : 0), 0) +
        (isFineArts ? entries.length : 0);
      const docsCount = Array.isArray(w.documents) ? w.documents.length : 0;
      const activityScore = progCount * 10 + partCount * 2 + docsCount * 5;
      return {
        id: w.id,
        name: w.shortName || w.name,
        progCount,
        partCount,
        docsCount,
        activityScore
      };
    });

    const sortedWings = [...wingStats].sort((a, b) => b.activityScore - a.activityScore);
    const leadingWing = sortedWings[0]?.name || '—';

    return {
      totalStudents,
      totalPrograms,
      participationRate,
      leadingTeam,
      leadingWing,
      wingStats: sortedWings
    };
  }, [students, programs, wingPrograms, entries, teams, marks, wings]);

  const maxWingScore = useMemo(
    () => Math.max(1, ...kpis.wingStats.map((w) => w.activityScore)),
    [kpis.wingStats]
  );

  // 2. Student-wise Participation
  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => {
        if (selectedClassFilter !== 'all' && s.classId !== selectedClassFilter) return false;
        if (!q) return true;
        return (
          String(s.name || '').toLowerCase().includes(q) ||
          String(s.cicNo || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 80);
  }, [students, searchQuery, selectedClassFilter]);

  const classOptions = useMemo(() => {
    const ids = Array.from(new Set(students.map((s) => s.classId).filter(Boolean)));
    return ids.map((id) => ({ id, name: classesMap[id]?.name || id }));
  }, [students, classesMap]);

  return (
    <AppShell
      role="director"
      hideSidebar
      activeTab={activeTab}
      onTabChange={setActiveTab}
      appTitle={settings?.unionName || 'MUSF Union'}
      userName={currentUser?.name || 'Union Director'}
      userRoleLabel={currentUser?.designation || 'Union Director'}
      navItems={[
        { id: 'overview', label: 'Overview', icon: TrendingUp },
        { id: 'wings', label: 'Wings', icon: BarChart3 },
        { id: 'students', label: 'Students', icon: Users },
        { id: 'me', label: 'Profile', icon: Sparkles }
      ]}
    >
      <div className="max-w-5xl mx-auto px-3 sm:px-6 pt-3 pb-28 space-y-5 w-full max-w-full overflow-x-clip">
        {/* Sticky Top Header Bar */}
        <div className="sticky top-0 z-30 -mx-3 sm:-mx-6 px-3 sm:px-6 py-3 bg-[#FAF7F2]/95 dark:bg-[#0B1320]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <DriveAvatar
              src={currentUser?.photoUrl || ''}
              name={currentUser?.name || 'Union Director'}
              size="md"
              className="ring-2 ring-[#0E7C86]/30 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#0E7C86]">
                Union Overview • Director
              </div>
              <h1 className="text-base sm:text-lg font-extrabold text-[#0F2A4A] dark:text-white truncate">
                {currentUser?.name || 'Union Director'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {['overview', 'wings', 'students'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setActiveTab(t)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize cursor-pointer transition ${
                  activeTab === t
                    ? 'bg-[#0E7C86] text-white shadow-xs'
                    : 'bg-white dark:bg-[#0F1B2B] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/[0.1]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* OVERVIEW KPIs */}
        {activeTab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08]">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <Users className="w-4 h-4 text-[#0E7C86]" />
                  <span>Total Students</span>
                </div>
                <div className="text-2xl font-extrabold text-[#0F2A4A] dark:text-white mt-1 tabular-nums">
                  {kpis.totalStudents}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08]">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <Calendar className="w-4 h-4 text-[#0E7C86]" />
                  <span>Programs</span>
                </div>
                <div className="text-2xl font-extrabold text-[#0F2A4A] dark:text-white mt-1 tabular-nums">
                  {kpis.totalPrograms}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08]">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  <span>Participation</span>
                </div>
                <div className="text-2xl font-extrabold text-[#0E7C86] mt-1 tabular-nums">
                  {kpis.participationRate}%
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08]">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <Award className="w-4 h-4 text-amber-500" />
                  <span>Leading</span>
                </div>
                <div className="text-sm font-extrabold text-[#0F2A4A] dark:text-white mt-1 truncate">
                  {kpis.leadingTeam}
                </div>
                <div className="text-[11px] font-semibold text-[#0E7C86] truncate">
                  Wing: {kpis.leadingWing}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* WING CHARTS */}
        {(activeTab === 'overview' || activeTab === 'wings') && (
          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-extrabold text-[#0F2A4A] dark:text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#0E7C86]" />
                <span>Wing Performance Comparison</span>
              </h2>
              <span className="text-[11px] font-bold text-slate-500">{kpis.wingStats.length} Wings</span>
            </div>

            <div className="space-y-3">
              {kpis.wingStats.map((w) => {
                const pct = Math.max(4, Math.round((w.activityScore / maxWingScore) * 100));
                return (
                  <div key={w.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#0F2A4A] dark:text-white truncate">{w.name}</span>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500 shrink-0 tabular-nums">
                        <span>{w.progCount} prog</span>
                        <span>{w.partCount} part</span>
                        <span className="inline-flex items-center gap-0.5">
                          <FileText className="w-3 h-3" /> {w.docsCount}
                        </span>
                        <span className="font-extrabold text-[#0E7C86]">{w.activityScore} pts</span>
                      </div>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#0E7C86] to-[#14B8A6] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STUDENT-WISE PARTICIPATION */}
        {(activeTab === 'overview' || activeTab === 'students') && (
          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-sm sm:text-base font-extrabold text-[#0F2A4A] dark:text-white">
                Student-wise Participation &amp; Results
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search student or CIC..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B1320] text-xs"
                  />
                </div>
                <select
                  value={selectedClassFilter}
                  onChange={(e) => setSelectedClassFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B1320] text-xs font-semibold"
                >
                  <option value="all">All Classes</option>
                  {classOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {filteredStudents.map((st) => {
                const stEntries = entries.filter(
                  (e) =>
                    e.studentId === st.id ||
                    (Array.isArray(e.members) && e.members.includes(st.id)) ||
                    (Array.isArray(e.memberIds) && e.memberIds.includes(st.id))
                );
                const stMarks = marks.filter((m) => m.studentId === st.id);
                const stAtt = attendance.filter((a) => a.studentId === st.id);
                const presentAtt = stAtt.filter((a) => a.status === 'P' || a.status === 'present').length;

                return (
                  <div key={st.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <DriveAvatar src={st.photoUrl || ''} name={st.name} size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-[#0F2A4A] dark:text-white truncate">
                          {st.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          CIC {st.cicNo || '—'} &bull; {classesMap[st.classId]?.name || 'Class'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 text-[11px] font-bold">
                      <span className="px-2 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-[#0E7C86]">
                        {stEntries.length} prog
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300">
                        {stMarks.length} graded
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-emerald-600">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {presentAtt}/{stAtt.length || 0}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* PROFILE / SIGN OUT */}
        {activeTab === 'me' && (
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <DriveAvatar src={currentUser?.photoUrl || ''} name={currentUser?.name || 'Director'} size="lg" />
              <div className="min-w-0">
                <div className="text-base font-extrabold text-[#0F2A4A] dark:text-white truncate">
                  {currentUser?.name || 'Union Director'}
                </div>
                <div className="text-xs text-slate-500">
                  {currentUser?.designation || 'Union Director'} &bull; Staff Account
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
};
