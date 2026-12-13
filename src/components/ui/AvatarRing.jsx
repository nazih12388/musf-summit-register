import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { toTitleCase } from '@/utils/format';
import { slideInRightVariants, useReducedMotionPreference } from '@/utils/motion';
import { resolveDriveImageUrl, getDriveImageFallbackUrl } from '@/services/driveUploadService';

/**
 * AvatarRing
 * Union leader preview avatar.
 * - Rotating ring ONLY for leaders who posted in the last 24 hours (`hasRecentPost`).
 * - Pauses rotation when off-screen (IntersectionObserver) OR when browser tab is hidden.
 * - Respects "Reduce animations" setting & OS prefers-reduced-motion.
 */
export const AvatarRing = ({
  name = 'Leader',
  subtitle = '',
  photoUrl = '',
  hasRecentPost = false,
  onClick,
  index = 0,
  className = ''
}) => {
  const { reduceMotion } = useReducedMotionPreference();
  const containerRef = useRef(null);
  const [isVisible, setIsVisible] = useState(true);
  const [isTabActive, setIsTabActive] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState === 'visible'
  );

  useEffect(() => {
    const onVisibilityChange = () => {
      setIsTabActive(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  useEffect(() => {
    if (!hasRecentPost || typeof IntersectionObserver === 'undefined' || !containerRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setIsVisible(entries[0].isIntersecting);
      },
      { threshold: 0.1 }
    );
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [hasRecentPost]);

  const shouldRotate = Boolean(hasRecentPost && !reduceMotion && isVisible && isTabActive);
  const displayName = toTitleCase(name);
  const resolvedSrc = resolveDriveImageUrl(photoUrl);
  const fallbackSrc = getDriveImageFallbackUrl(photoUrl);
  const [imgSrc, setImgSrc] = useState(resolvedSrc);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgSrc(resolvedSrc);
    setImgFailed(false);
  }, [resolvedSrc]);

  return (
    <motion.button
      ref={containerRef}
      type="button"
      variants={reduceMotion ? undefined : slideInRightVariants}
      initial={reduceMotion ? false : 'hidden'}
      whileInView="visible"
      viewport={{ once: true }}
      custom={index}
      whileTap={reduceMotion ? undefined : { scale: 0.96 }}
      onClick={onClick}
      className={`flex flex-col items-center gap-1.5 shrink-0 w-[76px] text-center cursor-pointer select-none focus:outline-none ${className}`}
      title={subtitle ? `${displayName} — ${subtitle}` : displayName}
    >
      <div className="relative w-13 h-13 p-0.5 rounded-full flex items-center justify-center">
        {shouldRotate ? (
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-0 rounded-full"
            style={{
              background: 'conic-gradient(from 0deg, #0E7C86, #2563EB, #C9A227, #0E7C86)'
            }}
            aria-hidden="true"
          />
        ) : (
          <div
            className={`absolute inset-0 rounded-full ${
              hasRecentPost
                ? 'bg-[#0E7C86]'
                : 'bg-[#E2E8F0] dark:bg-white/[0.12]'
            }`}
            aria-hidden="true"
          />
        )}

        <div className="relative z-10 w-full h-full rounded-full bg-white dark:bg-[#111B2B] p-0.5">
          <div className="w-full h-full rounded-full bg-[#0F2A4A] text-white flex items-center justify-center text-sm font-medium overflow-hidden">
            {imgSrc && !imgFailed ? (
              <img
                src={imgSrc}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={() => {
                  if (fallbackSrc && imgSrc !== fallbackSrc) {
                    setImgSrc(fallbackSrc);
                  } else {
                    setImgFailed(true);
                  }
                }}
              />
            ) : (
              <span>{displayName.charAt(0) || 'L'}</span>
            )}
          </div>
        </div>
      </div>

      <div className="min-w-0 w-full">
        <div className="text-xs font-medium text-[#0F2A4A] dark:text-slate-100 truncate leading-snug">
          {displayName}
        </div>
        {subtitle && (
          <div className="text-xs text-slate-500 dark:text-slate-400 truncate leading-tight">
            {subtitle}
          </div>
        )}
      </div>
    </motion.button>
  );
};

export default AvatarRing;
