import React from 'react';
import { motion } from 'framer-motion';
import { Brain, ShieldCheck, Quote } from 'lucide-react';
import { staggerContainer, staggerItem } from './MotionPrimitives';

export default function ManipulationFingerprintCard({ fingerprint }) {
  if (!fingerprint) return null;
  const vectors = fingerprint.detected_vectors || [];

  return (
    <div id="manipulation-fingerprint" className="aegis-card p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
        <div>
          <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
            <Brain className="h-3.5 w-3.5" />
            Psychological Manipulation Fingerprint
          </div>
          <h3 className="mt-0.5 font-display text-base sm:text-lg font-bold text-[#0B192C]">
            {fingerprint.fingerprint_label}
          </h3>
        </div>
        <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#1D4ED8]">
          {vectors.length} Signal{vectors.length === 1 ? '' : 's'} Observed
        </span>
      </div>

      {/* Plain-English summary */}
      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:p-3.5 space-y-1.5">
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-xs">
          <div>
            <span className="text-slate-500">Primary Strategy: </span>
            <strong className="text-[#0B192C]">{fingerprint.primary_strategy}</strong>
          </div>
          <div>
            <span className="text-slate-500">Secondary Signals: </span>
            <strong className="text-[#0B192C]">
              {fingerprint.secondary_signals?.length > 0
                ? fingerprint.secondary_signals.join(', ')
                : 'None'}
            </strong>
          </div>
        </div>
        <p className="text-xs sm:text-sm text-[#1E293B] leading-snug">
          {fingerprint.plain_english_explanation}
        </p>
      </div>

      {/* Grounded evidence vectors */}
      {vectors.length === 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/70 p-3 text-xs text-teal-950">
          <ShieldCheck className="h-4 w-4 text-[#0D9488] shrink-0" />
          <span>
            No explicit manipulation signals were found in the submitted text. AEGIS never invents tactics
            absent from the evidence.
          </span>
        </div>
      ) : (
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 md:grid-cols-2 gap-2.5"
        >
          {vectors.map((vec) => {
            const pct = Math.min(100, Math.round((vec.severity_contribution / 25) * 100));
            return (
              <motion.div
                key={vec.technique}
                variants={staggerItem}
                className="rounded-xl border border-[#E2E8F0] bg-white p-3 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-display text-sm font-bold text-[#0B192C]">{vec.label}</span>
                    {vec.rule_matched && (
                      <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#1D4ED8]">
                        Rule
                      </span>
                    )}
                    {vec.ai_supported && (
                      <span className="rounded bg-teal-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0F766E]">
                        AI
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-xs font-bold text-[#DC2626] tabular-nums">
                    +{vec.severity_contribution} pts
                  </span>
                </div>

                {/* Severity contribution bar */}
                <div className="h-1 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#1D4ED8]"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <p className="text-xs text-slate-600 leading-snug">{vec.plain_explanation}</p>

                {vec.evidence_snippets?.length > 0 && (
                  <div className="space-y-1">
                    {vec.evidence_snippets.map((sn, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-mono text-[11px] text-[#0B192C]"
                      >
                        <Quote className="h-3 w-3 text-[#1D4ED8] shrink-0 mt-0.5" />
                        <span className="break-words line-clamp-2">{sn}</span>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            );
          })}
        </motion.div>
      )}
    </div>
  );
}
