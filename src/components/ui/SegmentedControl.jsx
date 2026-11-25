import React, { useId } from 'react';
import { motion } from 'framer-motion';
import { SPRING_PILL, useReducedMotionPreference } from '@/utils/motion';

/**
 * SegmentedControl
 * Uses shared Framer Motion sliding active pill (layoutId spring).
 * Respects reduced motion and supports 2 to 4 concise options.
 */
export const SegmentedControl = ({
  options = [], // [{ id, label, count? }]
  value,
  onChange,
  layoutIdPrefix,
  className = ''
}) => {
  const { reduceMotion } = useReducedMotionPreference();
  const autoId = useId();
  const pillId = `${layoutIdPrefix || 'segmented'}-${autoId}`;

  return (
    <div
      role="tablist"
      className={`inline-flex w-full sm:w-auto items-center p-1 rounded-[10px] bg-slate-100 dark:bg-white/[0.06] border border-[#E2E8F0] dark:border-white/[0.08] gap-1 select-none ${className}`}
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
  );
};

export default SegmentedControl;
