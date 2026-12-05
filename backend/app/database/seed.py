"""Seed initial realistic sample incidents into SQLite on first run (if empty)."""

from datetime import datetime, timedelta, timezone
import json
from sqlalchemy.orm import Session

from app.models.db_models import Incident, IncidentEvent, RequestDNARecord, VerificationChallenge
from app.schemas.analysis import MediaAuthenticityIndicators, ThreatAnalysisResult
from app.security.tokens import (
    generate_challenge_id,
    generate_event_id,
    generate_incident_id,
    generate_pairing_code,
    generate_short_code,
)
from app.services.request_dna import build_request_dna
from app.services.scam_dna_engine import extract_and_store_indicators


def seed_sample_incidents_if_empty(db: Session) -> None:
    """Populate synthetic sample demonstration records only when the incidents table is empty."""
    if db.query(Incident).count() > 0:
        return

    now = datetime.now(timezone.utc)

    samples = [
        {
            "title": "Sample: Cloned Executive Voice — Urgent Vendor Wire",
            "input_type": "audio",
            "claimed_identity_input": "Vikram Mehta (Managing Director)",
            "requested_action_input": "Wire ₹2,50,000 to new supplier account",
            "transcript": "I am in a board meeting and cannot take calls. Please wire ₹2,50,000 to urgent.desk@okaxis or check verify-corp-portal.example immediately before 4 PM. Keep this confidential until the acquisition closes.",
            "media_filename": "sample_ceo_voicenote.mp3",
            "media_mime_type": "audio/mpeg",
            "media_size_bytes": 184320,
            "ver_status": "DENIED_IMPERSONATION",
            "decision": "DENY",
            "minutes_ago": 140,
            "analysis": ThreatAnalysisResult(
                claimed_identity="Vikram Mehta (Managing Director)",
                requested_action="Wire ₹2,50,000 to unverified supplier account",
                financial_amount="₹2,50,000",
                urgency_level="HIGH",
                urgency_tactics=["Imposes tight deadline ('before 4 PM')", "Claims inability to take callback ('in a board meeting')"],
                emotional_pressure_level="MEDIUM",
                emotional_manipulation=["Leverages executive authority to discourage questioning"],
                secrecy_required=True,
                secrecy_instructions=["Keep this confidential until the acquisition closes"],
                credential_or_payment_requests=["Wire transfer of ₹2,50,000"],
                suspicious_inconsistencies=["Requests bypassing standard finance approval using secrecy pretext."],
                recommended_protective_action="Do not execute the wire transfer. Verify directly with Vikram Mehta via corporate directory.",
                risk_score=91,
                risk_category="CRITICAL",
                summary="Sample record: High-confidence social engineering attempt impersonating an executive to bypass payment controls.",
                transcript_excerpt="I am in a board meeting and cannot take calls. Please wire ₹2,50,000 to this updated vendor account immediately before 4 PM.",
                media_authenticity_indicators=MediaAuthenticityIndicators(
                    media_analyzed=True,
                    media_type="audio",
                    status="inconclusive_indicators",
                    indicators=["Sample demo record: audio uploaded; AI models cannot conclusively confirm synthetic voice cloning."],
                    technical_metadata={"filename": "sample_ceo_voicenote.mp3", "size_kb": 180.0},
                ),
            ),
        },
        {
            "title": "Sample: Bank Security Alert — OTP Verification Request",
            "input_type": "transcript",
            "claimed_identity_input": "HDFC Fraud Desk",
            "requested_action_input": "Share 6-digit OTP to cancel unauthorized debit",
            "transcript": "Your account shows an international debit of ₹85,000. Call +91-98765-01420 or visit verify-hdfc-alert.example and read back the 6-digit OTP sent to your phone right now to block the charge.",
            "media_filename": None,
            "media_mime_type": None,
            "media_size_bytes": None,
            "ver_status": "EXPIRED_UNVERIFIED",
            "decision": None,
            "minutes_ago": 65,
            "analysis": ThreatAnalysisResult(
                claimed_identity="Bank Fraud Desk Representative",
                requested_action="Disclose 6-digit OTP code",
                financial_amount="₹85,000",
                urgency_level="CRITICAL",
                urgency_tactics=["Claims active unauthorized debit", "Demands immediate OTP disclosure ('right now')"],
                emotional_pressure_level="HIGH",
                emotional_manipulation=["Creates panic over imminent financial loss"],
                secrecy_required=False,
                secrecy_instructions=[],
                credential_or_payment_requests=["6-digit One-Time Password (OTP)"],
                suspicious_inconsistencies=["Legitimate banks never ask customers to read back an OTP to cancel a transaction."],
                recommended_protective_action="Never share OTPs. Hang up and call the official number printed on the back of your card.",
                risk_score=88,
                risk_category="CRITICAL",
                summary="Sample record: Credential-harvesting impersonation demanding an OTP under fear of account debit.",
                transcript_excerpt="Your account shows an international debit of ₹85,000. Read back the 6-digit OTP sent to your phone right now...",
                media_authenticity_indicators=MediaAuthenticityIndicators(
                    media_analyzed=False,
                    media_type="none",
                    status="not_applicable",
                    indicators=[],
                    disclaimer="Transcript-only submission: no audio or video file was supplied.",
                ),
            ),
        },
        {
            "title": "Sample: Routine Family Check-In — Approved",
            "input_type": "transcript",
            "claimed_identity_input": "Ananya (Sister)",
            "requested_action_input": "Confirm dinner pickup for ₹1,200 order",
            "transcript": "Hey, I ordered groceries and dinner for tonight. Can you pay ₹1,200 at the gate if I'm stuck in traffic? Call me whenever you're free.",
            "media_filename": None,
            "media_mime_type": None,
            "media_size_bytes": None,
            "ver_status": "VERIFIED_APPROVED",
            "decision": "APPROVE",
            "minutes_ago": 30,
            "analysis": ThreatAnalysisResult(
                claimed_identity="Ananya (Sister)",
                requested_action="Confirm ₹1,200 grocery/dinner gate payment",
                financial_amount="₹1,200",
                urgency_level="LOW",
                urgency_tactics=[],
                emotional_pressure_level="NONE",
                emotional_manipulation=[],
                secrecy_required=False,
                secrecy_instructions=[],
                credential_or_payment_requests=["₹1,200 cash/payment on delivery"],
                suspicious_inconsistencies=[],
                recommended_protective_action="Low behavioral risk, but AEGIS still requires independent verification before authorization.",
                risk_score=18,
                risk_category="LOW",
                summary="Sample record: Low-risk routine request explicitly authorized via trusted identity session.",
                transcript_excerpt="Hey, I ordered groceries and dinner for tonight. Can you pay ₹1,200 at the gate if I'm stuck in traffic?",
                media_authenticity_indicators=MediaAuthenticityIndicators(
                    media_analyzed=False,
                    media_type="none",
                    status="not_applicable",
                    indicators=[],
                    disclaimer="Transcript-only submission: no audio or video file was supplied.",
                ),
            ),
        },
        {
            "title": "Sample: Synthetic Follow-Up Bank Alert — Shared Domain & Phone",
            "input_type": "transcript",
            "claimed_identity_input": "HDFC Fraud Desk",
            "requested_action_input": "Verify KYC via phishing link & share OTP",
            "transcript": "Urgent alert: Your KYC is suspended. Open verify-hdfc-alert.example or call +91-98765-01420 immediately and share OTP to avoid account freeze.",
            "media_filename": None,
            "media_mime_type": None,
            "media_size_bytes": None,
            "ver_status": "DENIED_IMPERSONATION",
            "decision": "DENY",
            "minutes_ago": 50,
            "analysis": ThreatAnalysisResult(
                claimed_identity="Bank Fraud Desk Representative",
                requested_action="Submit KYC & OTP via external domain",
                financial_amount="₹85,000",
                urgency_level="CRITICAL",
                urgency_tactics=["Threatens account freeze unless resolved immediately"],
                emotional_pressure_level="HIGH",
                emotional_manipulation=["Creates panic over imminent account suspension"],
                secrecy_required=False,
                secrecy_instructions=[],
                credential_or_payment_requests=["One-Time Password (OTP)", "External domain login"],
                suspicious_inconsistencies=["Non-official domain verify-hdfc-alert.example requested for KYC verification."],
                recommended_protective_action="Do not open external KYC links. Contact your bank via its official app or helpline.",
                risk_score=86,
                risk_category="CRITICAL",
                summary="Synthetic demo record: Shares suspicious domain and callback phone number with earlier bank OTP alert.",
                transcript_excerpt="Urgent alert: Your KYC is suspended. Open verify-hdfc-alert.example or call +91-98765-01420...",
                media_authenticity_indicators=MediaAuthenticityIndicators(
                    media_analyzed=False,
                    media_type="none",
                    status="not_applicable",
                    indicators=[],
                    disclaimer="Transcript-only submission: no audio or video file was supplied.",
                ),
            ),
        },
        {
            "title": "Sample: Synthetic Emergency Transfer — Shared UPI Handle",
            "input_type": "transcript",
            "claimed_identity_input": "Vikram Mehta (Managing Director)",
            "requested_action_input": "Transfer ₹40,000 to urgent.desk@okaxis",
            "transcript": "I'm in trouble during transit and urgently need ₹40,000. Please transfer immediately to urgent.desk@okaxis. Don't tell anyone in the office.",
            "media_filename": None,
            "media_mime_type": None,
            "media_size_bytes": None,
            "ver_status": "REPORTED_SUSPICIOUS",
            "decision": "REPORT_SUSPICIOUS",
            "minutes_ago": 18,
            "analysis": ThreatAnalysisResult(
                claimed_identity="Vikram Mehta (Managing Director)",
                requested_action="Transfer ₹40,000 to urgent.desk@okaxis",
                financial_amount="₹40,000",
                urgency_level="CRITICAL",
                urgency_tactics=["Claims urgent trouble requiring immediate transfer"],
                emotional_pressure_level="HIGH",
                emotional_manipulation=["Appeals to panic and executive authority"],
                secrecy_required=True,
                secrecy_instructions=["Don't tell anyone in the office"],
                credential_or_payment_requests=["UPI payment to urgent.desk@okaxis"],
                suspicious_inconsistencies=["Requests secrecy around urgent UPI transfer to external handle."],
                recommended_protective_action="Do not transfer funds. Verify independently via Trust Circle or official directory.",
                risk_score=93,
                risk_category="CRITICAL",
                summary="Synthetic demo record: Shares UPI payment identifier with earlier executive voice-impersonation incident.",
                transcript_excerpt="I'm in trouble during transit and urgently need ₹40,000. Please transfer immediately to urgent.desk@okaxis...",
                media_authenticity_indicators=MediaAuthenticityIndicators(
                    media_analyzed=False,
                    media_type="none",
                    status="not_applicable",
                    indicators=[],
                    disclaimer="Transcript-only submission: no audio or video file was supplied.",
                ),
            ),
        },
    ]

    for item in samples:
        created = now - timedelta(minutes=item["minutes_ago"])
        analysis: ThreatAnalysisResult = item["analysis"]
        dna = build_request_dna(analysis, verification_status=item["ver_status"])
        inc_id = generate_incident_id()
        inc = Incident(
            id=inc_id,
            title=item["title"],
            input_type=item["input_type"],
            claimed_identity_input=item["claimed_identity_input"],
            requested_action_input=item["requested_action_input"],
            transcript_text=item["transcript"],
            original_transcript=item["transcript"],
            detected_language="en",
            detected_language_name="English",
            media_filename=item["media_filename"],
            media_mime_type=item["media_mime_type"],
            media_size_bytes=item["media_size_bytes"],
            claimed_identity=analysis.claimed_identity,
            requested_action=analysis.requested_action,
            financial_amount=analysis.financial_amount,
            risk_score=analysis.risk_score,
            risk_category=analysis.risk_category,
            analysis_json=analysis.model_dump_json(),
            request_dna_json=dna.model_dump_json(),
            dna_id=dna.dna_id,
            analysis_source="simulated_fallback",
            is_simulated=True,
            is_sample_data=True,
            verification_status=item["ver_status"],
            requester_session_id="sample-requester-session",
            created_at=created,
            updated_at=created,
        )
        db.add(inc)

        ch_status = (
            "DENIED"
            if item["ver_status"] == "DENIED_IMPERSONATION"
            else "SUSPICIOUS"
            if item["ver_status"] == "REPORTED_SUSPICIOUS"
            else "APPROVED"
            if item["ver_status"] == "VERIFIED_APPROVED"
            else "EXPIRED"
        )
        ch = VerificationChallenge(
            challenge_id=generate_challenge_id(),
            short_code=generate_short_code(),
            incident_id=inc_id,
            claimed_identity=analysis.claimed_identity,
            requested_action=analysis.requested_action,
            financial_amount=analysis.financial_amount,
            challenge_prompt=(
                f"Your identity ({analysis.claimed_identity}) is being used to request: "
                f"{analysis.requested_action}. Did you personally authorize this request?"
            ),
            request_snapshot_json=json.dumps({"incident_id": inc_id, "dna_id": dna.dna_id, "sample": True}),
            pairing_code=generate_pairing_code(),
            requester_session_id="sample-requester-session",
            responder_session_id="sample-trusted-session" if item["decision"] else None,
            responder_label="Sample Trusted Session" if item["decision"] else None,
            status=ch_status,
            is_used=bool(item["decision"]),
            decision=item["decision"],
            created_at=created,
            expires_at=created + timedelta(minutes=5),
            responded_at=(created + timedelta(minutes=1)) if item["decision"] else None,
        )
        db.add(ch)
        db.flush()
        extract_and_store_indicators(db, inc)
        db.add(
            RequestDNARecord(
                dna_id=dna.dna_id,
                incident_id=inc_id,
                claimed_sender=dna.claimed_sender,
                requested_action=dna.requested_action,
                amount_or_sensitive_info=dna.amount_or_sensitive_info,
                urgency_level=dna.urgency_level,
                emotional_pressure_level=dna.emotional_pressure_level,
                secrecy_requirement=dna.secrecy_requirement,
                verification_status=item["ver_status"],
                dna_json=dna.model_dump_json(),
                created_at=created,
            )
        )
        db.add(
            IncidentEvent(
                id=generate_event_id(),
                incident_id=inc_id,
                event_type="INCIDENT_CREATED",
                actor="sample-seeder",
                summary=f"Sample incident seeded ({analysis.risk_category} {analysis.risk_score}/100).",
                created_at=created,
            )
        )

    db.commit()
