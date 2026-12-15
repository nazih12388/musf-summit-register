import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CountBadge } from '@/components/ui/Tag';
import { EASING, SPRING_PILL, SPRING_POP, useReducedMotionPreference } from '@/utils/motion';

/**
 * BottomBar (Mobile < 768px)
 * - White surface (#111B2B dark), 1px top border
 * - 64px height + safe-area-inset-bottom padding
 * - Up to 5 items (icon + label), sliding active pill in soft accent tint
 * - Red count badge (99+ cap) ONLY for unread/pending counts
 * - Hides on scroll down, shows on scroll up
 * - Hides while the virtual keyboard is open
 */
export const BottomBar = ({
  items = [],
  activeId,
  onSelect,
  badges = {},
  scrollContainerRef = null,
  disableAutoHide = false,
  className = ''
}) => {
  const { reduceMotion } = useReducedMotionPreference();
  const [scrollHidden, setScrollHidden] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const lastYRef = useRef(0);

  const visibleItems = items.slice(0, 5);

  // Scroll down hide / scroll up show
  useEffect(() => {
    if (disableAutoHide || typeof window === 'undefined') {
      return;
    }

    const getY = () =>
      scrollContainerRef?.current ? scrollContainerRef.current.scrollTop : window.scrollY;

    lastYRef.current = getY();

    const handleScroll = () => {
      const y = getY();
      const delta = y - lastYRef.current;

      if (y <= 24) {
        setScrollHidden(false);
      } else if (delta > 10) {
        setScrollHidden(true);
      } else if (delta < -8) {
        setScrollHidden(false);
      }
      lastYRef.current = y;
    };

    const target = scrollContainerRef?.current || window;
    target.addEventListener('scroll', handleScroll, { passive: true });
    return () => target.removeEventListener('scroll', handleScroll);
  }, [scrollContainerRef, disableAutoHide]);

  // Hide while virtual keyboard is open
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const checkKeyboard = () => {
      const vv = window.visualViewport;
      if (vv && window.innerWidth < 768) {
        const shrunk = vv.height < window.innerHeight * 0.78;
        setKeyboardOpen(shrunk);
      } else {
        setKeyboardOpen(false);
      }
    };

    const isEditable = (el) => {
      if (!el) return false;
      const tag = el.tagName?.toLowerCase();
      return (tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable) &&
        el.type !== 'checkbox' &&
        el.type !== 'radio';
    };

    const onFocusIn = (e) => {
      if (window.innerWidth < 768 && isEditable(e.target)) {
        // On touch viewports with visualViewport or input focus
        const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
        if (isCoarse) setKeyboardOpen(true);
      }
    };

    const onFocusOut = () => {
      setTimeout(checkKeyboard, 80);
    };

    window.visualViewport?.addEventListener('resize', checkKeyboard);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);

    return () => {
      window.visualViewport?.removeEventListener('resize', checkKeyboard);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  const isHidden = !disableAutoHide && (scrollHidden || keyboardOpen);

  return (
    <motion.nav
      aria-label="Primary Navigation"
      initial={false}
      animate={{
        y: isHidden ? '105%' : '0%',
        opacity: isHidden ? 0 : 1
      }}
      transition={reduceMotion ? { duration: 0 } : { duration: 0.22, ease: EASING }}
      style={{
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        pointerEvents: isHidden ? 'none' : 'auto'
      }}
      className={`md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-[#111B2B] border-t border-[#E2E8F0] dark:border-white/[0.08] select-none ${className}`}
    >
      <div className="h-[64px] max-w-[560px] mx-auto grid grid-flow-col auto-cols-fr items-center px-1.5">
        {visibleItems.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeId === tab.id;
          const badgeCount = tab.badgeKey ? badges[tab.badgeKey] || 0 : (tab.badge || 0);

          return (
            <motion.button
              key={tab.id}
              type="button"
              onClick={() => onSelect && onSelect(tab.id)}
              whileTap={reduceMotion ? undefined : { scale: 0.94 }}
              aria-current={isActive ? 'page' : undefined}
              className={`relative h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-[10px] px-1 transition-colors cursor-pointer ${
                isActive
                  ? 'text-[#0E7C86] dark:text-teal-300 font-medium'
                  : 'text-slate-500 dark:text-slate-400 hover:text-[#0F2A4A] dark:hover:text-slate-200 font-normal'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="musfBottomBarPill"
                  transition={reduceMotion ? { duration: 0 } : SPRING_PILL}
                  className="absolute inset-x-1 inset-y-0.5 rounded-[10px] bg-[#0E7C86]/10 dark:bg-teal-400/15"
                  aria-hidden="true"
                />
              )}

              <motion.span
                animate={
                  !reduceMotion && isActive
                    ? { y: [0, -2, 0], scale: [1, 1.08, 1] }
                    : { y: 0, scale: 1 }
                }
                transition={SPRING_POP}
                className="relative z-10 inline-flex items-center justify-center"
              >
                {Icon && <Icon className="w-5 h-5" strokeWidth={isActive ? 2.1 : 1.75} />}
                {badgeCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5">
                    <CountBadge count={badgeCount} />
                  </span>
                )}
              </motion.span>

              <span className="relative z-10 text-xs leading-tight truncate max-w-full">
                {tab.label}
              </span>
            </motion.button>
          );
        })}
      </div>
    </motion.nav>
  );
};

export default BottomBar;
