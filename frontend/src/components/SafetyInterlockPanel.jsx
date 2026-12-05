import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ShieldAlert,
  PauseCircle,
  KeyRound,
  LifeBuoy,
  FileSearch,
  CheckCircle2,
  Ban,
  AlertOctagon,
  UserCheck,
} from 'lucide-react';
import { SPRING_SNAPPY } from './MotionPrimitives';

export default function SafetyInterlockPanel({
  stopline,
  incidentId = null,
  onVerifyIdentity,
  onViewEvidence,
  onPauseAction,
}) {
  const [paused, setPaused] = useState(false);

  if (!stopline?.safety_interlock) return null;
  const lock = stopline.safety_interlock;
  const triggered = lock.triggered;

  const handlePause = () => {
    setPaused(true);
    if (onPauseAction) onPauseAction();
  };

  const scrollToFingerprint = () => {
    const el = document.getElementById('manipulation-fingerprint');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else if (onViewEvidence) onViewEvidence();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      role="alert"
      className={`rounded-2xl border-2 overflow-hidden shadow-aegis-md ${
        triggered
          ? 'border-red-500 bg-white'
          : 'border-emerald-300 bg-white'
      }`}
    >
      {/* Prominent Interruption Header */}
      <div
        className={`px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3 ${
          triggered ? 'bg-[#0B192C] border-b-4 border-red-600' : 'bg-[#0B192C] border-b-2 border-teal-500'
        }`}
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-xl shrink-0 ${
              triggered ? 'bg-red-600 text-white' : 'bg-teal-600 text-white'
            }`}
          >
            {triggered ? <AlertOctagon className="h-6 w-6" /> : <CheckCircle2 className="h-6 w-6" />}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`font-mono text-[11px] font-bold uppercase tracking-wider ${
                  triggered ? 'text-red-300' : 'text-teal-300'
                }`}
              >
                AEGIS STOPLINE • 30-SECOND SAFETY INTERLOCK
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-blue-200 tabular-nums">
                {stopline.scam_category}
              </span>
            </div>
            <h2 className="mt-1 font-display text-lg sm:text-xl font-bold text-white">
              {lock.interlock_title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-300">
              Tagline: “Trust the person. Verify the request.” — Take 30 seconds to pause before acting.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2 text-right">
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">Risk Severity</div>
            <div
              className={`font-mono text-sm font-bold tabular-nums ${
                triggered ? 'text-red-400' : 'text-teal-300'
              }`}
            >
              {stopline.risk_severity} ({stopline.risk_score}/100)
            </div>
          </div>
          <div className="rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2 text-right">
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">Model Confidence</div>
            <div className="font-mono text-sm font-bold text-blue-300 tabular-nums">
              {Math.round(stopline.model_confidence * 100)}% ({stopline.confidence_label})
            </div>
          </div>
        </div>
      </div>

      {/* Interlock Body in Simple Clear Language */}
      <div className="p-4 sm:p-5 space-y-3.5 bg-[#F8FAFC]">
        {paused && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-emerald-950 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>
              <strong>Action Paused.</strong> You have stepped back from pressure. Do not resume unless verified
              independently via Trust Circle or a saved phone number.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 space-y-1">
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
              1. What the Sender Wants You To Do
            </div>
            <p className="text-sm font-semibold text-[#0F172A]">{lock.attacker_ask}</p>
            <p className="text-xs text-slate-600">
              Claimed Sender: <strong className="text-[#0F172A]">{stopline.claimed_identity}</strong>
            </p>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 space-y-1">
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
              2. Psychological Manipulation Fingerprint
            </div>
            <p className="font-display text-sm font-bold text-[#0B192C]">{lock.manipulation_summary}</p>
            <p className="text-xs text-slate-600 leading-snug">{lock.why_dangerous}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-red-200 bg-red-50/70 p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-red-800">
              <Ban className="h-3.5 w-3.5" />
              3. What You Should Avoid
            </div>
            <ul className="space-y-1.5 text-xs text-red-950">
              {lock.what_to_avoid.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="font-mono font-bold text-red-700">✕</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 space-y-2">
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-teal-900">
              <ShieldAlert className="h-3.5 w-3.5 text-[#0D9488]" />
              4. Safest Next Step
            </div>
            <p className="text-xs sm:text-sm font-medium text-[#0F172A] leading-relaxed">
              {lock.safest_next_step}
            </p>
          </div>
        </div>

        {/* Working STOPLINE 5 Actions: PAUSE, UNDERSTAND, VERIFY, GET HELP, REPORT */}
        <div className="flex flex-wrap items-center gap-2.5 border-t border-[#E2E8F0] pt-4">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            transition={SPRING_SNAPPY}
            type="button"
            onClick={handlePause}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold transition-colors ${
              paused
                ? 'bg-emerald-700 text-white'
                : 'bg-[#0F172A] text-white hover:bg-slate-800'
            }`}
          >
            <PauseCircle className="h-4 w-4" />
            {paused ? 'PAUSED — Step Back & Verify' : 'PAUSE — Stop Before Acting'}
          </motion.button>

          <button
            type="button"
            onClick={scrollToFingerprint}
            className="aegis-btn-secondary text-xs px-3.5 py-2.5 font-semibold"
          >
            <FileSearch className="h-4 w-4 text-[#2563EB]" />
            UNDERSTAND — Signals &amp; Evidence
          </button>

          <Link
            to={incidentId ? `/rescue/${incidentId}` : '/rescue'}
            state={{ stopline, incidentId }}
            className="inline-flex items-center gap-2 rounded-lg border border-teal-300 bg-teal-50 px-4 py-2.5 text-xs font-bold text-teal-900 hover:bg-teal-100"
          >
            <LifeBuoy className="h-4 w-4 text-[#0D9488]" />
            VERIFY — Rescue Mode &amp; Out-of-Band Check
          </Link>

          {onVerifyIdentity ? (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              transition={SPRING_SNAPPY}
              type="button"
              onClick={onVerifyIdentity}
              className="aegis-btn-primary text-xs px-4 py-2.5"
            >
              <KeyRound className="h-4 w-4" />
              GET HELP — Trust Circle Verification
            </motion.button>
          ) : (
            <Link
              to="/trusted"
              className="aegis-btn-primary text-xs px-4 py-2.5"
            >
              <UserCheck className="h-4 w-4" />
              GET HELP — Trust Circle Verification
            </Link>
          )}

          <Link
            to={incidentId ? `/rescue/${incidentId}#india-report` : '/rescue#india-report'}
            state={{ stopline, incidentId }}
            className="aegis-btn-secondary text-xs px-3.5 py-2.5 font-semibold"
          >
            REPORT — 1930 / Cybercrime Portal
          </Link>
        </div>
      </div>
    </motion.div>
  );
}
