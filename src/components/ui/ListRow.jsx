import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { IconTile } from '@/components/ui/IconTile';
import {
  fadeUpVariants,
  dateFlipVariants,
  pressCard,
  useReducedMotionPreference
} from '@/utils/motion';
import { resolveDriveImageUrl, getDriveImageFallbackUrl } from '@/services/driveUploadService';

/**
 * ListRow
 * Clean row for grouped divided Cards (1px divider between rows).
 * Visual structure:
 * - Leading: IconTile, circular avatar, or DateBlock (day number over month)
 * - Body: Title (14px medium), optional 1-2 grey tags or 1 status badge, secondary grey line (13px)
 * - Trailing: plain metadata/points (tabular-nums), one small button, or ChevronRight
 */
export const ListRow = ({
  icon,
  iconTone = 'teal',
  avatarName,
  avatarPhoto,
  dateBlock, // { day: '28', month: 'Nov' }
  leading,
  title,
  subtitle,
  tags = [],
  statusBadge = null,
  trailingText = '',
  action = null,
  onClick,
  showChevron = true,
  highlighted = false,
  index = 0,
  divided = false,
  className = ''
}) => {
  const { reduceMotion } = useReducedMotionPreference();
  const isClickable = typeof onClick === 'function';
  const resolvedAvatarSrc = resolveDriveImageUrl(avatarPhoto);
  const fallbackAvatarSrc = getDriveImageFallbackUrl(avatarPhoto);
  const [avatarSrc, setAvatarSrc] = useState(resolvedAvatarSrc);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarSrc(resolvedAvatarSrc);
    setAvatarFailed(false);
  }, [resolvedAvatarSrc]);

  const renderLeading = () => {
    if (leading) return leading;
    if (dateBlock) {
      return (
        <motion.div
          variants={reduceMotion ? undefined : dateFlipVariants}
          initial={reduceMotion ? false : 'hidden'}
          whileInView="visible"
          viewport={{ once: true }}
          custom={index}
          className="w-11 h-12 rounded-[10px] bg-slate-50 dark:bg-white/[0.04] border border-[#E2E8F0] dark:border-white/[0.08] flex flex-col items-center justify-center shrink-0 text-center leading-none select-none"
        >
          <span className="text-[16px] font-medium text-[#0F2A4A] dark:text-slate-100 tabular-nums">
            {dateBlock.day}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {dateBlock.month}
          </span>
        </motion.div>
      );
    }
    if (avatarPhoto || avatarName) {
      return (
        <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-white/[0.06] border border-[#E2E8F0] dark:border-white/[0.08] text-[#0F2A4A] dark:text-slate-100 flex items-center justify-center text-sm font-medium overflow-hidden shrink-0">
          {avatarSrc && !avatarFailed ? (
            <img
              src={avatarSrc}
              alt={avatarName || title || 'Avatar'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              onError={() => {
                if (fallbackAvatarSrc && avatarSrc !== fallbackAvatarSrc) {
                  setAvatarSrc(fallbackAvatarSrc);
                } else {
                  setAvatarFailed(true);
                }
              }}
            />
          ) : (
            <span>{(avatarName || title || '?').charAt(0).toUpperCase()}</span>
          )}
        </div>
      );
    }
    if (icon) {
      return <IconTile icon={icon} tone={iconTone} />;
    }
    return null;
  };

  return (
    <motion.div
      variants={reduceMotion ? undefined : fadeUpVariants}
      initial={reduceMotion ? false : 'hidden'}
      whileInView="visible"
      viewport={{ once: true, margin: '-20px' }}
      custom={index}
      whileTap={isClickable && !reduceMotion ? pressCard : undefined}
      onClick={onClick}
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onKeyDown={
        isClickable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick(e);
              }
            }
          : undefined
      }
      className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
        divided ? 'border-t border-[#E2E8F0] dark:border-white/[0.08] first:border-t-0' : ''
      } ${highlighted ? 'animate-realtime-update' : ''} ${
        isClickable ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-white/[0.03] select-none' : ''
      } ${className}`}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {renderLeading()}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[14px] font-medium text-[#0F2A4A] dark:text-slate-100 truncate leading-snug">
              {title}
            </span>
            {statusBadge}
            {Array.isArray(tags) && tags.slice(0, 2).map((t, i) => <span key={i}>{t}</span>)}
          </div>
          {subtitle && (
            <p className="text-[13px] text-slate-500 dark:text-slate-400 truncate mt-0.5 leading-snug tabular-nums">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <div className="shrink-0 flex items-center gap-2">
        {trailingText && (
          <span className="text-[13px] font-medium text-[#0F2A4A] dark:text-slate-200 tabular-nums">
            {trailingText}
          </span>
        )}
        {action}
        {!action && isClickable && showChevron && (
          <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-500" />
        )}
      </div>
    </motion.div>
  );
};

export default ListRow;
