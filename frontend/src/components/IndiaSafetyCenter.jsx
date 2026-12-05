import React, { useState } from 'react';
import { PhoneCall, Globe, MessageSquareWarning, Copy, CheckCircle2, Info, ExternalLink } from 'lucide-react';

export default function IndiaSafetyCenter({ incidentSummary = null }) {
  const [copied, setCopied] = useState(false);

  const handleCopyEvidence = async () => {
    const lines = [
      'AEGIS PRESERVED INCIDENT SUMMARY',
      `Reference: ${incidentSummary?.incidentId || 'Standalone Check'}`,
      `Claimed Identity: ${incidentSummary?.claimedIdentity || 'Unspecified'}`,
      `Requested Action: ${incidentSummary?.requestedAction || 'Unspecified'}`,
      `Scam Category: ${incidentSummary?.scamCategory || 'Suspected Fraud'}`,
      `Manipulation Fingerprint: ${incidentSummary?.fingerprint || 'N/A'}`,
      `Timestamp: ${new Date().toISOString()}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div id="india-report" className="aegis-card p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
        <div>
          <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#1E3A8A]">
            OFFICIAL REPORTING GUIDANCE
          </div>
          <h2 className="mt-1 font-display text-xl font-bold text-[#0F172A]">
            India Cyber Safety Action Center
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Choose the official channel matching what happened, and keep your screenshots and call details ready.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopyEvidence}
          className="aegis-btn-secondary text-xs px-3.5 py-2"
        >
          {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied Evidence Summary' : 'Copy Evidence Summary'}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* 1930 */}
        <div className="rounded-xl border border-red-200 bg-red-50/50 p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-red-700 font-mono text-xs font-bold uppercase">
              <PhoneCall className="h-4 w-4" />
              Urgent Financial Fraud
            </div>
            <div className="font-mono text-3xl font-bold text-[#0F172A] tabular-nums">1930</div>
            <p className="text-sm font-semibold text-[#0F172A]">National Cyber Crime Helpline</p>
            <p className="text-xs text-slate-700 leading-relaxed">
              <strong>When to use:</strong> Call <strong>1930</strong> immediately if you already sent money, shared an
              OTP, or saw unauthorized bank/UPI deductions. Fast reporting improves fund freeze chances.
            </p>
          </div>
          <a
            href="tel:1930"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-800"
          >
            <PhoneCall className="h-3.5 w-3.5" />
            Call 1930 on Phone
          </a>
        </div>

        {/* cybercrime.gov.in */}
        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[#1E3A8A] font-mono text-xs font-bold uppercase">
              <Globe className="h-4 w-4" />
              Official Portal Filing
            </div>
            <div className="font-display text-lg font-bold text-[#0F172A]">cybercrime.gov.in</div>
            <p className="text-sm font-semibold text-[#0F172A]">National Cyber Crime Reporting Portal</p>
            <p className="text-xs text-slate-700 leading-relaxed">
              <strong>When to use:</strong> File a formal written complaint with screenshots, UPI transaction IDs,
              account numbers, or digital arrest impersonation evidence.
            </p>
          </div>
          <a
            href="https://cybercrime.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-900"
          >
            Open cybercrime.gov.in
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        {/* sancharsaathi */}
        <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[#0D9488] font-mono text-xs font-bold uppercase">
              <MessageSquareWarning className="h-4 w-4" />
              Scam Calls &amp; Messages
            </div>
            <div className="font-display text-lg font-bold text-[#0F172A]">Sanchar Saathi (Chakshu)</div>
            <p className="text-sm font-semibold text-[#0F172A]">sancharsaathi.gov.in/sfc/</p>
            <p className="text-xs text-slate-700 leading-relaxed">
              <strong>When to use:</strong> Report suspected fraudulent phone calls, WhatsApp impersonation, or KYC
              smishing SMS even if you did not lose money yet.
            </p>
          </div>
          <a
            href="https://sancharsaathi.gov.in/sfc/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
          >
            Open Chakshu Portal
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs text-slate-600 flex items-start gap-2.5">
        <Info className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
        <span>
          AEGIS provides reporting guidance and preserves evidence locally. AEGIS is NOT directly integrated with
          government systems and never submits complaints automatically on your behalf.
        </span>
      </div>
    </div>
  );
}
