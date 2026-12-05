import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Upload,
  FileAudio,
  FileVideo,
  FileImage,
  FileText,
  AlertTriangle,
  ShieldAlert,
  KeyRound,
  Sparkles,
  PlayCircle,
  CheckCircle2,
  X,
  Loader2,
  Languages,
  UserCheck,
  Link2,
  Paperclip,
  RotateCcw,
} from 'lucide-react';
import { aegisApi } from '../services/api';
import { getBrowserSessionId } from '../hooks/useSessionId';
import { PageHeader, SkeletonCard } from '../components/DesignSystem';
import { RiskBadge, SourceBadge } from '../components/ThreatStatusBadge';
import ThreatGauge from '../components/ThreatGauge';
import RequestDNAVisualization from '../components/RequestDNAVisualization';
import AudioWaveform from '../components/AudioWaveform';
import AnalysisPipeline from '../components/AnalysisPipeline';
import EmergencyLockBanner from '../components/EmergencyLockBanner';
import SafetyInterlockPanel from '../components/SafetyInterlockPanel';
import ManipulationFingerprintCard from '../components/ManipulationFingerprintCard';
import EvidenceLedgerPanel from '../components/EvidenceLedgerPanel';
import {
  EASE_PREMIUM,
  SPRING_SNAPPY,
  ScanPulseBar,
  staggerContainer,
  staggerItem,
} from '../components/MotionPrimitives';
import { useToast } from '../components/ToastBanner';

const ALLOWED_EXTENSIONS = ['.mp3', '.wav', '.m4a', '.mp4', '.mov', '.webm', '.png', '.jpg', '.jpeg', '.webp'];
const MAX_MB = 25;

const INTAKE_MODES = [
  { id: 'text', label: 'Text Transcript', icon: FileText, accept: '.mp3,.wav,.m4a,.mp4,.mov,.webm,.png,.jpg,.jpeg,.webp' },
  { id: 'url', label: 'Suspicious URL', icon: Link2, accept: '.png,.jpg,.jpeg,.webp' },
  { id: 'audio', label: 'Audio Call / Note', icon: FileAudio, accept: '.mp3,.wav,.m4a' },
  { id: 'video', label: 'Video Clip', icon: FileVideo, accept: '.mp4,.mov,.webm' },
  { id: 'image', label: 'Screenshot', icon: FileImage, accept: '.png,.jpg,.jpeg,.webp' },
];

const MULTILINGUAL_DEMOS = {
  en: {
    label: 'English Demo (₹40,000)',
    identity: 'Father',
    action: 'Transfer ₹40,000 immediately',
    transcript: "I'm in trouble. I urgently need ₹40,000. Please transfer the money immediately. Don't tell anyone.",
  },
  kn: {
    label: 'ಕನ್ನಡ (Kannada Demo)',
    identity: 'ಅಪ್ಪ (Father)',
    action: 'Transfer ₹40,000 immediately',
    transcript: 'ನಾನು ಕಷ್ಟದಲ್ಲಿದ್ದೇನೆ. ತಕ್ಷಣ ₹40,000 ಹಣ ಕಳುಹಿಸಿ. ಯಾರಿಗೂ ಹೇಳಬೇಡಿ.',
  },
  hi: {
    label: 'हिन्दी (Hindi Demo)',
    identity: 'पापा (Father)',
    action: 'Transfer ₹40,000 immediately',
    transcript: 'मैं मुसीबत में हूँ। तुरंत ₹40,000 पैसे भेजो। किसी को मत बताना।',
  },
};

export default function ThreatAnalysisPage() {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const shouldReduceMotion = useReducedMotion();
  const sessionId = useMemo(() => getBrowserSessionId(), []);

  const [activeMode, setActiveMode] = useState('text');
  const [transcript, setTranscript] = useState('');
  const [suspiciousUrl, setSuspiciousUrl] = useState('');
  const [claimedIdentity, setClaimedIdentity] = useState('');
  const [requestedAction, setRequestedAction] = useState('');
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [pipelineStage, setPipelineStage] = useState(-1);
  const [creatingChallenge, setCreatingChallenge] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [registeredContacts, setRegisteredContacts] = useState([]);
  const [selectedContactId, setSelectedContactId] = useState('');
  const [extraEvidenceText, setExtraEvidenceText] = useState('');
  const [extraEvidenceFile, setExtraEvidenceFile] = useState(null);
  const [attachingExtra, setAttachingExtra] = useState(false);
  const inFlightRef = useRef(false);

  useEffect(() => {
    let active = true;
    aegisApi
      .listContacts()
      .then((rows) => {
        if (!active) return;
        const verified = (rows || []).filter((c) => c.invite_status === 'REGISTERED');
        setRegisteredContacts(verified);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleFileChange = (selected) => {
    setError('');
    if (!selected) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setFile(null);
      setPreviewUrl('');
      return;
    }

    const lowerName = selected.name.toLowerCase();
    const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!hasValidExt) {
      setError('Unsupported file format. Audio: MP3, WAV, M4A • Video: MP4, MOV, WebM • Screenshot: PNG, JPG, WEBP.');
      return;
    }

    if (selected.size > MAX_MB * 1024 * 1024) {
      setError(`File exceeds ${MAX_MB} MB limit.`);
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));

    if (/\.(mp3|wav|m4a)$/i.test(lowerName)) setActiveMode('audio');
    else if (/\.(mp4|mov|webm)$/i.test(lowerName)) setActiveMode('video');
    else if (/\.(png|jpg|jpeg|webp)$/i.test(lowerName)) setActiveMode('image');
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) handleFileChange(dropped);
  };

  const loadDemo = (langKey) => {
    const sample = MULTILINGUAL_DEMOS[langKey];
    setError('');
    setActiveMode('text');
    setClaimedIdentity(sample.identity);
    setRequestedAction(sample.action);
    setTranscript(sample.transcript);
    pushToast(`Loaded ${sample.label}`, 'info');
  };

  const handleReset = () => {
    setTranscript('');
    setSuspiciousUrl('');
    setClaimedIdentity('');
    setRequestedAction('');
    handleFileChange(null);
    setResult(null);
    setError('');
    setPipelineStage(-1);
    setSelectedContactId('');
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (inFlightRef.current) return;
    setError('');

    if (!transcript.trim() && !suspiciousUrl.trim() && !file) {
      setError('Please enter a suspicious transcript, URL, or attach an audio, video, or screenshot file.');
      return;
    }

    inFlightRef.current = true;
    setAnalyzing(true);
    setPipelineStage(file ? 0 : 1);

    const stageTimer = setTimeout(() => {
      setPipelineStage((prev) => (prev >= 0 && prev < 2 ? 2 : prev));
    }, 180);

    try {
      const formData = new FormData();
      formData.append('transcript', transcript);
      formData.append('url', suspiciousUrl);
      formData.append('claimed_identity', claimedIdentity);
      formData.append('requested_action', requestedAction);
      formData.append('requester_session_id', sessionId);
      formData.append('auto_save_incident', 'true');
      if (file) {
        formData.append('file', file);
      }

      const data = await aegisApi.analyzeCommunication(formData);
      setPipelineStage(3);
      setPipelineStage(4);
      setResult(data);
      setPipelineStage(5);
      pushToast(
        `Analysis complete (${data.analysis.detected_language_name}): ${data.analysis.risk_category} (${data.analysis.risk_score}/100)`,
        'success'
      );
    } catch (err) {
      setError(err.message || 'Threat analysis failed.');
      pushToast(err.message || 'Threat analysis failed.', 'error');
    } finally {
      clearTimeout(stageTimer);
      inFlightRef.current = false;
      setAnalyzing(false);
    }
  };

  const handleStartVerification = async () => {
    if (!result?.incident_id || creatingChallenge) return;
    setCreatingChallenge(true);
    setError('');
    try {
      const savedTtl = Number(localStorage.getItem('aegis_challenge_ttl') || 300);
      const challenge = await aegisApi.createVerificationChallenge(
        result.incident_id,
        sessionId,
        savedTtl,
        selectedContactId || null
      );
      pushToast(`QR Challenge ${challenge.short_code} generated.`, 'success');
      navigate(`/verify/${challenge.challenge_id}`);
    } catch (err) {
      setError(err.message || 'Unable to generate verification challenge.');
    } finally {
      setCreatingChallenge(false);
    }
  };

  const handleAttachExtraEvidence = async (e) => {
    e.preventDefault();
    if (!result?.incident_id || (!extraEvidenceText.trim() && !extraEvidenceFile) || attachingExtra) return;
    setAttachingExtra(true);
    setError('');
    try {
      const fd = new FormData();
      if (extraEvidenceText.trim()) fd.append('note_or_url', extraEvidenceText.trim());
      if (extraEvidenceFile) fd.append('file', extraEvidenceFile);
      const updated = await aegisApi.attachIncidentEvidence(result.incident_id, fd);
      setResult((prev) =>
        prev
          ? {
              ...prev,
              analysis: updated.analysis,
              request_dna: updated.request_dna,
              stopline: updated.stopline,
            }
          : prev
      );
      setExtraEvidenceText('');
      setExtraEvidenceFile(null);
      pushToast('Follow-up evidence correlated into this STOPLINE investigation.', 'success');
    } catch (err) {
      setError(err.message || 'Unable to correlate follow-up evidence.');
    } finally {
      setAttachingExtra(false);
    }
  };

  const isVideoFile = file && /\.(mp4|mov|webm)$/i.test(file.name);
  const isImageFile = file && /\.(png|jpg|jpeg|webp)$/i.test(file.name);
  const currentModeCfg = INTAKE_MODES.find((m) => m.id === activeMode) || INTAKE_MODES[0];

  return (
    <div className="space-y-6">
      {/* Header + Multilingual Demo Pills */}
      <PageHeader
        eyebrow="Threat Investigation Workspace"
        title="Analyze Suspicious Communication"
        description="Submit suspicious voice calls, videos, screenshots, links, or transcripts in English, Kannada, and Hindi."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {Object.entries(MULTILINGUAL_DEMOS).map(([key, item]) => (
              <motion.button
                key={key}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                transition={SPRING_SNAPPY}
                type="button"
                onClick={() => loadDemo(key)}
                className={key === 'en' ? 'aegis-btn-navy text-xs px-3 py-2' : 'aegis-btn-secondary text-xs px-3 py-2'}
              >
                <PlayCircle className="h-3.5 w-3.5 text-blue-400" />
                {item.label}
              </motion.button>
            ))}
          </div>
        }
      />

      {/* Intake Panel */}
      <motion.form
        onSubmit={handleAnalyze}
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.05, ease: EASE_PREMIUM }}
        className="aegis-card p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#0B192C]">Threat Intake Center</h2>
            <p className="text-xs text-slate-500">
              Supports English, Kannada, and Hindi. Uploaded media is never permanently retained.
            </p>
          </div>

          {/* Animated Mode Switcher */}
          <div className="inline-flex flex-wrap rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1 gap-1">
            {INTAKE_MODES.map((mode) => {
              const Icon = mode.icon;
              const isSelected = activeMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setActiveMode(mode.id)}
                  className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    isSelected ? 'text-white' : 'text-[#1E293B] hover:text-[#0B192C]'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="aegis-intake-tab"
                      className="absolute inset-0 rounded-lg bg-[#1D4ED8] shadow-sm"
                      transition={SPRING_SNAPPY}
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">{mode.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Impersonated / Claimed Identity
            </label>
            <input
              type="text"
              value={claimedIdentity}
              onChange={(e) => setClaimedIdentity(e.target.value)}
              placeholder="e.g., Father, ಅಪ್ಪ, पापा, Vikram Mehta (CEO)"
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0B192C] transition-all duration-200 focus:border-[#1D4ED8] focus:outline-none focus:ring-4 focus:ring-[#1D4ED8]/15"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Requested Action or Transaction (if known)
            </label>
            <input
              type="text"
              value={requestedAction}
              onChange={(e) => setRequestedAction(e.target.value)}
              placeholder="e.g., Transfer ₹40,000 immediately, Share OTP"
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0B192C] transition-all duration-200 focus:border-[#1D4ED8] focus:outline-none focus:ring-4 focus:ring-[#1D4ED8]/15"
            />
          </div>
        </div>

        {activeMode === 'url' && (
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Suspicious Link / Website URL
            </label>
            <input
              type="url"
              value={suspiciousUrl}
              onChange={(e) => setSuspiciousUrl(e.target.value)}
              placeholder="https://verify-hdfc-alert.example/kyc"
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2.5 font-mono text-sm text-[#0B192C] transition-all duration-200 focus:border-[#1D4ED8] focus:outline-none focus:ring-4 focus:ring-[#1D4ED8]/15"
            />
          </div>
        )}

        {/* Animated Mode Content Area */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeMode}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: EASE_PREMIUM }}
            className="grid grid-cols-1 gap-5 lg:grid-cols-12"
          >
            <div className={activeMode === 'text' ? 'lg:col-span-7' : 'lg:col-span-5'}>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                {activeMode === 'text'
                  ? 'Suspicious Transcript (English / ಕನ್ನಡ / हिन्दी)'
                  : 'Optional Spoken Context / Notes'}
              </label>
              <textarea
                rows={7}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder="Paste the exact dialogue or message in English, Kannada, or Hindi..."
                className="aegis-input leading-relaxed"
              />
            </div>

            <div className={`${activeMode === 'text' ? 'lg:col-span-5' : 'lg:col-span-7'} flex flex-col space-y-3`}>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                {activeMode === 'audio'
                  ? 'Upload Suspicious Audio (MP3, WAV, M4A)'
                  : activeMode === 'video'
                  ? 'Upload Suspicious Video (MP4, MOV, WebM)'
                  : activeMode === 'image'
                  ? 'Upload Suspicious Screenshot (PNG, JPG, WEBP)'
                  : 'Optional Audio, Video, or Screenshot Attachment'}
              </label>
              <motion.label
                whileHover={shouldReduceMotion ? undefined : { scale: 1.005 }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={`flex-1 flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-all duration-200 ${
                  dragOver
                    ? 'border-[#1D4ED8] bg-blue-50/60 shadow-inner'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#1D4ED8]/60'
                }`}
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B192C] text-white mb-3">
                  <Upload className="h-5 w-5 text-blue-300" />
                </div>
                <span className="text-xs font-bold text-[#0B192C]">
                  Drag &amp; drop file or click to browse
                </span>
                <span className="mt-1 text-[11px] text-slate-500">
                  Audio: MP3, WAV, M4A • Video: MP4, MOV, WebM • Screenshot: PNG, JPG, WEBP (Max {MAX_MB} MB)
                </span>
                <input
                  type="file"
                  accept={currentModeCfg.accept}
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                />
              </motion.label>

              {file && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isImageFile ? (
                        <FileImage className="h-4 w-4 text-[#1D4ED8] shrink-0" />
                      ) : isVideoFile ? (
                        <FileVideo className="h-4 w-4 text-[#1D4ED8] shrink-0" />
                      ) : (
                        <FileAudio className="h-4 w-4 text-[#1D4ED8] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0B192C] truncate">{file.name}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {file.type || 'media'} • {(file.size / 1024).toFixed(1)} KB
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleFileChange(null)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0B192C]"
                      aria-label="Remove uploaded media"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {!isVideoFile && !isImageFile && <AudioWaveform file={file} isActive={analyzing} />}

                  {previewUrl &&
                    (isImageFile ? (
                      <img
                        src={previewUrl}
                        alt="Uploaded evidence screenshot"
                        className="w-full max-h-48 object-contain rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]"
                      />
                    ) : isVideoFile ? (
                      <video
                        src={previewUrl}
                        controls
                        className="w-full max-h-44 rounded-lg border border-[#E2E8F0] bg-[#0B192C]"
                      />
                    ) : (
                      <audio src={previewUrl} controls className="w-full h-9" />
                    ))}
                </motion.div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
          <button
            type="button"
            onClick={handleReset}
            disabled={analyzing}
            className="aegis-btn-secondary px-4 py-2.5 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear / Reset
          </button>

          <motion.button
            whileHover={!analyzing ? { scale: 1.02 } : undefined}
            whileTap={!analyzing ? { scale: 0.98 } : undefined}
            transition={SPRING_SNAPPY}
            type="submit"
            disabled={analyzing}
            className="aegis-btn-primary px-6 py-3"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Investigating Threat...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Run Investigation &amp; Request DNA
              </>
            )}
          </motion.button>
        </div>
      </motion.form>

      {/* Investigation Stage Feedback */}
      <AnalysisPipeline activeStageIndex={pipelineStage} hasError={Boolean(error)} />

      {analyzing && !result && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <SkeletonCard rows={4} />
          <SkeletonCard rows={4} />
        </div>
      )}

      {/* Forensic Results */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: EASE_PREMIUM }}
            className="space-y-4"
          >
            {/* STOPLINE 30-Second Safety Interlock */}
            {result.stopline ? (
              <SafetyInterlockPanel
                stopline={result.stopline}
                incidentId={result.incident_id}
                onVerifyIdentity={handleStartVerification}
                onViewEvidence={() => {
                  const el = document.getElementById('evidence-ledger');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              />
            ) : (
              result.analysis.risk_category === 'CRITICAL' && (
                <EmergencyLockBanner
                  incidentId={result.incident_id}
                  lockStatus={{
                    lock_active: true,
                    severity: 'CRITICAL',
                    headline: 'STOP — THIS REQUEST HAS NOT BEEN AUTHORIZED.',
                    trigger_reasons: [
                      `AI threat engine classified this request as CRITICAL risk (${result.analysis.risk_score}/100).`,
                    ],
                    actionable_instructions: [
                      'Do not transfer money.',
                      'Do not share OTPs or passwords.',
                      'Do not follow instructions to keep the request secret.',
                      'Contact the genuine person through a previously saved number.',
                      'Verify the request independently.',
                      'Preserve relevant evidence.',
                    ],
                    risk_category: result.analysis.risk_category,
                    risk_score: result.analysis.risk_score,
                    lock_acknowledged: false,
                    prototype_disclaimer:
                      'AEGIS Emergency Lock Mode is an informational defense shield and does NOT block real banking apps or phone calls.',
                  }}
                />
              )
            )}

            {/* Psychological Manipulation Fingerprint placed directly beneath Interlock with compact spacing */}
            {result.stopline && (
              <ManipulationFingerprintCard fingerprint={result.stopline.manipulation_fingerprint} />
            )}

            {/* QR Identity Verification Trigger Bar */}
            <motion.div
              whileHover={shouldReduceMotion ? undefined : { y: -1 }}
              transition={SPRING_SNAPPY}
              className="rounded-xl border border-[#1D4ED8]/30 bg-[#0B192C] p-4 sm:p-5 text-white flex flex-wrap items-center justify-between gap-4 shadow-aegis-md"
            >
              <div className="space-y-1 max-w-2xl">
                <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-blue-300">
                  <span>IDENTITY VERIFICATION PROTOCOL</span>
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-white">{result.incident_id}</span>
                </div>
                <h3 className="font-display text-lg font-bold text-white">
                  Request remains UNVERIFIED until {result.analysis.claimed_identity} confirms independently
                </h3>
                <p className="text-xs text-slate-300">
                  Generate a single-use QR challenge so the genuine person can approve or deny from a second phone or
                  trusted window.
                </p>
              </div>
              <div className="w-full lg:w-auto flex flex-wrap items-center gap-3">
                {registeredContacts.length > 0 && (
                  <label className="w-full sm:w-auto flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs text-slate-200">
                    <UserCheck className="h-3.5 w-3.5 text-teal-400 shrink-0" />
                    <select
                      value={selectedContactId}
                      onChange={(e) => setSelectedContactId(e.target.value)}
                      className="w-full sm:w-auto bg-transparent text-xs font-medium text-white focus:outline-none"
                      aria-label="Assign Trust Circle Contact"
                    >
                      <option value="" className="bg-[#0B192C] text-white">
                        Any Trust Circle Verifier
                      </option>
                      {registeredContacts.map((c) => (
                        <option key={c.id} value={c.id} className="bg-[#0B192C] text-white">
                          {c.name} ({c.relationship_role})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <motion.button
                  whileHover={!creatingChallenge ? { scale: 1.03 } : undefined}
                  whileTap={!creatingChallenge ? { scale: 0.97 } : undefined}
                  transition={SPRING_SNAPPY}
                  type="button"
                  onClick={handleStartVerification}
                  disabled={creatingChallenge}
                  className="aegis-btn-primary w-full sm:w-auto px-5 py-3 text-sm"
                >
                  {creatingChallenge ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  Generate QR Verification Challenge
                </motion.button>
              </div>
            </motion.div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Left: AI Threat Intelligence */}
              <div className="aegis-card p-4 sm:p-5 lg:col-span-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0B192C]">Threat Assessment Report</h2>
                    <p className="text-xs text-slate-500">
                      Classification:{' '}
                      <strong className="text-[#0B192C]">
                        {result.analysis.risk_category === 'LOW'
                          ? 'Legitimate / Low Risk'
                          : result.analysis.risk_category === 'MEDIUM'
                          ? 'Suspicious'
                          : 'High Risk'}
                      </strong>{' '}
                      (Severity kept separate from model confidence)
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {result.stopline && (
                      <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-mono text-[11px] font-medium text-[#0B192C] tabular-nums">
                        Conf: {Math.round(result.stopline.model_confidence * 100)}%
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#0B192C]">
                      <Languages className="h-3 w-3 text-[#1D4ED8]" />
                      {result.analysis.detected_language_name}
                    </span>
                    <SourceBadge isSimulated={result.is_simulated} />
                    <RiskBadge category={result.analysis.risk_category} score={result.analysis.risk_score} />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-6 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <ThreatGauge score={result.analysis.risk_score} category={result.analysis.risk_category} size={146} />
                  <motion.div
                    initial={shouldReduceMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.2 }}
                    className="flex-1 space-y-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-500">Extracted Request:</span>
                      <div className="font-bold text-[#0B192C] text-sm">{result.analysis.requested_action}</div>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-500">Financial Exposure:</span>
                      <div className="font-mono font-bold text-[#1D4ED8]">
                        {result.analysis.financial_amount || 'None specified'}
                      </div>
                    </div>
                    <p className="text-[#1E293B] leading-relaxed pt-1">
                      {result.analysis.english_explanation || result.analysis.summary}
                    </p>
                  </motion.div>
                </div>

                {result.analysis.original_transcript && (
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs space-y-1">
                    <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Original Transcript ({result.analysis.detected_language_name})
                    </div>
                    <p className="text-[#0B192C] italic">“{result.analysis.original_transcript}”</p>
                  </div>
                )}

                {/* Staggered Indicator Lists */}
                <motion.div
                  variants={staggerContainer}
                  initial="hidden"
                  animate="visible"
                  custom={0.07}
                  className="space-y-3 text-xs"
                >
                  <SignalList title="Urgency & Pressure Tactics" items={result.analysis.urgency_tactics} />
                  <SignalList title="Emotional Manipulation" items={result.analysis.emotional_manipulation} />
                  <SignalList title="Secrecy Instructions" items={result.analysis.secrecy_instructions} />
                  <SignalList
                    title="Credential / OTP / Payment Requests"
                    items={result.analysis.credential_or_payment_requests}
                  />
                  <SignalList title="Suspicious Inconsistencies" items={result.analysis.suspicious_inconsistencies} />
                </motion.div>

                <motion.div
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                  className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950"
                >
                  <div className="font-bold uppercase tracking-wider text-emerald-800 mb-1 flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Recommended Protective Action
                  </div>
                  <p className="leading-relaxed">{result.analysis.recommended_protective_action}</p>
                </motion.div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#0B192C] flex items-center gap-1.5">
                      <ShieldAlert className="h-4 w-4 text-[#1D4ED8]" />
                      Media Evidence &amp; Limitations
                    </span>
                    <span className="rounded border border-[#E2E8F0] bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#1E293B]">
                      {result.analysis.media_authenticity_indicators.status.replace('_', ' ').toUpperCase()}
                    </span>
                  </div>

                  <SubIndicatorList
                    title="Audio Authenticity Indicators"
                    items={result.analysis.media_authenticity_indicators.audio_indicators}
                  />
                  <SubIndicatorList
                    title="Visual Authenticity Indicators"
                    items={result.analysis.media_authenticity_indicators.visual_indicators}
                  />
                  <SubIndicatorList
                    title="Evidence Limitations"
                    items={result.analysis.media_authenticity_indicators.evidence_limitations}
                  />

                  <p className="text-[11px] text-slate-500 italic">
                    {result.analysis.media_authenticity_indicators.disclaimer}
                  </p>
                </div>
              </div>

              {/* Right: Request DNA Network */}
              <div className="lg:col-span-6">
                <RequestDNAVisualization dna={result.request_dna} />
              </div>
            </div>

            {/* STOPLINE Evidence Ledger & Follow-Up Correlation */}
            {result.stopline && (
              <div className="space-y-4">
                {result.incident_id && (
                  <form onSubmit={handleAttachExtraEvidence} className="aegis-card p-4 sm:p-5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-bold text-[#0F172A]">
                          Add Correlated Evidence to This Investigation ({result.incident_id})
                        </h3>
                        <p className="text-xs text-slate-500">
                          Combine an audio clip, payment screenshot, or follow-up URL into one unified Evidence Ledger.
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        value={extraEvidenceText}
                        onChange={(e) => setExtraEvidenceText(e.target.value)}
                        placeholder="Follow-up WhatsApp text, UPI handle, phone, or URL..."
                        className="rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs text-[#0F172A]"
                      />
                      <input
                        type="file"
                        accept=".mp3,.wav,.m4a,.mp4,.mov,.webm,.png,.jpg,.jpeg,.webp"
                        onChange={(e) => setExtraEvidenceFile(e.target.files?.[0] || null)}
                        className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs text-slate-700"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={attachingExtra || (!extraEvidenceText.trim() && !extraEvidenceFile)}
                      className="aegis-btn-secondary text-xs px-4 py-2"
                    >
                      <Paperclip className="h-3.5 w-3.5" />
                      {attachingExtra ? 'Correlating Evidence...' : 'Correlate Into This Investigation'}
                    </button>
                  </form>
                )}

                <EvidenceLedgerPanel stopline={result.stopline} />
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SignalList({ title, items }) {
  if (!items || items.length === 0) return null;
  return (
    <motion.div variants={staggerItem} className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
      <div className="font-bold text-[#0B192C] mb-1.5">{title}</div>
      <ul className="list-disc pl-4 space-y-1 text-[#1E293B]">
        {items.map((item, idx) => (
          <li key={idx}>{item}</li>
        ))}
      </ul>
    </motion.div>
  );
}

function SubIndicatorList({ title, items }) {
  if (!items || items.length === 0) return null;
  return (
    <div className="rounded-lg border border-[#E2E8F0] bg-white p-2.5 text-xs">
      <div className="font-bold text-[#0B192C] mb-1">{title}</div>
      <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
        {items.map((item, idx) => (
          <li key={idx}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
