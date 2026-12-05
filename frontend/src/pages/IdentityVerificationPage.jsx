import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { KeyRound, ArrowRight, RefreshCw, ShieldCheck } from 'lucide-react';
import { aegisApi } from '../services/api';
import VerificationChallenge from '../components/VerificationChallenge';
import QrVerificationCard from '../components/QrVerificationCard';
import EmergencyLockBanner from '../components/EmergencyLockBanner';
import FraudWarningPanel from '../components/FraudWarningPanel';
import { ChallengeStatusPill } from '../components/ThreatStatusBadge';
import { EASE_PREMIUM, SPRING_SNAPPY } from '../components/MotionPrimitives';
import { useToast } from '../components/ToastBanner';

export default function IdentityVerificationPage() {
  const { challengeId } = useParams();
  const { pushToast } = useToast();

  const [challenge, setChallenge] = useState(null);
  const [incident, setIncident] = useState(null);
  const [allChallenges, setAllChallenges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [acknowledging, setAcknowledging] = useState(false);
  const [error, setError] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);

  const loadData = async () => {
    try {
      if (challengeId) {
        const ch = await aegisApi.getVerificationChallenge(challengeId);
        setChallenge(ch);
        setSecondsLeft(ch.seconds_remaining);
        const inc = await aegisApi.getIncident(ch.incident_id);
        setIncident(inc);
      } else {
        const list = await aegisApi.listVerificationChallenges(false);
        setAllChallenges(list);
      }
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load verification challenge.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [challengeId]);

  useEffect(() => {
    if (!challengeId || !challenge || challenge.status !== 'PENDING') return;
    const poll = setInterval(async () => {
      try {
        const st = await aegisApi.getVerificationStatus(challengeId);
        if (st.status !== challenge.status || st.is_paired !== challenge.is_paired) {
          await loadData();
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 2000);
    return () => clearInterval(poll);
  }, [challengeId, challenge?.status, challenge?.is_paired]);

  useEffect(() => {
    if (!challenge || challenge.status !== 'PENDING') return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [challenge?.challenge_id, challenge?.status]);

  const handleAcknowledge = async (note) => {
    if (!incident) return;
    setAcknowledging(true);
    try {
      const updatedLock = await aegisApi.acknowledgeEmergencyLock(incident.id, note);
      setIncident((prev) => (prev ? { ...prev, emergency_lock: updatedLock } : prev));
      pushToast('Emergency Lock Mode warning acknowledged.', 'info');
    } catch (err) {
      setError(err.message || 'Unable to acknowledge warning.');
    } finally {
      setAcknowledging(false);
    }
  };

  if (!challengeId) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
              REQUESTER VERIFICATION ENVIRONMENT
            </div>
            <h1 className="font-display text-2xl font-bold text-[#0B192C]">QR Identity Verification Challenges</h1>
            <p className="mt-1 text-sm text-[#1E293B]">
              Monitor active QR verification challenges or initiate a new threat investigation.
            </p>
          </div>
          <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} transition={SPRING_SNAPPY}>
            <Link to="/analyze" className="aegis-btn-primary text-xs">
              New Threat Analysis
              <ArrowRight className="h-4 w-4" />
            </Link>
          </motion.div>
        </div>

        <div className="aegis-card divide-y divide-[#E2E8F0]">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading verification challenges...</div>
          ) : allChallenges.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No challenges issued yet. Analyze a communication to generate a QR verification challenge.
            </div>
          ) : (
            allChallenges.map((ch) => (
              <motion.div
                key={ch.challenge_id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#1D4ED8]">{ch.short_code}</span>
                    <span className="font-display text-sm font-bold text-[#0B192C]">{ch.claimed_identity}</span>
                    <span className="text-xs text-slate-500">• {ch.requested_action}</span>
                    {ch.is_paired && (
                      <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 border border-emerald-200">
                        QR PAIRED
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#1E293B]">{ch.challenge_prompt}</p>
                </div>
                <div className="flex items-center gap-2.5">
                  <ChallengeStatusPill status={ch.status} />
                  <Link to={`/verify/${ch.challenge_id}`} className="aegis-btn-secondary text-xs px-3 py-1.5">
                    Open QR &amp; Status
                  </Link>
                </div>
              </motion.div>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
            <KeyRound className="h-4 w-4" />
            QR REQUEST-BOUND AUTHORIZATION
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#0B192C]">Identity Verification Protocol</h1>
        </div>
        <div className="flex items-center gap-2">
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={loadData}
            className="aegis-btn-secondary text-xs px-3 py-2"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </motion.button>
          {incident && (
            <Link to={`/incidents/${incident.id}`} className="aegis-btn-secondary text-xs px-3 py-2">
              Evidence Vault Report
            </Link>
          )}
        </div>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>}

      {loading && !challenge ? (
        <div className="aegis-card p-10 text-center text-sm text-slate-500">Loading QR challenge...</div>
      ) : (
        challenge && (
          <>
            {incident?.emergency_lock?.lock_active && (
              <EmergencyLockBanner
                lockStatus={incident.emergency_lock}
                incidentId={incident.id}
                onAcknowledge={handleAcknowledge}
                acknowledging={acknowledging}
              />
            )}

            {challenge.status === 'APPROVED' && incident?.fraud_warning && (
              <FraudWarningPanel warning={incident.fraud_warning} />
            )}

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE_PREMIUM }}
              className="grid grid-cols-1 gap-6 lg:grid-cols-12"
            >
              <div className="lg:col-span-7 space-y-5">
                <VerificationChallenge challenge={challenge} secondsLeft={secondsLeft} mode="requester" />

                <div className="aegis-card p-5 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#0B192C]">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    Independent Confirmation Guard
                  </div>
                  <p className="text-xs text-[#1E293B] leading-relaxed">
                    Every challenge is single-use, time-limited, and bound to this exact request. Requests cannot be
                    self-approved from the same device or window that initiated the check.
                  </p>
                </div>
              </div>

              <div className="lg:col-span-5">
                <QrVerificationCard challenge={challenge} secondsLeft={secondsLeft} />
              </div>
            </motion.div>
          </>
        )
      )}
    </div>
  );
}
