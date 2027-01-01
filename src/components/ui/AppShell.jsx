import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BottomBar } from '@/components/ui/BottomBar';
import { Sidebar } from '@/components/ui/Sidebar';
import { ROLE_LABELS, getTabsForRole } from '@/config/navigation';
import { routeVariants, useReducedMotionPreference } from '@/utils/motion';
import { AIAssistant } from '@/components/wing/AIWingAssistant';

/**
 * AppShell
 * Unified layout frame matching the specification:
 * - >= 768px: Fixed 250px left Sidebar with institutional logo, role's items, user info, theme toggle, sign out + centered content
 * - < 768px: Full-width content + BottomBar (64px + safe-area) with the EXACT same items in same order
 * - Smooth 200ms 8px route transition respecting reduceMotion
 */
export const AppShell = ({
  role = 'student',
  activeTab,
  onTabChange,
  badges = {},
  appTitle = 'MUSF Union',
  userName,
  userRoleLabel,
  onOpenSettings,
  isDark,
  setIsDark,
  hideSidebar = false,
  children,
  scrollContainerRef = null
}) => {
  const { reduceMotion } = useReducedMotionPreference();
  const items = getTabsForRole(role);
  const roleLabel = userRoleLabel || ROLE_LABELS[role]?.en || '';

  return (
    <div className="min-h-[100dvh] w-full flex bg-[#F6F8FB] dark:bg-[#0B1320] text-[#0F2A4A] dark:text-[#E6EDF7] font-sans">
      {/* Desktop / Tablet Sidebar (>= 768px: Windows / PC view) */}
      {!hideSidebar && (
        <Sidebar
          items={items}
          activeId={activeTab}
          onSelect={onTabChange}
          badges={badges}
          appTitle={appTitle}
          roleLabel={roleLabel}
          userName={userName}
          role={role}
          isDark={isDark}
          setIsDark={setIsDark}
          onOpenSettings={onOpenSettings}
        />
      )}

      {/* Centered Content Area (max width 1200px) */}
      <main
        ref={scrollContainerRef}
        className={`flex-1 min-w-0 pb-[calc(64px+env(safe-area-inset-bottom,0px)+16px)] ${
          hideSidebar ? 'pb-[calc(64px+env(safe-area-inset-bottom,0px)+24px)]' : 'md:pb-10'
        } overflow-y-auto`}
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

      {/* BottomBar (Mobile < 768px, or all viewports when hideSidebar is enabled) */}
      <BottomBar
        items={items}
        activeId={activeTab}
        onSelect={onTabChange}
        badges={badges}
        scrollContainerRef={scrollContainerRef}
        className={hideSidebar ? '!block' : ''}
      />

      {/* Global Role-Aware AI Assistant (available on every dashboard & tab) */}
      <AIAssistant role={role} contextLabel={roleLabel} />
    </div>
  );
};

export default AppShell;
