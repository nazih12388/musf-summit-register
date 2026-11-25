import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, ArrowRight, Image as ImageIcon } from 'lucide-react';
import { Tag } from '@/components/ui/Tag';
import { EASING, pressCard, useReducedMotionPreference } from '@/utils/motion';

/**
 * PosterSlider
 * Clean institutional poster slides carousel matching the Step 1 Design System:
 * - Rounded 12px container, white/dark surface, 1px hairline border, zero drop shadow
 * - Respects "Reduce animations" setting (disables slide motion & auto-advance)
 * - Supports touch swipe, prev/next buttons, dots indicator, and tap callback
 */
export const PosterSlider = ({
  slides = [],
  onSlideAction,
  onOpenPoster,
  autoAdvanceMs = 5000,
  className = ''
}) => {
  const { reduceMotion } = useReducedMotionPreference();
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);
  const touchStartXRef = useRef(null);

  const safeIndex = slides.length > 0 ? index % slides.length : 0;
  const current = slides[safeIndex];

  useEffect(() => {
    if (reduceMotion || paused || slides.length <= 1) return;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      setDirection(1);
      setIndex((prev) => (prev + 1) % slides.length);
    }, autoAdvanceMs);
    return () => clearInterval(timer);
  }, [slides.length, autoAdvanceMs, reduceMotion, paused]);

  if (!slides.length || !current) return null;

  const goPrev = (e) => {
    e?.stopPropagation();
    setDirection(-1);
    setIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const goNext = (e) => {
    e?.stopPropagation();
    setDirection(1);
    setIndex((prev) => (prev + 1) % slides.length);
  };

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    const startX = touchStartXRef.current;
    const endX = e.changedTouches?.[0]?.clientX ?? null;
    touchStartXRef.current = null;
    if (startX === null || endX === null) return;
    const diff = startX - endX;
    if (Math.abs(diff) < 40) return;
    if (diff > 0) goNext();
    else goPrev();
  };

  const handleCardPress = () => {
    if (onOpenPoster) {
      onOpenPoster(current);
    } else if (onSlideAction) {
      onSlideAction(current);
    }
  };

  const variants = {
    enter: (dir) => ({
      x: reduceMotion ? 0 : dir > 0 ? 48 : -48,
      opacity: 0
    }),
    center: {
      x: 0,
      opacity: 1,
      transition: { duration: reduceMotion ? 0 : 0.28, ease: EASING }
    },
    exit: (dir) => ({
      x: reduceMotion ? 0 : dir > 0 ? -48 : 48,
      opacity: 0,
      transition: { duration: reduceMotion ? 0 : 0.2, ease: EASING }
    })
  };

  return (
    <div
      className={`relative rounded-[12px] overflow-hidden bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] select-none ${className}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={handleCardPress}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleCardPress();
          }
        }}
        className="relative h-[200px] sm:h-[250px] w-full cursor-pointer focus:outline-none"
      >
        <AnimatePresence custom={direction} mode="wait">
          <motion.div
            key={current.id || safeIndex}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            className="absolute inset-0 w-full h-full flex flex-col justify-between"
          >
            {current.imageUrl ? (
              <div className="relative flex-1 min-h-0 bg-slate-100 dark:bg-[#0B1320] flex items-center justify-center overflow-hidden">
                <img
                  src={current.imageUrl}
                  alt={current.title || 'Poster slide'}
                  className="w-full h-full object-cover"
                />
                <div
                  className="absolute inset-x-0 bottom-0 h-24 bg-[#0F2A4A]/75"
                  style={{
                    maskImage: 'linear-gradient(to top, black 55%, transparent 100%)',
                    WebkitMaskImage: 'linear-gradient(to top, black 55%, transparent 100%)'
                  }}
                />
              </div>
            ) : (
              <div className="relative flex-1 min-h-0 bg-[#0E7C86] dark:bg-[#094E54] flex items-center justify-center">
                <ImageIcon className="w-10 h-10 text-white/30" />
              </div>
            )}

            {/* Overlay Caption Footer */}
            <div
              className={`p-3.5 sm:p-4 flex items-end justify-between gap-3 ${
                current.imageUrl
                  ? 'absolute inset-x-0 bottom-0 text-white'
                  : 'bg-[#0E7C86] dark:bg-[#094E54] text-white pt-0'
              }`}
            >
              <div className="min-w-0 space-y-1">
                {current.wingLabel && (
                  <Tag variant={current.imageUrl ? 'teal' : 'grey'}>{current.wingLabel}</Tag>
                )}
                <h3 className="text-[15px] font-medium leading-snug text-white truncate">
                  {current.title}
                </h3>
                {current.subtitle && (
                  <p className="text-xs text-white/85 truncate">{current.subtitle}</p>
                )}
              </div>

              {onSlideAction && current.actionLabel && (
                <motion.button
                  type="button"
                  whileTap={reduceMotion ? undefined : pressCard}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSlideAction(current);
                  }}
                  className="px-3 py-1.5 rounded-[8px] bg-white/20 hover:bg-white/30 text-white text-xs font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <span>{current.actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </motion.button>
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Left / Right Nav Controls */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous poster"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/45 hover:bg-black/65 text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next poster"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/45 hover:bg-black/65 text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}
      </div>

      {/* Bottom Indicator Strip */}
      {slides.length > 1 && (
        <div className="px-4 py-2 border-t border-[#E2E8F0] dark:border-white/[0.08] flex items-center justify-between gap-2 bg-white dark:bg-[#111B2B]">
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Poster {safeIndex + 1} of {slides.length}
          </span>
          <div className="flex items-center gap-1.5">
            {slides.map((s, idx) => (
              <button
                key={s.id || idx}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => {
                  setDirection(idx > safeIndex ? 1 : -1);
                  setIndex(idx);
                }}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === safeIndex
                    ? 'w-5 bg-[#0E7C86] dark:bg-teal-400'
                    : 'w-1.5 bg-slate-300 dark:bg-slate-600'
                }`}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default PosterSlider;
