/**
 * Browser-session management for PROJECT AEGIS.
 * Uses sessionStorage (isolated per browser tab / window) so two tabs or windows
 * naturally represent separate sessions (Requester vs Trusted Identity Device).
 */

const SESSION_KEY = 'aegis_browser_session_id';

function randomId(prefix = 'sess') {
  const bytes = new Uint8Array(8);
  window.crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

export function getBrowserSessionId() {
  let existing = sessionStorage.getItem(SESSION_KEY);
  if (!existing) {
    existing = randomId('sess');
    sessionStorage.setItem(SESSION_KEY, existing);
  }
  return existing;
}

export function rotateBrowserSessionId(prefix = 'trusted') {
  const next = randomId(prefix);
  sessionStorage.setItem(SESSION_KEY, next);
  return next;
}
