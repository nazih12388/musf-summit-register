import React from 'react';
import { motion } from 'framer-motion';
import { Award } from 'lucide-react';
import { SPRING_POP, useReducedMotionPreference } from '@/utils/motion';

/**
 * Tag / Status Badge
 * - 12px minimum caption font, sentence case, tabular numbers, no monospace, no ALL CAPS.
 * - Solid subtle flat tint (no gradients).
 */
export const Tag = ({
  children,
  variant = 'grey', // 'grey' | 'teal' | 'success' | 'warning' | 'danger'
  icon: Icon,
  showDot = false,
  wrap = false,
  dir,
  className = ''
}) => {
  const styles = {
    grey: {
      box: 'bg-slate-100 text-slate-700 border-[#E2E8F0] dark:bg-white/[0.06] dark:text-slate-300 dark:border-white/[0.08]',
      dot: 'bg-slate-500'
    },
    teal: {
      box: 'bg-[#E6F4F5] text-[#0E7C86] border-[#0E7C86]/20 dark:bg-[#0E7C86]/20 dark:text-teal-300 dark:border-teal-400/20',
      dot: 'bg-[#0E7C86]'
    },
    success: {
      box: 'bg-[#E8F6EE] text-[#16A34A] border-[#16A34A]/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/20',
      dot: 'bg-[#16A34A]'
    },
    warning: {
      box: 'bg-[#FEF3E2] text-[#D97706] border-[#D97706]/20 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/20',
      dot: 'bg-[#D97706]'
    },
    danger: {
      box: 'bg-[#FDECEC] text-[#DC2626] border-[#DC2626]/20 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/20',
      dot: 'bg-[#DC2626]'
    }
  }[variant] || {
    box: 'bg-slate-100 text-slate-700 border-[#E2E8F0] dark:bg-white/[0.06] dark:text-slate-300 dark:border-white/[0.08]',
    dot: 'bg-slate-500'
  };

  return (
    <span
      dir={dir || (wrap ? 'auto' : undefined)}
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] border text-xs font-medium leading-[1.3] select-none tabular-nums ${
        wrap ? 'whitespace-normal break-words text-start max-w-full' : 'whitespace-nowrap'
      } ${styles.box} ${className}`}
    >
      {Icon ? (
        <Icon className="w-3.5 h-3.5 shrink-0" />
      ) : showDot ? (
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${styles.dot}`} aria-hidden="true" />
      ) : null}
      <span>{children}</span>
    </span>
  );
};

/**
 * MedalIcon
 * Strictly Gold (#C9A227), Grey (#94A3B8), Bronze (#B7791F) only. No heavy gradients.
 */
export const MedalIcon = ({ rank = 1, size = 32, className = '' }) => {
  const num = Number(rank);
  const color =
    num === 1
      ? '#C9A227'
      : num === 2
        ? '#94A3B8'
        : num === 3
          ? '#B7791F'
          : '#64748B';

  const bg =
    num === 1
      ? 'bg-[#C9A227]/12'
      : num === 2
        ? 'bg-[#94A3B8]/15'
        : num === 3
          ? 'bg-[#B7791F]/12'
          : 'bg-slate-100 dark:bg-white/[0.06]';

  const label = num === 1 ? '1st place' : num === 2 ? '2nd place' : num === 3 ? '3rd place' : `${num}th place`;

  return (
    <div
      title={label}
      aria-label={label}
      style={{ width: size, height: size, color }}
      className={`inline-flex items-center justify-center rounded-full shrink-0 select-none ${bg} ${className}`}
    >
      <Award className="w-4.5 h-4.5" strokeWidth={2} />
    </div>
  );
};

/**
 * CountBadge
 * Red pill (#DC2626), 99+ cap, springs in when count changes, hidden when <= 0.
 */
export const CountBadge = ({ count = 0, className = '' }) => {
  const { reduceMotion } = useReducedMotionPreference();
  const num = Number(count) || 0;
  if (num <= 0) return null;

  const display = num > 99 ? '99+' : String(num);

  return (
    <motion.span
      key={display}
      initial={reduceMotion ? false : { scale: 0.65, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={SPRING_POP}
      className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#DC2626] text-white text-xs font-medium tabular-nums leading-none select-none ${className}`}
    >
      {display}
    </motion.span>
  );
};

export default Tag;
