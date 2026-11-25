import React from 'react';
import { motion } from 'framer-motion';
import { pressTile, useReducedMotionPreference } from '@/utils/motion';

const TONE_MAP = {
  teal: 'bg-[#E6F4F5] text-[#0E7C86] dark:bg-[#0E7C86]/20 dark:text-teal-300',
  grey: 'bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300',
  amber: 'bg-[#FEF3E2] text-[#D97706] dark:bg-amber-500/15 dark:text-amber-300',
  green: 'bg-[#E8F6EE] text-[#16A34A] dark:bg-emerald-500/15 dark:text-emerald-300',
  red: 'bg-[#FDECEC] text-[#DC2626] dark:bg-rose-500/15 dark:text-rose-300',
  navy: 'bg-slate-100 text-[#0F2A4A] dark:bg-white/[0.08] dark:text-slate-200'
};

/**
 * IconTile
 * 40px rounded square icon container for rows, section highlights, and action cards.
 */
export const IconTile = ({
  icon: Icon,
  tone = 'teal',
  size = 'md', // 'sm' | 'md'
  onClick,
  className = ''
}) => {
  const { reduceMotion } = useReducedMotionPreference();
  const toneClass = TONE_MAP[tone] || TONE_MAP.teal;
  const dimClass = size === 'sm' ? 'w-9 h-9 rounded-[8px]' : 'w-10 h-10 rounded-[10px]';

  if (onClick) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        whileTap={reduceMotion ? undefined : pressTile}
        className={`${dimClass} ${toneClass} flex items-center justify-center shrink-0 cursor-pointer transition-colors ${className}`}
      >
        {Icon && <Icon className="w-5 h-5" strokeWidth={1.9} />}
      </motion.button>
    );
  }

  return (
    <div className={`${dimClass} ${toneClass} flex items-center justify-center shrink-0 ${className}`}>
      {Icon && <Icon className="w-5 h-5" strokeWidth={1.9} />}
    </div>
  );
};

export default IconTile;
