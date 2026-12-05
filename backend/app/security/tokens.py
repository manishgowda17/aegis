"""Cryptographic token generation, hashing, and session verification helpers."""

import hashlib
import secrets
import uuid


def generate_incident_id() -> str:
    """Return a unique incident identifier."""
    return f"INC-{uuid.uuid4().hex[:10].upper()}"


def generate_challenge_id() -> str:
    """Return a cryptographically random URL-safe verification challenge ID."""
    return f"chg_{secrets.token_urlsafe(24)}"


def generate_pairing_code() -> str:
    """Return a cryptographically random one-time pairing token for QR handoff."""
    return f"pair_{secrets.token_urlsafe(12)}"


def generate_invite_token() -> str:
    """Return a cryptographically random one-time Trust Circle invite token."""
    return f"inv_{secrets.token_urlsafe(16)}"


def generate_contact_auth_token() -> str:
    """Return a cryptographically random authenticated token for a registered trusted contact."""
    return f"tc_{secrets.token_urlsafe(24)}"


def hash_token(token: str) -> str:
    """Return SHA-256 hex digest of a secret credential for safe database storage."""
    return hashlib.sha256(token.strip().encode("utf-8")).hexdigest()


def generate_event_id() -> str:
    """Return a unique event/record UUID string."""
    return uuid.uuid4().hex


def generate_short_code() -> str:
    """Return a human-readable short reference code for the challenge."""
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    part1 = "".join(secrets.choice(alphabet) for _ in range(3))
    part2 = "".join(secrets.choice(alphabet) for _ in range(3))
    return f"{part1}-{part2}"


def generate_dna_id(claimed_sender: str, requested_action: str, amount: str | None) -> str:
    """Generate a non-biometric request fingerprint identifier from request attributes."""
    raw = f"{claimed_sender.strip().lower()}|{requested_action.strip().lower()}|{(amount or '').strip().lower()}|{secrets.token_hex(4)}"
    digest = hashlib.sha256(raw.encode("utf-8")).hexdigest()[:8].upper()
    return f"DNA-{digest}"
