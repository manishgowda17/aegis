import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  UserCheck,
  RefreshCw,
  AlertTriangle,
  Plus,
  CheckCircle2,
  Clock,
  ShieldAlert,
  QrCode,
  Trash2,
  Copy,
  Link2,
  ShieldBan,
  LogOut,
  KeyRound,
} from 'lucide-react';
import { aegisApi } from '../services/api';
import { getBrowserSessionId, rotateBrowserSessionId } from '../hooks/useSessionId';
import IdentityNetwork from '../components/IdentityNetwork';
import VerificationChallenge from '../components/VerificationChallenge';
import { SPRING_SNAPPY } from '../components/MotionPrimitives';
import { useToast } from '../components/ToastBanner';

export default function TrustedIdentityPage() {
  const { challengeId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const pairParam = searchParams.get('pair') || '';
  const inviteParam = searchParams.get('invite') || '';
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [sessionId, setSessionId] = useState(() => getBrowserSessionId());
  const [tcAuthToken, setTcAuthToken] = useState(() => sessionStorage.getItem('aegis_tc_auth_token') || '');
  const [tcContactName, setTcContactName] = useState(() => sessionStorage.getItem('aegis_tc_contact_name') || '');
  const [registeringInvite, setRegisteringInvite] = useState(false);

  const [challenges, setChallenges] = useState([]);
  const [selected, setSelected] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [responderLabel, setResponderLabel] = useState(() => sessionStorage.getItem('aegis_tc_contact_name') || 'Trusted Mobile Device');
  const [responderNote, setResponderNote] = useState('');
  const [manualPairCode, setManualPairCode] = useState(pairParam);
  const [loading, setLoading] = useState(true);
  const [pairing, setPairing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [contacts, setContacts] = useState([]);
  const [newContactName, setNewContactName] = useState('');
  const [newContactRole, setNewContactRole] = useState('');
  const [newContactHandle, setNewContactHandle] = useState('');
  const [latestInvite, setLatestInvite] = useState(null);

  const loadContacts = async () => {
    try {
      const rows = await aegisApi.listContacts();
      setContacts(
        rows.map((r) => ({
          id: r.id,
          name: r.name,
          role: r.relationship_role,
          channel: r.channel_label,
          email_or_handle: r.email_or_handle,
          invite_status: r.invite_status || (r.is_verified_prototype ? 'REGISTERED' : 'INVITED'),
          invite_token: r.invite_token,
          invite_url: r.invite_url,
          verified: r.invite_status ? r.invite_status === 'REGISTERED' : r.is_verified_prototype,
        }))
      );
    } catch {
      // ignore
    }
  };

  const attemptPair = async (targetChallengeId, code, activeSessionId) => {
    if (!targetChallengeId || !code) return null;
    setPairing(true);
    try {
      const paired = await aegisApi.pairVerificationChallenge(targetChallengeId, {
        pairing_code: code,
        trusted_session_id: activeSessionId,
        device_label: responderLabel,
      });
      pushToast('Trusted device paired via one-time QR token.', 'success');
      return paired;
    } catch (err) {
      setError(err.message || 'QR pairing failed.');
      return null;
    } finally {
      setPairing(false);
    }
  };

  const loadChallenges = async (activeSessionId = sessionId) => {
    setLoading(true);
    setError('');
    try {
      const list = await aegisApi.listVerificationChallenges(false);
      setChallenges(list);
      if (challengeId) {
        let specific = await aegisApi.getVerificationChallenge(challengeId);
        if (
          pairParam &&
          specific.status === 'PENDING' &&
          !specific.is_paired &&
          specific.requester_session_id !== activeSessionId
        ) {
          const pairedRes = await attemptPair(challengeId, pairParam, activeSessionId);
          if (pairedRes) specific = pairedRes;
        }
        setSelected(specific);
        setSecondsLeft(specific.seconds_remaining);
      } else if (list.length > 0) {
        const firstPending = list.find((c) => c.status === 'PENDING') || list[0];
        setSelected(firstPending);
        setSecondsLeft(firstPending.seconds_remaining);
      } else {
        setSelected(null);
      }
    } catch (err) {
      setError(err.message || 'Unable to load verification queue.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContacts();
    loadChallenges();
  }, [challengeId, pairParam]);

  useEffect(() => {
    if (!selected || selected.status !== 'PENDING') return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [selected?.challenge_id, selected?.status]);

  const handleSwitchDeviceContext = async () => {
    const next = rotateBrowserSessionId('trusted');
    setSessionId(next);
    setError('');
    pushToast('Switched to independent trusted verifier context.', 'info');
    if (challengeId && pairParam && selected && selected.status === 'PENDING' && !selected.is_paired) {
      const paired = await attemptPair(challengeId, pairParam, next);
      if (paired) setSelected(paired);
    }
  };

  const handleManualPair = async (e) => {
    e.preventDefault();
    if (!selected || !manualPairCode.trim()) return;
    setError('');
    const paired = await attemptPair(selected.challenge_id, manualPairCode.trim(), sessionId);
    if (paired) setSelected(paired);
  };

  const handleDecision = async (decision) => {
    if (!selected) return;
    setSubmitting(true);
    setError('');
    try {
      const updated = await aegisApi.respondToVerificationChallenge(
        selected.challenge_id,
        {
          decision,
          responder_session_id: sessionId,
          responder_label: responderLabel,
          responder_note: responderNote,
          pairing_code: manualPairCode || pairParam || undefined,
        },
        tcAuthToken || null
      );
      setSelected(updated);
      setSecondsLeft(0);
      pushToast(
        decision === 'REPORT_SUSPICIOUS'
          ? 'Reported as SUSPICIOUS. Emergency Lock Mode activated!'
          : decision === 'DENY'
          ? 'Request DENIED. Emergency Lock & Impersonation Alert sent.'
          : 'Request APPROVED. Confirmation recorded.',
        decision === 'APPROVE' ? 'success' : 'error'
      );
      const refreshedList = await aegisApi.listVerificationChallenges(false);
      setChallenges(refreshedList);
    } catch (err) {
      setError(err.message || 'Unable to submit verification decision.');
      pushToast(err.message || 'Submission failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddContact = async (e) => {
    e.preventDefault();
    if (!newContactName.trim()) return;
    setError('');
    try {
      const created = await aegisApi.createContact({
        name: newContactName.trim(),
        relationship_role: newContactRole.trim() || 'Trusted Contact',
        channel_label: 'Trust Circle',
        email_or_handle: newContactHandle.trim() || undefined,
        is_verified_prototype: false,
      });
      setNewContactName('');
      setNewContactRole('');
      setNewContactHandle('');
      setLatestInvite(created);
      await loadContacts();
      pushToast(`Trust Circle invite issued for ${created.name}.`, 'success');
    } catch (err) {
      setError(err.message || 'Failed to add contact.');
    }
  };

  const handleAcceptInvite = async (tokenToUse) => {
    const token = (tokenToUse || inviteParam || '').trim();
    if (!token) return;
    setRegisteringInvite(true);
    setError('');
    try {
      const res = await aegisApi.registerTrustContact(token, responderLabel || 'Trusted Verifier Device');
      sessionStorage.setItem('aegis_tc_auth_token', res.auth_token);
      sessionStorage.setItem('aegis_tc_contact_name', res.contact.name);
      setTcAuthToken(res.auth_token);
      setTcContactName(res.contact.name);
      setResponderLabel(`${res.contact.name} (Verified Device)`);
      setLatestInvite(null);
      if (inviteParam) {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('invite');
        setSearchParams(nextParams, { replace: true });
      }
      await loadContacts();
      pushToast(`Authenticated as Trust Circle contact: ${res.contact.name}`, 'success');
    } catch (err) {
      setError(err.message || 'Invite registration failed.');
    } finally {
      setRegisteringInvite(false);
    }
  };

  const handleRevokeContact = async (id, name) => {
    setError('');
    try {
      await aegisApi.revokeContact(id);
      if (latestInvite?.id === id) setLatestInvite(null);
      await loadContacts();
      pushToast(`Revoked Trust Circle access for ${name}.`, 'info');
    } catch (err) {
      setError(err.message || 'Failed to revoke contact.');
    }
  };

  const handleSignOutContact = () => {
    sessionStorage.removeItem('aegis_tc_auth_token');
    sessionStorage.removeItem('aegis_tc_contact_name');
    setTcAuthToken('');
    setTcContactName('');
    setResponderLabel('Trusted Mobile Device');
    pushToast('Cleared Trust Circle device credentials.', 'info');
  };

  const copyInviteLink = async (contact) => {
    const url = `${window.location.origin}${contact.invite_url || `/trusted?invite=${contact.invite_token}`}`;
    try {
      await navigator.clipboard.writeText(url);
      pushToast(`Copied invite link for ${contact.name}.`, 'success');
    } catch {
      pushToast(`Invite link: ${url}`, 'info');
    }
  };

  const handleDeleteContact = async (id) => {
    try {
      await aegisApi.deleteContact(id);
      if (latestInvite?.id === id) setLatestInvite(null);
      await loadContacts();
    } catch {
      // ignore
    }
  };

  const isSameAsRequester = selected?.requester_session_id && selected.requester_session_id === sessionId;

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="rounded-xl border border-[#E2E8F0] bg-[#0B192C] p-5 text-white flex flex-wrap items-center justify-between gap-4 shadow-aegis">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1D4ED8] text-white shrink-0">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-blue-300">
              TRUSTED PERSON VERIFICATION &amp; NETWORK
            </div>
            <h1 className="font-display text-xl font-bold text-white">
              QR Pairing &amp; Identity Authorization Console
            </h1>
            <p className="text-xs text-slate-300 mt-0.5 max-w-2xl">
              Review pending identity challenges from your trusted circle and confirm or deny exact requests.
            </p>
          </div>
        </div>
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          transition={SPRING_SNAPPY}
          type="button"
          onClick={() => loadChallenges()}
          className="aegis-btn-secondary text-xs px-3 py-1.5"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </motion.button>
      </div>

      {inviteParam && (
        <div className="rounded-xl border border-[#2563EB]/40 bg-blue-50 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#0F172A]">
          <div className="flex items-start gap-2.5">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
            <div>
              <strong>AEGIS Trust Circle Invitation Detected:</strong> Authenticate this browser or device as the invited
              trusted verifier so you can approve, deny, or flag requests.
              <div className="mt-0.5 font-mono text-[11px] text-slate-600">Invite code: {inviteParam}</div>
            </div>
          </div>
          <button
            type="button"
            disabled={registeringInvite}
            onClick={() => handleAcceptInvite(inviteParam)}
            className="aegis-btn-primary text-xs px-4 py-2"
          >
            {registeringInvite ? 'Authenticating...' : 'Accept Invite & Authenticate Device'}
          </button>
        </div>
      )}

      {tcAuthToken && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-950">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>
              Authenticated as Trust Circle Contact: <strong>{tcContactName || 'Verified Verifier'}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={handleSignOutContact}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            <LogOut className="h-3 w-3" />
            Switch Verifier
          </button>
        </div>
      )}

      {isSameAsRequester && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <strong>Separate Device Required:</strong> For security, a challenge cannot be approved from the same
              window that created it. Open the QR link on another phone or switch to a trusted verifier view below.
            </div>
          </div>
          <button type="button" onClick={handleSwitchDeviceContext} className="aegis-btn-primary text-xs px-3 py-1.5">
            Switch to Trusted Verifier View
          </button>
        </div>
      )}

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>}

      {/* Top Grid: Network Topology + Trusted Network Directory */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <IdentityNetwork contacts={contacts} challenges={challenges} />
        </div>

        <div className="aegis-card p-5 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B192C]">Trust Circle Directory</h2>
              <p className="text-xs text-slate-500">Invite, authenticate, and revoke independent human verifiers</p>
            </div>
            <span className="font-mono text-xs font-bold text-[#1D4ED8] tabular-nums">{contacts.length} CONTACTS</span>
          </div>

          {latestInvite?.invite_token && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/80 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <div className="font-semibold text-[#0F172A]">
                  One-time Invite Ready for {latestInvite.name}
                </div>
                <div className="font-mono text-[11px] text-[#1E3A8A] truncate max-w-xs">
                  {latestInvite.invite_url || `/trusted?invite=${latestInvite.invite_token}`}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => copyInviteLink(latestInvite)}
                  className="aegis-btn-secondary text-[11px] px-2.5 py-1"
                >
                  <Copy className="h-3 w-3" />
                  Copy Link
                </button>
                <button
                  type="button"
                  onClick={() => handleAcceptInvite(latestInvite.invite_token)}
                  className="aegis-btn-primary text-[11px] px-2.5 py-1"
                >
                  Register Here
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {contacts.map((c) => (
              <motion.div
                key={c.id}
                whileHover={{ x: 2 }}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-[#0B192C] truncate">{c.name}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {c.role}
                    {c.email_or_handle ? ` • ${c.email_or_handle}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {c.invite_status === 'REGISTERED' ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" />
                      Authenticated
                    </span>
                  ) : c.invite_status === 'REVOKED' ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-700">
                      <ShieldBan className="h-3 w-3" />
                      Revoked
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                      <Clock className="h-3 w-3" />
                      Invited
                    </span>
                  )}

                  {c.invite_status === 'INVITED' && c.invite_token && (
                    <>
                      <button
                        type="button"
                        onClick={() => copyInviteLink(c)}
                        className="rounded p-1 text-slate-500 hover:bg-blue-50 hover:text-[#2563EB]"
                        title="Copy Invite Link"
                        aria-label={`Copy invite link for ${c.name}`}
                      >
                        <Link2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAcceptInvite(c.invite_token)}
                        className="rounded px-2 py-0.5 text-[10px] font-semibold bg-blue-100 text-[#1E3A8A] hover:bg-blue-200"
                        title="Accept Invite on this device"
                      >
                        Verify
                      </button>
                    </>
                  )}

                  {c.invite_status !== 'REVOKED' && (
                    <button
                      type="button"
                      onClick={() => handleRevokeContact(c.id, c.name)}
                      className="rounded p-1 text-slate-400 hover:bg-amber-50 hover:text-amber-700"
                      title="Revoke Trust Access"
                      aria-label={`Revoke ${c.name}`}
                    >
                      <ShieldBan className="h-3.5 w-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDeleteContact(c.id)}
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    title="Delete Contact"
                    aria-label={`Remove ${c.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>

          <form onSubmit={handleAddContact} className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-12 border-t border-[#E2E8F0] pt-3">
            <input
              type="text"
              value={newContactName}
              onChange={(e) => setNewContactName(e.target.value)}
              placeholder="Contact name"
              className="lg:col-span-4 rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={newContactRole}
              onChange={(e) => setNewContactRole(e.target.value)}
              placeholder="Role (e.g. Father)"
              className="lg:col-span-3 rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={newContactHandle}
              onChange={(e) => setNewContactHandle(e.target.value)}
              placeholder="Phone / Email"
              className="lg:col-span-3 rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs"
            />
            <button type="submit" className="lg:col-span-2 aegis-btn-secondary text-xs px-3 py-2">
              <Plus className="h-3.5 w-3.5" />
              Invite
            </button>
          </form>
        </div>
      </div>

      {/* Bottom Split: Queue + Authorization Console */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="aegis-card lg:col-span-4 overflow-hidden h-fit">
          <div className="border-b border-[#E2E8F0] bg-[#0B192C] px-4 py-3 text-white flex items-center justify-between">
            <span className="font-display text-xs font-bold uppercase tracking-wider">Challenge Queue</span>
            <span className="font-mono text-[11px] text-amber-300">
              {challenges.filter((c) => c.status === 'PENDING').length} pending
            </span>
          </div>
          <div className="divide-y divide-[#E2E8F0] max-h-[480px] overflow-y-auto">
            {loading && challenges.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">Loading queue...</div>
            ) : challenges.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">No verification challenges found.</div>
            ) : (
              challenges.map((ch) => {
                const isSelected = selected?.challenge_id === ch.challenge_id;
                return (
                  <button
                    key={ch.challenge_id}
                    type="button"
                    onClick={() => {
                      setSelected(ch);
                      setSecondsLeft(ch.seconds_remaining);
                      setError('');
                      navigate(`/trusted/${ch.challenge_id}`, { replace: true });
                    }}
                    className={`w-full text-left p-4 transition-colors hover:bg-[#F8FAFC] ${
                      isSelected ? 'bg-blue-50/70 border-l-4 border-l-[#1D4ED8]' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#1D4ED8]">{ch.short_code}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          ch.status === 'PENDING'
                            ? 'bg-amber-100 text-amber-800'
                            : ch.status === 'DENIED'
                            ? 'bg-red-100 text-red-700'
                            : ch.status === 'SUSPICIOUS'
                            ? 'bg-red-200 text-red-900'
                            : ch.status === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {ch.status}
                      </span>
                    </div>
                    <div className="mt-1 font-display text-sm font-bold text-[#0B192C]">{ch.claimed_identity}</div>
                    <div className="mt-0.5 text-xs text-slate-500 truncate">{ch.requested_action}</div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-8 space-y-4">
          {selected && selected.status === 'PENDING' && (
            <div className="aegis-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <QrCode className="h-4 w-4 text-[#1D4ED8]" />
                {selected.is_paired ? (
                  <span className="font-semibold text-emerald-700">
                    Paired to {selected.paired_device_label}
                  </span>
                ) : (
                  <span className="text-[#1E293B]">
                    Optional QR Pairing Code: enter token to bind this device.
                  </span>
                )}
              </div>
              {!selected.is_paired && (
                <form onSubmit={handleManualPair} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={manualPairCode}
                    onChange={(e) => setManualPairCode(e.target.value)}
                    placeholder="pair_..."
                    className="rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 font-mono text-xs w-40"
                  />
                  <button type="submit" disabled={pairing} className="aegis-btn-secondary text-xs px-3 py-1.5">
                    {pairing ? 'Pairing...' : 'Pair Device'}
                  </button>
                </form>
              )}
            </div>
          )}

          {!selected ? (
            <div className="aegis-card p-10 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
              <ShieldAlert className="h-6 w-6 text-slate-400" />
              Select a verification challenge from the queue or scan a QR code.
            </div>
          ) : (
            <VerificationChallenge
              challenge={selected}
              secondsLeft={secondsLeft}
              mode="trusted"
              submitting={submitting}
              onApprove={() => handleDecision('APPROVE')}
              onDeny={() => handleDecision('DENY')}
              onReportSuspicious={() => handleDecision('REPORT_SUSPICIOUS')}
              responderLabel={responderLabel}
              setResponderLabel={setResponderLabel}
              responderNote={responderNote}
              setResponderNote={setResponderNote}
            />
          )}
        </div>
      </div>
    </div>
  );
}
