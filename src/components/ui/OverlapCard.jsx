import React from 'react';
import { motion } from 'framer-motion';
import { overlapCardVariants, useReducedMotionPreference } from '@/utils/motion';

/**
 * OverlapCard
 * Overlaps Hero by 26px (-mt-[26px]), pure white surface, 1px border, 12px radius,
 * zero drop shadow, zero gradients.
 */
export const OverlapCard = ({ children, className = '', noPadding = false }) => {
  const { reduceMotion } = useReducedMotionPreference();

  return (
    <motion.div
      variants={reduceMotion ? undefined : overlapCardVariants}
      initial={reduceMotion ? false : 'hidden'}
      animate="visible"
      className={`relative z-20 -mt-[26px] mx-4 sm:mx-6 rounded-[12px] bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] ${
        noPadding ? 'overflow-hidden' : 'p-4'
      } ${className}`}
    >
      {children}
    </motion.div>
  );
};

export default OverlapCard;
