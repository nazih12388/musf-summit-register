import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BottomBar } from '@/components/ui/BottomBar';
import { ROLE_LABELS, getTabsForRole } from '@/config/navigation';
import { routeVariants, useReducedMotionPreference } from '@/utils/motion';

/**
 * AppShell
 * Unified layout frame matching the specification:
 * - Side menu bars removed across all logins in favor of the bottom bar
 * - Centered content max-w-[1200px]
 * - Unified BottomBar (64px + safe-area) governing mobile and desktop
 * - Smooth 200ms 8px route transition respecting reduceMotion
 */
export const AppShell = ({
  role = 'student',
  activeTab,
  onTabChange,
  badges = {},
  appTitle = 'MUSF Union',
  children,
  scrollContainerRef = null
}) => {
  const { reduceMotion } = useReducedMotionPreference();
  const items = getTabsForRole(role);
  const roleLabel = ROLE_LABELS[role]?.en || '';

  return (
    <div className="min-h-[100dvh] w-full flex flex-col bg-[#F6F8FB] dark:bg-[#0B1320] text-[#0F2A4A] dark:text-[#E6EDF7] font-sans">
      {/* Side menu bars removed across all logins in favor of the bottom bar */}

      {/* Centered Content Area (max width 1200px) */}
      <main
        ref={scrollContainerRef}
        className="flex-1 min-w-0 pb-[calc(64px+env(safe-area-inset-bottom,0px)+16px)] md:pb-16"
      >
        <div className="max-w-[1200px] mx-auto w-full">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              variants={reduceMotion ? undefined : routeVariants}
              initial={reduceMotion ? false : 'initial'}
              animate="animate"
              exit={reduceMotion ? undefined : 'exit'}
              className="w-full"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Unified Bottom Navigation Bar */}
      <BottomBar
        items={items}
        activeId={activeTab}
        onSelect={onTabChange}
        badges={badges}
        scrollContainerRef={scrollContainerRef}
      />
    </div>
  );
};

export default AppShell;

