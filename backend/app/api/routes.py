"""FastAPI route handlers for PROJECT AEGIS."""

import asyncio
import json
import time
from typing import Optional
from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.session import get_db
from app.schemas.analysis import AnalyzeResponse
from app.schemas.dashboard import DashboardStatsResponse
from app.schemas.incident import (
    AcknowledgeLockRequest,
    EmergencyLockStatus,
    IncidentCreateRequest,
    IncidentDetail,
    IncidentSummary,
    NotifyContactsRequest,
    ScamDnaCampaignSchema,
    ScamDnaLandscapeResponse,
    ScamIntelligenceReport,
    TrustedContactCreateRequest,
    TrustedContactRegisterRequest,
    TrustedContactRegisterResponse,
    TrustedContactSchema,
)
from app.schemas.verification import (
    VerificationChallengeResponse,
    VerificationCreateRequest,
    VerificationPairRequest,
    VerificationRespondRequest,
    VerificationStatusResponse,
)
from app.security.rate_limit import rate_limit
from app.security.validation import validate_and_read_upload
from app.services.ai_analyzer import analyze_communication_async
from app.services.evidence_export import build_incident_pdf
from app.services.incident_service import (
    acknowledge_emergency_lock,
    attach_evidence_to_incident,
    create_incident,
    create_trusted_contact,
    delete_trusted_contact,
    get_dashboard_stats,
    get_incident,
    get_incident_protection,
    list_incidents,
    list_trusted_contacts,
    notify_trusted_contacts,
)
from app.services.media_processor import get_media_capabilities, inspect_media_bytes
from app.services.red_team_arena import RedTeamEvaluationResponse, run_red_team_evaluation
from app.services.request_dna import build_request_dna
from app.services.scam_dna_engine import build_scam_dna_landscape
from app.services.scam_intelligence import analyze_related_scam_patterns
from app.services.stopline_engine import build_stopline_assessment
from app.services.trust_circle_service import (
    create_trust_circle_contact,
    list_trust_circle_contacts,
    register_trust_circle_contact,
    revoke_trust_circle_contact,
)
from app.services.verification_service import (
    create_challenge,
    get_challenge,
    get_challenge_status,
    list_challenges,
    pair_challenge,
    respond_to_challenge,
)

router = APIRouter(prefix="/api", tags=["AEGIS"])


@router.get("/health")
def health_check():
    settings = get_settings()
    db_kind = "postgresql" if settings.normalized_database_url.startswith("postgresql") else "sqlite"
    return {
        "status": "ok",
        "app": settings.app_name,
        "version": settings.app_version,
        "gemini_configured": bool(settings.gemini_api_key.strip()),
        "database_engine": db_kind,
        "force_demo_mode": settings.force_demo_mode,
        "media_capabilities": get_media_capabilities(),
    }


async def _run_analysis_pipeline(
    db: Session,
    transcript: str,
    url: str,
    claimed_identity: str,
    requested_action: str,
    requester_session_id: str,
    use_demo_fallback: bool,
    auto_save_incident: bool,
    file: UploadFile | None,
    allowed_kinds: set[str] | None = None,
) -> AnalyzeResponse:
    t_start = time.perf_counter()
    settings = get_settings()
    clean_url = url.strip()
    clean_transcript = transcript.strip()
    if clean_url and clean_url not in clean_transcript:
        clean_transcript = f"{clean_transcript}\nSuspicious URL: {clean_url}".strip() if clean_transcript else f"Suspicious URL submitted: {clean_url}"
    clean_identity = claimed_identity.strip()
    clean_action = requested_action.strip()

    if not clean_transcript and (file is None or not file.filename):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide a suspicious transcript, URL, or valid media file.",
        )

    media_result = None
    media_bytes = None
    media_info = None
    input_type = "url" if (clean_url and not transcript.strip()) else "transcript"

    if file is not None and file.filename:
        safe_name, media_kind, mime_type, content = await validate_and_read_upload(
            file, max_bytes=settings.max_upload_bytes, allowed_kinds=allowed_kinds
        )
        media_bytes = content
        media_result = await asyncio.to_thread(
            inspect_media_bytes,
            content=content,
            filename=safe_name,
            media_kind=media_kind,
            mime_type=mime_type,
            upload_dir=settings.upload_dir,
            timeout_seconds=settings.processing_timeout_seconds,
        )
        media_info = {
            "filename": safe_name,
            "media_kind": media_kind,
            "mime_type": mime_type,
            "size_bytes": len(content),
        }
        input_type = "mixed" if clean_transcript else media_kind

    exec_result = await analyze_communication_async(
        transcript=clean_transcript,
        claimed_identity_input=clean_identity,
        requested_action_input=clean_action,
        media_result=media_result,
        media_bytes=media_bytes,
        force_simulated=use_demo_fallback,
    )

    correlated_notes: list[str] = []
    if clean_transcript:
        correlated_notes.append(f"[TEXT] Submitted Content: {clean_transcript[:180]}")
    if media_info:
        correlated_notes.append(
            f"[{media_info['media_kind'].upper()}] {media_info['filename']} ({media_info['mime_type']})"
        )

    stopline = build_stopline_assessment(
        analysis=exec_result.analysis,
        transcript=clean_transcript,
        claimed_identity_input=clean_identity,
        requested_action_input=clean_action,
        analysis_source=exec_result.analysis_source,
        media_result=media_result,
        correlated_media_evidence=correlated_notes,
    )
    exec_result.analysis.risk_score = stopline.risk_score
    exec_result.analysis.risk_category = stopline.risk_severity

    request_dna = build_request_dna(exec_result.analysis, verification_status="UNVERIFIED")
    incident_id = None

    if auto_save_incident:
        created = create_incident(
            db,
            IncidentCreateRequest(
                input_type=input_type,  # type: ignore[arg-type]
                claimed_identity_input=clean_identity,
                requested_action_input=clean_action,
                transcript_text=clean_transcript or (media_result.optional_transcript if media_result else ""),
                original_transcript=exec_result.analysis.original_transcript or clean_transcript,
                detected_language=exec_result.analysis.detected_language,
                detected_language_name=exec_result.analysis.detected_language_name,
                media_filename=media_info["filename"] if media_info else None,  # type: ignore[arg-type]
                media_mime_type=media_info["mime_type"] if media_info else None,  # type: ignore[arg-type]
                media_size_bytes=media_info["size_bytes"] if media_info else None,  # type: ignore[arg-type]
                analysis=exec_result.analysis,
                request_dna=request_dna,
                stopline=stopline,
                analysis_source=exec_result.analysis_source,
                is_simulated=exec_result.is_simulated,
                requester_session_id=requester_session_id or None,
            ),
        )
        incident_id = created.id

    elapsed_ms = int((time.perf_counter() - t_start) * 1000)
    return AnalyzeResponse(
        analysis=exec_result.analysis,
        request_dna=request_dna,
        stopline=stopline,
        analysis_source=exec_result.analysis_source,
        is_simulated=exec_result.is_simulated,
        fallback_reason=exec_result.fallback_reason,
        input_type=input_type,  # type: ignore[arg-type]
        media_info=media_info,
        incident_id=incident_id,
        processing_ms=elapsed_ms,
    )


@router.post("/analyze", response_model=AnalyzeResponse, dependencies=[Depends(rate_limit("analyze"))])
async def analyze_endpoint(
    transcript: str = Form(default=""),
    url: str = Form(default=""),
    claimed_identity: str = Form(default=""),
    requested_action: str = Form(default=""),
    requester_session_id: str = Form(default=""),
    use_demo_fallback: bool = Form(default=False),
    auto_save_incident: bool = Form(default=False),
    file: Optional[UploadFile] = File(default=None),
    db: Session = Depends(get_db),
):
    return await _run_analysis_pipeline(
        db=db,
        transcript=transcript,
        url=url,
        claimed_identity=claimed_identity,
        requested_action=requested_action,
        requester_session_id=requester_session_id,
        use_demo_fallback=use_demo_fallback,
        auto_save_incident=auto_save_incident,
        file=file,
    )


@router.post("/analyze/audio", response_model=AnalyzeResponse, dependencies=[Depends(rate_limit("analyze_audio"))])
async def analyze_audio_endpoint(
    transcript: str = Form(default=""),
    claimed_identity: str = Form(default=""),
    requested_action: str = Form(default=""),
    requester_session_id: str = Form(default=""),
    use_demo_fallback: bool = Form(default=False),
    auto_save_incident: bool = Form(default=True),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    return await _run_analysis_pipeline(
        db=db,
        transcript=transcript,
        url="",
        claimed_identity=claimed_identity,
        requested_action=requested_action,
        requester_session_id=requester_session_id,
        use_demo_fallback=use_demo_fallback,
        auto_save_incident=auto_save_incident,
        file=file,
        allowed_kinds={"audio"},
    )


@router.post("/analyze/video", response_model=AnalyzeResponse, dependencies=[Depends(rate_limit("analyze_video"))])
async def analyze_video_endpoint(
    transcript: str = Form(default=""),
    claimed_identity: str = Form(default=""),
    requested_action: str = Form(default=""),
    requester_session_id: str = Form(default=""),
    use_demo_fallback: bool = Form(default=False),
    auto_save_incident: bool = Form(default=True),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    return await _run_analysis_pipeline(
        db=db,
        transcript=transcript,
        url="",
        claimed_identity=claimed_identity,
        requested_action=requested_action,
        requester_session_id=requester_session_id,
        use_demo_fallback=use_demo_fallback,
        auto_save_incident=auto_save_incident,
        file=file,
        allowed_kinds={"video"},
    )


@router.post("/incidents", response_model=IncidentDetail, status_code=status.HTTP_201_CREATED)
def create_incident_endpoint(payload: IncidentCreateRequest, db: Session = Depends(get_db)):
    return create_incident(db, payload)


@router.get("/incidents", response_model=list[IncidentSummary])
def list_incidents_endpoint(
    risk_category: Optional[str] = Query(default=None),
    verification_status: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    return list_incidents(db, risk_category=risk_category, verification_status=verification_status)


@router.get("/incidents/{incident_id}", response_model=IncidentDetail)
def get_incident_endpoint(incident_id: str, db: Session = Depends(get_db)):
    return get_incident(db, incident_id)


@router.get("/incidents/{incident_id}/report")
def get_incident_report_endpoint(incident_id: str, db: Session = Depends(get_db)):
    detail = get_incident(db, incident_id)
    scam_intel = analyze_related_scam_patterns(db, incident_id)
    return {
        "report_version": "2.0",
        "generated_at": detail.updated_at.isoformat(),
        "incident": detail.model_dump(mode="json"),
        "scam_intelligence": scam_intel.model_dump(mode="json"),
    }


@router.get("/incidents/{incident_id}/export")
def export_incident_endpoint(
    incident_id: str,
    format: str = Query(default="json", pattern="^(json|pdf)$"),
    db: Session = Depends(get_db),
):
    detail = get_incident(db, incident_id)
    scam_intel = analyze_related_scam_patterns(db, incident_id)
    if format == "pdf":
        pdf_bytes = build_incident_pdf(detail, scam_intel)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="{incident_id}_aegis_report.pdf"'},
        )
    report_payload = {
        "report_version": "2.0",
        "incident": detail.model_dump(mode="json"),
        "scam_intelligence": scam_intel.model_dump(mode="json"),
    }
    return Response(
        content=json.dumps(report_payload, indent=2),
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="{incident_id}_aegis_report.json"'},
    )


@router.get("/incidents/{incident_id}/related", response_model=ScamIntelligenceReport)
def get_related_incidents_endpoint(incident_id: str, db: Session = Depends(get_db)):
    get_incident(db, incident_id)  # Ensure 404 if missing
    return analyze_related_scam_patterns(db, incident_id)


@router.get("/incidents/{incident_id}/protection", response_model=EmergencyLockStatus)
def get_incident_protection_endpoint(incident_id: str, db: Session = Depends(get_db)):
    return get_incident_protection(db, incident_id)


@router.post("/incidents/{incident_id}/acknowledge", response_model=EmergencyLockStatus)
def acknowledge_lock_endpoint(
    incident_id: str,
    payload: AcknowledgeLockRequest,
    db: Session = Depends(get_db),
):
    return acknowledge_emergency_lock(db, incident_id, payload)


@router.post("/incidents/{incident_id}/notify-contacts", response_model=IncidentDetail)
def notify_contacts_endpoint(
    incident_id: str,
    payload: NotifyContactsRequest,
    db: Session = Depends(get_db),
):
    return notify_trusted_contacts(db, incident_id, payload)


@router.post(
    "/verification/create",
    response_model=VerificationChallengeResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("ver_create"))],
)
def create_verification_endpoint(payload: VerificationCreateRequest, request: Request, db: Session = Depends(get_db)):
    if not payload.frontend_origin:
        origin = request.headers.get("origin")
        if origin:
            payload.frontend_origin = origin
    return create_challenge(db, payload)


@router.get("/verification/pending", response_model=list[VerificationChallengeResponse])
def list_verification_challenges_endpoint(
    only_pending: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    return list_challenges(db, only_pending=only_pending)


@router.get("/verification/{challenge_id}", response_model=VerificationChallengeResponse)
def get_verification_endpoint(challenge_id: str, request: Request, db: Session = Depends(get_db)):
    origin = request.headers.get("origin")
    return get_challenge(db, challenge_id, frontend_origin=origin)


@router.get("/verification/{challenge_id}/status", response_model=VerificationStatusResponse)
def get_verification_status_endpoint(challenge_id: str, db: Session = Depends(get_db)):
    return get_challenge_status(db, challenge_id)


@router.post(
    "/verification/{challenge_id}/pair",
    response_model=VerificationChallengeResponse,
    dependencies=[Depends(rate_limit("ver_pair"))],
)
def pair_verification_endpoint(
    challenge_id: str,
    payload: VerificationPairRequest,
    db: Session = Depends(get_db),
):
    return pair_challenge(db, challenge_id, payload)


@router.post(
    "/verification/{challenge_id}/respond",
    response_model=VerificationChallengeResponse,
    dependencies=[Depends(rate_limit("ver_respond"))],
)
def respond_verification_endpoint(
    challenge_id: str,
    payload: VerificationRespondRequest,
    contact_auth_token: Optional[str] = Header(default=None, alias="X-Trust-Contact-Token"),
    db: Session = Depends(get_db),
):
    return respond_to_challenge(db, challenge_id, payload, header_contact_token=contact_auth_token)


@router.get("/dashboard/stats", response_model=DashboardStatsResponse)
def dashboard_stats_endpoint(db: Session = Depends(get_db)):
    return get_dashboard_stats(db)


@router.get("/contacts", response_model=list[TrustedContactSchema])
def list_contacts_endpoint(request: Request, db: Session = Depends(get_db)):
    return list_trust_circle_contacts(db, frontend_origin=request.headers.get("origin"))


@router.post("/contacts", response_model=TrustedContactSchema, status_code=status.HTTP_201_CREATED)
def create_contact_endpoint(payload: TrustedContactCreateRequest, request: Request, db: Session = Depends(get_db)):
    return create_trust_circle_contact(db, payload, frontend_origin=request.headers.get("origin"))


@router.delete("/contacts/{contact_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_contact_endpoint(contact_id: str, db: Session = Depends(get_db)):
    delete_trusted_contact(db, contact_id)


# --- PART 1: AEGIS Trust Circle Endpoints ---


@router.get("/trust-circle/contacts", response_model=list[TrustedContactSchema])
def trust_circle_list_endpoint(request: Request, db: Session = Depends(get_db)):
    return list_trust_circle_contacts(db, frontend_origin=request.headers.get("origin"))


@router.post(
    "/trust-circle/contacts",
    response_model=TrustedContactSchema,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("tc_invite"))],
)
def trust_circle_create_endpoint(
    payload: TrustedContactCreateRequest, request: Request, db: Session = Depends(get_db)
):
    return create_trust_circle_contact(db, payload, frontend_origin=request.headers.get("origin"))


@router.post(
    "/trust-circle/contacts/register",
    response_model=TrustedContactRegisterResponse,
    dependencies=[Depends(rate_limit("tc_register"))],
)
def trust_circle_register_endpoint(payload: TrustedContactRegisterRequest, db: Session = Depends(get_db)):
    return register_trust_circle_contact(db, payload)


@router.post("/trust-circle/contacts/{contact_id}/revoke", response_model=TrustedContactSchema)
def trust_circle_revoke_endpoint(contact_id: str, db: Session = Depends(get_db)):
    return revoke_trust_circle_contact(db, contact_id)


# --- PART 2: AEGIS Scam DNA Intelligence Endpoints ---


@router.get("/scam-dna/graph", response_model=ScamDnaLandscapeResponse)
def scam_dna_graph_endpoint(
    search: Optional[str] = Query(default=None),
    indicator_type: Optional[str] = Query(default=None),
    confidence_filter: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    return build_scam_dna_landscape(
        db,
        search=search,
        indicator_type=indicator_type,
        confidence_filter=confidence_filter,
    )


@router.get("/scam-dna/campaigns", response_model=list[ScamDnaCampaignSchema])
def scam_dna_campaigns_endpoint(db: Session = Depends(get_db)):
    return build_scam_dna_landscape(db).campaigns


# --- PART 3: Multi-Media Incident Evidence Correlation & Red-Team Arena ---


@router.post(
    "/incidents/{incident_id}/attach-evidence",
    response_model=IncidentDetail,
    dependencies=[Depends(rate_limit("attach_evidence"))],
)
async def attach_evidence_endpoint(
    incident_id: str,
    note_or_url: str = Form(default=""),
    file: Optional[UploadFile] = File(default=None),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    media_result = None
    media_info = None
    if file is not None and file.filename:
        safe_name, media_kind, mime_type, content = await validate_and_read_upload(
            file, max_bytes=settings.max_upload_bytes
        )
        media_result = await asyncio.to_thread(
            inspect_media_bytes,
            content=content,
            filename=safe_name,
            media_kind=media_kind,
            mime_type=mime_type,
            upload_dir=settings.upload_dir,
            timeout_seconds=settings.processing_timeout_seconds,
        )
        media_info = {
            "filename": safe_name,
            "media_kind": media_kind,
            "mime_type": mime_type,
            "size_bytes": len(content),
        }
    return attach_evidence_to_incident(
        db,
        incident_id=incident_id,
        note_or_url=note_or_url,
        media_result=media_result,
        media_info=media_info,
    )


@router.post("/red-team/run", response_model=RedTeamEvaluationResponse, dependencies=[Depends(rate_limit("red_team"))])
def run_red_team_arena_endpoint():
    return run_red_team_evaluation()
