import React from 'react';
import { ClipboardCheck, Cpu, ShieldCheck, Layers, Scale, HelpCircle } from 'lucide-react';

export default function EvidenceLedgerPanel({ stopline }) {
  if (!stopline?.evidence_ledger) return null;
  const ledger = stopline.evidence_ledger;

  return (
    <div id="evidence-ledger" className="aegis-card p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
        <div>
          <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#1E3A8A]">
            <ClipboardCheck className="h-4 w-4" />
            AEGIS Evidence Ledger
          </div>
          <h3 className="mt-0.5 font-display text-base font-bold text-[#0F172A]">
            Transparent Decision Trace (Severity vs. Confidence)
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums">
          <span className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 font-semibold text-[#0F172A]">
            Severity: {stopline.risk_severity} ({stopline.risk_score}/100)
          </span>
          <span className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 font-semibold text-[#1E3A8A]">
            Confidence: {Math.round(ledger.model_confidence * 100)}% ({ledger.confidence_label})
          </span>
        </div>
      </div>

      {/* Observed vs AI vs Rules vs Unknown/Unverified */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5">
          <div className="font-bold text-[#0F172A] uppercase tracking-wider text-[11px]">
            1. Observed Evidence
          </div>
          <ul className="list-disc pl-4 space-y-1 text-slate-700">
            {ledger.observed_evidence.map((item, idx) => (
              <li key={idx} className="break-words">{item}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
          <div className="flex items-center gap-1.5 font-bold text-[#0F172A] uppercase tracking-wider text-[11px]">
            <Cpu className="h-3.5 w-3.5 text-[#2563EB]" />
            2. AI Interpretation
          </div>
          <ul className="list-disc pl-4 space-y-1 text-slate-700">
            {ledger.ai_findings.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
          <div className="flex items-center gap-1.5 font-bold text-[#0F172A] uppercase tracking-wider text-[11px]">
            <Scale className="h-3.5 w-3.5 text-[#0D9488]" />
            3. Rule-Based Findings
          </div>
          <ul className="list-disc pl-4 space-y-1 text-slate-700">
            {ledger.deterministic_rule_matches.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-2">
          <div className="flex items-center gap-1.5 font-bold text-amber-900 uppercase tracking-wider text-[11px]">
            <HelpCircle className="h-3.5 w-3.5 text-amber-700" />
            4. Unknown or Unverified Information
          </div>
          <ul className="list-disc pl-4 space-y-1 text-amber-950">
            {(ledger.unknown_or_unverified?.length > 0
              ? ledger.unknown_or_unverified
              : ['Sender identity remains unverified without independent out-of-band confirmation.']
            ).map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Itemized Risk Contributions */}
      {ledger.risk_contributions?.length > 0 && (
        <div className="space-y-2">
          <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Itemized Risk Score Contributions
          </div>
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="w-full table-auto text-left text-xs">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Signal</th>
                  <th className="px-3 py-2 font-semibold">Source</th>
                  <th className="px-3 py-2 font-semibold">Evidence Excerpt</th>
                  <th className="px-3 py-2 font-semibold text-right whitespace-nowrap">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] bg-white">
                {ledger.risk_contributions.map((rc, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-2 font-semibold text-[#0F172A]">{rc.signal}</td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-500 whitespace-nowrap">{rc.source}</td>
                    <td className="px-3 py-2 text-slate-600 break-words max-w-[260px]">{rc.evidence}</td>
                    <td
                      className={`px-3 py-2 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                        rc.points >= 0 ? 'text-red-700' : 'text-teal-700'
                      }`}
                    >
                      {rc.points >= 0 ? `+${rc.points}` : rc.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Multi-Media Correlated Evidence (when >0 items) */}
      {ledger.correlated_media_evidence?.length > 0 && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-2 text-xs">
          <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#1E3A8A] text-[11px]">
            <Layers className="h-3.5 w-3.5" />
            Correlated Multi-Input Evidence ({ledger.correlated_media_evidence.length})
          </div>
          <ul className="space-y-1 text-slate-700">
            {ledger.correlated_media_evidence.map((line, i) => (
              <li key={i} className="font-mono text-[11px] break-words">
                {line}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Confidence basis & Recommended Action */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
          <div className="font-bold text-[#0F172A] mb-1">Confidence Basis</div>
          <p className="text-slate-600">{ledger.confidence_basis}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
          <div className="font-bold text-emerald-900 mb-1 flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
            Recommended Next Action
          </div>
          <p className="text-emerald-950">{ledger.recommended_action}</p>
        </div>
      </div>
    </div>
  );
}
