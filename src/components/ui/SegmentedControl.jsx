import React, { useId } from 'react';
import { motion } from 'framer-motion';
import { SPRING_PILL, useReducedMotionPreference } from '@/utils/motion';

/**
 * SegmentedControl
 * - On desktop (>= sm), renders horizontal sliding pill bar.
 * - On phone (< sm) when mobileGrid is enabled or > 4 options exist, renders a clean 4-per-row
 *   icon+label tile grid with corner count badges and active tile filled teal (#0E7C86) so nothing clips sideways.
 */
export const SegmentedControl = ({
  options = [], // [{ id, label, icon?, count? }]
  value,
  onChange,
  layoutIdPrefix,
  mobileGrid = false,
  className = ''
}) => {
  const { reduceMotion } = useReducedMotionPreference();
  const autoId = useId();
  const pillId = `${layoutIdPrefix || 'segmented'}-${autoId}`;
  const useMobileTileGrid = mobileGrid || options.length > 4;

  return (
    <>
      {useMobileTileGrid && (
        <div
          role="tablist"
          className={`grid grid-cols-4 gap-1.5 sm:hidden w-full select-none ${className}`}
        >
          {options.map((opt) => {
            const isActive = opt.id === value;
            const Icon = opt.icon;
            return (
              <button
                key={opt.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => onChange && onChange(opt.id)}
                className={`relative min-h-[54px] px-1.5 py-2 rounded-[10px] border text-[11px] font-medium flex flex-col items-center justify-center gap-1 text-center cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-[#0E7C86] border-[#0E7C86] text-white shadow-xs'
                    : 'bg-white dark:bg-[#111B2B] border-[#E2E8F0] dark:border-white/[0.08] text-slate-700 dark:text-slate-300'
                }`}
              >
                {opt.count !== undefined && opt.count > 0 && (
                  <span
                    className={`absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold tabular-nums inline-flex items-center justify-center ${
                      isActive
                        ? 'bg-white/25 text-white'
                        : 'bg-slate-100 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {opt.count}
                  </span>
                )}
                {Icon && (
                  <Icon
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-[#0E7C86] dark:text-teal-300'}`}
                    strokeWidth={1.9}
                  />
                )}
                <span className="leading-tight line-clamp-2 break-words w-full">{opt.label}</span>
              </button>
            );
          })}
        </div>
      )}

      <div
        role="tablist"
        className={`${useMobileTileGrid ? 'hidden sm:inline-flex' : 'inline-flex w-full sm:w-auto'} flex-wrap items-center p-1 rounded-[10px] bg-slate-100 dark:bg-white/[0.06] border border-[#E2E8F0] dark:border-white/[0.08] gap-1 select-none ${className}`}
      >
        {options.map((opt) => {
          const isActive = opt.id === value;
          return (
            <button
              key={opt.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => onChange && onChange(opt.id)}
              className={`relative flex-1 sm:flex-initial px-3.5 py-2 rounded-[8px] text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap min-h-[36px] flex items-center justify-center gap-1.5 ${
                isActive
                  ? 'text-[#0E7C86] dark:text-teal-300'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0F2A4A] dark:hover:text-slate-200'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId={pillId}
                  transition={reduceMotion ? { duration: 0 } : SPRING_PILL}
                  className="absolute inset-0 rounded-[8px] bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.1]"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">{opt.label}</span>
              {opt.count !== undefined && opt.count > 0 && (
                <span className="relative z-10 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {opt.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </>
  );
};

export default SegmentedControl;
