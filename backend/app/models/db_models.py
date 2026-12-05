"""SQLAlchemy ORM models for incidents, Request DNA, Trust Circle, Scam DNA indicators/campaigns & audit logs."""

from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Incident(Base):
    __tablename__ = "incidents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    input_type: Mapped[str] = mapped_column(String(32), nullable=False)
    claimed_identity_input: Mapped[str] = mapped_column(String(150), default="")
    requested_action_input: Mapped[str] = mapped_column(String(300), default="")
    transcript_text: Mapped[str] = mapped_column(Text, default="")
    original_transcript: Mapped[str] = mapped_column(Text, default="")
    detected_language: Mapped[str] = mapped_column(String(16), default="en", nullable=False)
    detected_language_name: Mapped[str] = mapped_column(String(40), default="English", nullable=False)
    media_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    media_mime_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    media_size_bytes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    evidence_retention_note: Mapped[str] = mapped_column(
        String(300),
        default="Temporary media purged immediately after processing; structured forensic telemetry stored.",
        nullable=False,
    )

    claimed_identity: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    requested_action: Mapped[str] = mapped_column(String(300), nullable=False)
    financial_amount: Mapped[str | None] = mapped_column(String(100), nullable=True)
    risk_score: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    risk_category: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    analysis_json: Mapped[str] = mapped_column(Text, nullable=False)
    request_dna_json: Mapped[str] = mapped_column(Text, nullable=False)
    stopline_json: Mapped[str] = mapped_column(Text, default="", nullable=False)
    evidence_items_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    dna_id: Mapped[str] = mapped_column(String(32), nullable=False, index=True)

    analysis_source: Mapped[str] = mapped_column(String(32), nullable=False)
    is_simulated: Mapped[bool] = mapped_column(Boolean, default=False)
    is_sample_data: Mapped[bool] = mapped_column(Boolean, default=False)

    verification_status: Mapped[str] = mapped_column(
        String(40), default="UNVERIFIED", nullable=False, index=True
    )
    requester_session_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    notified_contacts_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    lock_acknowledged: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    lock_acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    lock_acknowledged_note: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    challenges: Mapped[list["VerificationChallenge"]] = relationship(
        "VerificationChallenge",
        back_populates="incident",
        cascade="all, delete-orphan",
        order_by="desc(VerificationChallenge.created_at)",
    )
    events: Mapped[list["IncidentEvent"]] = relationship(
        "IncidentEvent",
        back_populates="incident",
        cascade="all, delete-orphan",
        order_by="asc(IncidentEvent.created_at)",
    )
    indicators: Mapped[list["ScamIndicator"]] = relationship(
        "ScamIndicator",
        back_populates="incident",
        cascade="all, delete-orphan",
    )


class RequestDNARecord(Base):
    __tablename__ = "request_dna_records"

    dna_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    incident_id: Mapped[str] = mapped_column(String(36), ForeignKey("incidents.id"), nullable=False, index=True)
    claimed_sender: Mapped[str] = mapped_column(String(150), nullable=False)
    requested_action: Mapped[str] = mapped_column(String(300), nullable=False)
    amount_or_sensitive_info: Mapped[str] = mapped_column(String(200), nullable=False)
    urgency_level: Mapped[str] = mapped_column(String(20), nullable=False)
    emotional_pressure_level: Mapped[str] = mapped_column(String(20), nullable=False)
    secrecy_requirement: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    verification_status: Mapped[str] = mapped_column(String(40), nullable=False)
    dna_json: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class TrustedContact(Base):
    __tablename__ = "trusted_contacts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    relationship_role: Mapped[str] = mapped_column(String(120), nullable=False)
    channel_label: Mapped[str] = mapped_column(String(120), default="AEGIS Trust Circle", nullable=False)
    email_or_handle: Mapped[str | None] = mapped_column(String(150), nullable=True)
    invite_token: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    auth_token_hash: Mapped[str | None] = mapped_column(String(128), nullable=True)
    invite_status: Mapped[str] = mapped_column(
        String(24), default="REGISTERED", nullable=False, index=True
    )  # INVITED | REGISTERED | REVOKED
    is_verified_prototype: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    registered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class VerificationChallenge(Base):
    __tablename__ = "verification_challenges"

    challenge_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    short_code: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    incident_id: Mapped[str] = mapped_column(String(36), ForeignKey("incidents.id"), nullable=False, index=True)
    trusted_contact_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("trusted_contacts.id"), nullable=True, index=True
    )
    requesting_user_label: Mapped[str] = mapped_column(String(120), default="AEGIS User", nullable=False)
    claimed_identity: Mapped[str] = mapped_column(String(150), nullable=False)
    requested_action: Mapped[str] = mapped_column(String(300), nullable=False)
    financial_amount: Mapped[str | None] = mapped_column(String(100), nullable=True)
    challenge_prompt: Mapped[str] = mapped_column(Text, nullable=False)
    request_snapshot_json: Mapped[str] = mapped_column(Text, nullable=False)

    pairing_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    is_paired: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    paired_session_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    paired_device_label: Mapped[str | None] = mapped_column(String(150), nullable=True)
    paired_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    requester_session_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    responder_session_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    responder_label: Mapped[str | None] = mapped_column(String(150), nullable=True)
    responder_note: Mapped[str | None] = mapped_column(Text, nullable=True)

    status: Mapped[str] = mapped_column(
        String(32), default="PENDING", nullable=False, index=True
    )  # PENDING | APPROVED | DENIED | SUSPICIOUS | EXPIRED
    is_used: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    decision: Mapped[str | None] = mapped_column(String(24), nullable=True)  # APPROVE | DENY | REPORT_SUSPICIOUS

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    responded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    incident: Mapped["Incident"] = relationship("Incident", back_populates="challenges")


class VerificationDecision(Base):
    __tablename__ = "verification_decisions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    challenge_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("verification_challenges.challenge_id"), nullable=False, index=True
    )
    incident_id: Mapped[str] = mapped_column(String(36), ForeignKey("incidents.id"), nullable=False, index=True)
    decision: Mapped[str] = mapped_column(String(24), nullable=False)
    outcome_status: Mapped[str] = mapped_column(String(32), nullable=False)
    responder_session_id: Mapped[str] = mapped_column(String(100), nullable=False)
    responder_label: Mapped[str | None] = mapped_column(String(150), nullable=True)
    responder_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    decided_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class IncidentEvent(Base):
    __tablename__ = "incident_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    incident_id: Mapped[str] = mapped_column(String(36), ForeignKey("incidents.id"), nullable=False, index=True)
    event_type: Mapped[str] = mapped_column(String(48), nullable=False)
    actor: Mapped[str] = mapped_column(String(120), nullable=False)
    summary: Mapped[str] = mapped_column(String(400), nullable=False)
    metadata_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    incident: Mapped["Incident"] = relationship("Incident", back_populates="events")


class ScamIndicator(Base):
    __tablename__ = "scam_indicators"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    incident_id: Mapped[str] = mapped_column(String(36), ForeignKey("incidents.id"), nullable=False, index=True)
    indicator_type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    indicator_value: Mapped[str] = mapped_column(String(240), nullable=False, index=True)
    display_label: Mapped[str] = mapped_column(String(240), nullable=False)
    is_redacted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    incident: Mapped["Incident"] = relationship("Incident", back_populates="indicators")


class SchemaMigration(Base):
    __tablename__ = "schema_migrations"

    version: Mapped[str] = mapped_column(String(64), primary_key=True)
    description: Mapped[str] = mapped_column(String(255), nullable=False)
    applied_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


Index("ix_incidents_risk_ver", Incident.risk_category, Incident.verification_status)
Index("ix_scam_indicators_type_val", ScamIndicator.indicator_type, ScamIndicator.indicator_value)
