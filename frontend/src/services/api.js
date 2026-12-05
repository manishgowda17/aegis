const PRODUCTION_API_URL = 'https://aegis-backend-production-065a0dff.up.railway.app/api';

function resolveApiBase() {
  const envUrl = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (envUrl) {
    if (envUrl === '/api') return '/api';
    return envUrl.endsWith('/api') ? envUrl : `${envUrl}/api`;
  }
  return import.meta.env.PROD ? PRODUCTION_API_URL : '/api';
}

const API_BASE = resolveApiBase();

async function parseResponse(response) {
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { detail: text || 'Unexpected server response' };
  }

  if (!response.ok) {
    const detail = data?.detail;
    const message =
      typeof detail === 'string'
        ? detail
        : detail?.message || data?.message || `Request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    error.code = typeof detail === 'object' ? detail?.code : null;
    error.payload = data;
    throw error;
  }
  return data;
}

export const aegisApi = {
  async getHealth() {
    const res = await fetch(`${API_BASE}/health`);
    return parseResponse(res);
  },

  async analyzeCommunication(formData, timeoutMs = 25000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${API_BASE}/analyze`, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });
      return await parseResponse(res);
    } catch (err) {
      if (err.name === 'AbortError') {
        throw new Error('Analysis request timed out. Please retry or check network connection.');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  },

  async createIncident(payload) {
    const res = await fetch(`${API_BASE}/incidents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseResponse(res);
  },

  async listIncidents(params = {}) {
    const query = new URLSearchParams();
    if (params.risk_category) query.set('risk_category', params.risk_category);
    if (params.verification_status) query.set('verification_status', params.verification_status);
    const qs = query.toString() ? `?${query.toString()}` : '';
    const res = await fetch(`${API_BASE}/incidents${qs}`);
    return parseResponse(res);
  },

  async getIncident(incidentId) {
    const res = await fetch(`${API_BASE}/incidents/${encodeURIComponent(incidentId)}`);
    return parseResponse(res);
  },

  async getIncidentProtection(incidentId) {
    const res = await fetch(`${API_BASE}/incidents/${encodeURIComponent(incidentId)}/protection`);
    return parseResponse(res);
  },

  async acknowledgeEmergencyLock(incidentId, note = '') {
    const res = await fetch(`${API_BASE}/incidents/${encodeURIComponent(incidentId)}/acknowledge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note }),
    });
    return parseResponse(res);
  },

  async getRelatedScamPatterns(incidentId) {
    const res = await fetch(`${API_BASE}/incidents/${encodeURIComponent(incidentId)}/related`);
    return parseResponse(res);
  },

  getExportUrl(incidentId, format = 'pdf') {
    return `${API_BASE}/incidents/${encodeURIComponent(incidentId)}/export?format=${encodeURIComponent(format)}`;
  },

  async notifyTrustedContacts(incidentId, contacts, note) {
    const res = await fetch(`${API_BASE}/incidents/${encodeURIComponent(incidentId)}/notify-contacts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contacts, note }),
    });
    return parseResponse(res);
  },

  async createVerificationChallenge(
    incidentId,
    requesterSessionId,
    ttlSeconds = null,
    trustedContactId = null,
    requestingUserLabel = 'AEGIS User'
  ) {
    const body = {
      incident_id: incidentId,
      requester_session_id: requesterSessionId,
      frontend_origin: window.location.origin,
      requesting_user_label: requestingUserLabel,
    };
    if (ttlSeconds) body.ttl_seconds = ttlSeconds;
    if (trustedContactId) body.trusted_contact_id = trustedContactId;
    const res = await fetch(`${API_BASE}/verification/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return parseResponse(res);
  },

  async listVerificationChallenges(onlyPending = false) {
    const res = await fetch(`${API_BASE}/verification/pending?only_pending=${onlyPending}`);
    return parseResponse(res);
  },

  async getVerificationChallenge(challengeId) {
    const res = await fetch(`${API_BASE}/verification/${encodeURIComponent(challengeId)}`);
    return parseResponse(res);
  },

  async getVerificationStatus(challengeId) {
    const res = await fetch(`${API_BASE}/verification/${encodeURIComponent(challengeId)}/status`);
    return parseResponse(res);
  },

  async pairVerificationChallenge(challengeId, payload) {
    const res = await fetch(`${API_BASE}/verification/${encodeURIComponent(challengeId)}/pair`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseResponse(res);
  },

  async respondToVerificationChallenge(challengeId, payload, contactAuthToken = null) {
    const headers = { 'Content-Type': 'application/json' };
    if (contactAuthToken) {
      headers['X-Trust-Contact-Token'] = contactAuthToken;
    }
    const res = await fetch(`${API_BASE}/verification/${encodeURIComponent(challengeId)}/respond`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    return parseResponse(res);
  },

  async getDashboardStats() {
    const res = await fetch(`${API_BASE}/dashboard/stats`);
    return parseResponse(res);
  },

  // --- AEGIS Trust Circle ---
  async listContacts() {
    const res = await fetch(`${API_BASE}/trust-circle/contacts`);
    return parseResponse(res);
  },

  async createContact(payload) {
    const res = await fetch(`${API_BASE}/trust-circle/contacts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, frontend_origin: window.location.origin }),
    });
    return parseResponse(res);
  },

  async registerTrustContact(inviteToken, deviceLabel = 'Trusted Contact Browser') {
    const res = await fetch(`${API_BASE}/trust-circle/contacts/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invite_token: inviteToken, device_label: deviceLabel }),
    });
    return parseResponse(res);
  },

  async revokeContact(contactId) {
    const res = await fetch(`${API_BASE}/trust-circle/contacts/${encodeURIComponent(contactId)}/revoke`, {
      method: 'POST',
    });
    return parseResponse(res);
  },

  async deleteContact(contactId) {
    const res = await fetch(`${API_BASE}/contacts/${encodeURIComponent(contactId)}`, {
      method: 'DELETE',
    });
    if (!res.ok) return parseResponse(res);
    return true;
  },

  // --- AEGIS Scam DNA ---
  async getScamDnaGraph(params = {}) {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.indicator_type) query.set('indicator_type', params.indicator_type);
    if (params.confidence_filter) query.set('confidence_filter', params.confidence_filter);
    const qs = query.toString() ? `?${query.toString()}` : '';
    const res = await fetch(`${API_BASE}/scam-dna/graph${qs}`);
    return parseResponse(res);
  },

  async getScamDnaCampaigns() {
    const res = await fetch(`${API_BASE}/scam-dna/campaigns`);
    return parseResponse(res);
  },

  // --- AEGIS Multi-Media Evidence Correlation & Red-Team Arena ---
  async attachIncidentEvidence(incidentId, formData) {
    const res = await fetch(`${API_BASE}/incidents/${encodeURIComponent(incidentId)}/attach-evidence`, {
      method: 'POST',
      body: formData,
    });
    return parseResponse(res);
  },

  async runRedTeamEvaluation() {
    const res = await fetch(`${API_BASE}/red-team/run`, {
      method: 'POST',
    });
    return parseResponse(res);
  },
};
