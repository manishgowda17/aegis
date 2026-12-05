import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AEGIS_MOTION } from './MotionPrimitives';

export default function AnimatedPageTransition({ children, className = '' }) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
      transition={{ duration: AEGIS_MOTION.durationFast, ease: AEGIS_MOTION.ease }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
