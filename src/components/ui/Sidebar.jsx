import React from 'react';
import { motion } from 'framer-motion';
import { CountBadge } from '@/components/ui/Tag';
import { SPRING_PILL, useReducedMotionPreference } from '@/utils/motion';

/**
 * Sidebar (Screens >= 768px)
 * Renders the EXACT same role navigation items in the EXACT same order as BottomBar.
 * Fixed left rail width 240px, white surface (#111B2B dark), 1px right border, zero gradients.
 */
export const Sidebar = ({
  items = [],
  activeId,
  onSelect,
  badges = {},
  appTitle = 'MUSF Union',
  roleLabel = '',
  className = ''
}) => {
  const { reduceMotion } = useReducedMotionPreference();
  const visibleItems = items.slice(0, 5);

  return (
    <aside
      aria-label="Primary Sidebar"
      className={`hidden md:flex flex-col w-[240px] shrink-0 bg-white dark:bg-[#111B2B] border-r border-[#E2E8F0] dark:border-white/[0.08] min-h-[100dvh] sticky top-0 h-[100dvh] select-none ${className}`}
    >
      {/* Clean Institutional Header */}
      <div className="px-4 py-5 border-b border-[#E2E8F0] dark:border-white/[0.08] flex items-center gap-3">
        <div className="w-9 h-9 rounded-[10px] bg-[#E6F4F5] dark:bg-[#0E7C86]/20 border border-[#E2E8F0] dark:border-white/[0.08] flex items-center justify-center shrink-0 overflow-hidden p-1">
          <img
            src="/musf-official-emblem.png"
            alt={appTitle}
            className="w-full h-full object-contain"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        </div>
        <div className="min-w-0">
          <div className="text-[15px] font-medium text-[#0F2A4A] dark:text-slate-100 truncate leading-tight">
            {appTitle}
          </div>
          {roleLabel && (
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 leading-tight">
              {roleLabel}
            </div>
          )}
        </div>
      </div>

      {/* Role Tabs (Exact same items & order as BottomBar) */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {visibleItems.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeId === tab.id;
          const badgeCount = tab.badgeKey ? badges[tab.badgeKey] || 0 : (tab.badge || 0);

          return (
            <motion.button
              key={tab.id}
              type="button"
              onClick={() => onSelect && onSelect(tab.id)}
              whileTap={reduceMotion ? undefined : { scale: 0.97 }}
              aria-current={isActive ? 'page' : undefined}
              className={`relative w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-[10px] text-[14px] font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'text-[#0E7C86] dark:text-teal-300'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0F2A4A] dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-white/[0.03]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="musfSidebarPill"
                  transition={reduceMotion ? { duration: 0 } : SPRING_PILL}
                  className="absolute inset-0 rounded-[10px] bg-[#0E7C86]/10 dark:bg-teal-400/15"
                  aria-hidden="true"
                />
              )}

              <span className="relative z-10 flex items-center gap-3 min-w-0">
                {Icon && <Icon className="w-5 h-5 shrink-0" strokeWidth={isActive ? 2.1 : 1.75} />}
                <span className="truncate">{tab.label}</span>
              </span>

              {badgeCount > 0 && (
                <span className="relative z-10 shrink-0">
                  <CountBadge count={badgeCount} />
                </span>
              )}
            </motion.button>
          );
        })}
      </nav>
    </aside>
  );
};

export default Sidebar;
