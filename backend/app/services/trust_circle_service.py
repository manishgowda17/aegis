"""PART 1: AEGIS Trust Circle — Contact invitations, registration authentication, and revocation."""

from datetime import datetime, timezone
import secrets
from fastapi import HTTPException, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.db_models import TrustedContact
from app.schemas.incident import (
    TrustedContactCreateRequest,
    TrustedContactRegisterRequest,
    TrustedContactRegisterResponse,
    TrustedContactSchema,
)
from app.security.tokens import (
    generate_contact_auth_token,
    generate_event_id,
    generate_invite_token,
    hash_token,
)


def _utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def _build_invite_url(invite_token: str | None, frontend_origin: str | None = None) -> str | None:
    if not invite_token:
        return None
    settings = get_settings()
    base = (frontend_origin or settings.frontend_base_url or "").strip().rstrip("/")
    path = f"/trusted?invite={invite_token}"
    return f"{base}{path}" if base else path


def _to_schema(row: TrustedContact, frontend_origin: str | None = None) -> TrustedContactSchema:
    expose_invite = row.invite_token if row.invite_status == "INVITED" else None
    return TrustedContactSchema(
        id=row.id,
        name=row.name,
        relationship_role=row.relationship_role,
        channel_label=row.channel_label,
        email_or_handle=row.email_or_handle,
        invite_status=row.invite_status,  # type: ignore[arg-type]
        invite_token=expose_invite,
        invite_url=_build_invite_url(expose_invite, frontend_origin=frontend_origin),
        is_verified_prototype=row.is_verified_prototype,
        created_at=_utc(row.created_at) or datetime.now(timezone.utc),
        registered_at=_utc(row.registered_at),
        revoked_at=_utc(row.revoked_at),
    )


def list_trust_circle_contacts(db: Session, frontend_origin: str | None = None) -> list[TrustedContactSchema]:
    rows = db.query(TrustedContact).order_by(desc(TrustedContact.created_at)).all()
    return [_to_schema(r, frontend_origin=frontend_origin) for r in rows]


def create_trust_circle_contact(
    db: Session, payload: TrustedContactCreateRequest, frontend_origin: str | None = None
) -> TrustedContactSchema:
    invite_token = generate_invite_token()
    initial_status = "REGISTERED" if payload.is_verified_prototype else "INVITED"
    row = TrustedContact(
        id=generate_event_id(),
        name=payload.name.strip(),
        relationship_role=payload.relationship_role.strip(),
        email_or_handle=(payload.email_or_handle or "").strip() or None,
        channel_label=payload.channel_label.strip() or "AEGIS Trust Circle",
        invite_token=invite_token,
        invite_status=initial_status,
        is_verified_prototype=payload.is_verified_prototype,
        registered_at=datetime.now(timezone.utc) if initial_status == "REGISTERED" else None,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _to_schema(row, frontend_origin=payload.frontend_origin or frontend_origin)


def register_trust_circle_contact(
    db: Session, payload: TrustedContactRegisterRequest
) -> TrustedContactRegisterResponse:
    token = payload.invite_token.strip()
    row = db.query(TrustedContact).filter(TrustedContact.invite_token == token).first()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "INVALID_INVITE", "message": "Trust Circle invitation link is invalid or expired."},
        )
    if row.invite_status == "REVOKED":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "CONTACT_REVOKED", "message": "This Trust Circle invitation has been revoked."},
        )
    if row.invite_status == "REGISTERED" and row.auth_token_hash:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "INVITE_ALREADY_CLAIMED",
                "message": "This one-time Trust Circle invitation has already been registered.",
            },
        )

    auth_token = generate_contact_auth_token()
    now = datetime.now(timezone.utc)
    row.auth_token_hash = hash_token(auth_token)
    row.invite_status = "REGISTERED"
    row.is_verified_prototype = True
    row.registered_at = now
    row.channel_label = payload.device_label.strip() or "Authenticated Trust Circle Device"
    db.commit()
    db.refresh(row)
    return TrustedContactRegisterResponse(contact=_to_schema(row), auth_token=auth_token)


def revoke_trust_circle_contact(db: Session, contact_id: str) -> TrustedContactSchema:
    row = db.get(TrustedContact, contact_id)
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trusted contact not found.")
    row.invite_status = "REVOKED"
    row.is_verified_prototype = False
    row.auth_token_hash = None
    row.revoked_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(row)
    return _to_schema(row)


def verify_contact_authorization(
    db: Session, trusted_contact_id: str | None, supplied_auth_token: str | None
) -> TrustedContact | None:
    """Verify a trusted contact is active and authorized if bound to the challenge."""
    if not trusted_contact_id:
        return None
    contact = db.get(TrustedContact, trusted_contact_id)
    if not contact:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "CONTACT_NOT_FOUND", "message": "Assigned trusted contact no longer exists."},
        )
    if contact.invite_status == "REVOKED":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "CONTACT_REVOKED", "message": "This trusted contact has been revoked and cannot verify requests."},
        )
    if contact.auth_token_hash:
        if not supplied_auth_token or not secrets.compare_digest(
            contact.auth_token_hash, hash_token(supplied_auth_token)
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "UNAUTHORIZED_TRUSTED_CONTACT",
                    "message": "Authenticated trusted contact credential is required to respond to this challenge.",
                },
            )
    return contact
