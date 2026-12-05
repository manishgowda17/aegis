import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  OctagonAlert,
  HelpCircle,
  Footprints,
  PhoneForwarded,
  Megaphone,
  UserCheck,
  Search,
  Loader2,
  LifeBuoy,
} from 'lucide-react';
import { aegisApi } from '../services/api';
import IndiaSafetyCenter from '../components/IndiaSafetyCenter';

const DEFAULT_RESCUE = {
  stop: [
    'Stop sending money or clicking verification links immediately.',
    'Do not share any OTP, PIN, CVV, Aadhaar photo, or bank password.',
    'Hang up right away if someone is forcing you to stay on a call or video chat.',
  ],
  why: 'Scammers create artificial panic — fake arrest threats, blocked bank accounts, or a loved one in sudden danger — so you act before checking with anyone you trust.',
  next: [
    'Put the phone down for 30 seconds and take a deep breath.',
    'Close any screen-sharing app (like AnyDesk or TeamViewer) or unknown website.',
    'Take screenshots of the chat, phone number, and payment ID so you have proof.',
  ],
  verify: [
    'Call the family member, friend, or bank ONLY on a phone number you already saved or printed on the back of your bank card.',
    'Ask someone in your AEGIS Trust Circle to check the request independently.',
  ],
  report: [
    'Financial fraud or money sent: Call 1930 right away.',
    'File an official online complaint at https://cybercrime.gov.in/',
    'Report scam calls, SMS, or WhatsApp messages at https://sancharsaathi.gov.in/sfc/',
  ],
};

export default function RescueModePage() {
  const { incidentId } = useParams();
  const location = useLocation();
  const passedStopline = location.state?.stopline || null;

  const [stopline, setStopline] = useState(passedStopline);
  const [activeIncidentId, setActiveIncidentId] = useState(incidentId || location.state?.incidentId || null);
  const [quickText, setQuickText] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (passedStopline) {
      setStopline(passedStopline);
      return;
    }
    let active = true;
    const loadContext = async () => {
      try {
        if (incidentId) {
          const detail = await aegisApi.getIncident(incidentId);
          if (active && detail?.stopline) {
            setStopline(detail.stopline);
            setActiveIncidentId(detail.id);
          }
        } else {
          const list = await aegisApi.listIncidents({ risk_category: 'CRITICAL' });
          if (active && list?.length > 0) {
            const latest = await aegisApi.getIncident(list[0].id);
            if (active && latest?.stopline) {
              setStopline(latest.stopline);
              setActiveIncidentId(latest.id);
            }
          }
        }
      } catch {
        // Fallback smoothly to plain-English default Rescue guidance
      }
    };
    loadContext();
    return () => {
      active = false;
    };
  }, [incidentId, passedStopline]);

  const handleQuickRescueCheck = async (e) => {
    e.preventDefault();
    if (!quickText.trim() || checking) return;
    setChecking(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('transcript', quickText.trim());
      formData.append('auto_save_incident', 'false');
      const res = await aegisApi.analyzeCommunication(formData);
      if (res?.stopline) setStopline(res.stopline);
    } catch (err) {
      setError(err.message || 'Unable to check message right now.');
    } finally {
      setChecking(false);
    }
  };

  const guidance = stopline?.rescue_guidance || DEFAULT_RESCUE;

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8">
      {/* Calm High-Contrast Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl bg-[#0F172A] p-6 sm:p-8 text-white shadow-aegis-md space-y-3"
      >
        <div className="inline-flex items-center gap-2 rounded-full bg-teal-500/20 px-3 py-1 font-mono text-xs font-semibold text-teal-300">
          <LifeBuoy className="h-4 w-4" />
          AEGIS RESCUE MODE • PLAIN-ENGLISH GUIDANCE
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
          You Are Safe. Take a Breath and Follow These 5 Steps.
        </h1>
        <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
          “Trust the person. Verify the request.” — No real bank, police officer, or family member will punish you
          for pausing 30 seconds to check.
        </p>

        {stopline && (
          <div className="pt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-lg bg-white/10 px-3 py-1.5 font-medium text-white">
              Active Check: <strong>{stopline.scam_category}</strong>
            </span>
            <span className="rounded-lg bg-red-600/80 px-3 py-1.5 font-mono font-bold text-white">
              {stopline.manipulation_fingerprint?.fingerprint_label}
            </span>
          </div>
        )}
      </motion.div>

      {/* Optional Plain-English Quick Check Box */}
      <form onSubmit={handleQuickRescueCheck} className="aegis-card p-5 space-y-3">
        <label className="block font-display text-sm font-bold text-[#0F172A]">
          Unsure about a message or call you just got? Paste it here in simple words:
        </label>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            placeholder="e.g., Caller says my bank account will close in 15 mins unless I share OTP..."
            className="flex-1 rounded-xl border border-[#CBD5E1] bg-white px-4 py-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          />
          <button
            type="submit"
            disabled={checking || !quickText.trim()}
            className="aegis-btn-primary px-5 py-3 text-sm shrink-0"
          >
            {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            Check Now
          </button>
        </div>
        {error && <p className="text-xs text-red-700">{error}</p>}
      </form>

      {/* 5 Clear Accessible Sections */}
      <div className="space-y-4">
        {/* 1. STOP */}
        <section className="rounded-2xl border-2 border-red-400 bg-white p-6 space-y-3 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600 text-white shrink-0">
              <OctagonAlert className="h-5 w-5" />
            </div>
            <div>
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-red-700">Step 1</span>
              <h2 className="font-display text-xl font-bold text-[#0F172A]">STOP — Do Not Do This</h2>
            </div>
          </div>
          <ul className="space-y-2.5 pl-1">
            {guidance.stop.map((line, i) => (
              <li key={i} className="flex items-start gap-2.5 text-base font-medium text-[#0F172A] leading-relaxed">
                <span className="mt-1 font-mono text-sm font-bold text-red-600">✕</span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* 2. WHY */}
        <section className="rounded-2xl border border-[#CBD5E1] bg-white p-6 space-y-2.5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1E3A8A] text-white shrink-0">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div>
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#1E3A8A]">Step 2</span>
              <h2 className="font-display text-xl font-bold text-[#0F172A]">WHY — Why This Looks Suspicious</h2>
            </div>
          </div>
          <p className="text-base text-slate-700 leading-relaxed pt-1">{guidance.why}</p>
        </section>

        {/* 3. NEXT */}
        <section className="rounded-2xl border border-[#CBD5E1] bg-white p-6 space-y-3 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB] text-white shrink-0">
              <Footprints className="h-5 w-5" />
            </div>
            <div>
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB]">Step 3</span>
              <h2 className="font-display text-xl font-bold text-[#0F172A]">NEXT — What To Do Right Now</h2>
            </div>
          </div>
          <ul className="space-y-2.5 pl-1">
            {guidance.next.map((line, i) => (
              <li key={i} className="flex items-start gap-2.5 text-base text-[#0F172A] leading-relaxed">
                <span className="mt-0.5 font-mono text-sm font-bold text-[#2563EB]">0{i + 1}</span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* 4. VERIFY */}
        <section className="rounded-2xl border border-teal-300 bg-teal-50/40 p-6 space-y-3 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0D9488] text-white shrink-0">
              <PhoneForwarded className="h-5 w-5" />
            </div>
            <div>
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#0D9488]">Step 4</span>
              <h2 className="font-display text-xl font-bold text-[#0F172A]">
                VERIFY — Check Safely With Someone Real
              </h2>
            </div>
          </div>
          <ul className="space-y-2.5 pl-1">
            {guidance.verify.map((line, i) => (
              <li key={i} className="flex items-start gap-2.5 text-base text-[#0F172A] leading-relaxed">
                <span className="mt-1 font-mono text-sm font-bold text-[#0D9488]">✓</span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
          <div className="pt-2 flex flex-wrap gap-3">
            <Link to="/trusted" className="aegis-btn-primary px-5 py-2.5 text-sm">
              <UserCheck className="h-4 w-4" />
              Ask Your Trust Circle
            </Link>
            {activeIncidentId && (
              <Link to={`/incidents/${activeIncidentId}`} className="aegis-btn-secondary px-5 py-2.5 text-sm">
                Open Full Evidence Ledger
              </Link>
            )}
          </div>
        </section>

        {/* 5. REPORT */}
        <section className="space-y-4">
          <div className="rounded-2xl border border-[#CBD5E1] bg-white p-6 space-y-2 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F172A] text-white shrink-0">
                <Megaphone className="h-5 w-5" />
              </div>
              <div>
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-slate-600">Step 5</span>
                <h2 className="font-display text-xl font-bold text-[#0F172A]">REPORT — Official Cyber Safety Help</h2>
              </div>
            </div>
            <ul className="space-y-2 pt-2 text-base text-slate-700">
              {guidance.report.map((line, i) => (
                <li key={i}>• {line}</li>
              ))}
            </ul>
          </div>

          <IndiaSafetyCenter
            incidentSummary={
              stopline
                ? {
                    incidentId: activeIncidentId || 'Current Rescue Check',
                    claimedIdentity: stopline.claimed_identity,
                    requestedAction: stopline.requested_action,
                    scamCategory: stopline.scam_category,
                    fingerprint: stopline.manipulation_fingerprint?.fingerprint_label,
                  }
                : null
            }
          />
        </section>
      </div>
    </div>
  );
}
