import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import {
  SPRING_SHEET,
  sheetBackdropVariants,
  sheetPanelVariants,
  useReducedMotionPreference
} from '@/utils/motion';

/**
 * Sheet
 * Draggable spring bottom sheet (slides up on mobile, centered on desktop).
 * - Draggable handle / panel to dismiss (drag="y")
 * - Backdrop tap & Escape key close
 * - Safe-area inset bottom padding
 */
export const Sheet = ({
  isOpen,
  onClose,
  title = '',
  subtitle = '',
  children,
  footer = null,
  className = ''
}) => {
  const { reduceMotion } = useReducedMotionPreference();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title || 'Sheet'}
          className="fixed inset-0 z-[9990] flex items-end sm:items-center justify-center sm:p-4 select-none"
        >
          {/* Dimmed backdrop */}
          <motion.div
            variants={reduceMotion ? undefined : sheetBackdropVariants}
            initial={reduceMotion ? false : 'hidden'}
            animate="visible"
            exit={reduceMotion ? undefined : 'exit'}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/50 cursor-pointer"
          />

          {/* Draggable Sheet Surface */}
          <motion.div
            variants={reduceMotion ? undefined : sheetPanelVariants}
            initial={reduceMotion ? false : 'hidden'}
            animate="visible"
            exit={reduceMotion ? undefined : 'exit'}
            transition={SPRING_SHEET}
            drag={reduceMotion ? false : 'y'}
            dragConstraints={{ top: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.35 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 90 || info.velocity.y > 450) {
                onClose?.();
              }
            }}
            style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))' }}
            className={`relative z-10 w-full max-w-lg bg-white dark:bg-[#111B2B] rounded-t-[20px] sm:rounded-[16px] border border-[#E2E8F0] dark:border-white/[0.1] max-h-[88dvh] flex flex-col overflow-hidden ${className}`}
          >
            {/* Drag Handle */}
            <div className="pt-2.5 pb-1 flex justify-center cursor-grab active:cursor-grabbing shrink-0">
              <div className="w-9 h-1 rounded-full bg-slate-300 dark:bg-slate-600" />
            </div>

            {/* Header */}
            {(title || onClose) && (
              <div className="px-4 py-2.5 border-b border-[#E2E8F0] dark:border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  {title && (
                    <h3 className="text-[16px] font-medium text-[#0F2A4A] dark:text-slate-100 truncate leading-tight">
                      {title}
                    </h3>
                  )}
                  {subtitle && (
                    <p className="text-[13px] text-slate-500 dark:text-slate-400 truncate mt-0.5 leading-snug">
                      {subtitle}
                    </p>
                  )}
                </div>

                {onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    className="w-9 h-9 rounded-full bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:text-[#0F2A4A] dark:hover:text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4">{children}</div>

            {/* Optional Footer */}
            {footer && (
              <div className="px-4 py-3 border-t border-[#E2E8F0] dark:border-white/[0.08] shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default Sheet;
