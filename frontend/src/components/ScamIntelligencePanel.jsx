import React from 'react';
import { Link } from 'react-router-dom';
import { GitCompare, Info, ArrowUpRight } from 'lucide-react';
import { RiskBadge, VerificationBadge } from './ThreatStatusBadge';

export default function ScamIntelligencePanel({ intel }) {
  if (!intel) return null;

  return (
    <div className="space-y-4">
      {intel.recurring_patterns?.length > 0 && (
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
          <div className="flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
            <GitCompare className="h-4 w-4" />
            Recurring Request Patterns
          </div>
          <ul className="list-disc pl-4 space-y-1 text-xs text-[#1E293B]">
            {intel.recurring_patterns.map((p, idx) => (
              <li key={idx}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      {intel.related_incidents?.length === 0 ? (
        <p className="text-xs text-slate-500">
          No structurally similar incidents detected in the database yet.
        </p>
      ) : (
        <div className="space-y-2.5">
          {intel.related_incidents.map((match) => (
            <div
              key={match.incident_id}
              className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 flex flex-wrap items-start justify-between gap-3"
            >
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#1D4ED8]">{match.incident_id}</span>
                  <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#1D4ED8]">
                    {match.similarity_score}% Pattern Overlap
                  </span>
                </div>
                <div className="font-display text-sm font-bold text-[#0B192C] truncate">{match.title}</div>
                <ul className="list-disc pl-4 text-[11px] text-slate-600 space-y-0.5">
                  {match.matching_characteristics.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-col items-end gap-2">
                <RiskBadge category={match.risk_category} />
                <VerificationBadge status={match.verification_status} />
                <Link
                  to={`/incidents/${match.incident_id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
                >
                  Inspect <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-start gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[11px] text-slate-600">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" />
        <span>{intel.disclaimer}</span>
      </div>
    </div>
  );
}
