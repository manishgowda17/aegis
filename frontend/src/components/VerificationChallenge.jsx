import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertOctagon,
  Clock,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Ban,
} from 'lucide-react';
import { ChallengeStatusPill } from './ThreatStatusBadge';
import { SPRING_SNAPPY } from './MotionPrimitives';

export default function VerificationChallenge({
  challenge,
  secondsLeft = 0,
  mode = 'requester',
  onApprove,
  onDeny,
  onReportSuspicious,
  submitting = false,
  responderLabel,
  setResponderLabel,
  responderNote,
  setResponderNote,
}) {
  const shouldReduceMotion = useReducedMotion();
  if (!challenge) return null;

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const isPending = challenge.status === 'PENDING';
  const isDenied = challenge.status === 'DENIED';
  const isSuspicious = challenge.status === 'SUSPICIOUS';
  const isApproved = challenge.status === 'APPROVED';
  const isExpired = challenge.status === 'EXPIRED';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32 }}
      className="aegis-card overflow-hidden"
    >
      {isPending && (
        <div className="bg-[#0B192C] px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center">
              {!shouldReduceMotion && (
                <motion.span
                  className="absolute inset-0 rounded-full border-2 border-amber-400/70"
                  animate={{ scale: [1, 1.24, 1], opacity: [0.8, 0.2, 0.8] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                />
              )}
              <Clock className="h-5 w-5 text-amber-300" />
            </div>
            <div>
              <div className="font-mono text-[11px] uppercase tracking-wider text-amber-300 font-bold">
                WAITING FOR INDEPENDENT IDENTITY CONFIRMATION
              </div>
              <div className="text-xs text-slate-300">
                Challenge <span className="font-mono font-bold text-white">{challenge.short_code}</span> • Expires in{' '}
                <span className="font-mono font-bold text-amber-300">{formatTimer(secondsLeft)}</span>
              </div>
            </div>
          </div>
          <ChallengeStatusPill status={challenge.status} />
        </div>
      )}

      {isDenied && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0.7 }}
          animate={{ opacity: 1 }}
          className="bg-red-700 px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-900/60 border border-red-400/40">
              <AlertOctagon className="h-6 w-6 text-white" />
            </div>
            <div>
              <div className="font-display text-sm font-extrabold uppercase tracking-wider">
                REQUEST NOT AUTHORIZED — IMPERSONATION DETECTED
              </div>
              <div className="text-xs text-red-100">
                The trusted identity holder denied this request. Do not transfer money or share credentials.
              </div>
            </div>
          </div>
          <ChallengeStatusPill status={challenge.status} />
        </motion.div>
      )}

      {isSuspicious && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0.7 }}
          animate={{ opacity: 1 }}
          className="bg-red-800 px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-950/60 border border-red-300/40">
              <Ban className="h-6 w-6 text-white" />
            </div>
            <div>
              <div className="font-display text-sm font-extrabold uppercase tracking-wider">
                REPORTED SUSPICIOUS — EMERGENCY LOCK ACTIVE
              </div>
              <div className="text-xs text-red-100">
                Trusted contact flagged this request as suspicious impersonation. Treat as active fraud.
              </div>
            </div>
          </div>
          <ChallengeStatusPill status={challenge.status} />
        </motion.div>
      )}

      {isApproved && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0.7 }}
          animate={{ opacity: 1 }}
          className="bg-emerald-700 px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-900/50 border border-emerald-300/40">
              <ShieldCheck className="h-6 w-6 text-white" />
            </div>
            <div>
              <div className="font-display text-sm font-extrabold uppercase tracking-wider">
                IDENTITY CONFIRMED FOR THIS REQUEST
              </div>
              <div className="text-xs text-emerald-100">
                Authorization confirmed for this exact request snapshot.
              </div>
            </div>
          </div>
          <ChallengeStatusPill status={challenge.status} />
        </motion.div>
      )}

      {isExpired && (
        <div className="bg-amber-700 px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-900/50">
              <ShieldAlert className="h-6 w-6 text-white" />
            </div>
            <div>
              <div className="font-display text-sm font-extrabold uppercase tracking-wider">
                CHALLENGE EXPIRED — REQUEST REMAINS UNVERIFIED
              </div>
              <div className="text-xs text-amber-100">
                Expired challenges can no longer be accepted. Treat this communication as unverified.
              </div>
            </div>
          </div>
          <ChallengeStatusPill status={challenge.status} />
        </div>
      )}

      {/* Body */}
      <div className="p-6 space-y-5 bg-white">
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
              Request-Bound Verification Prompt
            </span>
            <span className="font-mono text-[11px] text-slate-500">{challenge.short_code}</span>
          </div>
          <p className="font-display text-lg font-bold text-[#0B192C] leading-snug">“{challenge.challenge_prompt}”</p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5">
            <div className="text-slate-500 font-semibold">Identity Being Verified</div>
            <div className="mt-1 font-bold text-[#0B192C]">{challenge.claimed_identity}</div>
            {challenge.trusted_contact_name && (
              <div className="mt-1 font-mono text-[11px] text-[#2563EB]">
                Verifier: {challenge.trusted_contact_name}
              </div>
            )}
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5">
            <div className="text-slate-500 font-semibold">Exact Requested Action</div>
            <div className="mt-1 font-bold text-[#0B192C]">{challenge.requested_action}</div>
            {challenge.requesting_user_label && (
              <div className="mt-1 font-mono text-[11px] text-slate-500">
                Requester: {challenge.requesting_user_label}
              </div>
            )}
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5">
            <div className="text-slate-500 font-semibold">Amount / Sensitive Info</div>
            <div className="mt-1 font-mono font-bold text-[#1D4ED8]">
              {challenge.financial_amount || 'None specified'}
            </div>
          </div>
        </div>

        {mode === 'trusted' && isPending && (
          <div className="space-y-4 border-t border-[#E2E8F0] pt-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">Responder Name / Device</label>
                <input
                  type="text"
                  value={responderLabel}
                  onChange={(e) => setResponderLabel(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0B192C] focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">Optional Note</label>
                <input
                  type="text"
                  value={responderNote}
                  onChange={(e) => setResponderNote(e.target.value)}
                  placeholder="e.g., I never requested this transfer!"
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0B192C] focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <motion.button
                whileHover={!submitting ? { scale: 1.015 } : undefined}
                whileTap={!submitting ? { scale: 0.98 } : undefined}
                transition={SPRING_SNAPPY}
                type="button"
                disabled={submitting}
                onClick={onDeny}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-3 text-xs sm:text-sm font-bold text-white shadow-sm transition-colors hover:bg-red-700 disabled:opacity-50"
              >
                <XCircle className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
                DENY — Not Me
              </motion.button>
              <motion.button
                whileHover={!submitting ? { scale: 1.015 } : undefined}
                whileTap={!submitting ? { scale: 0.98 } : undefined}
                transition={SPRING_SNAPPY}
                type="button"
                disabled={submitting}
                onClick={onReportSuspicious || onDeny}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-900 px-4 py-3 text-xs sm:text-sm font-bold text-white shadow-sm transition-colors hover:bg-red-950 disabled:opacity-50"
              >
                <Ban className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
                REPORT SUSPICIOUS
              </motion.button>
              <motion.button
                whileHover={!submitting ? { scale: 1.015 } : undefined}
                whileTap={!submitting ? { scale: 0.98 } : undefined}
                transition={SPRING_SNAPPY}
                type="button"
                disabled={submitting}
                onClick={onApprove}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-xs sm:text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
                APPROVE — Authorized
              </motion.button>
            </div>
          </div>
        )}

        {challenge.responded_at && (
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs space-y-1 text-[#1E293B]">
            <div className="font-bold text-[#0B192C]">Recorded Verification Decision</div>
            <div>
              Decision: <strong>{challenge.decision}</strong> • Timestamp:{' '}
              <span className="font-mono">{new Date(challenge.responded_at).toLocaleString()}</span>
            </div>
            {challenge.responder_label && <div>Confirmed By: {challenge.responder_label}</div>}
            {challenge.responder_note && <div className="italic">Note: “{challenge.responder_note}”</div>}
          </div>
        )}
      </div>
    </motion.div>
  );
}
