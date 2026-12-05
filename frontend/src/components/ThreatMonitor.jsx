import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ShieldCheck, ShieldAlert, Activity } from 'lucide-react';
import AnimatedCounter from './AnimatedCounter';
import { EASE_PREMIUM } from './MotionPrimitives';

export default function ThreatMonitor({
  totalIncidents = 0,
  activeVerifications = 0,
  deniedCount = 0,
  highRiskCount = 0,
}) {
  const shouldReduceMotion = useReducedMotion();
  const elevated = deniedCount > 0 || activeVerifications > 0;
  const statusLabel = deniedCount > 0 ? 'IMPERSONATION ALERT' : activeVerifications > 0 ? 'VERIFICATION ACTIVE' : 'INCIDENT SUMMARY';
  const ringColor = deniedCount > 0 ? '#DC2626' : activeVerifications > 0 ? '#D97706' : '#64748B';

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE_PREMIUM }}
      className="rounded-xl border border-[#0B192C]/15 bg-[#0B192C] p-6 text-white shadow-aegis-md relative overflow-hidden"
    >
      <div className="aegis-cyber-grid absolute inset-0 opacity-60 pointer-events-none" />
      <div className="relative z-10 flex flex-col items-center text-center sm:flex-row sm:text-left sm:justify-between gap-6">
        {/* Circular Radar Monitor */}
        <div className="relative flex items-center justify-center w-44 h-44 shrink-0">
          <svg viewBox="0 0 180 180" className="w-full h-full">
            <circle cx="90" cy="90" r="80" fill="none" stroke="#1E293B" strokeWidth="1.5" />
            <circle cx="90" cy="90" r="64" fill="none" stroke="#1D4ED8" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="4 6" />
            <motion.circle
              cx="90"
              cy="90"
              r="72"
              fill="none"
              stroke={ringColor}
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray="110 340"
              animate={shouldReduceMotion ? undefined : { rotate: 360 }}
              transition={{ duration: 10, repeat: Infinity, ease: 'linear' }}
              style={{ transformOrigin: '90px 90px' }}
            />
            <motion.circle
              cx="90"
              cy="90"
              r="54"
              fill="none"
              stroke="#60A5FA"
              strokeWidth="1.5"
              strokeDasharray="45 290"
              animate={shouldReduceMotion ? undefined : { rotate: -360 }}
              transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
              style={{ transformOrigin: '90px 90px' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            {elevated ? (
              <ShieldAlert className="h-6 w-6 mb-1" style={{ color: ringColor }} />
            ) : (
              <ShieldCheck className="h-6 w-6 mb-1 text-slate-300" />
            )}
            <span className="font-mono text-2xl font-bold tracking-tight">
              <AnimatedCounter value={totalIncidents} />
            </span>
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-300">Incidents</span>
          </div>
        </div>

        {/* Status Details */}
        <div className="flex-1 space-y-4">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-bold border"
              style={{
                color: elevated ? ringColor : '#CBD5E1',
                borderColor: `${ringColor}55`,
                backgroundColor: `${ringColor}18`,
              }}
            >
              <Activity className="h-3.5 w-3.5" />
              {statusLabel}
            </span>
          </div>

          <div>
            <h2 className="font-display text-xl font-bold text-white">Threat Status Monitor</h2>
            <p className="mt-1 text-xs text-slate-300 leading-relaxed max-w-md">
              Continuous protection across analyzed voice, video, screenshot, and transcript submissions. Unverified
              requests never auto-approve.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-1">
            <div className="rounded-lg border border-slate-700/80 bg-slate-900/60 px-3 py-2">
              <div className="text-[10px] font-mono uppercase text-slate-400">Active Verif.</div>
              <div className="mt-0.5 font-mono text-lg font-bold text-amber-300">
                <AnimatedCounter value={activeVerifications} />
              </div>
            </div>
            <div className="rounded-lg border border-slate-700/80 bg-slate-900/60 px-3 py-2">
              <div className="text-[10px] font-mono uppercase text-slate-400">High/Crit Risk</div>
              <div className="mt-0.5 font-mono text-lg font-bold text-blue-300">
                <AnimatedCounter value={highRiskCount} />
              </div>
            </div>
            <div className="rounded-lg border border-slate-700/80 bg-slate-900/60 px-3 py-2">
              <div className="text-[10px] font-mono uppercase text-slate-400">Denied</div>
              <div className="mt-0.5 font-mono text-lg font-bold text-red-400">
                <AnimatedCounter value={deniedCount} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
