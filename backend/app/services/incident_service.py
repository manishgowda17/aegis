"""Module E & F: Incident persistence, Emergency Lock Mode, Evidence Vault & Dashboard telemetry."""

from datetime import datetime, timezone
import json
from fastapi import HTTPException, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.models.db_models import Incident, IncidentEvent, RequestDNARecord, TrustedContact
from app.schemas.analysis import RequestDNA, StoplineAssessment, ThreatAnalysisResult
from app.schemas.dashboard import DashboardStatsResponse, RiskDistributionItem
from app.schemas.incident import (
    AcknowledgeLockRequest,
    EmergencyLockStatus,
    IncidentCreateRequest,
    IncidentDetail,
    IncidentEventSchema,
    IncidentSummary,
    NotifiedContactLog,
    NotifyContactsRequest,
    TrustedContactCreateRequest,
    TrustedContactSchema,
    VerificationChallengeSummary,
)
from app.security.tokens import generate_event_id, generate_incident_id
from app.services.media_processor import MediaInspectionResult
from app.services.scam_dna_engine import extract_and_store_indicators, get_incident_indicator_schemas
from app.services.stopline_engine import build_stopline_assessment
from app.services.trust_circle_service import create_trust_circle_contact, list_trust_circle_contacts
from app.services.verification_service import ensure_utc


LOCK_INSTRUCTIONS = [
    "Do not transfer money.",
    "Do not share OTPs or passwords.",
    "Do not follow instructions to keep the request secret.",
    "Contact the genuine person through a previously saved number.",
    "Verify the request independently.",
    "Preserve relevant evidence.",
]


def _sync_expired_challenges_for_incident(db: Session, incident: Incident) -> None:
    now = datetime.now(timezone.utc)
    dirty = False
    for ch in incident.challenges:
        exp = ensure_utc(ch.expires_at)
        if ch.status == "PENDING" and exp is not None and now >= exp:
            ch.status = "EXPIRED"
            if incident.verification_status == "PENDING_VERIFICATION":
                incident.verification_status = "EXPIRED_UNVERIFIED"
                try:
                    dna = json.loads(incident.request_dna_json)
                    dna["verification_status"] = "EXPIRED_UNVERIFIED"
                    incident.request_dna_json = json.dumps(dna)
                except Exception:
                    pass
            dirty = True
    if dirty:
        db.commit()
        db.refresh(incident)


def evaluate_emergency_lock(incident: Incident) -> EmergencyLockStatus:
    """Evaluate Emergency Lock Mode based on risk severity and verification state."""
    reasons: list[str] = []
    if incident.risk_category == "CRITICAL":
        reasons.append(f"AI threat analysis rated this request CRITICAL risk ({incident.risk_score}/100).")
    if incident.verification_status == "DENIED_IMPERSONATION":
        reasons.append("Independent trusted contact explicitly DENIED authorizing this request.")
    elif incident.verification_status == "REPORTED_SUSPICIOUS":
        reasons.append("Trusted contact flagged and REPORTED this request as suspicious.")
    elif incident.verification_status == "EXPIRED_UNVERIFIED":
        reasons.append("Verification challenge expired without confirmation from the genuine person.")

    lock_active = len(reasons) > 0 and incident.verification_status != "VERIFIED_APPROVED"
    severity = (
        "CRITICAL"
        if (
            incident.verification_status in {"DENIED_IMPERSONATION", "REPORTED_SUSPICIOUS"}
            or incident.risk_category == "CRITICAL"
        )
        else ("HIGH" if lock_active else "LOW")
    )

    return EmergencyLockStatus(
        lock_active=lock_active,
        severity=severity,  # type: ignore[arg-type]
        headline=(
            "STOP — THIS REQUEST HAS NOT BEEN AUTHORIZED."
            if lock_active
            else "EMERGENCY LOCK INACTIVE — REQUEST AUTHORIZED BY TRUSTED CONTACT."
        ),
        trigger_reasons=reasons,
        actionable_instructions=LOCK_INSTRUCTIONS
        if lock_active
        else [
            "Confirm destination account/recipient details before proceeding.",
            "AEGIS does not automatically authorize or execute live banking transactions.",
        ],
        verification_status=incident.verification_status,
        risk_category=incident.risk_category,
        risk_score=incident.risk_score,
        lock_acknowledged=incident.lock_acknowledged,
        lock_acknowledged_at=ensure_utc(incident.lock_acknowledged_at),
        lock_acknowledged_note=incident.lock_acknowledged_note,
    )


def _build_fraud_warning(incident: Incident, analysis: ThreatAnalysisResult) -> dict:
    status_val = incident.verification_status
    identity = incident.claimed_identity
    action = incident.requested_action

    if status_val in {"DENIED_IMPERSONATION", "REPORTED_SUSPICIOUS"}:
        verb = "REPORTED AS SUSPICIOUS" if status_val == "REPORTED_SUSPICIOUS" else "DENIED"
        return {
            "show_warning": True,
            "severity": "CRITICAL",
            "headline": f"STOP — THIS REQUEST HAS NOT BEEN AUTHORIZED ({identity} {verb})",
            "message": (
                f"The independent trusted contact {verb.lower()} authorizing '{action}'. "
                "Do NOT transfer money, share credentials, or comply with this communication."
            ),
            "recommendations": LOCK_INSTRUCTIONS,
            "blocks_real_transactions": False,
        }

    if status_val == "EXPIRED_UNVERIFIED":
        return {
            "show_warning": True,
            "severity": "HIGH",
            "headline": "STOP — VERIFICATION CHALLENGE EXPIRED (UNVERIFIED)",
            "message": (
                f"The short-lived verification challenge for '{action}' expired without authorization from {identity}. "
                "Treat this request as potentially fraudulent."
            ),
            "recommendations": LOCK_INSTRUCTIONS,
            "blocks_real_transactions": False,
        }

    if status_val == "VERIFIED_APPROVED":
        return {
            "show_warning": False,
            "severity": "LOW",
            "headline": f"REQUEST AUTHORIZED BY TRUSTED CONTACT ({identity})",
            "message": (
                "An independent trusted contact confirmed authorization for this exact request snapshot. "
                "Still verify destination account details before sending funds."
            ),
            "recommendations": [
                "Double-check recipient bank/UPI account details match the confirmed request.",
                "AEGIS does not automatically execute real banking transactions.",
            ],
            "blocks_real_transactions": False,
        }

    sev = "CRITICAL" if incident.risk_category == "CRITICAL" else ("HIGH" if incident.risk_score >= 60 else "MEDIUM")
    return {
        "show_warning": True,
        "severity": sev,
        "headline": (
            "STOP — THIS REQUEST HAS NOT BEEN AUTHORIZED (CRITICAL RISK)"
            if incident.risk_category == "CRITICAL"
            else "UNVERIFIED REQUEST — DO NOT ACT WITHOUT INDEPENDENT CONFIRMATION"
        ),
        "message": (
            f"AEGIS has not received independent approval from {identity} for '{action}'. "
            "Even low-risk AI scores are never auto-approved."
        ),
        "recommendations": LOCK_INSTRUCTIONS,
        "blocks_real_transactions": False,
    }


def _to_summary(incident: Incident) -> IncidentSummary:
    latest = incident.challenges[0] if incident.challenges else None
    lock_eval = evaluate_emergency_lock(incident)
    return IncidentSummary(
        id=incident.id,
        title=incident.title,
        input_type=incident.input_type,
        claimed_identity=incident.claimed_identity,
        requested_action=incident.requested_action,
        financial_amount=incident.financial_amount,
        risk_score=incident.risk_score,
        risk_category=incident.risk_category,
        dna_id=incident.dna_id,
        detected_language=incident.detected_language,
        detected_language_name=incident.detected_language_name,
        verification_status=incident.verification_status,  # type: ignore[arg-type]
        analysis_source=incident.analysis_source,
        is_simulated=incident.is_simulated,
        is_sample_data=incident.is_sample_data,
        lock_active=lock_eval.lock_active,
        created_at=ensure_utc(incident.created_at) or datetime.now(timezone.utc),
        updated_at=ensure_utc(incident.updated_at) or datetime.now(timezone.utc),
        latest_challenge_id=latest.challenge_id if latest else None,
        latest_challenge_status=latest.status if latest else None,
    )


def _to_detail(incident: Incident) -> IncidentDetail:
    analysis = ThreatAnalysisResult.model_validate_json(incident.analysis_json)
    dna = RequestDNA.model_validate_json(incident.request_dna_json)
    dna.verification_status = incident.verification_status  # type: ignore[assignment]
    notified = [NotifiedContactLog.model_validate(item) for item in json.loads(incident.notified_contacts_json or "[]")]
    challenges = [
        VerificationChallengeSummary(
            challenge_id=ch.challenge_id,
            short_code=ch.short_code,
            status=ch.status,
            is_used=ch.is_used,
            is_paired=ch.is_paired,
            paired_device_label=ch.paired_device_label,
            trusted_contact_id=ch.trusted_contact_id,
            decision=ch.decision,
            challenge_prompt=ch.challenge_prompt,
            created_at=ensure_utc(ch.created_at) or datetime.now(timezone.utc),
            expires_at=ensure_utc(ch.expires_at) or datetime.now(timezone.utc),
            responded_at=ensure_utc(ch.responded_at),
            responder_label=ch.responder_label,
            responder_note=ch.responder_note,
        )
        for ch in incident.challenges
    ]
    events = [
        IncidentEventSchema(
            id=ev.id,
            event_type=ev.event_type,
            actor=ev.actor,
            summary=ev.summary,
            created_at=ensure_utc(ev.created_at) or datetime.now(timezone.utc),
        )
        for ev in incident.events
    ]
    try:
        evidence_items = json.loads(getattr(incident, "evidence_items_json", "[]") or "[]")
    except Exception:
        evidence_items = []
    correlated_notes = [
        f"[{item.get('kind', 'evidence').upper()}] {item.get('label', 'Evidence')}: {item.get('summary', '')}"
        for item in evidence_items
    ]

    stopline: StoplineAssessment | None = None
    if getattr(incident, "stopline_json", ""):
        try:
            stopline = StoplineAssessment.model_validate_json(incident.stopline_json)
            if correlated_notes:
                stopline.evidence_ledger.correlated_media_evidence = correlated_notes
        except Exception:
            stopline = None
    if stopline is None:
        stopline = build_stopline_assessment(
            analysis=analysis,
            transcript=incident.transcript_text,
            claimed_identity_input=incident.claimed_identity_input,
            requested_action_input=incident.requested_action_input,
            analysis_source=incident.analysis_source,
            media_result=None,
            correlated_media_evidence=correlated_notes,
        )

    summary = _to_summary(incident)
    return IncidentDetail(
        **summary.model_dump(),
        claimed_identity_input=incident.claimed_identity_input,
        requested_action_input=incident.requested_action_input,
        transcript_text=incident.transcript_text,
        original_transcript=incident.original_transcript or incident.transcript_text,
        evidence_retention_note=incident.evidence_retention_note,
        media_filename=incident.media_filename,
        media_mime_type=incident.media_mime_type,
        media_size_bytes=incident.media_size_bytes,
        analysis=analysis,
        request_dna=dna,
        stopline=stopline,
        evidence_items=evidence_items,
        requester_session_id=incident.requester_session_id,
        notified_contacts=notified,
        challenges=challenges,
        events=events,
        indicators=get_incident_indicator_schemas(incident),
        fraud_warning=_build_fraud_warning(incident, analysis),
        emergency_lock=evaluate_emergency_lock(incident),
    )


def create_incident(db: Session, payload: IncidentCreateRequest, is_sample: bool = False) -> IncidentDetail:
    incident_id = generate_incident_id()
    title = (payload.title or "").strip() or (
        f"Suspected {payload.analysis.claimed_identity} Impersonation — {payload.analysis.requested_action}"
    )[:200]

    dna_copy = payload.request_dna.model_copy(update={"verification_status": "UNVERIFIED"})
    orig_transcript = payload.original_transcript or payload.analysis.original_transcript or payload.transcript_text

    initial_evidence: list[dict] = []
    if payload.transcript_text.strip():
        initial_evidence.append(
            {
                "kind": payload.input_type,
                "label": "Primary Message / Transcript",
                "summary": payload.transcript_text.strip()[:220],
                "added_at": datetime.now(timezone.utc).isoformat(),
            }
        )
    if payload.media_filename:
        initial_evidence.append(
            {
                "kind": payload.input_type,
                "label": payload.media_filename,
                "summary": f"{payload.media_mime_type or 'media'} ({payload.media_size_bytes or 0} bytes)",
                "added_at": datetime.now(timezone.utc).isoformat(),
            }
        )

    correlated_notes = [
        f"[{item.get('kind', 'evidence').upper()}] {item.get('label', 'Evidence')}: {item.get('summary', '')}"
        for item in initial_evidence
    ]
    stopline_obj = payload.stopline or build_stopline_assessment(
        analysis=payload.analysis,
        transcript=payload.transcript_text,
        claimed_identity_input=payload.claimed_identity_input,
        requested_action_input=payload.requested_action_input,
        analysis_source=payload.analysis_source,
        media_result=None,
        correlated_media_evidence=correlated_notes,
    )

    incident = Incident(
        id=incident_id,
        title=title,
        input_type=payload.input_type,
        claimed_identity_input=payload.claimed_identity_input,
        requested_action_input=payload.requested_action_input,
        transcript_text=payload.transcript_text,
        original_transcript=orig_transcript,
        detected_language=payload.detected_language or payload.analysis.detected_language or "en",
        detected_language_name=payload.detected_language_name or payload.analysis.detected_language_name or "English",
        media_filename=payload.media_filename,
        media_mime_type=payload.media_mime_type,
        media_size_bytes=payload.media_size_bytes,
        claimed_identity=payload.analysis.claimed_identity,
        requested_action=payload.analysis.requested_action,
        financial_amount=payload.analysis.financial_amount,
        risk_score=payload.analysis.risk_score,
        risk_category=payload.analysis.risk_category,
        analysis_json=payload.analysis.model_dump_json(),
        request_dna_json=dna_copy.model_dump_json(),
        stopline_json=stopline_obj.model_dump_json(),
        evidence_items_json=json.dumps(initial_evidence),
        dna_id=dna_copy.dna_id,
        analysis_source=payload.analysis_source,
        is_simulated=payload.is_simulated,
        is_sample_data=is_sample,
        verification_status="UNVERIFIED",
        requester_session_id=payload.requester_session_id,
    )
    db.add(incident)
    db.flush()

    db.add(
        RequestDNARecord(
            dna_id=dna_copy.dna_id,
            incident_id=incident_id,
            claimed_sender=dna_copy.claimed_sender,
            requested_action=dna_copy.requested_action,
            amount_or_sensitive_info=dna_copy.amount_or_sensitive_info,
            urgency_level=dna_copy.urgency_level,
            emotional_pressure_level=dna_copy.emotional_pressure_level,
            secrecy_requirement=dna_copy.secrecy_requirement,
            verification_status="UNVERIFIED",
            dna_json=dna_copy.model_dump_json(),
        )
    )
    extract_and_store_indicators(db, incident)
    db.add(
        IncidentEvent(
            id=generate_event_id(),
            incident_id=incident_id,
            event_type="INCIDENT_CREATED",
            actor=payload.requester_session_id or "requester",
            summary=f"Threat analysis completed ({incident.risk_category} {incident.risk_score}/100, {incident.detected_language_name}).",
            metadata_json=json.dumps({"dna_id": dna_copy.dna_id}),
        )
    )
    if stopline_obj.safety_interlock.triggered:
        db.add(
            IncidentEvent(
                id=generate_event_id(),
                incident_id=incident_id,
                event_type="STOPLINE_INTERLOCK_TRIGGERED",
                actor="aegis-stopline",
                summary=(
                    f"STOPLINE Safety Interlock triggered ({stopline_obj.manipulation_fingerprint.fingerprint_label}; "
                    f"{stopline_obj.risk_severity} {stopline_obj.risk_score}/100)."
                ),
                metadata_json=json.dumps({"scam_category": stopline_obj.scam_category}),
            )
        )
    if incident.risk_category == "CRITICAL":
        db.add(
            IncidentEvent(
                id=generate_event_id(),
                incident_id=incident_id,
                event_type="EMERGENCY_LOCK_ACTIVATED",
                actor="aegis-shield",
                summary="Emergency Lock Mode activated automatically due to CRITICAL risk classification.",
                metadata_json=json.dumps({"risk_score": incident.risk_score}),
            )
        )

    db.commit()
    db.refresh(incident)
    return _to_detail(incident)


def attach_evidence_to_incident(
    db: Session,
    incident_id: str,
    note_or_url: str = "",
    media_result: MediaInspectionResult | None = None,
    media_info: dict | None = None,
) -> IncidentDetail:
    """Attach additional text, URL, or media evidence to an existing incident and re-correlate STOPLINE + Scam DNA."""
    incident = db.get(Incident, incident_id)
    if not incident:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Incident '{incident_id}' not found.",
        )

    try:
        evidence_items = json.loads(getattr(incident, "evidence_items_json", "[]") or "[]")
    except Exception:
        evidence_items = []

    now_iso = datetime.now(timezone.utc).isoformat()
    added_labels: list[str] = []

    clean_note = note_or_url.strip()
    if clean_note:
        evidence_items.append(
            {
                "kind": "url" if "http" in clean_note.lower() else "transcript",
                "label": "Correlated Follow-Up Text / URL",
                "summary": clean_note[:240],
                "added_at": now_iso,
            }
        )
        incident.transcript_text = f"{incident.transcript_text}\n\n[Additional Evidence] {clean_note}".strip()
        added_labels.append("additional text/URL")

    if media_info and media_result:
        evidence_items.append(
            {
                "kind": media_result.media_kind,
                "label": media_info.get("filename") or "Attached Media",
                "summary": (
                    f"{media_info.get('mime_type', 'media')} ({media_info.get('size_bytes', 0)} bytes) — "
                    + ("; ".join(media_result.observations[:2]) or "Validated in memory")
                ),
                "added_at": now_iso,
            }
        )
        added_labels.append(f"{media_result.media_kind} ({media_info.get('filename')})")

    if not added_labels:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide additional text/URL or attach an audio, video, or image file.",
        )

    analysis = ThreatAnalysisResult.model_validate_json(incident.analysis_json)
    correlated_notes = [
        f"[{item.get('kind', 'evidence').upper()}] {item.get('label', 'Evidence')}: {item.get('summary', '')}"
        for item in evidence_items
    ]
    stopline_obj = build_stopline_assessment(
        analysis=analysis,
        transcript=incident.transcript_text,
        claimed_identity_input=incident.claimed_identity_input,
        requested_action_input=incident.requested_action_input,
        analysis_source=incident.analysis_source,
        media_result=media_result,
        correlated_media_evidence=correlated_notes,
    )
    analysis.risk_score = stopline_obj.risk_score
    analysis.risk_category = stopline_obj.risk_severity
    incident.risk_score = stopline_obj.risk_score
    incident.risk_category = stopline_obj.risk_severity
    incident.analysis_json = analysis.model_dump_json()
    incident.stopline_json = stopline_obj.model_dump_json()
    incident.evidence_items_json = json.dumps(evidence_items)
    if len(evidence_items) > 1:
        incident.input_type = "mixed"

    extract_and_store_indicators(db, incident)
    db.add(
        IncidentEvent(
            id=generate_event_id(),
            incident_id=incident.id,
            event_type="CORRELATED_EVIDENCE_ADDED",
            actor="analyst-session",
            summary=f"Correlated additional evidence: {', '.join(added_labels)}.",
            metadata_json=json.dumps({"evidence_count": len(evidence_items)}),
        )
    )
    db.commit()
    db.refresh(incident)
    return _to_detail(incident)


def list_incidents(db: Session, risk_category: str | None = None, verification_status: str | None = None) -> list[IncidentSummary]:
    incidents = db.query(Incident).order_by(desc(Incident.created_at)).all()
    for inc in incidents:
        _sync_expired_challenges_for_incident(db, inc)

    filtered = []
    for inc in incidents:
        if risk_category and inc.risk_category != risk_category.upper():
            continue
        if verification_status and inc.verification_status != verification_status.upper():
            continue
        filtered.append(_to_summary(inc))
    return filtered


def get_incident(db: Session, incident_id: str) -> IncidentDetail:
    incident = db.get(Incident, incident_id)
    if not incident:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Incident '{incident_id}' not found.",
        )
    _sync_expired_challenges_for_incident(db, incident)
    return _to_detail(incident)


def get_incident_protection(db: Session, incident_id: str) -> EmergencyLockStatus:
    incident = db.get(Incident, incident_id)
    if not incident:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Incident '{incident_id}' not found.",
        )
    _sync_expired_challenges_for_incident(db, incident)
    return evaluate_emergency_lock(incident)


def acknowledge_emergency_lock(
    db: Session, incident_id: str, payload: AcknowledgeLockRequest
) -> EmergencyLockStatus:
    incident = db.get(Incident, incident_id)
    if not incident:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Incident '{incident_id}' not found.",
        )
    now = datetime.now(timezone.utc)
    incident.lock_acknowledged = True
    incident.lock_acknowledged_at = now
    incident.lock_acknowledged_note = (payload.note or "").strip() or "User acknowledged Emergency Lock Mode guidance."
    db.add(
        IncidentEvent(
            id=generate_event_id(),
            incident_id=incident.id,
            event_type="LOCK_ACKNOWLEDGED",
            actor="victim-session",
            summary="User acknowledged Emergency Lock Mode warning.",
            metadata_json=json.dumps({"note": incident.lock_acknowledged_note}),
        )
    )
    db.commit()
    db.refresh(incident)
    return evaluate_emergency_lock(incident)


def notify_trusted_contacts(db: Session, incident_id: str, payload: NotifyContactsRequest) -> IncidentDetail:
    incident = db.get(Incident, incident_id)
    if not incident:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Incident '{incident_id}' not found.",
        )

    existing = json.loads(incident.notified_contacts_json or "[]")
    now_iso = datetime.now(timezone.utc).isoformat()
    cleaned_names: list[str] = []
    for name in payload.contacts:
        cleaned = name.strip()
        if cleaned:
            cleaned_names.append(cleaned)
            existing.append(
                {
                    "contact_name": cleaned,
                    "channel": "AEGIS Trust Circle Alert Log",
                    "note": payload.note,
                    "notified_at": now_iso,
                    "prototype_only": True,
                }
            )
    incident.notified_contacts_json = json.dumps(existing)
    if cleaned_names:
        db.add(
            IncidentEvent(
                id=generate_event_id(),
                incident_id=incident.id,
                event_type="CONTACTS_NOTIFIED",
                actor="victim-session",
                summary=f"Trust Circle alert logged for {', '.join(cleaned_names)}.",
                metadata_json=json.dumps({"contacts": cleaned_names}),
            )
        )
    db.commit()
    db.refresh(incident)
    return _to_detail(incident)


def get_dashboard_stats(db: Session) -> DashboardStatsResponse:
    incidents = db.query(Incident).order_by(desc(Incident.created_at)).all()
    for inc in incidents:
        _sync_expired_challenges_for_incident(db, inc)

    total = len(incidents)
    high_risk = sum(1 for inc in incidents if inc.risk_category in {"HIGH", "CRITICAL"})
    denied = sum(
        1 for inc in incidents if inc.verification_status in {"DENIED_IMPERSONATION", "REPORTED_SUSPICIOUS"}
    )
    pending = sum(1 for inc in incidents if inc.verification_status == "PENDING_VERIFICATION")
    approved = sum(1 for inc in incidents if inc.verification_status == "VERIFIED_APPROVED")
    unverified_or_expired = sum(
        1 for inc in incidents if inc.verification_status in {"UNVERIFIED", "EXPIRED_UNVERIFIED"}
    )

    counts = {"LOW": 0, "MEDIUM": 0, "HIGH": 0, "CRITICAL": 0}
    for inc in incidents:
        cat = inc.risk_category if inc.risk_category in counts else "MEDIUM"
        counts[cat] += 1

    risk_distribution = [
        RiskDistributionItem(category=cat, count=counts[cat])
        for cat in ["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    ]

    recent = [_to_summary(inc) for inc in incidents[:8]]
    return DashboardStatsResponse(
        total_incidents=total,
        high_risk_incidents=high_risk,
        denied_impersonation_requests=denied,
        pending_verifications=pending,
        approved_requests=approved,
        unverified_or_expired=unverified_or_expired,
        risk_distribution=risk_distribution,
        recent_incidents=recent,
    )


def list_trusted_contacts(db: Session) -> list[TrustedContactSchema]:
    return list_trust_circle_contacts(db)


def create_trusted_contact(db: Session, payload: TrustedContactCreateRequest) -> TrustedContactSchema:
    return create_trust_circle_contact(db, payload)


def delete_trusted_contact(db: Session, contact_id: str) -> None:
    row = db.get(TrustedContact, contact_id)
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trusted contact not found.")
    db.delete(row)
    db.commit()
