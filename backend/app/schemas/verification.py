"""Pydantic schemas for request-bound Trust Circle, QR & Identity Verification Protocol."""

from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field


class VerificationCreateRequest(BaseModel):
    incident_id: str = Field(..., min_length=3, max_length=64)
    ttl_seconds: Optional[int] = Field(default=None, ge=15, le=3600)
    requester_session_id: Optional[str] = Field(default=None, max_length=100)
    frontend_origin: Optional[str] = Field(default=None, max_length=255)
    trusted_contact_id: Optional[str] = Field(default=None, max_length=64)
    requesting_user_label: str = Field(default="AEGIS User", max_length=120)


class VerificationPairRequest(BaseModel):
    pairing_code: str = Field(..., min_length=4, max_length=100)
    trusted_session_id: str = Field(..., min_length=4, max_length=100)
    device_label: str = Field(default="Trusted Mobile Device", max_length=150)


class VerificationRespondRequest(BaseModel):
    decision: Literal["APPROVE", "DENY", "REPORT_SUSPICIOUS"]
    responder_session_id: str = Field(..., min_length=4, max_length=100)
    responder_label: str = Field(default="Trusted Identity Session", max_length=150)
    responder_note: Optional[str] = Field(default=None, max_length=500)
    pairing_code: Optional[str] = Field(default=None, max_length=100)
    contact_auth_token: Optional[str] = Field(default=None, max_length=150)


class VerificationChallengeResponse(BaseModel):
    challenge_id: str
    short_code: str
    incident_id: str
    trusted_contact_id: Optional[str] = None
    trusted_contact_name: Optional[str] = None
    requesting_user_label: str = "AEGIS User"
    claimed_identity: str
    requested_action: str
    financial_amount: Optional[str] = None
    challenge_prompt: str
    request_snapshot: dict
    status: Literal["PENDING", "APPROVED", "DENIED", "SUSPICIOUS", "EXPIRED"]
    is_used: bool
    decision: Optional[Literal["APPROVE", "DENY", "REPORT_SUSPICIOUS"]] = None

    pairing_code: Optional[str] = None
    is_paired: bool = False
    paired_session_id: Optional[str] = None
    paired_device_label: Optional[str] = None
    paired_at: Optional[datetime] = None
    qr_verification_url: Optional[str] = None

    requester_session_id: Optional[str] = None
    responder_session_id: Optional[str] = None
    responder_label: Optional[str] = None
    responder_note: Optional[str] = None
    created_at: datetime
    expires_at: datetime
    responded_at: Optional[datetime] = None
    seconds_remaining: int
    prototype_channel_notice: str = (
        "Trust Circle Verification Channel: Independent human confirmation bound to this exact request. "
        "Does not automatically authorize real banking transactions."
    )


class VerificationStatusResponse(BaseModel):
    challenge_id: str
    short_code: str
    incident_id: str
    status: Literal["PENDING", "APPROVED", "DENIED", "SUSPICIOUS", "EXPIRED"]
    is_used: bool
    is_paired: bool
    paired_device_label: Optional[str] = None
    decision: Optional[Literal["APPROVE", "DENY", "REPORT_SUSPICIOUS"]] = None
    responded_at: Optional[datetime] = None
    seconds_remaining: int
