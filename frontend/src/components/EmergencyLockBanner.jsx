import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertOctagon, CheckCircle2, FileText, PhoneCall, ShieldAlert } from 'lucide-react';

export default function EmergencyLockBanner({
  lockStatus,
  incidentId,
  onAcknowledge,
  acknowledging = false,
}) {
  const [note, setNote] = useState('');

  if (!lockStatus || !lockStatus.lock_active) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border-2 border-red-500 bg-red-50/95 p-6 text-red-950 shadow-aegis-md space-y-4"
      role="alert"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-600 text-white shrink-0">
            <AlertOctagon className="h-6 w-6" />
          </div>
          <div>
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-red-700">
              AEGIS EMERGENCY LOCK MODE ACTIVE
            </div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-red-900">
              {lockStatus.headline}
            </h2>
          </div>
        </div>
        <span className="rounded-full border border-red-300 bg-white px-3 py-1 font-mono text-xs font-bold text-red-700">
          {lockStatus.risk_category} ({lockStatus.risk_score}/100)
        </span>
      </div>

      {/* Trigger Reasons */}
      {lockStatus.trigger_reasons?.length > 0 && (
        <div className="rounded-lg border border-red-200 bg-white/90 p-3.5 text-xs space-y-1 text-[#0B192C]">
          <div className="font-bold uppercase tracking-wider text-red-700 flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5" />
            Lock Mode Triggers
          </div>
          <ul className="list-disc pl-4 space-y-0.5 text-[#1E293B]">
            {lockStatus.trigger_reasons.map((reason, idx) => (
              <li key={idx}>{reason}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Actionable Checklist */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 text-[#1E293B]">
        <div className="flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#0B192C] mb-2.5">
          <PhoneCall className="h-4 w-4 text-[#1D4ED8]" />
          Protective Protocol
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
          {lockStatus.actionable_instructions.map((step, i) => (
            <div key={i} className="flex items-start gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
              <span className="font-mono font-bold text-red-600">0{i + 1}</span>
              <span className="font-medium text-[#0B192C]">{step}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Actions & Acknowledgment */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-red-200 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          {incidentId && (
            <Link to={`/incidents/${incidentId}`} className="aegis-btn-navy text-xs px-3.5 py-2">
              <FileText className="h-3.5 w-3.5 text-blue-300" />
              Open Evidence Vault &amp; Alert Contacts
            </Link>
          )}
        </div>

        {lockStatus.lock_acknowledged ? (
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Warning Acknowledged
            {lockStatus.lock_acknowledged_at && (
              <span className="font-mono text-[10px] text-slate-500 ml-1">
                ({new Date(lockStatus.lock_acknowledged_at).toLocaleTimeString()})
              </span>
            )}
          </div>
        ) : (
          onAcknowledge && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional note (e.g. called saved number)"
                className="rounded-lg border border-red-200 bg-white px-3 py-2 text-xs text-[#0B192C] w-56"
              />
              <button
                type="button"
                disabled={acknowledging}
                onClick={() => onAcknowledge(note)}
                className="rounded-lg bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50"
              >
                {acknowledging ? 'Saving...' : 'Acknowledge Warning'}
              </button>
            </div>
          )
        )}
      </div>

      <p className="text-[11px] text-red-900/80">{lockStatus.prototype_disclaimer}</p>
    </motion.div>
  );
}
