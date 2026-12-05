import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Clock, ShieldCheck, Globe, Lock, CheckCircle2 } from 'lucide-react';
import { EASE_PREMIUM, SPRING_SNAPPY } from '../components/MotionPrimitives';
import { PageHeader } from '../components/DesignSystem';
import { useToast } from '../components/ToastBanner';

export default function SettingsPage() {
  const { pushToast } = useToast();

  const [challengeTtl, setChallengeTtl] = useState(
    () => localStorage.getItem('aegis_challenge_ttl') || '300'
  );
  const [autoLockCritical, setAutoLockCritical] = useState(
    () => localStorage.getItem('aegis_auto_lock') !== 'false'
  );
  const [preferredLanguage, setPreferredLanguage] = useState(
    () => localStorage.getItem('aegis_pref_lang') || 'auto'
  );

  const handleSave = (e) => {
    e.preventDefault();
    localStorage.setItem('aegis_challenge_ttl', challengeTtl);
    localStorage.setItem('aegis_auto_lock', String(autoLockCritical));
    localStorage.setItem('aegis_pref_lang', preferredLanguage);
    pushToast('Security preferences saved.', 'success');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EASE_PREMIUM }}
      className="space-y-6 max-w-4xl"
    >
      <PageHeader
        eyebrow="Protection Configuration"
        title="Security Preferences"
        description="Customize verification challenge expiry windows, Safety Interlock defaults, and multilingual intelligence focus."
      />

      <form onSubmit={handleSave} className="aegis-card p-6 space-y-6">
        {/* Verification Expiry */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-[#0B192C]">
              <Clock className="h-4 w-4 text-[#1D4ED8]" />
              QR Challenge Expiry Window
            </div>
            <p className="text-xs text-slate-500">
              Determines how long a single-use verification challenge remains valid before expiring automatically.
            </p>
          </div>
          <select
            value={challengeTtl}
            onChange={(e) => setChallengeTtl(e.target.value)}
            className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#0B192C] focus:border-[#1D4ED8] focus:outline-none"
          >
            <option value="180">3 Minutes (180s)</option>
            <option value="300">5 Minutes (300s — Recommended)</option>
            <option value="600">10 Minutes (600s)</option>
          </select>
        </div>

        {/* Emergency Lock Mode */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-[#0B192C]">
              <Lock className="h-4 w-4 text-[#1D4ED8]" />
              Emergency Lock Mode on Critical Threats
            </div>
            <p className="text-xs text-slate-500">
              Automatically displays the protective Lock Mode checklist whenever a request is rated Critical or denied.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={autoLockCritical}
              onChange={(e) => setAutoLockCritical(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
            />
            <span className="text-xs font-semibold text-[#0B192C]">
              {autoLockCritical ? 'Enabled' : 'Disabled'}
            </span>
          </label>
        </div>

        {/* Language */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-[#0B192C]">
              <Globe className="h-4 w-4 text-[#1D4ED8]" />
              Multilingual Intelligence Focus
            </div>
            <p className="text-xs text-slate-500">
              AEGIS detects and explains social-engineering tactics across English, Kannada, and Hindi.
            </p>
          </div>
          <select
            value={preferredLanguage}
            onChange={(e) => setPreferredLanguage(e.target.value)}
            className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#0B192C] focus:border-[#1D4ED8] focus:outline-none"
          >
            <option value="auto">Auto-Detect (EN / KN / HI)</option>
            <option value="en">English</option>
            <option value="kn">ಕನ್ನಡ (Kannada)</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>
        </div>

        <div className="flex justify-end">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            transition={SPRING_SNAPPY}
            type="submit"
            className="aegis-btn-primary text-xs px-5 py-2.5"
          >
            <CheckCircle2 className="h-4 w-4" />
            Save Preferences
          </motion.button>
        </div>
      </form>

      {/* Zero-Trust Privacy Policy */}
      <div className="aegis-card p-6 space-y-3">
        <div className="flex items-center gap-2 font-display text-base font-bold text-[#0B192C]">
          <ShieldCheck className="h-5 w-5 text-emerald-600" />
          Privacy &amp; Media Retention Policy
        </div>
        <ul className="list-disc pl-5 space-y-1.5 text-xs text-[#1E293B] leading-relaxed">
          <li>Uploaded audio, video, and screenshot files are processed transiently and never permanently retained.</li>
          <li>Unverified requests are never automatically approved regardless of risk score.</li>
          <li>Request DNA maps request characteristics only and is never used as biometric identity proof.</li>
        </ul>
      </div>
    </motion.div>
  );
}
