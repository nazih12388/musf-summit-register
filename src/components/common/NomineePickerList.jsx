import React from 'react';
import { Search, Check, X } from 'lucide-react';

/**
 * Reusable instant-search + tick-mark nominee selector.
 * Excludes already-nominated students (handled by caller) and supports single or multi-select.
 */
export const NomineePickerList = ({
  candidates = [],
  alreadyNominatedCount = 0,
  selectedIds = [],
  onToggleId,
  searchQuery = '',
  onSearchChange,
  classesMap = {},
  memberProgramStats = null,
  emptyText = 'No un-nominated eligible students found.'
}) => {
  const q = String(searchQuery || '').trim().toLowerCase();
  const filtered = candidates.filter((s) => {
    if (!q) return true;
    const name = String(s.name || '').toLowerCase();
    const cic = String(s.cicNo || '').toLowerCase();
    const clsName = String(classesMap?.[s.classId]?.name || s.className || '').toLowerCase();
    return name.includes(q) || cic.includes(q) || clsName.includes(q);
  });

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange?.(e.target.value)}
          placeholder="Search student by name..."
          className="w-full pl-8 pr-8 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0E7C86]"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange?.('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            aria-label="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] px-0.5">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-600 dark:text-slate-300">
            {filtered.length} eligible
          </span>
          {alreadyNominatedCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-medium">
              {alreadyNominatedCount} already nominated
            </span>
          )}
        </div>
        {selectedIds.length > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-[#0E7C86] dark:text-teal-300 font-bold">
            {selectedIds.length} selected
          </span>
        )}
      </div>

      <div className="max-h-56 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-[#0B1320]">
        {filtered.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-400 italic">{emptyText}</div>
        ) : (
          filtered.map((st) => {
            const isChecked = selectedIds.includes(st.id);
            const stat = memberProgramStats?.[st.id];
            const clsLabel = classesMap?.[st.classId]?.name || st.className || '';
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onToggleId?.(st.id)}
                className={`w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left transition cursor-pointer min-h-[44px] ${
                  isChecked
                    ? 'bg-teal-50/80 dark:bg-teal-950/40'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-xs text-slate-800 dark:text-slate-100 truncate">
                      {st.name}
                    </span>
                    {stat && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold shrink-0 ${
                          stat.hasProgram
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                        }`}
                      >
                        {stat.hasProgram ? `Has ${stat.summitCount}` : 'Free'}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {[clsLabel, st.cicNo ? `CIC ${st.cicNo}` : ''].filter(Boolean).join(' • ')}
                  </div>
                </div>
                <span
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                    isChecked
                      ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                      : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                  }`}
                >
                  {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

export default NomineePickerList;
