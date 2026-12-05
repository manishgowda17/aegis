import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export function RiskBadge({ category, score }) {
  const shouldReduceMotion = useReducedMotion();
  const styles = {
    CRITICAL: 'bg-red-50 text-red-700 border-red-200',
    HIGH: 'bg-orange-50 text-orange-700 border-orange-200',
    MEDIUM: 'bg-amber-50 text-amber-800 border-amber-200',
    LOW: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };
  const cls = styles[category] || styles.MEDIUM;

  return (
    <motion.span
      initial={shouldReduceMotion ? false : { scale: 0.88, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 360, damping: 24 }}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${cls}`}
    >
      {category === 'CRITICAL' || category === 'HIGH' ? (
        <AlertTriangle className="h-3.5 w-3.5" />
      ) : category === 'LOW' ? (
        <CheckCircle2 className="h-3.5 w-3.5" />
      ) : (
        <ShieldAlert className="h-3.5 w-3.5" />
      )}
      <span>{category}</span>
      {typeof score === 'number' && <span className="font-mono opacity-85">{score}/100</span>}
    </motion.span>
  );
}

export function VerificationBadge({ status }) {
  const map = {
    VERIFIED_APPROVED: {
      label: 'Verified & Approved',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      Icon: ShieldCheck,
    },
    DENIED_IMPERSONATION: {
      label: 'Denied — Impersonation',
      cls: 'bg-red-50 text-red-700 border-red-200',
      Icon: AlertOctagon,
    },
    REPORTED_SUSPICIOUS: {
      label: 'Reported Suspicious',
      cls: 'bg-red-50 text-red-700 border-red-200',
      Icon: AlertOctagon,
    },
    PENDING_VERIFICATION: {
      label: 'Pending Verification',
      cls: 'bg-amber-50 text-amber-800 border-amber-200',
      Icon: Clock,
    },
    EXPIRED_UNVERIFIED: {
      label: 'Expired — Unverified',
      cls: 'bg-amber-50 text-amber-800 border-amber-200',
      Icon: AlertTriangle,
    },
    UNVERIFIED: {
      label: 'Unverified',
      cls: 'bg-slate-100 text-[#1E293B] border-[#E2E8F0]',
      Icon: ShieldAlert,
    },
  };

  const cfg = map[status] || map.UNVERIFIED;
  const Icon = cfg.Icon;

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${cfg.cls}`}>
      <Icon className="h-3.5 w-3.5" />
      {cfg.label}
    </span>
  );
}

export function SourceBadge({ isSimulated }) {
  if (isSimulated) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
        <Cpu className="h-3.5 w-3.5" />
        Demo Mode
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-[#1D4ED8]">
      <Sparkles className="h-3.5 w-3.5" />
      AEGIS AI
    </span>
  );
}

export function ChallengeStatusPill({ status }) {
  const map = {
    PENDING: { cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: Clock, text: 'PENDING CONFIRMATION' },
    APPROVED: { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: ShieldCheck, text: 'APPROVED' },
    DENIED: { cls: 'bg-red-50 text-red-700 border-red-200', icon: AlertOctagon, text: 'DENIED — IMPERSONATION' },
    SUSPICIOUS: { cls: 'bg-red-50 text-red-700 border-red-200', icon: AlertOctagon, text: 'REPORTED SUSPICIOUS' },
    EXPIRED: { cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: ShieldAlert, text: 'EXPIRED' },
  };
  const cfg = map[status] || map.PENDING;
  const Icon = cfg.icon;
  return (
    <motion.span
      layout
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${cfg.cls}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {cfg.text}
    </motion.span>
  );
}

export default RiskBadge;
