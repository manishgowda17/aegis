import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export default function IdentityNetwork({ contacts = [], challenges = [] }) {
  const shouldReduceMotion = useReducedMotion();

  const displayContacts = contacts.slice(0, 6);
  const coords = [
    { x: 95, y: 70 },
    { x: 385, y: 70 },
    { x: 65, y: 175 },
    { x: 415, y: 175 },
    { x: 120, y: 270 },
    { x: 360, y: 270 },
  ];

  const pendingCount = challenges.filter((c) => c.status === 'PENDING').length;

  return (
    <div className="aegis-card overflow-hidden">
      <div className="bg-[#0B192C] px-5 py-4 text-white flex items-center justify-between">
        <div>
          <h3 className="font-display text-sm font-bold uppercase tracking-wider">Trusted Network Topology</h3>
          <p className="text-xs text-slate-300">
            Prototype contact nodes &amp; independent verification session channels
          </p>
        </div>
        <span className="rounded-md border border-blue-400/30 bg-[#1D4ED8]/25 px-2.5 py-1 font-mono text-[11px] font-semibold text-blue-200">
          {pendingCount} ACTIVE CHALLENGE{pendingCount === 1 ? '' : 'S'}
        </span>
      </div>

      <div className="p-4 bg-[#F8FAFC]">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3">
          <svg viewBox="0 0 480 320" className="w-full h-auto" role="img" aria-label="Trusted Identity Network">
            <circle cx="240" cy="165" r="115" fill="none" stroke="#E2E8F0" strokeDasharray="4 6" />

            {displayContacts.map((c, idx) => {
              const pos = coords[idx % coords.length];
              const isVerified = c.verified;
              return (
                <g key={c.id || idx}>
                  <line
                    x1="240"
                    y1="165"
                    x2={pos.x}
                    y2={pos.y}
                    stroke={isVerified ? '#10B981' : '#94A3B8'}
                    strokeWidth="1.5"
                    strokeDasharray={isVerified ? undefined : '4 4'}
                  />
                  {!shouldReduceMotion && isVerified && (
                    <motion.circle
                      r="2.5"
                      fill="#1D4ED8"
                      animate={{ cx: [240, pos.x, 240], cy: [165, pos.y, 165] }}
                      transition={{ duration: 4.5, delay: idx * 0.4, repeat: Infinity, ease: 'easeInOut' }}
                    />
                  )}
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r="20"
                    fill={isVerified ? '#ECFDF5' : '#FFFBEB'}
                    stroke={isVerified ? '#10B981' : '#D97706'}
                    strokeWidth="1.8"
                  />
                  <text
                    x={pos.x}
                    y={pos.y + 4}
                    textAnchor="middle"
                    fill="#0B192C"
                    fontSize="10"
                    fontFamily="Manrope, sans-serif"
                    fontWeight="700"
                  >
                    {(c.name || 'CT').slice(0, 2).toUpperCase()}
                  </text>
                  <text
                    x={pos.x}
                    y={pos.y + 34}
                    textAnchor="middle"
                    fill="#1E293B"
                    fontSize="9.5"
                    fontFamily="DM Sans, sans-serif"
                    fontWeight="600"
                  >
                    {c.name}
                  </text>
                </g>
              );
            })}

            {/* Central AEGIS Vault */}
            <circle cx="240" cy="165" r="34" fill="#0B192C" stroke="#1D4ED8" strokeWidth="3" />
            <text
              x="240"
              y="162"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="9.5"
              fontFamily="Space Grotesk, sans-serif"
              fontWeight="700"
            >
              AEGIS
            </text>
            <text
              x="240"
              y="175"
              textAnchor="middle"
              fill="#93C5FD"
              fontSize="8"
              fontFamily="JetBrains Mono, monospace"
            >
              VAULT
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
}
