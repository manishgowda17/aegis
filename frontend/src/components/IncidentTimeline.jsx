import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronUp, ExternalLink, Clock } from 'lucide-react';
import { RiskBadge, VerificationBadge } from './ThreatStatusBadge';

export default function IncidentTimeline({ incidents = [] }) {
  const [expandedId, setExpandedId] = useState(null);

  if (!incidents.length) {
    return (
      <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center text-sm text-slate-500">
        No incidents recorded yet. Analyze a communication to start the threat timeline.
      </div>
    );
  }

  return (
    <div className="relative pl-6 space-y-4">
      <div className="absolute left-2.5 top-2 bottom-2 w-0.5 bg-[#E2E8F0]" aria-hidden="true" />

      {incidents.map((inc, idx) => {
        const isExpanded = expandedId === inc.id;
        const dotColor =
          inc.risk_category === 'CRITICAL'
            ? 'bg-red-600 ring-red-100'
            : inc.risk_category === 'HIGH'
            ? 'bg-orange-500 ring-orange-100'
            : inc.risk_category === 'MEDIUM'
            ? 'bg-amber-500 ring-amber-100'
            : 'bg-emerald-500 ring-emerald-100';

        return (
          <motion.div
            key={inc.id}
            initial={{ opacity: 0, x: -10 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-20px' }}
            transition={{ duration: 0.28, delay: Math.min(idx * 0.05, 0.3) }}
            className="relative"
          >
            <span
              className={`absolute -left-[19px] top-4 h-3 w-3 rounded-full ring-4 ${dotColor}`}
              aria-hidden="true"
            />

            <div className="aegis-card-interactive overflow-hidden">
              <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-mono">
                    <span className="font-bold text-[#0B192C]">{inc.id}</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(inc.created_at).toLocaleString()}
                    </span>
                    {inc.is_sample_data && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                        SAMPLE
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-sm font-bold text-[#0B192C] truncate">{inc.title}</div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <RiskBadge category={inc.risk_category} score={inc.risk_score} />
                  <VerificationBadge status={inc.verification_status} />
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : inc.id)}
                    className="rounded-lg border border-[#E2E8F0] p-1.5 text-slate-600 hover:bg-[#F8FAFC]"
                    aria-label="Toggle incident details"
                  >
                    {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22 }}
                    className="overflow-hidden border-t border-[#E2E8F0] bg-[#F8FAFC]"
                  >
                    <div className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#1E293B]">
                      <div className="space-y-1">
                        <div>
                          <strong>Claimed Identity:</strong> {inc.claimed_identity}
                        </div>
                        <div>
                          <strong>Requested Action:</strong> {inc.requested_action}
                        </div>
                        {inc.financial_amount && (
                          <div>
                            <strong>Financial Exposure:</strong>{' '}
                            <span className="font-mono font-bold text-[#1D4ED8]">{inc.financial_amount}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {inc.latest_challenge_id && inc.verification_status === 'PENDING_VERIFICATION' && (
                          <Link to={`/verify/${inc.latest_challenge_id}`} className="aegis-btn-primary text-xs px-3 py-1.5">
                            Track Challenge
                          </Link>
                        )}
                        <Link to={`/incidents/${inc.id}`} className="aegis-btn-secondary text-xs px-3 py-1.5">
                          Forensic Report
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
