"""Module C: Request DNA generator (request characteristics fingerprint, non-biometric)."""

from app.schemas.analysis import RequestDNA, ThreatAnalysisResult, VerificationStatus
from app.security.tokens import generate_dna_id


def build_request_dna(
    analysis: ThreatAnalysisResult,
    verification_status: VerificationStatus = "UNVERIFIED",
    existing_dna_id: str | None = None,
) -> RequestDNA:
    """Transform a ThreatAnalysisResult into a structured Request DNA object."""
    dna_id = existing_dna_id or generate_dna_id(
        analysis.claimed_identity,
        analysis.requested_action,
        analysis.financial_amount,
    )

    amount_or_sensitive = analysis.financial_amount or (
        ", ".join(analysis.credential_or_payment_requests[:2])
        if analysis.credential_or_payment_requests
        else "No explicit financial amount or credential specified"
    )

    if analysis.secrecy_required:
        secrecy_summary = (
            analysis.secrecy_instructions[0]
            if analysis.secrecy_instructions
            else "Secrecy or isolation instruction detected"
        )
    else:
        secrecy_summary = "No explicit secrecy instruction detected"

    indicators: list[str] = []
    if analysis.urgency_tactics:
        indicators.append(f"Urgency ({analysis.urgency_level}): {analysis.urgency_tactics[0]}")
    if analysis.emotional_manipulation:
        indicators.append(
            f"Emotional Pressure ({analysis.emotional_pressure_level}): {analysis.emotional_manipulation[0]}"
        )
    if analysis.secrecy_required:
        indicators.append(f"Secrecy Required: {secrecy_summary}")
    for req in analysis.credential_or_payment_requests[:2]:
        indicators.append(f"Sensitive Request: {req}")
    for inc in analysis.suspicious_inconsistencies[:2]:
        indicators.append(f"Inconsistency: {inc}")

    if not indicators:
        indicators.append("No elevated social-engineering indicators extracted")

    return RequestDNA(
        dna_id=dna_id,
        claimed_sender=analysis.claimed_identity,
        requested_action=analysis.requested_action,
        amount_or_sensitive_info=amount_or_sensitive,
        urgency_level=analysis.urgency_level,
        emotional_pressure_level=analysis.emotional_pressure_level,
        secrecy_requirement=analysis.secrecy_required,
        secrecy_summary=secrecy_summary,
        risk_indicators=indicators,
        verification_status=verification_status,
    )
