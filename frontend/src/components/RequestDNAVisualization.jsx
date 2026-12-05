import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Dna,
  Info,
  Lock,
  UserCheck,
  Zap,
  HeartPulse,
  Banknote,
  ShieldCheck,
  AlertOctagon,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import { VerificationBadge } from './ThreatStatusBadge';

export default function RequestDNAVisualization({ dna }) {
  const shouldReduceMotion = useReducedMotion();
  const [hoveredId, setHoveredId] = useState(null);

  if (!dna) return null;

  const isDenied = dna.verification_status === 'DENIED_IMPERSONATION';
  const isApproved = dna.verification_status === 'VERIFIED_APPROVED';
  const isPending = dna.verification_status === 'PENDING_VERIFICATION';

  const nodes = [
    {
      id: 'identity',
      label: 'Claimed Identity',
      value: dna.claimed_sender,
      x: 110,
      y: 78,
      tone: 'royal',
      icon: UserCheck,
    },
    {
      id: 'action',
      label: 'Requested Action',
      value: dna.requested_action,
      x: 410,
      y: 78,
      tone: 'navy',
      icon: ShieldAlert,
    },
    {
      id: 'amount',
      label: 'Financial / Sensitive',
      value: dna.amount_or_sensitive_info,
      x: 70,
      y: 190,
      tone: 'royal',
      icon: Banknote,
    },
    {
      id: 'urgency',
      label: 'Urgency Signal',
      value: dna.urgency_level,
      x: 450,
      y: 190,
      tone: dna.urgency_level === 'CRITICAL' || dna.urgency_level === 'HIGH' ? 'danger' : 'amber',
      icon: Zap,
    },
    {
      id: 'emotion',
      label: 'Emotional Pressure',
      value: dna.emotional_pressure_level,
      x: 110,
      y: 302,
      tone: dna.emotional_pressure_level === 'CRITICAL' || dna.emotional_pressure_level === 'HIGH' ? 'danger' : 'amber',
      icon: HeartPulse,
    },
    {
      id: 'secrecy',
      label: 'Secrecy Directive',
      value: dna.secrecy_requirement ? 'REQUIRED' : 'NONE',
      x: 410,
      y: 302,
      tone: dna.secrecy_requirement ? 'danger' : 'emerald',
      icon: Lock,
    },
    {
      id: 'status',
      label: 'Verification Status',
      value: dna.verification_status.replace(/_/g, ' '),
      x: 260,
      y: 350,
      tone: isDenied ? 'danger' : isApproved ? 'emerald' : isPending ? 'amber' : 'navy',
      icon: isDenied ? AlertOctagon : isApproved ? ShieldCheck : Clock,
    },
  ];

  const toneColors = {
    royal: { bg: '#EFF6FF', border: '#1D4ED8', text: '#1D4ED8' },
    navy: { bg: '#F8FAFC', border: '#0B192C', text: '#0B192C' },
    danger: { bg: '#FEF2F2', border: '#DC2626', text: '#B91C1C' },
    amber: { bg: '#FFFBEB', border: '#D97706', text: '#B45309' },
    emerald: { bg: '#ECFDF5', border: '#10B981', text: '#047857' },
  };

  const activeNode = nodes.find((n) => n.id === hoveredId);

  return (
    <div className="aegis-card overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#0B192C] px-5 py-4 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1D4ED8]/30 border border-blue-400/30 text-blue-300">
            <Dna className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-sm font-bold tracking-wide uppercase">REQUEST DNA</h3>
            <p className="text-xs text-slate-300">Interconnected Request Characteristics Network</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-slate-900/90 px-2.5 py-1 font-mono text-xs font-semibold text-blue-300 border border-slate-700">
            {dna.dna_id}
          </span>
          <VerificationBadge status={dna.verification_status} />
        </div>
      </div>

      {/* Interactive SVG Intelligence Map */}
      <div className="p-5 bg-[#F8FAFC] border-b border-[#E2E8F0]">
        <div className="relative rounded-xl border border-[#E2E8F0] bg-white p-3 overflow-hidden">
          <svg viewBox="0 0 520 390" className="w-full h-auto select-none" role="img" aria-label="Request DNA Network Map">
            {/* Subtle background rings */}
            <circle cx="260" cy="190" r="145" fill="none" stroke="#E2E8F0" strokeDasharray="4 6" />
            <circle cx="260" cy="190" r="90" fill="none" stroke="#E2E8F0" />

            {/* Connecting lines from center DNA hub */}
            {nodes.map((node, idx) => {
              const isHovered = hoveredId === node.id;
              return (
                <motion.line
                  key={node.id}
                  x1="260"
                  y1="190"
                  x2={node.x}
                  y2={node.y}
                  stroke={isHovered ? '#1D4ED8' : '#CBD5E1'}
                  strokeWidth={isHovered ? '2.5' : '1.5'}
                  strokeDasharray={node.tone === 'danger' ? '5 4' : undefined}
                  initial={shouldReduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.45, delay: idx * 0.06 }}
                />
              );
            })}

            {/* Central Hub */}
            <motion.g
              initial={shouldReduceMotion ? { scale: 1 } : { scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.4 }}
              style={{ transformOrigin: '260px 190px' }}
            >
              <circle cx="260" cy="190" r="42" fill="#0B192C" stroke="#1D4ED8" strokeWidth="3" />
              <text
                x="260"
                y="186"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="10"
                fontFamily="Manrope, sans-serif"
                fontWeight="700"
              >
                REQUEST DNA
              </text>
              <text
                x="260"
                y="202"
                textAnchor="middle"
                fill="#93C5FD"
                fontSize="9"
                fontFamily="Geist Mono, monospace"
              >
                {dna.dna_id}
              </text>
            </motion.g>

            {/* Satellite Attribute Nodes */}
            {nodes.map((node, idx) => {
              const palette = toneColors[node.tone] || toneColors.navy;
              const isHovered = hoveredId === node.id;
              const shortVal =
                String(node.value || '').length > 20
                  ? `${String(node.value).slice(0, 18)}…`
                  : String(node.value || '');

              return (
                <motion.g
                  key={node.id}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => setHoveredId(isHovered ? null : node.id)}
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: isHovered ? 1.05 : 1 }}
                  transition={{ duration: 0.35, delay: 0.15 + idx * 0.06 }}
                  style={{ transformOrigin: `${node.x}px ${node.y}px` }}
                >
                  <rect
                    x={node.x - 66}
                    y={node.y - 24}
                    width="132"
                    height="48"
                    rx="10"
                    fill={palette.bg}
                    stroke={isHovered ? '#1D4ED8' : palette.border}
                    strokeWidth={isHovered ? '2.2' : '1.4'}
                  />
                  <text
                    x={node.x}
                    y={node.y - 5}
                    textAnchor="middle"
                    fill="#475569"
                    fontSize="8.5"
                    fontFamily="DM Sans, sans-serif"
                    fontWeight="700"
                  >
                    {node.label.toUpperCase()}
                  </text>
                  <text
                    x={node.x}
                    y={node.y + 12}
                    textAnchor="middle"
                    fill={palette.text}
                    fontSize="10.5"
                    fontFamily="Geist Mono, monospace"
                    fontWeight="700"
                  >
                    {shortVal}
                  </text>
                </motion.g>
              );
            })}
          </svg>

          {/* Interactive Node Inspector Strip */}
          <div className="mt-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
            {activeNode ? (
              <>
                <span className="font-semibold text-[#0B192C]">{activeNode.label}:</span>
                <span className="font-mono text-[#1D4ED8] font-semibold">{activeNode.value}</span>
              </>
            ) : (
              <span className="text-slate-500">
                Hover or tap any Request DNA node above to inspect the full extracted request attribute.
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Extracted Indicators & Non-Biometric Disclaimer */}
      <div className="p-5 space-y-4 bg-white">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
            Extracted Request Characteristics
          </div>
          <ul className="space-y-1.5">
            {(dna.risk_indicators || []).map((ind, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#1E293B]"
              >
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#1D4ED8] shrink-0" />
                <span>{ind}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3 text-xs text-[#1E293B]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
          <p className="leading-relaxed">{dna.disclaimer}</p>
        </div>
      </div>
    </div>
  );
}
