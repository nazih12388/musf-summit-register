import React from 'react';
import { motion } from 'framer-motion';
import {
  fadeUpVariants,
  pressCard,
  useReducedMotionPreference
} from '@/utils/motion';

/**
 * Card
 * White surface (#111B2B in dark), 1px light border, 12px radius, NO shadow, NO gradients.
 * Supports grouped divided rows when passed `noPadding` + `divided` children.
 */
export const Card = ({
  children,
  onClick,
  className = '',
  statusBadge = null,
  interactive = false,
  noPadding = false,
  divided = false,
  animate = true
}) => {
  const { reduceMotion } = useReducedMotionPreference();
  const isClickable = interactive || typeof onClick === 'function';

  const baseClass = `relative rounded-[12px] bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] ${
    noPadding ? 'overflow-hidden' : 'p-4'
  } ${divided ? 'divide-y divide-[#E2E8F0] dark:divide-white/[0.08]' : ''} ${
    isClickable ? 'cursor-pointer select-none transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.03]' : ''
  } ${className}`;

  if (!animate || reduceMotion) {
    return (
      <div onClick={onClick} className={baseClass}>
        {statusBadge && <div className="mb-2 flex justify-end">{statusBadge}</div>}
        {children}
      </div>
    );
  }

  return (
    <motion.div
      variants={fadeUpVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-24px' }}
      whileTap={isClickable ? pressCard : undefined}
      onClick={onClick}
      className={baseClass}
    >
      {statusBadge && <div className="mb-2 flex justify-end">{statusBadge}</div>}
      {children}
    </motion.div>
  );
};

export const CardSkeleton = ({ rows = 3, className = '' }) => (
  <div
    className={`rounded-[12px] bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] p-4 space-y-3 ${className}`}
  >
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-[10px] skeleton-shimmer shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 w-3/5 rounded skeleton-shimmer" />
          <div className="h-3 w-2/5 rounded skeleton-shimmer" />
        </div>
      </div>
    ))}
  </div>
);

export default Card;
