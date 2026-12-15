import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, ArrowLeft, Wallet } from 'lucide-react';
import { getTimeGreeting, toTitleCase } from '@/utils/format';
import { DriveAvatar } from '../common/DriveAvatar';
import {
  EASING,
  SPRING_POP,
  heroWipeVariants,
  heroItemVariants,
  useReducedMotionPreference
} from '@/utils/motion';

/**
 * Hero Header (Matches Student Home mockup)
 * - Solid teal #0E7C86 (#094E54 in dark mode), rounded bottom corners 24px, white text.
 * - Home variant: menu-less top row (app title left, bell with unread count right),
 *   time-based greeting, 26px medium Title Case name, plain "CIC - Class - Section" line,
 *   and round photo/initials avatar. Zero level/progress bars/drawer buttons.
 * - Inner variant: shorter hero with back arrow, title, and at most one right action.
 */
export const Hero = ({
  variant = 'home',
  appTitle = 'MUSF Union',
  greeting,
  name = 'Member',
  subtitleLine = '',
  photoUrl = '',
  title,
  subtitle,
  action,
  onBack,
  onOpenNotifications,
  unreadCount = 0,
  onOpenWallet,
  hasPendingDue = false,
  hasOverlap = true,
  className = ''
}) => {
  const { reduceMotion } = useReducedMotionPreference();
  const badgeText = unreadCount > 99 ? '99+' : String(unreadCount);

  if (variant === 'inner') {
    return (
      <header
        className={`relative z-10 w-full bg-[#0E7C86] dark:bg-[#094E54] text-white rounded-b-[24px] px-4 sm:px-6 pt-4 ${
          hasOverlap ? 'pb-11' : 'pb-5'
        } select-none ${className}`}
      >
        <div className="relative z-20 flex items-start sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
            {onBack && (
              <motion.button
                type="button"
                onClick={onBack}
                aria-label="Go back"
                whileTap={reduceMotion ? undefined : { scale: 0.94 }}
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-5 h-5" />
              </motion.button>
            )}
            <div className="min-w-0 flex-1">
              <h1 className="text-[19px] sm:text-[20px] font-medium tracking-[-0.01em] text-white break-words leading-tight">
                {title}
              </h1>
              {subtitle && (
                <p className="text-[12px] sm:text-[13px] text-white/85 line-clamp-2 mt-0.5 leading-snug break-words">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {action && <div className="shrink-0 flex items-center">{action}</div>}
        </div>
      </header>
    );
  }

  const displayName = toTitleCase(name);
  const words = displayName.split(' ');
  const activeGreeting = greeting || getTimeGreeting();

  return (
    <motion.header
      variants={reduceMotion ? undefined : heroWipeVariants}
      initial={reduceMotion ? false : 'hidden'}
      animate="visible"
      style={{ originY: 0 }}
      className={`relative w-full bg-[#0E7C86] dark:bg-[#094E54] text-white rounded-b-[24px] px-4 sm:px-6 pt-4 pb-12 overflow-hidden select-none ${className}`}
    >
      {/* Menu-less Top Row: App title left, Wallet & Bell with unread count right */}
      <div className="flex items-center justify-between gap-3 pb-4">
        <span className="text-[15px] font-medium tracking-[-0.01em] text-white truncate">
          {appTitle}
        </span>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenWallet && (
            <motion.button
              type="button"
              onClick={onOpenWallet}
              aria-label={hasPendingDue ? 'Payments (pending due)' : 'Payments'}
              whileTap={reduceMotion ? undefined : { scale: 0.94 }}
              className="relative w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
            >
              <Wallet className="w-5 h-5" />
              {hasPendingDue && (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#DC2626] border-2 border-[#0E7C86] dark:border-[#094E54]"
                />
              )}
            </motion.button>
          )}

          {onOpenNotifications && (
            <motion.button
              type="button"
              onClick={onOpenNotifications}
              aria-label={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications'}
              whileTap={reduceMotion ? undefined : { scale: 0.94 }}
              className="relative w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
            >
              <motion.div
                animate={
                  !reduceMotion && unreadCount > 0
                    ? { rotate: [0, -16, 14, -10, 6, 0] }
                    : undefined
                }
                transition={{ duration: 0.65, delay: 0.35 }}
              >
                <Bell className="w-5 h-5" />
              </motion.div>

              <AnimatePresence>
                {unreadCount > 0 && (
                  <motion.span
                    key={badgeText}
                    initial={reduceMotion ? false : { scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.5, opacity: 0 }}
                    transition={SPRING_POP}
                    className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC2626] text-white text-xs font-medium tabular-nums flex items-center justify-center border-2 border-[#0E7C86] dark:border-[#094E54] leading-none"
                  >
                    {badgeText}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          )}
        </div>
      </div>

      {/* Identity Row: Greeting, 26px medium Name, CIC - Class - Section, Round Avatar */}
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <motion.p
            variants={reduceMotion ? undefined : heroItemVariants}
            initial={reduceMotion ? false : 'hidden'}
            animate="visible"
            custom={0}
            className="text-[13px] text-white/85 font-normal leading-snug"
          >
            {activeGreeting}
          </motion.p>

          <h1 className="text-[26px] font-medium tracking-[-0.01em] text-white leading-[1.2] flex flex-wrap gap-x-1.5">
            {words.map((word, idx) => (
              <motion.span
                key={`${word}-${idx}`}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.28,
                  delay: 0.1 + idx * 0.04,
                  ease: EASING
                }}
                className="inline-block"
              >
                {word}
              </motion.span>
            ))}
          </h1>

          {subtitleLine && (
            <motion.p
              variants={reduceMotion ? undefined : heroItemVariants}
              initial={reduceMotion ? false : 'hidden'}
              animate="visible"
              custom={2}
              className="text-[13px] text-white/85 font-normal truncate pt-0.5 tabular-nums"
            >
              {subtitleLine}
            </motion.p>
          )}
        </div>

        <motion.div
          initial={reduceMotion ? false : { scale: 0.75, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ ...SPRING_POP, delay: 0.14 }}
          className="w-14 h-14 rounded-full ring-2 ring-white/90 bg-white/15 shrink-0 overflow-hidden"
        >
          <DriveAvatar
            src={photoUrl}
            name={displayName}
            alt={displayName}
            className="w-full h-full rounded-full bg-[#0F2A4A] text-white flex items-center justify-center text-lg font-medium overflow-hidden"
            imgClassName="w-full h-full object-cover object-top"
            fallbackNode={<span>{displayName.charAt(0) || 'M'}</span>}
          />
        </motion.div>
      </div>
    </motion.header>
  );
};

export default Hero;
