import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { isFineArtsWing, isFineArtsWingConvener } from '../../utils/wingHelper';
import { getUserWingIds } from '../../config/permissions';
import { SummitManagement } from './SummitManagement';
import { ProgramLibraryManagement } from './ProgramLibraryManagement';
import { ProgramManagement } from './ProgramManagement';
import { AttendanceManager } from '../attendance/AttendanceManager';
import { MarksManagement } from './MarksManagement';
import { TeamAndClassManagement } from './TeamAndClassManagement';
import { BulkTeamAssignment } from './BulkTeamAssignment';
import { LeaderManagement } from './LeaderManagement';
import { JudgeManagement } from './JudgeManagement';
import { ReportsAnalytics } from './ReportsAnalytics';
import { CertificatesManager } from './CertificatesManager';
import { SummitFestivalRules } from './SummitFestivalRules';
import {
  Calendar,
  BookOpen,
  Layers,
  Clock,
  Scale,
  Award,
  FileCheck,
  Users,
  ArrowRightLeft,
  Lock,
  ShieldCheck,
  Sliders,
  BarChart3,
  UserCheck
} from 'lucide-react';

export const SummitRegisterModule = ({ onBack }) => {
  const { currentUser } = useAuth();
  const { summits = [], programs = [], programLibrary = [], students = [], teams = [], wings = [], unionOfficials = [] } = useApp();

  // Permission Check: Strictly Admin and Fine Arts Wing Members/Officials ONLY
  const isAdmin = currentUser?.role === 'admin';
  const userWingIds = getUserWingIds(currentUser, wings, unionOfficials);
  const isFineArtsMember =
    isFineArtsWingConvener(currentUser, wings, unionOfficials) ||
    (wings || []).some((w) => isFineArtsWing(w) && (w.memberIds || []).includes(currentUser?.id)) ||
    userWingIds.some((wId) => {
      const w = (wings || []).find((x) => x.id === wId);
      return isFineArtsWing(w) || String(wId).toLowerCase().includes('fine');
    });

  // Strictly ONLY Admin and Fine Arts Wing members have editing permission
  const canEditSummit = isAdmin || isFineArtsMember;

  const [subTab, setSubTab] = useState(() => (canEditSummit ? 'summits' : 'reports'));

  const unassignedCount = useMemo(() => {
    return students.filter((s) => !s.teamId).length;
  }, [students]);

  const tiles = [
    { id: 'summits', label: 'Summits', icon: Calendar, badge: summits?.length || 0, isEdit: true },
    {
      id: 'bulk_team_assign',
      label: 'Bulk team assignment',
      icon: ArrowRightLeft,
      badge: unassignedCount > 0 ? unassignedCount : undefined,
      badgeTone: 'orange',
      isEdit: true
    },
    { id: 'teams', label: 'House teams', icon: Users, isEdit: true },
    { id: 'leaders', label: 'Team leaders', icon: UserCheck, isEdit: true },
    { id: 'library', label: 'Events library', icon: BookOpen, badge: programLibrary?.length || 0, isEdit: true },
    { id: 'programs', label: 'Summit programs', icon: Layers, badge: programs?.length || 0, isEdit: true },
    { id: 'marks', label: 'Marks moderation', icon: Award, isEdit: true },
    { id: 'attendance', label: '3-tier attendance', icon: Clock, isEdit: true },
    { id: 'judges', label: 'Judges & blind mode', icon: Scale, isEdit: true },
    { id: 'rules', label: 'Festival rules & OPS', icon: Sliders, isEdit: true },
    { id: 'certificates', label: 'Certificates', icon: FileCheck, isEdit: true },
    { id: 'reports', label: 'Reports', icon: BarChart3, isEdit: false }
  ];

  return (
    <div className="space-y-6">
      {onBack && (
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 transition"
          >
            <span>&larr; Back to Union wings</span>
          </button>
        </div>
      )}

      {/* Module Pillar Header - Clean Institutional Card */}
      <div className="p-5 sm:p-6 rounded-xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-2xl font-semibold text-[#0F2A4A] dark:text-white">
              Fine Arts Summit register
            </h2>
            {canEditSummit ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Full Editing Authorized</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[11px] font-semibold">
                <Lock className="w-3.5 h-3.5 text-amber-600" />
                <span>View only</span>
              </span>
            )}
          </div>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Collegiate arts evaluations: {programLibrary?.length || 0} events library across batches, house teams, nominations, and scoring.
            {!canEditSummit && ' (Editing restricted strictly to Admin and Fine arts sub committee officials).'}
          </p>
        </div>

        <div className="flex items-center gap-3 self-start md:self-auto shrink-0 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 text-center">
          <div className="px-3 py-0.5 border-r border-slate-200 dark:border-slate-700">
            <div className="text-xl font-semibold text-[#0F2A4A] dark:text-white tabular-nums">{summits?.length || 0}</div>
            <div className="text-xs text-slate-500">Summits</div>
          </div>
          <div className="px-3 py-0.5 border-r border-slate-200 dark:border-slate-700">
            <div className="text-xl font-semibold text-[#0F2A4A] dark:text-white tabular-nums">{programLibrary?.length || 0}</div>
            <div className="text-xs text-slate-500">Events</div>
          </div>
          <div className="px-3 py-0.5">
            <div className="text-xl font-semibold text-[#0E7C86] tabular-nums">{teams?.length || 3}</div>
            <div className="text-xs text-slate-500">Teams</div>
          </div>
        </div>
      </div>

      {!canEditSummit && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex items-center gap-2.5">
          <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <div>
            <span className="font-bold">Summit Editing Restricted: </span>
            <span>Summit scheduling, programs, team grouping, and marks moderation are strictly reserved for College Administration and Fine Arts Wing officials.</span>
          </div>
        </div>
      )}

      {/* Tile Grid Navigation: 6 per row on desktop (>=900px), 3 per row on mobile (<900px), zero horizontal scroll */}
      <div className="grid grid-cols-3 min-[900px]:grid-cols-6 gap-2.5">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          const isActive = subTab === tile.id;
          const isOrangeBadge = tile.badgeTone === 'orange';
          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => setSubTab(tile.id)}
              className={`relative min-h-[78px] px-2.5 py-3 rounded-2xl border transition flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer select-none ${
                isActive
                  ? 'bg-[#0E7C86] border-[#0E7C86] text-white shadow-sm'
                  : 'bg-white dark:bg-[#0F1B2B] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-[#0E7C86]/50 hover:bg-teal-50/30 dark:hover:bg-slate-800/60'
              }`}
            >
              {tile.badge !== undefined && (
                <span
                  className={`absolute top-1.5 right-1.5 min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-bold font-mono inline-flex items-center justify-center ${
                    isOrangeBadge
                      ? 'bg-amber-500 text-white shadow-xs'
                      : isActive
                        ? 'bg-white/25 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {tile.badge}
                </span>
              )}
              <div className="relative">
                <Icon className={`w-5 h-5 sm:w-6 sm:h-6 ${isActive ? 'text-white' : 'text-[#0E7C86] dark:text-teal-300'}`} />
                {tile.isEdit && !canEditSummit && (
                  <Lock className="w-3 h-3 text-amber-500 absolute -bottom-1 -right-1.5" />
                )}
              </div>
              <span className={`text-[11px] font-semibold leading-tight line-clamp-2 ${isActive ? 'text-white' : 'text-[#0F2A4A] dark:text-slate-200'}`}>
                {tile.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Viewport */}
      <div>
        {!canEditSummit && tiles.find((t) => t.id === subTab)?.isEdit ? (
          <div className="p-8 text-center rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-slate-800 space-y-3">
            <Lock className="w-10 h-10 text-amber-500 mx-auto" />
            <h3 className="text-base font-bold text-[#0F2A4A] dark:text-white">
              Editing Restricted to Admin &amp; Fine Arts Wing
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              All Summit management, program allocation, team assignment, and marks moderation are reserved for Admin and Fine Arts Wing conveners/members. You can inspect Reports.
            </p>
            <div className="pt-2 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setSubTab('reports')}
                className="px-4 py-2 rounded-xl bg-[#0E7C86] text-white text-xs font-bold hover:bg-[#0c6b74] transition cursor-pointer"
              >
                View Reports
              </button>
            </div>
          </div>
        ) : (
          <div>
            {subTab === 'summits' && <SummitManagement />}
            {subTab === 'bulk_team_assign' && <BulkTeamAssignment />}
            {subTab === 'teams' && <TeamAndClassManagement />}
            {subTab === 'leaders' && <LeaderManagement />}
            {subTab === 'library' && <ProgramLibraryManagement />}
            {subTab === 'programs' && <ProgramManagement />}
            {subTab === 'marks' && <MarksManagement />}
            {subTab === 'attendance' && <AttendanceManager />}
            {subTab === 'judges' && <JudgeManagement />}
            {subTab === 'rules' && <SummitFestivalRules />}
            {subTab === 'certificates' && <CertificatesManager />}
            {subTab === 'reports' && <ReportsAnalytics />}
          </div>
        )}
      </div>
    </div>
  );
};
