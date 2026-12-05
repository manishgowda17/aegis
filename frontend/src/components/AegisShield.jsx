import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const NODES = [
  { id: 'voice', label: 'Voice Check', cx: 68, cy: 96, delay: 1.0 },
  { id: 'face', label: 'Face Guard', cx: 332, cy: 96, delay: 1.15 },
  { id: 'dna', label: 'Request DNA', cx: 52, cy: 235, delay: 1.3 },
  { id: 'session', label: 'Trusted Node', cx: 348, cy: 235, delay: 1.45 },
  { id: 'verify', label: 'Challenge ID', cx: 200, cy: 362, delay: 1.6 },
];

export default function AegisShield({ size = 380, compact = false }) {
  const shouldReduceMotion = useReducedMotion();

  if (compact) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-label="AEGIS Emblem">
        <path
          d="M32 6L52 14V30C52 43.2 43.4 53.8 32 58C20.6 53.8 12 43.2 12 30V14L32 6Z"
          fill="#1D4ED8"
          fillOpacity="0.18"
          stroke="#60A5FA"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M32 14L44 19V30C44 38.6 38.7 45.8 32 49C25.3 45.8 20 38.6 20 30V19L32 14Z"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="32" cy="30" r="4.5" fill="#10B981" />
      </svg>
    );
  }

  return (
    <div className="relative flex items-center justify-center select-none" style={{ maxWidth: size }}>
      {/* Subtle radial illumination */}
      <div
        className="pointer-events-none absolute inset-4 rounded-full opacity-60 blur-2xl"
        style={{
          background:
            'radial-gradient(circle, rgba(29, 78, 216, 0.35) 0%, rgba(16, 185, 129, 0.08) 48%, rgba(11, 25, 44, 0) 75%)',
        }}
      />

      <svg
        viewBox="0 0 400 400"
        className="relative z-10 w-full h-auto overflow-visible"
        role="img"
        aria-label="Animated AEGIS Digital Identity Shield"
      >
        <defs>
          <linearGradient id="shieldStrokeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#93C5FD" />
            <stop offset="50%" stopColor="#1D4ED8" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
          <linearGradient id="scanBeamGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0" />
            <stop offset="50%" stopColor="#60A5FA" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0" />
          </linearGradient>
          <clipPath id="shieldClip">
            <path d="M200 72L286 108V192C286 254 249 302 200 324C151 302 114 254 114 192V108L200 72Z" />
          </clipPath>
        </defs>

        {/* Outer Orbital Ring */}
        <motion.circle
          cx="200"
          cy="200"
          r="168"
          fill="none"
          stroke="#1D4ED8"
          strokeOpacity="0.28"
          strokeWidth="1.2"
          strokeDasharray="6 8"
          animate={shouldReduceMotion ? undefined : { rotate: 360 }}
          transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
          style={{ transformOrigin: '200px 200px' }}
        />

        {/* Rotating Scanning Arcs */}
        <motion.g
          animate={shouldReduceMotion ? undefined : { rotate: -360 }}
          transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
          style={{ transformOrigin: '200px 200px' }}
        >
          <path
            d="M 200 58 A 142 142 0 0 1 324 128"
            fill="none"
            stroke="#60A5FA"
            strokeWidth="2"
            strokeLinecap="round"
            strokeOpacity="0.7"
          />
          <path
            d="M 200 342 A 142 142 0 0 1 76 272"
            fill="none"
            stroke="#10B981"
            strokeWidth="2"
            strokeLinecap="round"
            strokeOpacity="0.65"
          />
        </motion.g>

        {/* Inner Ring */}
        <circle
          cx="200"
          cy="200"
          r="118"
          fill="none"
          stroke="#E2E8F0"
          strokeOpacity="0.14"
          strokeWidth="1"
        />

        {/* Connecting Lines to Identity Nodes */}
        {NODES.map((node) => (
          <g key={node.id}>
            <motion.line
              x1="200"
              y1="200"
              x2={node.cx}
              y2={node.cy}
              stroke="#60A5FA"
              strokeOpacity="0.35"
              strokeWidth="1.2"
              strokeDasharray="4 4"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.6, delay: node.delay - 0.3 }}
            />
            {!shouldReduceMotion && (
              <motion.circle
                r="2.5"
                fill="#93C5FD"
                initial={{ cx: 200, cy: 200, opacity: 0 }}
                animate={{
                  cx: [200, node.cx, 200],
                  cy: [200, node.cy, 200],
                  opacity: [0, 0.9, 0],
                }}
                transition={{
                  duration: 3.8,
                  delay: node.delay,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
              />
            )}
          </g>
        ))}

        {/* Shield Fill */}
        <motion.path
          d="M200 72L286 108V192C286 254 249 302 200 324C151 302 114 254 114 192V108L200 72Z"
          fill="#0B192C"
          fillOpacity="0.92"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.3 }}
        />

        {/* Scanning Beam Inside Shield */}
        {!shouldReduceMotion && (
          <g clipPath="url(#shieldClip)">
            <motion.rect
              x="110"
              width="180"
              height="44"
              fill="url(#scanBeamGrad)"
              initial={{ y: 65 }}
              animate={{ y: [65, 325, 65] }}
              transition={{ duration: 4.4, delay: 1.1, repeat: Infinity, ease: 'easeInOut' }}
            />
          </g>
        )}

        {/* Self-Drawing Shield Outline */}
        <motion.path
          d="M200 72L286 108V192C286 254 249 302 200 324C151 302 114 254 114 192V108L200 72Z"
          fill="none"
          stroke="url(#shieldStrokeGrad)"
          strokeWidth="3"
          strokeLinejoin="round"
          initial={shouldReduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.0, delay: 0.25, ease: 'easeInOut' }}
        />

        {/* Inner Shield Core */}
        <motion.path
          d="M200 100L260 126V190C260 236 233 272 200 290C167 272 140 236 140 190V126L200 100Z"
          fill="#1D4ED8"
          fillOpacity="0.14"
          stroke="#93C5FD"
          strokeOpacity="0.55"
          strokeWidth="1.5"
          strokeLinejoin="round"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.85 }}
          style={{ transformOrigin: '200px 195px' }}
        />

        {/* Core Identity Reticle */}
        <motion.g
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 1.05 }}
          style={{ transformOrigin: '200px 195px' }}
        >
          <circle cx="200" cy="195" r="22" fill="#0B192C" stroke="#60A5FA" strokeWidth="1.8" />
          <circle cx="200" cy="195" r="8" fill="#10B981" />
          <path d="M200 165V173M200 217V225M170 195H178M222 195H230" stroke="#93C5FD" strokeWidth="1.5" />
        </motion.g>

        {/* Identity Nodes */}
        {NODES.map((node) => (
          <motion.g
            key={node.id}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: node.delay }}
            style={{ transformOrigin: `${node.cx}px ${node.cy}px` }}
          >
            <circle cx={node.cx} cy={node.cy} r="14" fill="#0B192C" stroke="#1D4ED8" strokeWidth="1.8" />
            <circle cx={node.cx} cy={node.cy} r="4.5" fill="#60A5FA" />
            <text
              x={node.cx}
              y={node.cy + 26}
              textAnchor="middle"
              fill="#E2E8F0"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="600"
            >
              {node.label}
            </text>
          </motion.g>
        ))}
      </svg>
    </div>
  );
}
