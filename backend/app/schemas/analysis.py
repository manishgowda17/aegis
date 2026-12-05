"""Pydantic schemas for multimodal AI threat analysis, multilingual intelligence & Request DNA."""

from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


PressureLevel = Literal["NONE", "LOW", "MEDIUM", "HIGH", "CRITICAL"]
RiskCategory = Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]
VerificationStatus = Literal[
    "UNVERIFIED",
    "PENDING_VERIFICATION",
    "VERIFIED_APPROVED",
    "DENIED_IMPERSONATION",
    "REPORTED_SUSPICIOUS",
    "EXPIRED_UNVERIFIED",
]


class MediaAuthenticityIndicators(BaseModel):
    media_analyzed: bool = False
    media_type: Literal["none", "audio", "video", "image"] = "none"
    status: Literal["not_applicable", "insufficient_evidence", "inconclusive_indicators"] = "not_applicable"
    indicators: list[str] = Field(default_factory=list)
    audio_indicators: list[str] = Field(default_factory=list)
    visual_indicators: list[str] = Field(default_factory=list)
    evidence_limitations: list[str] = Field(default_factory=list)
    frames_extracted: int = 0
    technical_metadata: dict[str, str | int | float | bool] = Field(default_factory=dict)
    disclaimer: str = (
        "AI models cannot conclusively determine whether audio, video, or imagery is a deepfake. "
        "Behavioral manipulation signals must be verified independently with the genuine person."
    )


class ThreatAnalysisResult(BaseModel):
    claimed_identity: str = Field(..., min_length=1, max_length=150)
    requested_action: str = Field(..., min_length=1, max_length=300)
    financial_amount: Optional[str] = Field(default=None, max_length=100)
    urgency_level: PressureLevel
    urgency_tactics: list[str] = Field(default_factory=list)
    emotional_pressure_level: PressureLevel
    emotional_manipulation: list[str] = Field(default_factory=list)
    secrecy_required: bool = False
    secrecy_instructions: list[str] = Field(default_factory=list)
    credential_or_payment_requests: list[str] = Field(default_factory=list)
    suspicious_inconsistencies: list[str] = Field(default_factory=list)
    recommended_protective_action: str = Field(..., min_length=1)
    risk_score: int = Field(..., ge=0, le=100)
    risk_category: RiskCategory
    summary: str = Field(..., min_length=1)
    transcript_excerpt: str = ""
    detected_language: str = "en"
    detected_language_name: str = "English"
    original_transcript: str = ""
    english_explanation: str = ""
    media_authenticity_indicators: MediaAuthenticityIndicators = Field(
        default_factory=MediaAuthenticityIndicators
    )

    @field_validator("risk_category", mode="before")
    @classmethod
    def normalize_risk_category(cls, value: str) -> str:
        upper = str(value).strip().upper()
        if upper not in {"LOW", "MEDIUM", "HIGH", "CRITICAL"}:
            return "MEDIUM"
        return upper


class RequestDNA(BaseModel):
    dna_id: str
    claimed_sender: str
    requested_action: str
    amount_or_sensitive_info: str
    urgency_level: PressureLevel
    emotional_pressure_level: PressureLevel
    secrecy_requirement: bool
    secrecy_summary: str
    risk_indicators: list[str] = Field(default_factory=list)
    verification_status: VerificationStatus = "UNVERIFIED"
    disclaimer: str = (
        "Request DNA summarizes the behavioral and transactional attributes of this specific request. "
        "It is NOT a biometric identity fingerprint and does not prove that two incidents share the same attacker."
    )


ManipulationTechniqueKey = Literal[
    "fear_intimidation",
    "artificial_urgency",
    "authority_impersonation",
    "secrecy_isolation",
    "emotional_manipulation",
    "greed_unrealistic_promises",
    "trust_exploitation",
    "financial_demands",
    "credential_requests",
    "remote_access_app_install",
]


class ManipulationVector(BaseModel):
    technique: ManipulationTechniqueKey
    label: str
    severity_contribution: int = Field(..., ge=0, le=100)
    evidence_snippets: list[str] = Field(default_factory=list)
    rule_matched: bool = False
    ai_supported: bool = False
    plain_explanation: str


class ManipulationFingerprint(BaseModel):
    fingerprint_label: str
    primary_strategy: str
    secondary_signals: list[str] = Field(default_factory=list)
    detected_vectors: list[ManipulationVector] = Field(default_factory=list)
    plain_english_explanation: str


class SafetyInterlockStatus(BaseModel):
    triggered: bool = False
    interlock_title: str
    attacker_ask: str
    manipulation_summary: str
    why_dangerous: str
    what_to_avoid: list[str] = Field(default_factory=list)
    safest_next_step: str
    requires_independent_verification: bool = True


class RescueModeGuidance(BaseModel):
    stop: list[str] = Field(default_factory=list)
    why: str
    next: list[str] = Field(default_factory=list)
    verify: list[str] = Field(default_factory=list)
    report: list[str] = Field(default_factory=list)


class RiskContributionItem(BaseModel):
    source: Literal["deterministic_rule", "ai_signal", "hybrid_calibration"]
    signal: str
    points: int
    evidence: str


class EvidenceLedger(BaseModel):
    observed_evidence: list[str] = Field(default_factory=list)
    ai_findings: list[str] = Field(default_factory=list)
    deterministic_rule_matches: list[str] = Field(default_factory=list)
    risk_contributions: list[RiskContributionItem] = Field(default_factory=list)
    model_confidence: float = Field(..., ge=0.0, le=1.0)
    confidence_label: Literal["LOW", "MEDIUM", "HIGH"]
    confidence_basis: str
    recommended_action: str
    correlated_media_evidence: list[str] = Field(default_factory=list)
    unknown_or_unverified: list[str] = Field(default_factory=list)


class StoplineAssessment(BaseModel):
    scam_category: str
    claimed_identity: str
    requested_action: str
    financial_amount: Optional[str] = None
    risk_severity: RiskCategory
    risk_score: int = Field(..., ge=0, le=100)
    model_confidence: float = Field(..., ge=0.0, le=1.0)
    confidence_label: Literal["LOW", "MEDIUM", "HIGH"]
    recommended_next_action: str
    manipulation_fingerprint: ManipulationFingerprint
    safety_interlock: SafetyInterlockStatus
    rescue_guidance: RescueModeGuidance
    evidence_ledger: EvidenceLedger


class AnalyzeResponse(BaseModel):
    analysis: ThreatAnalysisResult
    request_dna: RequestDNA
    stopline: Optional[StoplineAssessment] = None
    analysis_source: Literal["gemini", "simulated_fallback"]
    is_simulated: bool
    fallback_reason: Optional[str] = None
    input_type: Literal["transcript", "audio", "video", "image", "mixed", "url"]
    media_info: Optional[dict[str, str | int | None]] = None
    incident_id: Optional[str] = None
    processing_ms: Optional[int] = None
