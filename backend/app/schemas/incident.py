"""Pydantic schemas for incidents, Emergency Lock Mode, Evidence Vault, Trust Circle & Scam DNA."""

from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field

from app.schemas.analysis import RequestDNA, StoplineAssessment, ThreatAnalysisResult, VerificationStatus


class IncidentCreateRequest(BaseModel):
    title: Optional[str] = Field(default=None, max_length=200)
    input_type: Literal["transcript", "audio", "video", "image", "mixed", "url"] = "transcript"
    claimed_identity_input: str = ""
    requested_action_input: str = ""
    transcript_text: str = ""
    original_transcript: str = ""
    detected_language: str = "en"
    detected_language_name: str = "English"
    media_filename: Optional[str] = None
    media_mime_type: Optional[str] = None
    media_size_bytes: Optional[int] = None
    analysis: ThreatAnalysisResult
    request_dna: RequestDNA
    stopline: Optional[StoplineAssessment] = None
    analysis_source: Literal["gemini", "simulated_fallback"] = "gemini"
    is_simulated: bool = False
    requester_session_id: Optional[str] = None


class NotifiedContactLog(BaseModel):
    contact_name: str
    channel: str
    note: str
    notified_at: str
    prototype_only: bool = True


class NotifyContactsRequest(BaseModel):
    contacts: list[str] = Field(..., min_length=1, max_length=10)
    note: str = Field(default="Suspicious impersonation attempt flagged for review in AEGIS.", max_length=500)


class AcknowledgeLockRequest(BaseModel):
    note: Optional[str] = Field(default=None, max_length=500)


class EmergencyLockStatus(BaseModel):
    lock_active: bool
    severity: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    headline: str
    trigger_reasons: list[str] = Field(default_factory=list)
    actionable_instructions: list[str] = Field(default_factory=list)
    verification_status: str
    risk_category: str
    risk_score: int
    lock_acknowledged: bool = False
    lock_acknowledged_at: Optional[datetime] = None
    lock_acknowledged_note: Optional[str] = None
    prototype_disclaimer: str = (
        "AEGIS Emergency Lock Mode is an informational defense shield. "
        "It does NOT automatically block bank transfers, UPI apps, or phone calls."
    )


class IncidentEventSchema(BaseModel):
    id: str
    event_type: str
    actor: str
    summary: str
    created_at: datetime


class RelatedIncidentMatch(BaseModel):
    incident_id: str
    title: str
    claimed_identity: str
    requested_action: str
    financial_amount: Optional[str] = None
    risk_category: str
    verification_status: str
    similarity_score: int
    confidence_label: str = "Potentially related"
    matching_characteristics: list[str] = Field(default_factory=list)
    shared_indicator_types: list[str] = Field(default_factory=list)


class ScamIntelligenceReport(BaseModel):
    incident_id: str
    related_incidents: list[RelatedIncidentMatch] = Field(default_factory=list)
    recurring_patterns: list[str] = Field(default_factory=list)
    disclaimer: str = (
        "Pattern Intelligence compares structured request indicators only. "
        "Similar indicators do NOT establish that two incidents are operated by the same criminal group without independent evidence."
    )


class ScamIndicatorSchema(BaseModel):
    id: str
    incident_id: str
    indicator_type: str
    display_label: str
    is_redacted: bool


class ScamDnaCampaignSchema(BaseModel):
    campaign_id: str
    campaign_name: str
    fraud_category: str
    confidence_label: str
    correlation_score: int
    related_incident_ids: list[str]
    shared_indicators: list[dict[str, str]]
    first_observed: datetime
    latest_observed: datetime
    evidence_summary: str
    is_simulated: bool = False


class ScamDnaGraphNode(BaseModel):
    id: str
    kind: Literal["incident", "domain", "phone", "payment", "organization", "campaign"]
    label: str
    sublabel: str = ""
    risk_category: Optional[str] = None
    verification_status: Optional[str] = None
    campaign_id: Optional[str] = None
    is_simulated: bool = False
    details: dict = Field(default_factory=dict)


class ScamDnaGraphEdge(BaseModel):
    source: str
    target: str
    label: str
    weight: int = 1
    match_tier: str = "POTENTIALLY_RELATED"


class ScamDnaLandscapeResponse(BaseModel):
    nodes: list[ScamDnaGraphNode]
    edges: list[ScamDnaGraphEdge]
    campaigns: list[ScamDnaCampaignSchema]
    total_indicators: int
    total_incidents: int
    disclaimer: str = (
        "AEGIS Scam DNA correlates shared structural indicators (domains, payment handles, phone patterns, and tactics). "
        "Correlated indicators do not independently prove criminal group attribution."
    )


class VerificationChallengeSummary(BaseModel):
    challenge_id: str
    short_code: str
    status: str
    is_used: bool
    is_paired: bool = False
    paired_device_label: Optional[str] = None
    trusted_contact_id: Optional[str] = None
    decision: Optional[str] = None
    challenge_prompt: str
    created_at: datetime
    expires_at: datetime
    responded_at: Optional[datetime] = None
    responder_label: Optional[str] = None
    responder_note: Optional[str] = None


class IncidentSummary(BaseModel):
    id: str
    title: str
    input_type: str
    claimed_identity: str
    requested_action: str
    financial_amount: Optional[str] = None
    risk_score: int
    risk_category: str
    dna_id: str
    detected_language: str = "en"
    detected_language_name: str = "English"
    verification_status: VerificationStatus
    analysis_source: str
    is_simulated: bool
    is_sample_data: bool
    lock_active: bool = False
    created_at: datetime
    updated_at: datetime
    latest_challenge_id: Optional[str] = None
    latest_challenge_status: Optional[str] = None


class IncidentDetail(IncidentSummary):
    claimed_identity_input: str
    requested_action_input: str
    transcript_text: str
    original_transcript: str = ""
    evidence_retention_note: str
    media_filename: Optional[str] = None
    media_mime_type: Optional[str] = None
    media_size_bytes: Optional[int] = None
    analysis: ThreatAnalysisResult
    request_dna: RequestDNA
    stopline: Optional[StoplineAssessment] = None
    evidence_items: list[dict[str, str | int | None]] = Field(default_factory=list)
    requester_session_id: Optional[str] = None
    notified_contacts: list[NotifiedContactLog] = Field(default_factory=list)
    challenges: list[VerificationChallengeSummary] = Field(default_factory=list)
    events: list[IncidentEventSchema] = Field(default_factory=list)
    indicators: list[ScamIndicatorSchema] = Field(default_factory=list)
    fraud_warning: dict[str, str | list[str] | bool]
    emergency_lock: EmergencyLockStatus


class TrustedContactCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    relationship_role: str = Field(default="Trusted Contact", max_length=120)
    email_or_handle: Optional[str] = Field(default=None, max_length=150)
    channel_label: str = Field(default="AEGIS Trust Circle", max_length=120)
    is_verified_prototype: bool = False
    frontend_origin: Optional[str] = Field(default=None, max_length=255)


class TrustedContactRegisterRequest(BaseModel):
    invite_token: str = Field(..., min_length=6, max_length=100)
    device_label: str = Field(default="Trusted Contact Browser", max_length=150)


class TrustedContactSchema(BaseModel):
    id: str
    name: str
    relationship_role: str
    channel_label: str
    email_or_handle: Optional[str] = None
    invite_status: Literal["INVITED", "REGISTERED", "REVOKED"] = "REGISTERED"
    invite_token: Optional[str] = None
    invite_url: Optional[str] = None
    is_verified_prototype: bool
    created_at: datetime
    registered_at: Optional[datetime] = None
    revoked_at: Optional[datetime] = None


class TrustedContactRegisterResponse(BaseModel):
    contact: TrustedContactSchema
    auth_token: str
