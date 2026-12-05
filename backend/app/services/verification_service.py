"""Module D & Trust Circle: Request-bound QR & Authenticated Human Identity Verification."""

from datetime import datetime, timedelta, timezone
import json
import secrets
from fastapi import HTTPException, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.db_models import (
    Incident,
    IncidentEvent,
    RequestDNARecord,
    TrustedContact,
    VerificationChallenge,
    VerificationDecision,
)
from app.schemas.verification import (
    VerificationChallengeResponse,
    VerificationCreateRequest,
    VerificationPairRequest,
    VerificationRespondRequest,
    VerificationStatusResponse,
)
from app.security.tokens import (
    generate_challenge_id,
    generate_event_id,
    generate_pairing_code,
    generate_short_code,
)
from app.services.trust_circle_service import verify_contact_authorization


def ensure_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _sync_dna_verification_status(db: Session, incident: Incident, new_status: str) -> None:
    try:
        dna = json.loads(incident.request_dna_json)
        dna["verification_status"] = new_status
        incident.request_dna_json = json.dumps(dna)
    except Exception:
        pass
    dna_row = db.get(RequestDNARecord, incident.dna_id)
    if dna_row:
        dna_row.verification_status = new_status
        dna_row.dna_json = incident.request_dna_json


def _record_event(
    db: Session,
    incident_id: str,
    event_type: str,
    actor: str,
    summary: str,
    metadata: dict | None = None,
) -> None:
    db.add(
        IncidentEvent(
            id=generate_event_id(),
            incident_id=incident_id,
            event_type=event_type,
            actor=actor[:120],
            summary=summary[:400],
            metadata_json=json.dumps(metadata or {}),
        )
    )


def _expire_if_needed(db: Session, challenge: VerificationChallenge, now: datetime) -> bool:
    expires_at = ensure_utc(challenge.expires_at)
    if challenge.status == "PENDING" and expires_at is not None and now >= expires_at:
        challenge.status = "EXPIRED"
        incident = db.get(Incident, challenge.incident_id)
        if incident and incident.verification_status == "PENDING_VERIFICATION":
            incident.verification_status = "EXPIRED_UNVERIFIED"
            _sync_dna_verification_status(db, incident, "EXPIRED_UNVERIFIED")
            _record_event(
                db,
                incident.id,
                "CHALLENGE_EXPIRED",
                "system",
                f"Challenge {challenge.short_code} expired without response; Emergency Lock active.",
                {"challenge_id": challenge.challenge_id},
            )
        db.commit()
        db.refresh(challenge)
        return True
    return challenge.status == "EXPIRED"


def _build_qr_url(challenge: VerificationChallenge, frontend_origin: str | None = None) -> str:
    settings = get_settings()
    base = (frontend_origin or settings.frontend_base_url or "").strip().rstrip("/")
    path = f"/trusted/{challenge.challenge_id}"
    if challenge.pairing_code:
        path = f"{path}?pair={challenge.pairing_code}"
    return f"{base}{path}" if base else path


def _to_response(
    db: Session,
    challenge: VerificationChallenge,
    now: datetime | None = None,
    frontend_origin: str | None = None,
) -> VerificationChallengeResponse:
    current = now or datetime.now(timezone.utc)
    expires_at = ensure_utc(challenge.expires_at) or current
    created_at = ensure_utc(challenge.created_at) or current
    responded_at = ensure_utc(challenge.responded_at)
    paired_at = ensure_utc(challenge.paired_at)

    seconds_remaining = max(0, int((expires_at - current).total_seconds())) if challenge.status == "PENDING" else 0
    contact_name = None
    if challenge.trusted_contact_id:
        contact = db.get(TrustedContact, challenge.trusted_contact_id)
        if contact:
            contact_name = f"{contact.name} ({contact.relationship_role})"

    return VerificationChallengeResponse(
        challenge_id=challenge.challenge_id,
        short_code=challenge.short_code,
        incident_id=challenge.incident_id,
        trusted_contact_id=challenge.trusted_contact_id,
        trusted_contact_name=contact_name,
        requesting_user_label=challenge.requesting_user_label,
        claimed_identity=challenge.claimed_identity,
        requested_action=challenge.requested_action,
        financial_amount=challenge.financial_amount,
        challenge_prompt=challenge.challenge_prompt,
        request_snapshot=json.loads(challenge.request_snapshot_json),
        status=challenge.status,  # type: ignore[arg-type]
        is_used=challenge.is_used,
        decision=challenge.decision,  # type: ignore[arg-type]
        pairing_code=challenge.pairing_code,
        is_paired=challenge.is_paired,
        paired_session_id=challenge.paired_session_id,
        paired_device_label=challenge.paired_device_label,
        paired_at=paired_at,
        qr_verification_url=_build_qr_url(challenge, frontend_origin=frontend_origin),
        requester_session_id=challenge.requester_session_id,
        responder_session_id=challenge.responder_session_id,
        responder_label=challenge.responder_label,
        responder_note=challenge.responder_note,
        created_at=created_at,
        expires_at=expires_at,
        responded_at=responded_at,
        seconds_remaining=seconds_remaining,
    )


def create_challenge(db: Session, payload: VerificationCreateRequest) -> VerificationChallengeResponse:
    settings = get_settings()
    incident = db.get(Incident, payload.incident_id)
    if not incident:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Incident '{payload.incident_id}' not found.",
        )

    contact_obj = None
    if payload.trusted_contact_id:
        contact_obj = db.get(TrustedContact, payload.trusted_contact_id)
        if not contact_obj:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Selected trusted contact not found.")
        if contact_obj.invite_status == "REVOKED":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cannot assign verification to a revoked trusted contact.",
            )

    now = datetime.now(timezone.utc)
    ttl = payload.ttl_seconds or settings.challenge_ttl_seconds
    expires_at = now + timedelta(seconds=ttl)

    for existing in incident.challenges:
        if existing.status == "PENDING":
            existing.status = "EXPIRED"

    amount = incident.financial_amount
    if amount:
        if amount.lower() in incident.requested_action.lower():
            prompt = (
                f"Your identity ({incident.claimed_identity}) is being used to request: "
                f"{incident.requested_action}. Did you personally authorize this request?"
            )
        else:
            prompt = (
                f"Your identity ({incident.claimed_identity}) is being used to request a {amount} "
                f"({incident.requested_action}). Did you personally authorize this request?"
            )
    else:
        prompt = (
            f"Your identity ({incident.claimed_identity}) is being used to request: "
            f"{incident.requested_action}. Did you personally authorize this request?"
        )

    analysis = json.loads(incident.analysis_json)
    request_dna = json.loads(incident.request_dna_json)
    snapshot = {
        "incident_id": incident.id,
        "dna_id": incident.dna_id,
        "claimed_identity": incident.claimed_identity,
        "requested_action": incident.requested_action,
        "financial_amount": incident.financial_amount,
        "risk_score": incident.risk_score,
        "risk_category": incident.risk_category,
        "detected_language_name": incident.detected_language_name,
        "urgency_level": analysis.get("urgency_level"),
        "emotional_pressure_level": analysis.get("emotional_pressure_level"),
        "secrecy_required": analysis.get("secrecy_required"),
        "risk_indicators": request_dna.get("risk_indicators", []),
        "summary": analysis.get("summary"),
        "assigned_contact": contact_obj.name if contact_obj else None,
    }

    requester_sid = payload.requester_session_id or incident.requester_session_id
    challenge = VerificationChallenge(
        challenge_id=generate_challenge_id(),
        short_code=generate_short_code(),
        incident_id=incident.id,
        trusted_contact_id=payload.trusted_contact_id,
        requesting_user_label=payload.requesting_user_label.strip() or "AEGIS User",
        claimed_identity=incident.claimed_identity,
        requested_action=incident.requested_action,
        financial_amount=incident.financial_amount,
        challenge_prompt=prompt,
        request_snapshot_json=json.dumps(snapshot),
        pairing_code=generate_pairing_code(),
        is_paired=False,
        requester_session_id=requester_sid,
        status="PENDING",
        is_used=False,
        created_at=now,
        expires_at=expires_at,
    )
    db.add(challenge)

    incident.verification_status = "PENDING_VERIFICATION"
    _sync_dna_verification_status(db, incident, "PENDING_VERIFICATION")
    _record_event(
        db,
        incident.id,
        "CHALLENGE_ISSUED",
        requester_sid or "requester",
        f"Trust Circle verification challenge {challenge.short_code} created (TTL {ttl}s)"
        + (f" for {contact_obj.name}." if contact_obj else "."),
        {"challenge_id": challenge.challenge_id, "short_code": challenge.short_code},
    )
    db.commit()
    db.refresh(challenge)
    return _to_response(db, challenge, now, frontend_origin=payload.frontend_origin)


def get_challenge(db: Session, challenge_id: str, frontend_origin: str | None = None) -> VerificationChallengeResponse:
    challenge = db.get(VerificationChallenge, challenge_id)
    if not challenge:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Verification challenge '{challenge_id}' not found.",
        )
    now = datetime.now(timezone.utc)
    _expire_if_needed(db, challenge, now)
    return _to_response(db, challenge, now, frontend_origin=frontend_origin)


def get_challenge_status(db: Session, challenge_id: str) -> VerificationStatusResponse:
    challenge = db.get(VerificationChallenge, challenge_id)
    if not challenge:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Verification challenge '{challenge_id}' not found.",
        )
    now = datetime.now(timezone.utc)
    _expire_if_needed(db, challenge, now)
    expires_at = ensure_utc(challenge.expires_at) or now
    seconds_remaining = max(0, int((expires_at - now).total_seconds())) if challenge.status == "PENDING" else 0
    return VerificationStatusResponse(
        challenge_id=challenge.challenge_id,
        short_code=challenge.short_code,
        incident_id=challenge.incident_id,
        status=challenge.status,  # type: ignore[arg-type]
        is_used=challenge.is_used,
        is_paired=challenge.is_paired,
        paired_device_label=challenge.paired_device_label,
        decision=challenge.decision,  # type: ignore[arg-type]
        responded_at=ensure_utc(challenge.responded_at),
        seconds_remaining=seconds_remaining,
    )


def list_challenges(db: Session, only_pending: bool = False) -> list[VerificationChallengeResponse]:
    now = datetime.now(timezone.utc)
    challenges = db.query(VerificationChallenge).order_by(desc(VerificationChallenge.created_at)).limit(50).all()
    results: list[VerificationChallengeResponse] = []
    for ch in challenges:
        _expire_if_needed(db, ch, now)
        if only_pending and ch.status != "PENDING":
            continue
        results.append(_to_response(db, ch, now))
    return results


def pair_challenge(
    db: Session,
    challenge_id: str,
    payload: VerificationPairRequest,
) -> VerificationChallengeResponse:
    challenge = db.get(VerificationChallenge, challenge_id)
    if not challenge:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Verification challenge '{challenge_id}' not found.",
        )

    now = datetime.now(timezone.utc)
    if challenge.is_used or challenge.status in {"APPROVED", "DENIED", "SUSPICIOUS"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "CHALLENGE_ALREADY_USED", "message": "Cannot pair a challenge that is already finalized."},
        )

    if _expire_if_needed(db, challenge, now):
        raise HTTPException(
            status_code=status.HTTP_410_GONE,
            detail={"code": "CHALLENGE_EXPIRED", "message": "Cannot pair an expired verification challenge."},
        )

    if (
        challenge.requester_session_id
        and payload.trusted_session_id.strip() == challenge.requester_session_id.strip()
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "INDEPENDENT_SESSION_REQUIRED",
                "message": "Requester browser session cannot pair as its own trusted verification device.",
            },
        )

    expected_code = (challenge.pairing_code or "").strip()
    if not expected_code or not secrets.compare_digest(expected_code, payload.pairing_code.strip()):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "INVALID_PAIRING_CODE",
                "message": "Invalid QR pairing token. Only an authorized QR scan or valid pairing code can bind this device.",
            },
        )

    if challenge.is_paired and challenge.paired_session_id != payload.trusted_session_id.strip():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "CHALLENGE_ALREADY_PAIRED",
                "message": "This one-time QR pairing link has already been bound to another trusted device session.",
            },
        )

    if not challenge.is_paired:
        challenge.is_paired = True
        challenge.paired_session_id = payload.trusted_session_id.strip()
        challenge.paired_device_label = payload.device_label.strip() or "Trusted Mobile Device"
        challenge.paired_at = now
        _record_event(
            db,
            challenge.incident_id,
            "DEVICE_PAIRED",
            challenge.paired_session_id,
            f"Second device '{challenge.paired_device_label}' paired via one-time QR token.",
            {"challenge_id": challenge.challenge_id},
        )
        db.commit()
        db.refresh(challenge)

    return _to_response(db, challenge, now)


def respond_to_challenge(
    db: Session,
    challenge_id: str,
    payload: VerificationRespondRequest,
    header_contact_token: str | None = None,
) -> VerificationChallengeResponse:
    challenge = db.get(VerificationChallenge, challenge_id)
    if not challenge:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Verification challenge '{challenge_id}' not found.",
        )

    now = datetime.now(timezone.utc)

    # 1. Replay prevention
    if challenge.is_used or challenge.status in {"APPROVED", "DENIED", "SUSPICIOUS"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "CHALLENGE_ALREADY_USED",
                "message": (
                    f"This verification challenge has already been used "
                    f"(decision: {challenge.decision} at {ensure_utc(challenge.responded_at)}). "
                    "Single-use challenges cannot be replayed."
                ),
            },
        )

    # 2. Expiry prevention
    if _expire_if_needed(db, challenge, now):
        raise HTTPException(
            status_code=status.HTTP_410_GONE,
            detail={
                "code": "CHALLENGE_EXPIRED",
                "message": (
                    "This verification challenge has expired. Expired challenges cannot be accepted; "
                    "the request remains unverified."
                ),
            },
        )

    responder_sid = payload.responder_session_id.strip()

    # 3. Same-user / same-session self-approval prevention
    if challenge.requester_session_id and responder_sid == challenge.requester_session_id.strip():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "INDEPENDENT_SESSION_REQUIRED",
                "message": (
                    "The requesting user cannot approve or respond to their own verification request. "
                    "A separate authenticated trusted contact session is required."
                ),
            },
        )

    # 4. Trust Circle Contact Authorization check
    supplied_token = header_contact_token or payload.contact_auth_token
    verify_contact_authorization(db, challenge.trusted_contact_id, supplied_token)

    # 5. QR Paired Session binding check
    if challenge.is_paired and challenge.paired_session_id and responder_sid != challenge.paired_session_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "UNAUTHORIZED_RESPONDER_SESSION",
                "message": "This challenge is paired to another trusted device session.",
            },
        )

    if payload.pairing_code and challenge.pairing_code:
        if not secrets.compare_digest(challenge.pairing_code, payload.pairing_code.strip()):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={"code": "INVALID_PAIRING_CODE", "message": "Invalid pairing code supplied."},
            )

    # 6. Record decision atomically
    status_map = {
        "APPROVE": "APPROVED",
        "DENY": "DENIED",
        "REPORT_SUSPICIOUS": "SUSPICIOUS",
    }
    incident_status_map = {
        "APPROVE": "VERIFIED_APPROVED",
        "DENY": "DENIED_IMPERSONATION",
        "REPORT_SUSPICIOUS": "REPORTED_SUSPICIOUS",
    }

    challenge.is_used = True
    challenge.decision = payload.decision
    challenge.status = status_map[payload.decision]
    challenge.responder_session_id = responder_sid
    challenge.responder_label = payload.responder_label.strip() or "Trusted Identity Session"
    challenge.responder_note = (payload.responder_note or "").strip() or None
    challenge.responded_at = now

    db.add(
        VerificationDecision(
            id=generate_event_id(),
            challenge_id=challenge.challenge_id,
            incident_id=challenge.incident_id,
            decision=payload.decision,
            outcome_status=challenge.status,
            responder_session_id=responder_sid,
            responder_label=challenge.responder_label,
            responder_note=challenge.responder_note,
            decided_at=now,
        )
    )

    incident = db.get(Incident, challenge.incident_id)
    if incident:
        new_ver_status = incident_status_map[payload.decision]
        incident.verification_status = new_ver_status
        _sync_dna_verification_status(db, incident, new_ver_status)
        _record_event(
            db,
            incident.id,
            "DECISION_RECORDED",
            challenge.responder_label,
            f"Challenge {challenge.short_code} {challenge.status} ({payload.decision}).",
            {"challenge_id": challenge.challenge_id, "decision": payload.decision},
        )
        if payload.decision in {"DENY", "REPORT_SUSPICIOUS"}:
            _record_event(
                db,
                incident.id,
                "EMERGENCY_LOCK_ACTIVATED",
                "aegis-shield",
                f"Emergency Lock Mode activated after Trust Circle {payload.decision} response.",
                {"challenge_id": challenge.challenge_id},
            )

    db.commit()
    db.refresh(challenge)
    return _to_response(db, challenge, now)
