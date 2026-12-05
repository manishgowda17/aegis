import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import AnimatedCounter from './AnimatedCounter';

export default function ThreatGauge({ score = 0, category = 'LOW', size = 160 }) {
  const shouldReduceMotion = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const colorMap = {
    CRITICAL: '#DC2626',
    HIGH: '#EA580C',
    MEDIUM: '#D97706',
    LOW: '#10B981',
  };
  const strokeColor = colorMap[category] || '#1D4ED8';

  return (
    <div className="relative flex flex-col items-center justify-center shrink-0" style={{ width: size, height: size }}>
      {/* Subtle halo for critical scores without distracting flashing */}
      {category === 'CRITICAL' && !shouldReduceMotion && (
        <motion.div
          className="absolute inset-3 rounded-full pointer-events-none"
          style={{ boxShadow: '0 0 24px rgba(220, 38, 38, 0.22)' }}
          animate={{ opacity: [0.55, 0.9, 0.55] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}
      <svg
        viewBox="0 0 160 160"
        className="w-full h-full -rotate-90"
        role="img"
        aria-label={`Risk score ${clamped} out of 100`}
      >
        <circle cx="80" cy="80" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="12" />
        <motion.circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={shouldReduceMotion ? { strokeDashoffset: offset } : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono text-3xl font-extrabold text-[#0B192C]">
          <AnimatedCounter value={clamped} duration={900} />
        </span>
        <motion.span
          initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="font-mono text-[10px] font-bold uppercase tracking-wider"
          style={{ color: strokeColor }}
        >
          {category} RISK
        </motion.span>
      </div>
    </div>
  );
}
