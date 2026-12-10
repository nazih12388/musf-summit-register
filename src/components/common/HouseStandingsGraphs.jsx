import React, { useMemo, useState } from 'react';
import { Trophy, TrendingUp, Users, Award, Calendar, Clock } from 'lucide-react';

const DEFAULT_TEAM_COLORS = ['#0E7C86', '#2563EB', '#D97706', '#7C3AED'];

export const HouseStandingsGraphs = ({
  summits = [],
  selectedSummitId: controlledSummitId,
  onSummitChange,
  teams = [],
  programs = [],
  entries = [],
  students = [],
  attendance = [],
  fields = [],
  programResultsMap = {},
  studentAttendanceMap = {},
  myTeamId = null,
  showSummitPicker = true,
  allowUnpublishedPreview = false
}) => {
  const visibleSummits = useMemo(
    () => (summits || []).filter((s) => s.status !== 'planned' && s.status !== 'cancelled'),
    [summits]
  );
  const [localSummitId, setLocalSummitId] = useState(
    () =>
      visibleSummits.find((s) => s.status === 'active' || s.status === 'open' || s.status === 'published')?.id ||
      visibleSummits[0]?.id ||
      ''
  );
  const activeSummitId = controlledSummitId !== undefined ? controlledSummitId : localSummitId;
  const handleSummitSelect = (id) => {
    if (typeof onSummitChange === 'function') {
      onSummitChange(id);
    } else {
      setLocalSummitId(id);
    }
  };

  const activeSummit = useMemo(
    () => visibleSummits.find((s) => s.id === activeSummitId) || visibleSummits[0] || null,
    [visibleSummits, activeSummitId]
  );
  const effectiveSummitId = activeSummit?.id || activeSummitId || '';
  const defaultSummitId = visibleSummits[0]?.id || summits[0]?.id || '';

  const fieldsMap = useMemo(
    () => Object.fromEntries((fields || []).map((f) => [f.id, f])),
    [fields]
  );

  const analytics = useMemo(() => {
    const summitProgs = (programs || []).filter(
      (p) =>
        (!effectiveSummitId || (p.summitId || defaultSummitId) === effectiveSummitId) &&
        p.status !== 'draft' &&
        p.status !== 'planned'
    );
    const publishedProgs = allowUnpublishedPreview
      ? summitProgs
      : summitProgs.filter((p) => p.status === 'published');

    const hasPublishedResults = publishedProgs.some(
      (p) => (programResultsMap[p.id] || []).length > 0
    );

    const isPresentLike = (st) => {
      const s = String(st || '').toLowerCase();
      return s === 'present' || s === 'late' || s === 'excused' || s === 'attended';
    };

    const rows = (teams || []).map((tm, idx) => {
      const color = tm.color || DEFAULT_TEAM_COLORS[idx % DEFAULT_TEAM_COLORS.length];
      const teamMembers = (students || []).filter((s) => s.teamId === tm.id);

      let totalPoints = 0;
      let pctSum = 0;
      let pctCount = 0;
      const gradeCounts = { A: 0, B: 0, C: 0, D: 0 };
      const skillPoints = {};
      const scoredProgIds = new Set();

      const nominatedProgIds = new Set(
        summitProgs
          .filter((p) => (entries || []).some((e) => e.programId === p.id && e.teamId === tm.id))
          .map((p) => p.id)
      );

      publishedProgs.forEach((prog) => {
        const resList = (programResultsMap[prog.id] || []).filter((r) => r.teamId === tm.id);
        const skillName = fieldsMap[prog.fieldId]?.name || prog.category || 'General';
        resList.forEach((r) => {
          scoredProgIds.add(prog.id);
          const maxM = Number(r.maxMarks || prog.maxMarks || 10);
          const finalMark = Number(r.finalMark ?? r.score ?? 0);
          const pts = Number(r.points ?? finalMark);
          const pct = r.percentage != null ? Number(r.percentage) : maxM > 0 ? (finalMark / maxM) * 100 : 0;
          const grade =
            r.grade && r.grade !== '-'
              ? r.grade
              : pct >= 90
                ? 'A'
                : pct >= 70
                  ? 'B'
                  : pct >= 50
                    ? 'C'
                    : 'D';

          totalPoints += pts;
          pctSum += pct;
          pctCount += 1;
          if (gradeCounts[grade] !== undefined) gradeCounts[grade] += 1;
          skillPoints[skillName] = (skillPoints[skillName] || 0) + pts;
        });
      });

      const avgMarksPct = pctCount > 0 ? pctSum / pctCount : 0;
      const overallGrade =
        pctCount === 0
          ? '—'
          : avgMarksPct >= 90
            ? 'A'
            : avgMarksPct >= 70
              ? 'B'
              : avgMarksPct >= 50
                ? 'C'
                : 'D';

      // Attendance comparison for this summit (or overall fallback)
      let teamAttPresent = 0;
      let teamAttTotal = 0;
      teamMembers.forEach((m) => {
        const summitAtt = (attendance || []).filter(
          (a) =>
            a.studentId === m.id &&
            (!effectiveSummitId || !a.summitId || a.summitId === effectiveSummitId)
        );
        if (summitAtt.length > 0) {
          teamAttPresent += summitAtt.filter((a) => isPresentLike(a.status)).length;
          teamAttTotal += Math.max(3, summitAtt.length);
        } else {
          const fallback = studentAttendanceMap[m.id];
          if (fallback && fallback.totalSessions > 0) {
            teamAttPresent += fallback.presentSessions || 0;
            teamAttTotal += fallback.totalSessions || 0;
          }
        }
      });
      const attendancePct = teamAttTotal > 0 ? (teamAttPresent / teamAttTotal) * 100 : 0;

      return {
        id: tm.id,
        name: tm.name,
        color,
        memberCount: teamMembers.length,
        totalPoints,
        avgMarksPct,
        overallGrade,
        gradeCounts,
        totalGrades: gradeCounts.A + gradeCounts.B + gradeCounts.C + gradeCounts.D,
        skillPoints,
        scoredCount: scoredProgIds.size,
        nominatedCount: nominatedProgIds.size,
        attendancePct,
        teamAttPresent,
        teamAttTotal
      };
    });

    const sortedByPoints = [...rows].sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      return b.attendancePct - a.attendancePct;
    });

    const leaderPts = sortedByPoints[0]?.totalPoints || 0;
    const secondPts = sortedByPoints[1]?.totalPoints || 0;
    const maxPtsScale = Math.max(leaderPts, 10);

    const rankedRows = sortedByPoints.map((row, idx) => {
      const rank = idx + 1;
      const gapText = !hasPublishedResults
        ? 'Results Pending'
        : rank === 1
          ? `+${(leaderPts - secondPts).toFixed(1)} pts lead`
          : `-${(leaderPts - row.totalPoints).toFixed(1)} pts behind`;
      return { ...row, rank, gapText };
    });

    return {
      hasPublishedResults,
      rankedRows,
      maxPtsScale
    };
  }, [
    programs,
    effectiveSummitId,
    defaultSummitId,
    allowUnpublishedPreview,
    programResultsMap,
    teams,
    students,
    entries,
    fieldsMap,
    attendance,
    studentAttendanceMap
  ]);

  if (analytics.rankedRows.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      {/* Top Bar: Summit Selector & Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#0F2A4A] dark:text-white flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-[#0E7C86]" />
            <span>House Standings &amp; Comparison</span>
          </span>
          {!analytics.hasPublishedResults && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-bold">
              <Clock className="w-3 h-3" />
              <span>Results Pending</span>
            </span>
          )}
        </div>

        {showSummitPicker && visibleSummits.length > 0 && (
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-[#0E7C86] shrink-0" />
            <select
              value={effectiveSummitId}
              onChange={(e) => handleSummitSelect(e.target.value)}
              aria-label="Select Summit for Standings"
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#0E7C86]/30 bg-[#FFFDF9] dark:bg-[#111B2B] text-xs font-bold text-[#0F2A4A] dark:text-white cursor-pointer"
            >
              {visibleSummits.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* 2x2 Bento Comparison Graphs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 1. Total House Points & Point Gap Graph */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#FFFDF9] dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] space-y-3.5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-teal-500/15 text-[#0E7C86] dark:text-teal-300 flex items-center justify-center">
                <Trophy className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-extrabold text-[#0F2A4A] dark:text-white">
                  Total House Points &amp; Gap
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {activeSummit?.name || 'Selected Summit'}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {analytics.rankedRows.map((row) => {
              const barPct = analytics.hasPublishedResults
                ? Math.max(4, Math.round((row.totalPoints / analytics.maxPtsScale) * 100))
                : 0;
              const isMine = myTeamId && row.id === myTeamId;
              return (
                <div
                  key={row.id}
                  className={`p-2.5 rounded-xl transition ${
                    isMine ? 'bg-teal-500/10 ring-1 ring-[#0E7C86]/30' : 'bg-slate-50/70 dark:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-full bg-[#0F2A4A] dark:bg-white/15 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                        #{row.rank}
                      </span>
                      <span className="font-extrabold text-[#0F2A4A] dark:text-white truncate">
                        {row.name}
                      </span>
                      {isMine && (
                        <span className="px-1.5 py-0.5 rounded bg-[#0E7C86] text-white text-[9px] font-bold">
                          You
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        {row.gapText}
                      </span>
                      <span className="font-mono font-extrabold text-[#0F2A4A] dark:text-white">
                        {analytics.hasPublishedResults ? `${row.totalPoints.toFixed(1)} pts` : '0 pts'}
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${barPct}%`, backgroundColor: row.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. Overall Performance & Average Score % Graph */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#FFFDF9] dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] space-y-3.5 shadow-xs">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-extrabold text-[#0F2A4A] dark:text-white">
                Overall Performance &amp; Score %
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Average marks %, grade &amp; events scored
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {analytics.rankedRows.map((row) => (
              <div key={row.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: row.color }} />
                    <span className="font-bold text-[#0F2A4A] dark:text-white truncate">{row.name}</span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                      Grade {row.overallGrade}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 shrink-0">
                    {analytics.hasPublishedResults ? `${row.avgMarksPct.toFixed(1)}%` : '—'} &middot; {row.scoredCount}/{row.nominatedCount} events
                  </div>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${analytics.hasPublishedResults ? Math.min(100, Math.round(row.avgMarksPct)) : 0}%`,
                      backgroundColor: row.color
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Team Attendance Comparison Graph */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#FFFDF9] dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] space-y-3.5 shadow-xs">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-extrabold text-[#0F2A4A] dark:text-white">
                Team Attendance Comparison
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Live attendance % &amp; sessions marked
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {analytics.rankedRows.map((row) => (
              <div key={row.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: row.color }} />
                    <span className="font-bold text-[#0F2A4A] dark:text-white truncate">{row.name}</span>
                  </div>
                  <div className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                    {row.attendancePct.toFixed(0)}% ({row.teamAttPresent}/{row.teamAttTotal} sessions)
                  </div>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.round(row.attendancePct))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Grade & Skill Category Breakdown */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#FFFDF9] dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.08] space-y-3.5 shadow-xs">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-extrabold text-[#0F2A4A] dark:text-white">
                Grade &amp; Skill Category Breakdown
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                A / B / C grade distribution &amp; category points
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {analytics.rankedRows.map((row) => {
              const tot = Math.max(1, row.totalGrades);
              const aPct = Math.round((row.gradeCounts.A / tot) * 100);
              const bPct = Math.round((row.gradeCounts.B / tot) * 100);
              const cPct = Math.round((row.gradeCounts.C / tot) * 100);
              const skillEntries = Object.entries(row.skillPoints);

              return (
                <div key={row.id} className="space-y-1.5 pb-2 border-b last:border-b-0 border-slate-100 dark:border-white/[0.06]">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#0F2A4A] dark:text-white">{row.name}</span>
                    <div className="flex items-center gap-1.5 text-[10px] font-bold">
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                        A: {row.gradeCounts.A}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-700 dark:text-blue-300">
                        B: {row.gradeCounts.B}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                        C: {row.gradeCounts.C}
                      </span>
                    </div>
                  </div>

                  {/* Stacked Grade Bar */}
                  <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden flex">
                    {row.gradeCounts.A > 0 && (
                      <div className="h-full bg-emerald-500" style={{ width: `${aPct}%` }} />
                    )}
                    {row.gradeCounts.B > 0 && (
                      <div className="h-full bg-blue-500" style={{ width: `${bPct}%` }} />
                    )}
                    {row.gradeCounts.C > 0 && (
                      <div className="h-full bg-amber-500" style={{ width: `${cPct}%` }} />
                    )}
                  </div>

                  {skillEntries.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {skillEntries.map(([sk, pts]) => (
                        <span
                          key={sk}
                          className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.06] text-[10px] font-semibold text-slate-600 dark:text-slate-300"
                        >
                          {sk}: {Number(pts).toFixed(1)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default HouseStandingsGraphs;
