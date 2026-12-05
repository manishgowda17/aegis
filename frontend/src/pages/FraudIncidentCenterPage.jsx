import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BellRing,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  KeyRound,
  Search,
  CheckCircle2,
  FileText,
  FileDown,
  Languages,
  ShieldCheck,
  Paperclip,
  LifeBuoy,
} from 'lucide-react';
import { aegisApi } from '../services/api';
import { getBrowserSessionId } from '../hooks/useSessionId';
import { RiskBadge, VerificationBadge, SourceBadge } from '../components/ThreatStatusBadge';
import EmergencyLockBanner from '../components/EmergencyLockBanner';
import RequestDNAVisualization from '../components/RequestDNAVisualization';
import ScamIntelligencePanel from '../components/ScamIntelligencePanel';
import SafetyInterlockPanel from '../components/SafetyInterlockPanel';
import ManipulationFingerprintCard from '../components/ManipulationFingerprintCard';
import EvidenceLedgerPanel from '../components/EvidenceLedgerPanel';
import { PageHeader, EmptyState } from '../components/DesignSystem';
import { useToast } from '../components/ToastBanner';

export default function FraudIncidentCenterPage() {
  const { incidentId } = useParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [incidents, setIncidents] = useState([]);
  const [selected, setSelected] = useState(null);
  const [scamIntel, setScamIntel] = useState(null);
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [acknowledging, setAcknowledging] = useState(false);

  const [openSections, setOpenSections] = useState({
    assessment: false,
    correlate: false,
    dna: true,
    scamIntel: false,
    verification: true,
    events: false,
    contacts: false,
  });

  const [contactInput, setContactInput] = useState('Mother (Trusted Family), Family Security Group');
  const [contactNote, setContactNote] = useState(
    'Prototype Alert: Suspected voice/video impersonation attempt flagged by AEGIS.'
  );
  const [notifying, setNotifying] = useState(false);
  const [extraEvidenceText, setExtraEvidenceText] = useState('');
  const [extraEvidenceFile, setExtraEvidenceFile] = useState(null);
  const [attachingEvidence, setAttachingEvidence] = useState(false);
  const [error, setError] = useState('');

  const toggleSection = (key) => setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const fetchList = async () => {
    setLoadingList(true);
    try {
      const list = await aegisApi.listIncidents({
        risk_category: riskFilter || undefined,
        verification_status: statusFilter || undefined,
      });
      setIncidents(list);
      if (incidentId) {
        await fetchDetail(incidentId);
      } else if (list.length > 0 && !selected) {
        await fetchDetail(list[0].id);
      }
    } catch (err) {
      setError(err.message || 'Failed to fetch incidents.');
    } finally {
      setLoadingList(false);
    }
  };

  const fetchDetail = async (id) => {
    setLoadingDetail(true);
    try {
      const [detail, intel] = await Promise.all([
        aegisApi.getIncident(id),
        aegisApi.getRelatedScamPatterns(id),
      ]);
      setSelected(detail);
      setScamIntel(intel);
    } catch (err) {
      setError(err.message || 'Failed to load forensic dossier.');
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    fetchList();
  }, [riskFilter, statusFilter]);

  useEffect(() => {
    if (incidentId) {
      fetchDetail(incidentId);
    }
  }, [incidentId]);

  const handleAcknowledge = async (note) => {
    if (!selected) return;
    setAcknowledging(true);
    try {
      const updatedLock = await aegisApi.acknowledgeEmergencyLock(selected.id, note);
      setSelected((prev) => (prev ? { ...prev, emergency_lock: updatedLock } : prev));
      pushToast('Emergency Lock Mode warning acknowledged.', 'info');
    } catch (err) {
      setError(err.message || 'Failed to acknowledge lock.');
    } finally {
      setAcknowledging(false);
    }
  };

  const handleNotifyContacts = async (e) => {
    e.preventDefault();
    if (!selected) return;
    const contacts = contactInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (contacts.length === 0) return;

    setNotifying(true);
    try {
      const updated = await aegisApi.notifyTrustedContacts(selected.id, contacts, contactNote);
      setSelected(updated);
      pushToast(`Prototype alert logged for ${contacts.length} contact(s).`, 'success');
    } catch (err) {
      setError(err.message || 'Failed to notify trusted contacts.');
    } finally {
      setNotifying(false);
    }
  };

  const handleCreateChallenge = async () => {
    if (!selected) return;
    try {
      const savedTtl = Number(localStorage.getItem('aegis_challenge_ttl') || 300);
      const ch = await aegisApi.createVerificationChallenge(selected.id, getBrowserSessionId(), savedTtl);
      navigate(`/verify/${ch.challenge_id}`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAttachEvidence = async (e) => {
    e.preventDefault();
    if (!selected || (!extraEvidenceText.trim() && !extraEvidenceFile) || attachingEvidence) return;
    setAttachingEvidence(true);
    setError('');
    try {
      const fd = new FormData();
      if (extraEvidenceText.trim()) fd.append('note_or_url', extraEvidenceText.trim());
      if (extraEvidenceFile) fd.append('file', extraEvidenceFile);
      const updated = await aegisApi.attachIncidentEvidence(selected.id, fd);
      setSelected(updated);
      setExtraEvidenceText('');
      setExtraEvidenceFile(null);
      const intel = await aegisApi.getRelatedScamPatterns(selected.id);
      setScamIntel(intel);
      pushToast('Additional evidence correlated into Evidence Ledger & Scam DNA.', 'success');
    } catch (err) {
      setError(err.message || 'Unable to attach correlated evidence.');
    } finally {
      setAttachingEvidence(false);
    }
  };

  const filteredIncidents = incidents.filter((inc) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      inc.id.toLowerCase().includes(q) ||
      inc.title.toLowerCase().includes(q) ||
      inc.claimed_identity.toLowerCase().includes(q) ||
      inc.requested_action.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Investigation History & Digital Evidence Vault"
        title="Investigation History"
        description="Structured history of analyzed communications, risk classifications, Evidence Ledgers, and PDF/JSON dossiers."
        actions={
          <Link to="/analyze" className="aegis-btn-primary text-xs">
            Analyze New Threat
          </Link>
        }
      />

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Vault History List */}
        <div className="aegis-card lg:col-span-4 flex flex-col overflow-hidden h-fit">
          <div className="p-4 border-b border-[#E2E8F0] space-y-3 bg-[#F8FAFC]">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, identity, action..."
                className="w-full rounded-lg border border-[#E2E8F0] bg-white pl-9 pr-3 py-2 text-xs text-[#0B192C] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={riskFilter}
                onChange={(e) => setRiskFilter(e.target.value)}
                className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0B192C]"
              >
                <option value="">All Risk Levels</option>
                <option value="CRITICAL">CRITICAL</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0B192C]"
              >
                <option value="">All Statuses</option>
                <option value="DENIED_IMPERSONATION">Denied Impersonation</option>
                <option value="PENDING_VERIFICATION">Pending</option>
                <option value="EXPIRED_UNVERIFIED">Expired</option>
                <option value="UNVERIFIED">Unverified</option>
                <option value="VERIFIED_APPROVED">Approved</option>
              </select>
            </div>
          </div>

          <div className="divide-y divide-[#E2E8F0] max-h-[700px] overflow-y-auto">
            {loadingList ? (
              <div className="p-6 text-center text-xs text-slate-500">Loading vault records...</div>
            ) : filteredIncidents.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">No matching incidents found.</div>
            ) : (
              filteredIncidents.map((inc) => (
                <button
                  key={inc.id}
                  type="button"
                  onClick={() => navigate(`/incidents/${inc.id}`)}
                  className={`w-full text-left p-4 transition-colors hover:bg-[#F8FAFC] ${
                    selected?.id === inc.id ? 'bg-blue-50/70 border-l-4 border-l-[#1D4ED8]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-slate-500">{inc.id}</span>
                    <RiskBadge category={inc.risk_category} score={inc.risk_score} />
                  </div>
                  <div className="mt-1.5 font-display text-sm font-bold text-[#0B192C] line-clamp-1">{inc.title}</div>
                  <div className="mt-1 text-xs text-[#1E293B]/75 line-clamp-1">
                    {inc.claimed_identity} • {inc.requested_action}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <VerificationBadge status={inc.verification_status} />
                      {inc.lock_active && (
                        <span className="rounded bg-red-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-red-700">
                          LOCKED
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[10px] text-slate-400">
                      {new Date(inc.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Forensic Report Pane */}
        <div className="lg:col-span-8 space-y-3.5">
          {loadingDetail && !selected ? (
            <div className="aegis-card p-10 text-center text-sm text-slate-500">Loading forensic dossier...</div>
          ) : !selected ? (
            <div className="aegis-card p-10 text-center text-sm text-slate-500">
              Select an incident from the Evidence Vault list to inspect its forensic dossier.
            </div>
          ) : (
            <>
              {selected.stopline && (
                <SafetyInterlockPanel
                  stopline={selected.stopline}
                  incidentId={selected.id}
                  onVerifyIdentity={handleCreateChallenge}
                  onViewEvidence={() => {
                    const el = document.getElementById('evidence-ledger');
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                />
              )}

              {selected.emergency_lock?.lock_active && (
                <EmergencyLockBanner
                  lockStatus={selected.emergency_lock}
                  incidentId={selected.id}
                  onAcknowledge={handleAcknowledge}
                  acknowledging={acknowledging}
                />
              )}

              {/* Dossier Header + PDF/JSON Exports */}
              <div className="aegis-card p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#1D4ED8]">
                        <FileText className="h-3.5 w-3.5" />
                        {selected.id}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0B192C]">
                        <Languages className="h-3 w-3 text-[#1D4ED8]" />
                        {selected.detected_language_name}
                      </span>
                      <SourceBadge isSimulated={selected.is_simulated} />
                    </div>
                    <h2 className="mt-1.5 font-display text-xl font-bold text-[#0B192C]">{selected.title}</h2>
                    <div className="mt-1 font-mono text-[11px] text-slate-500">
                      Logged {new Date(selected.created_at).toLocaleString()} • Channel: {selected.input_type}
                      {selected.media_filename && ` • Media: ${selected.media_filename}`}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={aegisApi.getExportUrl(selected.id, 'pdf')}
                      className="aegis-btn-navy text-xs px-3 py-2"
                      download
                    >
                      <FileDown className="h-3.5 w-3.5 text-blue-300" />
                      Export PDF
                    </a>
                    <a
                      href={aegisApi.getExportUrl(selected.id, 'json')}
                      className="aegis-btn-secondary text-xs px-3 py-2"
                      download
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export JSON
                    </a>
                    <button type="button" onClick={handleCreateChallenge} className="aegis-btn-primary text-xs px-3 py-2">
                      <KeyRound className="h-3.5 w-3.5" />
                      Issue QR Challenge
                    </button>
                  </div>
                </div>

                {(selected.original_transcript || selected.transcript_text) && (
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">
                      Original Captured Transcript ({selected.detected_language_name})
                    </div>
                    <p className="text-sm text-[#0B192C] italic">
                      “{selected.original_transcript || selected.transcript_text}”
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs">
                  <div className="rounded-lg border border-[#E2E8F0] p-2.5">
                    <div className="text-slate-500 font-semibold">Claimed Identity</div>
                    <div className="mt-0.5 font-bold text-[#0B192C]">{selected.claimed_identity}</div>
                  </div>
                  <div className="rounded-lg border border-[#E2E8F0] p-2.5">
                    <div className="text-slate-500 font-semibold">Extracted Request</div>
                    <div className="mt-0.5 font-bold text-[#0B192C]">{selected.requested_action}</div>
                  </div>
                  <div className="rounded-lg border border-[#E2E8F0] p-2.5">
                    <div className="text-slate-500 font-semibold">Risk Assessment</div>
                    <div className="mt-0.5">
                      <RiskBadge category={selected.risk_category} score={selected.risk_score} />
                    </div>
                  </div>
                </div>

                {/* Evidence Retention Transparency */}
                <div className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[11px] text-[#1E293B]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#1D4ED8] shrink-0" />
                  <span>
                    <strong>Evidence Retention:</strong> {selected.evidence_retention_note}
                  </span>
                </div>
              </div>

              {selected.stopline && (
                <div className="space-y-3.5">
                  <ManipulationFingerprintCard fingerprint={selected.stopline.manipulation_fingerprint} />
                  <EvidenceLedgerPanel stopline={selected.stopline} />
                </div>
              )}

              {/* Accordions */}
              <ForensicAccordion
                title="AI Threat Assessment, Media Evidence & Limitations"
                isOpen={openSections.assessment}
                onToggle={() => toggleSection('assessment')}
              >
                <div className="space-y-3 text-xs text-[#1E293B]">
                  <p className="text-sm font-medium text-[#0B192C]">
                    {selected.analysis.english_explanation || selected.analysis.summary}
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <EvidenceBox title="Urgency Tactics" items={selected.analysis.urgency_tactics} />
                    <EvidenceBox title="Emotional Manipulation" items={selected.analysis.emotional_manipulation} />
                    <EvidenceBox title="Secrecy Directives" items={selected.analysis.secrecy_instructions} />
                    <EvidenceBox title="Credential / Payment Requests" items={selected.analysis.credential_or_payment_requests} />
                  </div>
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-1">
                    <div className="font-bold text-[#0B192C]">
                      Media Analysis Status: {selected.analysis.media_authenticity_indicators.status}
                    </div>
                    <p className="text-slate-600">{selected.analysis.media_authenticity_indicators.disclaimer}</p>
                  </div>
                </div>
              </ForensicAccordion>

              <ForensicAccordion
                title="Correlate Follow-Up Media or URL to This Incident"
                isOpen={openSections.correlate}
                onToggle={() => toggleSection('correlate')}
              >
                <form onSubmit={handleAttachEvidence} className="space-y-3 text-xs">
                  <p className="text-slate-600">
                    Add a follow-up screenshot, audio call, video clip, or phishing URL belonging to this same scam
                    attempt to correlate evidence in one unified ledger and update Scam DNA.
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={extraEvidenceText}
                      onChange={(e) => setExtraEvidenceText(e.target.value)}
                      placeholder="Paste follow-up SMS, UPI ID, phone, or URL..."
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
                    disabled={attachingEvidence || (!extraEvidenceText.trim() && !extraEvidenceFile)}
                    className="aegis-btn-primary text-xs px-4 py-2"
                  >
                    <Paperclip className="h-3.5 w-3.5" />
                    {attachingEvidence ? 'Correlating Evidence...' : 'Attach & Correlate Evidence'}
                  </button>
                </form>
              </ForensicAccordion>

              <ForensicAccordion
                title="Request DNA Intelligence Map"
                isOpen={openSections.dna}
                onToggle={() => toggleSection('dna')}
              >
                <RequestDNAVisualization dna={selected.request_dna} />
              </ForensicAccordion>

              <ForensicAccordion
                title="Related Scam Pattern Intelligence (Non-Attribution)"
                isOpen={openSections.scamIntel}
                onToggle={() => toggleSection('scamIntel')}
              >
                <ScamIntelligencePanel intel={scamIntel} />
              </ForensicAccordion>

              <ForensicAccordion
                title={`Identity Verification History (${selected.challenges.length})`}
                isOpen={openSections.verification}
                onToggle={() => toggleSection('verification')}
              >
                {selected.challenges.length === 0 ? (
                  <p className="text-xs text-slate-500">No verification challenges issued yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {selected.challenges.map((ch) => (
                      <div
                        key={ch.challenge_id}
                        className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-[#1D4ED8]">{ch.short_code}</span>
                            <span className="font-bold text-[#0B192C]">{ch.status}</span>
                            {ch.is_paired && <span className="text-emerald-700 font-semibold">(QR Paired)</span>}
                            {ch.decision && <span className="text-slate-600">({ch.decision})</span>}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            Created: {new Date(ch.created_at).toLocaleString()} • Expires:{' '}
                            {new Date(ch.expires_at).toLocaleString()}
                            {ch.responded_at && ` • Responded: ${new Date(ch.responded_at).toLocaleString()}`}
                          </div>
                          {ch.responder_note && <div className="italic text-[#1E293B]">Note: “{ch.responder_note}”</div>}
                        </div>
                        <Link
                          to={`/verify/${ch.challenge_id}`}
                          className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline"
                        >
                          Open QR Challenge
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </ForensicAccordion>

              <ForensicAccordion
                title={`Incident Event Log (${selected.events?.length || 0})`}
                isOpen={openSections.events}
                onToggle={() => toggleSection('events')}
              >
                {!selected.events?.length ? (
                  <p className="text-xs text-slate-500">No events logged.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {selected.events.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2"
                      >
                        <div>
                          <span className="font-mono font-bold text-[#1D4ED8] mr-2">{ev.event_type}</span>
                          <span className="text-[#0B192C]">{ev.summary}</span>
                        </div>
                        <span className="font-mono text-[11px] text-slate-500">
                          {new Date(ev.created_at).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </ForensicAccordion>

              <ForensicAccordion
                title="Notify Trusted Network Contacts (Prototype)"
                isOpen={openSections.contacts}
                onToggle={() => toggleSection('contacts')}
              >
                <div className="space-y-4">
                  <p className="text-xs text-slate-500">
                    Logs an internal prototype alert in the database. Does not send external SMS or block bank transfers.
                  </p>
                  <form onSubmit={handleNotifyContacts} className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                          Contacts (comma-separated)
                        </label>
                        <input
                          type="text"
                          value={contactInput}
                          onChange={(e) => setContactInput(e.target.value)}
                          className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#1E293B] mb-1">Alert Note</label>
                        <input
                          type="text"
                          value={contactNote}
                          onChange={(e) => setContactNote(e.target.value)}
                          className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                    <button type="submit" disabled={notifying} className="aegis-btn-primary text-xs px-4 py-2">
                      <BellRing className="h-3.5 w-3.5" />
                      Send Prototype Contact Alert
                    </button>
                  </form>

                  {selected.notified_contacts?.length > 0 && (
                    <div className="space-y-1.5 pt-2">
                      {selected.notified_contacts.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                        >
                          <div>
                            <CheckCircle2 className="inline h-3.5 w-3.5 text-emerald-600 mr-1.5" />
                            <span className="font-semibold text-[#0B192C]">{item.contact_name}</span>
                            <span className="text-slate-500"> — {item.note}</span>
                          </div>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500">
                            <Clock className="h-3 w-3" />
                            {new Date(item.notified_at).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </ForensicAccordion>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ForensicAccordion({ title, isOpen, onToggle, children }) {
  return (
    <div className="aegis-card overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between px-5 py-4 text-left bg-white hover:bg-[#F8FAFC] transition-colors"
      >
        <span className="font-display text-sm font-bold text-[#0B192C]">{title}</span>
        {isOpen ? <ChevronUp className="h-4 w-4 text-slate-500" /> : <ChevronDown className="h-4 w-4 text-slate-500" />}
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden border-t border-[#E2E8F0]"
          >
            <div className="p-5 bg-white">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function EvidenceBox({ title, items }) {
  return (
    <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
      <div className="font-bold text-[#0B192C] mb-1">{title}</div>
      {items && items.length > 0 ? (
        <ul className="list-disc pl-4 space-y-0.5 text-[#1E293B]">
          {items.map((x, idx) => (
            <li key={idx}>{x}</li>
          ))}
        </ul>
      ) : (
        <span className="text-slate-400">None detected</span>
      )}
    </div>
  );
}
