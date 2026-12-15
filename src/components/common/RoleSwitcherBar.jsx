import React from 'react';
import { User, Shield, Crown } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const ROLE_META = {
  student: { label: 'Student', icon: User },
  leader: { label: 'Team leader', icon: Shield },
  convener: { label: 'Office bearer', icon: Crown },
  executive: { label: 'Executive', icon: Crown },
  director: { label: 'Union director', icon: Shield },
  judge: { label: 'Judge', icon: Shield }
};

export const RoleSwitcherBar = ({ className = '' }) => {
  const { currentUser, switchRole } = useAuth();
  const roles = Array.isArray(currentUser?.availableRoles) ? currentUser.availableRoles : [];

  if (roles.length <= 1) return null;

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-1.5 p-1 max-w-full rounded-2xl bg-white/95 dark:bg-[#0F1B2B]/95 border border-[#0E7C86]/25 dark:border-white/[0.1] shadow-xs ${className}`}
      role="group"
      aria-label="Switch dashboard role"
    >
      {roles.map((r) => {
        const meta = ROLE_META[r] || { label: r, icon: User };
        const Icon = meta.icon;
        const isActive = currentUser?.role === r;
        return (
          <button
            key={r}
            type="button"
            onClick={() => switchRole(r)}
            className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
              isActive
                ? 'bg-[#0E7C86] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{meta.label}</span>
          </button>
        );
      })}
    </div>
  );
};

export default RoleSwitcherBar;
