import React, { useEffect, useState, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';

/**
 * Unified Motion System (@/utils/motion)
 * - Animates transform & opacity only, once per mount
 * - Durations: 150ms to 450ms
 * - Springs for pops and sliding pills
 * - Strictly respects the existing "Reduce animations" setting & OS prefers-reduced-motion
 */

export const EASING = [0.22, 1, 0.36, 1];

export const MOTION_TOKENS = {
  durationFast: 0.15,
  durationBase: 0.22,
  durationSlow: 0.35,
  easeOut: EASING,
  spring: {
    type: 'spring',
    stiffness: 420,
    damping: 30
  }
};

export const SPRING_POP = {
  type: 'spring',
  stiffness: 420,
  damping: 30
};

export const SPRING_PILL = {
  type: 'spring',
  stiffness: 450,
  damping: 34
};

export const SPRING_DRAWER = {
  type: 'spring',
  stiffness: 350,
  damping: 32
};

export const SPRING_SHEET = {
  type: 'spring',
  stiffness: 380,
  damping: 32
};

const REDUCE_KEY_PRIMARY = 'musf_reduce_motion';
const REDUCE_KEY_LEGACY = 'musf_reduced_motion';

export const isReducedMotion = () => {
  if (typeof window === 'undefined') return false;
  try {
    const primary = localStorage.getItem(REDUCE_KEY_PRIMARY);
    if (primary === 'true') return true;
    if (primary === 'false') return false;
    const legacy = localStorage.getItem(REDUCE_KEY_LEGACY);
    if (legacy === 'true') return true;
    if (legacy === 'false') return false;
  } catch {
    // Ignore storage access errors
  }
  return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
};

export const setReducedMotionPreference = (enabled) => {
  if (typeof window === 'undefined') return;
  const flag = Boolean(enabled);
  try {
    localStorage.setItem(REDUCE_KEY_PRIMARY, String(flag));
    localStorage.setItem(REDUCE_KEY_LEGACY, String(flag));
  } catch {
    // Ignore storage errors
  }
  if (flag) {
    document.documentElement.classList.add('reduce-motion');
  } else {
    document.documentElement.classList.remove('reduce-motion');
  }
  window.dispatchEvent(new CustomEvent('musf:reduced-motion-changed', { detail: { enabled: flag } }));
};

export const useReducedMotionPreference = () => {
  const [reduceMotion, setReduceMotion] = useState(() => isReducedMotion());

  const toggleReduceMotion = useCallback((val) => {
    const nextVal = typeof val === 'boolean' ? val : !isReducedMotion();
    setReduceMotion(nextVal);
    setReducedMotionPreference(nextVal);
  }, []);

  useEffect(() => {
    const syncClass = (enabled) => {
      if (enabled) document.documentElement.classList.add('reduce-motion');
      else document.documentElement.classList.remove('reduce-motion');
    };
    syncClass(reduceMotion);

    const onCustomChange = (e) => {
      const enabled = e?.detail?.enabled ?? isReducedMotion();
      setReduceMotion(enabled);
      syncClass(enabled);
    };

    const media = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const onMediaChange = () => {
      if (localStorage.getItem(REDUCE_KEY_PRIMARY) === null) {
        const next = isReducedMotion();
        setReduceMotion(next);
        syncClass(next);
      }
    };

    window.addEventListener('musf:reduced-motion-changed', onCustomChange);
    if (media && media.addEventListener) media.addEventListener('change', onMediaChange);
    return () => {
      window.removeEventListener('musf:reduced-motion-changed', onCustomChange);
      if (media && media.removeEventListener) media.removeEventListener('change', onMediaChange);
    };
  }, [reduceMotion]);

  return { reduceMotion, toggleReduceMotion };
};

// Shared Framer Motion Variants (Transform & Opacity Only)

export const heroWipeVariants = {
  hidden: { opacity: 0, scaleY: 0.94 },
  visible: {
    opacity: 1,
    scaleY: 1,
    transition: { duration: 0.34, ease: EASING }
  }
};

export const heroItemVariants = {
  hidden: { opacity: 0, y: 6 },
  visible: (step = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.24, delay: 0.06 + step * 0.05, ease: EASING }
  })
};

export const overlapCardVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.32, delay: 0.14, ease: EASING }
  }
};

export const fadeUpVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: (index = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.28,
      delay: Math.min(index, 8) * 0.04,
      ease: EASING
    }
  })
};

export const popVariants = {
  hidden: { opacity: 0, scale: 0.85 },
  visible: (index = 0) => ({
    opacity: 1,
    scale: 1,
    transition: {
      ...SPRING_POP,
      delay: Math.min(index, 8) * 0.04
    }
  })
};

export const staggerContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.04,
      delayChildren: 0.02
    }
  }
};

export const routeVariants = {
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.2, ease: EASING }
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.15, ease: EASING }
  }
};

export const dateFlipVariants = {
  hidden: { opacity: 0, rotateX: 65 },
  visible: (index = 0) => ({
    opacity: 1,
    rotateX: 0,
    transition: { duration: 0.32, delay: Math.min(index, 6) * 0.04, ease: EASING }
  })
};

export const slideInLeftVariants = {
  hidden: { opacity: 0, x: -12 },
  visible: (index = 0) => ({
    opacity: 1,
    x: 0,
    transition: { duration: 0.26, delay: Math.min(index, 8) * 0.04, ease: EASING }
  })
};

export const slideInRightVariants = {
  hidden: { opacity: 0, x: 12 },
  visible: (index = 0) => ({
    opacity: 1,
    x: 0,
    transition: { duration: 0.26, delay: Math.min(index, 8) * 0.04, ease: EASING }
  })
};

export const toastVariants = {
  initial: { opacity: 0, y: -20, scale: 0.96 },
  animate: { opacity: 1, y: 0, scale: 1, transition: SPRING_POP },
  exit: { opacity: 0, y: -14, scale: 0.96, transition: { duration: 0.15, ease: EASING } }
};

export const errorShakeVariants = {
  idle: { x: 0 },
  shake: {
    x: [0, -6, 6, -4, 4, 0],
    transition: { duration: 0.35, ease: 'easeInOut' }
  }
};

export const sheetBackdropVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.16 } }
};

export const sheetPanelVariants = {
  hidden: { y: '100%' },
  visible: { y: 0, transition: SPRING_SHEET },
  exit: { y: '100%', transition: { duration: 0.2, ease: EASING } }
};

export const pressTile = {
  scale: 0.96,
  transition: { duration: 0.1, ease: 'easeOut' }
};

export const hoverTile = {
  y: -2,
  transition: { duration: 0.18, ease: EASING }
};

export const pressCard = {
  scale: 0.97,
  transition: { duration: 0.12, ease: 'easeOut' }
};

export const cardHoverLift = {
  whileHover: { y: -2, transition: { duration: 0.18, ease: EASING } },
  whileTap: { scale: 0.97 }
};

export const buttonPressScale = {
  whileTap: { scale: 0.97 }
};

/**
 * Animated CountUp (uses tabular-nums without monospace)
 */
export const CountUp = ({
  to = 0,
  duration = 0.45,
  prefix = '',
  suffix = '',
  decimals = 0,
  className = ''
}) => {
  const target = Number(to) || 0;
  const [current, setCurrent] = useState(() => (isReducedMotion() ? target : 0));
  const lastAnimatedTargetRef = useRef(isReducedMotion() ? target : null);

  useEffect(() => {
    if (lastAnimatedTargetRef.current === target) return;
    lastAnimatedTargetRef.current = target;

    if (isReducedMotion()) {
      const raf = requestAnimationFrame(() => setCurrent(target));
      return () => cancelAnimationFrame(raf);
    }

    const startVal = 0;
    const startTime = performance.now();
    const durationMs = Math.min(Math.max(duration, 0.15), 0.45) * 1000;
    let frameId;

    const animate = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCurrent(startVal + (target - startVal) * eased);
      if (progress < 1) frameId = requestAnimationFrame(animate);
      else setCurrent(target);
    };

    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [target, duration]);

  const display = decimals > 0 ? current.toFixed(decimals) : Math.round(current);

  return React.createElement(
    'span',
    { className: `tabular-nums ${className}` },
    `${prefix}${display}${suffix}`
  );
};

/**
 * Single-shot confetti burst (40 particles once on newly earned badge or prize opening)
 */
export const triggerPrizeConfetti = (origin = { x: 0.5, y: 0.5 }) => {
  if (typeof window === 'undefined' || isReducedMotion()) return;
  try {
    confetti({
      particleCount: 40,
      spread: 60,
      origin,
      colors: ['#C9A227', '#0E7C86', '#1E3A5F', '#16A34A', '#2563EB'],
      disableForReducedMotion: true,
      ticks: 110,
      gravity: 1.1,
      scalar: 0.9
    });
  } catch (err) {
    console.debug('Confetti suppressed:', err);
  }
};
