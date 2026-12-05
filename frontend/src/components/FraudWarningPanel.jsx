import React from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2, PhoneCall, ShieldAlert } from 'lucide-react';

export default function FraudWarningPanel({ warning }) {
  if (!warning) return null;

  const isCritical = warning.severity === 'CRITICAL';
  const isHigh = warning.severity === 'HIGH';
  const isApproved = !warning.show_warning;

  const containerStyle = isApproved
    ? 'border-emerald-200 bg-emerald-50/75 text-emerald-950'
    : isCritical
    ? 'border-red-300 bg-red-50 text-red-950'
    : isHigh
    ? 'border-orange-300 bg-orange-50 text-orange-950'
    : 'border-amber-200 bg-amber-50 text-amber-950';

  const Icon = isApproved ? CheckCircle2 : isCritical ? AlertOctagon : isHigh ? AlertTriangle : ShieldAlert;
  const iconColor = isApproved
    ? 'text-emerald-600'
    : isCritical
    ? 'text-red-600'
    : isHigh
    ? 'text-orange-600'
    : 'text-amber-600';

  return (
    <div className={`rounded-xl border p-5 shadow-aegis ${containerStyle}`}>
      <div className="flex items-start gap-3">
        <Icon className={`mt-0.5 h-6 w-6 shrink-0 ${iconColor}`} />
        <div className="flex-1 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold tracking-tight">{warning.headline}</h3>
            <span className="rounded-md bg-white/90 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider border border-current/20">
              {warning.severity} ALERT
            </span>
          </div>
          <p className="text-sm leading-relaxed opacity-90">{warning.message}</p>

          {Array.isArray(warning.recommendations) && warning.recommendations.length > 0 && (
            <div className="mt-3 rounded-lg bg-white/90 p-3.5 border border-[#E2E8F0] text-[#1E293B]">
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#0B192C] mb-2">
                <PhoneCall className="h-3.5 w-3.5 text-[#1D4ED8]" />
                Recommended Protective Actions
              </div>
              <ul className="space-y-1.5 text-xs list-disc pl-4">
                {warning.recommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
