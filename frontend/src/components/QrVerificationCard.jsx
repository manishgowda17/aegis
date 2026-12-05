import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, ExternalLink, QrCode, Smartphone, ShieldCheck, Clock } from 'lucide-react';

export default function QrVerificationCard({ challenge, secondsLeft = 0 }) {
  const [copied, setCopied] = useState(false);
  if (!challenge) return null;

  const rawPath = challenge.qr_verification_url || `/trusted/${challenge.challenge_id}`;
  const fullUrl = rawPath.startsWith('http') ? rawPath : `${window.location.origin}${rawPath}`;

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="aegis-card overflow-hidden">
      <div className="bg-[#0B192C] px-5 py-4 text-white flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <QrCode className="h-5 w-5 text-blue-300" />
          <div>
            <h3 className="font-display text-sm font-bold uppercase tracking-wider">QR Verification Challenge</h3>
            <p className="text-[11px] text-slate-300">Scan from another phone or open in a second session</p>
          </div>
        </div>
        <span className="font-mono text-xs font-bold text-blue-200">{challenge.short_code}</span>
      </div>

      <div className="p-5 space-y-4 bg-white">
        {/* QR Code Frame */}
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5">
          <div className="rounded-xl bg-white p-3 border border-[#E2E8F0] shadow-sm">
            <QRCodeSVG
              value={fullUrl}
              size={168}
              bgColor="#FFFFFF"
              fgColor="#0B192C"
              level="M"
              includeMargin={false}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs">
            {challenge.is_paired ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-semibold text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                Device Paired: {challenge.paired_device_label || 'Trusted Session'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-semibold text-amber-800">
                <Smartphone className="h-3.5 w-3.5" />
                Awaiting Second-Device QR Pairing
              </span>
            )}
            {challenge.status === 'PENDING' && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 font-mono text-[11px] font-bold text-[#0B192C]">
                <Clock className="h-3 w-3 text-[#1D4ED8]" />
                {secondsLeft}s
              </span>
            )}
          </div>
        </div>

        {/* One-time pairing token & copy link */}
        {challenge.pairing_code && (
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 flex items-center justify-between text-xs">
            <span className="text-slate-500 font-semibold">One-Time Pairing Token</span>
            <span className="font-mono font-bold text-[#1D4ED8]">{challenge.pairing_code}</span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={fullUrl}
            className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 font-mono text-[11px] text-[#0B192C]"
          />
          <button
            type="button"
            onClick={copyUrl}
            className="aegis-btn-secondary px-3 py-2 text-xs shrink-0"
            title="Copy QR verification URL"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>

        <a
          href={rawPath}
          target="_blank"
          rel="noreferrer"
          className="aegis-btn-primary w-full py-2.5 text-xs"
        >
          Open Trusted Verification Page (2nd Session)
          <ExternalLink className="h-3.5 w-3.5" />
        </a>

        <p className="text-[11px] text-slate-500 leading-relaxed">
          Security notice: Scanning the QR code pairs a single independent trusted session using a one-time token; it
          never proves identity until the genuine person explicitly taps APPROVE or DENY.
        </p>
      </div>
    </div>
  );
}
