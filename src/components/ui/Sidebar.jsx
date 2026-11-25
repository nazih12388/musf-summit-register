import React from 'react';
import { motion } from 'framer-motion';
import { CountBadge } from '@/components/ui/Tag';
import { SPRING_PILL, useReducedMotionPreference } from '@/utils/motion';
import { useAuth } from '../../context/AuthContext';
import { Moon, Sun, LogOut, User } from 'lucide-react';

/**
 * Sidebar (Desktop / Tablet view >= 768px)
 * Institutional left rail navigation for Windows and desktop viewports.
 * Fixed left rail width 250px, white surface (#111B2B dark), 1px right border.
 * Features institutional logo, role navigation tabs, active pill, user identity, theme toggle, and sign out.
 */
export const Sidebar = ({
  items = [],
  activeId,
  onSelect,
  badges = {},
  appTitle = 'MUSF Union',
  roleLabel = '',
  userName = '',
  role = 'student',
  isDark: propIsDark,
  setIsDark: propSetIsDark,
  onOpenSettings,
  className = ''
}) => {
  const { reduceMotion } = useReducedMotionPreference();
  const { currentUser, logout } = useAuth();
  const visibleItems = items.slice(0, 7);

  // Check dark mode status
  const isDark =
    propIsDark !== undefined
      ? propIsDark
      : typeof document !== 'undefined'
        ? document.documentElement.classList.contains('dark')
        : false;

  const handleToggleTheme = () => {
    if (typeof propSetIsDark === 'function') {
      propSetIsDark((prev) => !prev);
    } else if (typeof document !== 'undefined') {
      const root = document.documentElement;
      if (root.classList.contains('dark')) {
        root.classList.remove('dark');
        localStorage.setItem('musf_theme', 'light');
      } else {
        root.classList.add('dark');
        localStorage.setItem('musf_theme', 'dark');
      }
    }
  };

  const displayName = userName || currentUser?.name || currentUser?.username || 'User';
  const displayRole = roleLabel || currentUser?.designation || (role === 'admin' ? 'Administrator' : role === 'executive' ? 'Executive Council' : role === 'convener' ? 'Wing Convener' : 'Student');
  const userInitials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || 'U';

  return (
    <aside
      aria-label="Primary Sidebar"
      className={`hidden md:flex flex-col w-[250px] shrink-0 bg-white dark:bg-[#111B2B] border-r border-[#E2E8F0] dark:border-white/[0.08] min-h-[100dvh] sticky top-0 h-[100dvh] select-none z-30 transition-colors ${className}`}
    >
      {/* Clean Institutional Header */}
      <div className="px-4 py-4 border-b border-[#E2E8F0] dark:border-white/[0.08] flex items-center gap-3">
        <div className="w-10 h-10 rounded-[12px] bg-[#E6F4F5] dark:bg-[#0E7C86]/20 border border-[#E2E8F0] dark:border-white/[0.08] flex items-center justify-center shrink-0 overflow-hidden p-1 shadow-2xs">
          <img
            src="/musf-official-emblem.png"
            alt={appTitle}
            className="w-full h-full object-contain"
            onError={(e) => {
              e.currentTarget.src = '/amu-crest-square.png';
            }}
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-bold text-[#0F2A4A] dark:text-slate-100 truncate leading-tight">
            {appTitle}
          </div>
          <div className="text-[11px] font-semibold text-[#0E7C86] dark:text-teal-400 truncate mt-0.5 leading-tight uppercase tracking-wide">
            {displayRole}
          </div>
        </div>
      </div>

      {/* Role Navigation Items (Exact same items & order as BottomBar) */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        <div className="px-2 pt-1 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Navigation
        </div>
        {visibleItems.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeId === tab.id;
          const badgeCount = tab.badgeKey ? badges[tab.badgeKey] || 0 : (tab.badge || 0);

          return (
            <motion.button
              key={tab.id}
              type="button"
              onClick={() => onSelect && onSelect(tab.id)}
              whileTap={reduceMotion ? undefined : { scale: 0.98 }}
              aria-current={isActive ? 'page' : undefined}
              className={`relative w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-[10px] text-[13.5px] font-medium transition-colors cursor-pointer select-none ${
                isActive
                  ? 'text-[#0E7C86] dark:text-teal-300 font-semibold shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0F2A4A] dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-white/[0.03]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="musfSidebarPill"
                  transition={reduceMotion ? { duration: 0 } : SPRING_PILL}
                  className="absolute inset-0 rounded-[10px] bg-[#0E7C86]/10 dark:bg-teal-400/15 border border-[#0E7C86]/20 dark:border-teal-400/20"
                  aria-hidden="true"
                />
              )}

              <span className="relative z-10 flex items-center gap-3 min-w-0">
                {Icon && (
                  <Icon
                    className={`w-4.5 h-4.5 shrink-0 ${
                      isActive ? 'text-[#0E7C86] dark:text-teal-300' : 'text-slate-400 dark:text-slate-500'
                    }`}
                    strokeWidth={isActive ? 2.2 : 1.8}
                  />
                )}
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

      {/* Institutional User Identity & Controls Footer */}
      <div className="p-3 border-t border-[#E2E8F0] dark:border-white/[0.08] space-y-2 bg-slate-50/70 dark:bg-[#0C1523]/80">
        {/* User Card */}
        <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.06] shadow-2xs">
          <div className="w-8 h-8 rounded-full bg-[#0E7C86]/15 dark:bg-teal-400/20 text-[#0E7C86] dark:text-teal-300 font-bold text-xs flex items-center justify-center shrink-0">
            {userInitials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[#0F2A4A] dark:text-slate-200 truncate">
              {displayName}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              {displayRole}
            </div>
          </div>
        </div>

        {/* Quick Actions: Theme Toggle & Sign Out */}
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            onClick={handleToggleTheme}
            className="flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/60 transition cursor-pointer shadow-2xs"
            title="Toggle Light / Dark Mode"
          >
            {isDark ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-[#0F2A4A]" />
                <span>Dark</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (window.confirm('Are you sure you want to sign out?')) {
                logout();
              }
            }}
            className="flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/80 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 text-[11px] font-semibold text-rose-700 dark:text-rose-300 transition cursor-pointer shadow-2xs"
            title="Sign Out of Session"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
