import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useReducedMotionPreference } from '@/utils/motion';

/**
 * SectionHeader
 * Title: 15px to 16px medium (#0F2A4A / slate-100), sentence case.
 * Optional secondary line (13px grey) & optional "View all" link with real ArrowRight icon.
 */
export const SectionHeader = ({
  title,
  subtitle,
  count,
  actionLabel = 'View all',
  onAction,
  className = ''
}) => {
  const { reduceMotion } = useReducedMotionPreference();

  return (
    <div className={`flex items-center justify-between gap-3 ${className}`}>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h2 className="text-[15px] sm:text-base font-medium text-[#0F2A4A] dark:text-slate-100 truncate leading-snug">
            {title}
          </h2>
          {count !== undefined && count !== null && (
            <span className="text-[13px] font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
              {count}
            </span>
          )}
        </div>
        {subtitle && (
          <p className="text-[13px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 leading-snug break-words">
            {subtitle}
          </p>
        )}
      </div>

      {onAction && (
        <motion.button
          type="button"
          onClick={onAction}
          whileTap={reduceMotion ? undefined : { scale: 0.97 }}
          className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0E7C86] dark:text-teal-300 hover:underline shrink-0 cursor-pointer py-1"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </motion.button>
      )}
    </div>
  );
};

export default SectionHeader;
