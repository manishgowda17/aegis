import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Shared Framer Motion Language for PROJECT AEGIS.
 * Deliberate, art-directed timings and restrained spring physics across all 3 layers.
 */
export const AEGIS_MOTION = {
  ease: [0.22, 1, 0.36, 1],
  durationFast: 0.24,
  durationBase: 0.42,
  durationSlow: 0.7,
  distanceY: 12,
  stagger: 0.06,
  springInteractive: { type: 'spring', stiffness: 320, damping: 28, mass: 0.9 },
  springScroll: { stiffness: 65, damping: 24, restDelta: 0.001 },
};

export const SPRING_GENTLE = { type: 'spring', stiffness: 240, damping: 26 };
export const SPRING_SNAPPY = AEGIS_MOTION.springInteractive;
export const EASE_PREMIUM = AEGIS_MOTION.ease;

export const staggerContainer = {
  hidden: { opacity: 0 },
  visible: (stagger = AEGIS_MOTION.stagger) => ({
    opacity: 1,
    transition: {
      staggerChildren: stagger,
      delayChildren: 0.04,
    },
  }),
};

export const staggerItem = {
  hidden: { opacity: 0, y: AEGIS_MOTION.distanceY },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: AEGIS_MOTION.durationBase, ease: AEGIS_MOTION.ease },
  },
};

export const sectionReveal = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: AEGIS_MOTION.ease },
  },
};

export function MotionCard({ children, className = '', delay = 0, hoverLift = true, ...props }) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: AEGIS_MOTION.distanceY }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-30px' }}
      whileHover={hoverLift && !shouldReduceMotion ? { y: -2 } : undefined}
      transition={{ duration: AEGIS_MOTION.durationBase, delay, ease: AEGIS_MOTION.ease }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function MotionButton({ children, className = '', disabled = false, ...props }) {
  const shouldReduceMotion = useReducedMotion();
  return (
    <motion.button
      whileHover={!disabled && !shouldReduceMotion ? { scale: 1.012 } : undefined}
      whileTap={!disabled && !shouldReduceMotion ? { scale: 0.986 } : undefined}
      transition={AEGIS_MOTION.springInteractive}
      disabled={disabled}
      className={className}
      {...props}
    >
      {children}
    </motion.button>
  );
}

export function AnimatedWordReveal({ text, highlightStart = -1, className = '', delayOffset = 0.22 }) {
  const shouldReduceMotion = useReducedMotion();
  const words = text.split(' ');

  if (shouldReduceMotion) {
    return (
      <span className={className}>
        {words.map((w, idx) => (
          <span key={idx} className={highlightStart >= 0 && idx >= highlightStart ? 'text-blue-400' : ''}>
            {w}{' '}
          </span>
        ))}
      </span>
    );
  }

  return (
    <span className={className}>
      {words.map((word, idx) => (
        <motion.span
          key={idx}
          initial={{ opacity: 0, y: 10, filter: 'blur(3px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{
            duration: 0.4,
            delay: delayOffset + idx * 0.04,
            ease: AEGIS_MOTION.ease,
          }}
          className={`inline-block mr-[0.26em] ${
            highlightStart >= 0 && idx >= highlightStart ? 'text-blue-400' : ''
          }`}
        >
          {word}
        </motion.span>
      ))}
    </span>
  );
}

export function ScanPulseBar({ active = false, label = 'Analyzing threat signals...' }) {
  const shouldReduceMotion = useReducedMotion();
  if (!active) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: AEGIS_MOTION.durationFast, ease: AEGIS_MOTION.ease }}
      className="rounded-xl border border-[#2563EB]/30 bg-[#0F172A] p-4 text-white overflow-hidden relative"
    >
      <div className="flex items-center justify-between text-xs font-mono mb-2">
        <span className="text-blue-200 font-semibold">{label}</span>
        <span className="text-teal-300">AEGIS AI ACTIVE</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden relative">
        {!shouldReduceMotion ? (
          <motion.div
            className="h-full w-1/3 rounded-full bg-gradient-to-r from-[#2563EB] via-blue-400 to-[#0D9488]"
            animate={{ x: ['-100%', '350%'] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          />
        ) : (
          <div className="h-full w-2/3 rounded-full bg-[#2563EB]" />
        )}
      </div>
    </motion.div>
  );
}
