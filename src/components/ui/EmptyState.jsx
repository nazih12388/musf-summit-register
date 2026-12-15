import React from 'react';
import { motion } from 'framer-motion';
import { Check, ChevronRight, FolderOpen } from 'lucide-react';
import { fadeUpVariants, pressCard, useReducedMotionPreference } from '@/utils/motion';

/**
 * EmptyState
 * Compact card (never a large empty dashed box): one concise line and at most one primary button.
 */
export const EmptyState = ({
  icon: Icon = FolderOpen,
  title = 'Nothing here yet',
  actionLabel = '',
  onAction,
  className = ''
}) => {
  const { reduceMotion } = useReducedMotionPreference();

  return (
    <motion.div
      variants={reduceMotion ? undefined : fadeUpVariants}
      initial={reduceMotion ? false : 'hidden'}
      whileInView="visible"
      viewport={{ once: true }}
      className={`rounded-[12px] bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
    >
      <div className="flex items-center gap-3 min-w-0 w-full sm:w-auto">
        <div className="w-9 h-9 rounded-[10px] bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400 flex items-center justify-center shrink-0">
          <Icon className="w-4.5 h-4.5" strokeWidth={1.8} />
        </div>
        <p className="text-[13px] text-slate-600 dark:text-slate-300 leading-snug break-words">{title}</p>
      </div>

      {actionLabel && onAction && (
        <motion.button
          type="button"
          onClick={onAction}
          whileTap={reduceMotion ? undefined : pressCard}
          className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium shrink-0 cursor-pointer transition-colors text-center"
        >
          {actionLabel}
        </motion.button>
      )}
    </motion.div>
  );
};

/**
 * GetStartedCard
 * Shown to a brand-new student until all 3 steps are done:
 * (1) Complete profile, (2) Join a wing, (3) Register for a program.
 */
export const GetStartedCard = ({ steps = [], className = '' }) => {
  const { reduceMotion } = useReducedMotionPreference();
  const visibleSteps = steps.slice(0, 3);
  if (visibleSteps.length === 0 || visibleSteps.every((s) => s.done)) return null;

  return (
    <div
      className={`rounded-[12px] bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] overflow-hidden ${className}`}
    >
      <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-white/[0.08]">
        <h3 className="text-[15px] font-medium text-[#0F2A4A] dark:text-slate-100">
          Get started
        </h3>
      </div>

      <div className="divide-y divide-[#E2E8F0] dark:divide-white/[0.08]">
        {visibleSteps.map((step, idx) => (
          <motion.button
            key={step.id || idx}
            type="button"
            disabled={step.done}
            onClick={step.onClick}
            whileTap={!step.done && !reduceMotion ? pressCard : undefined}
            className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors ${
              step.done
                ? 'opacity-70 cursor-default'
                : 'cursor-pointer hover:bg-slate-50 dark:hover:bg-white/[0.03]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium shrink-0 tabular-nums ${
                  step.done
                    ? 'bg-[#E8F6EE] text-[#16A34A] dark:bg-emerald-500/20 dark:text-emerald-300'
                    : 'bg-[#E6F4F5] text-[#0E7C86] dark:bg-[#0E7C86]/25 dark:text-teal-300'
                }`}
              >
                {step.done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
              </div>
              <span
                className={`text-[14px] font-medium truncate ${
                  step.done
                    ? 'line-through text-slate-400 dark:text-slate-500'
                    : 'text-[#0F2A4A] dark:text-slate-100'
                }`}
              >
                {step.label}
              </span>
            </div>

            {!step.done && <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />}
          </motion.button>
        ))}
      </div>
    </div>
  );
};

export default EmptyState;
