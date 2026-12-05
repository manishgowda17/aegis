"""Deterministic multilingual risk scoring calibration and simulated demo analyzer fallback."""

import re

from app.schemas.analysis import MediaAuthenticityIndicators, ThreatAnalysisResult
from app.services.media_processor import MediaInspectionResult
from app.services.multilingual import LANGUAGE_PACKS, detect_language

AMOUNT_PATTERN = re.compile(
    r"(?:₹|rs\.?|inr|\$|usd|eur|€|£)\s?[\d,]+(?:\.\d{1,2})?|\b[\d,]{3,}\s?(?:rupees|dollars|inr|usd|ರೂಪಾಯಿ|रुपये)\b",
    re.IGNORECASE,
)


def score_to_category(score: int) -> str:
    if score >= 85:
        return "CRITICAL"
    if score >= 60:
        return "HIGH"
    if score >= 30:
        return "MEDIUM"
    return "LOW"


def _level_from_count(count: int, base_high: bool = False) -> str:
    if count >= 3 or (count >= 2 and base_high):
        return "CRITICAL"
    if count == 2:
        return "HIGH"
    if count == 1:
        return "MEDIUM"
    return "NONE"


def _keyword_matches(kw: str, lower_text: str, raw_text: str) -> bool:
    """Use word boundaries for short/ASCII tokens so 'pin' never falsely matches 'shopping'."""
    if kw.isascii() and kw.replace(" ", "").isalpha():
        return bool(re.search(rf"\b{re.escape(kw)}\b", lower_text))
    return kw in lower_text or kw in raw_text


def run_deterministic_analysis(
    transcript: str,
    claimed_identity_input: str,
    requested_action_input: str,
    media_result: MediaInspectionResult | None = None,
) -> ThreatAnalysisResult:
    """Produce a transparent, deterministic multilingual threat analysis when Gemini is unavailable or in demo mode."""
    combined_text = " ".join(
        part.strip()
        for part in [
            transcript,
            media_result.optional_transcript if media_result else "",
            requested_action_input,
        ]
        if part and part.strip()
    )
    lang_code, lang_name = detect_language(combined_text)
    lower = combined_text.lower()

    amount_match = AMOUNT_PATTERN.search(combined_text)
    financial_amount = amount_match.group(0).strip() if amount_match else None

    urgency_tactics: list[str] = []
    secrecy_instructions: list[str] = []
    emotional_manipulation: list[str] = []
    credential_requests: list[str] = []

    for pack in LANGUAGE_PACKS.values():
        for kw, desc in pack.urgency_keywords:
            if _keyword_matches(kw, lower, combined_text):
                urgency_tactics.append(desc)
        for kw, desc in pack.secrecy_keywords:
            if _keyword_matches(kw, lower, combined_text):
                secrecy_instructions.append(desc)
        for kw, desc in pack.emotional_keywords:
            if _keyword_matches(kw, lower, combined_text):
                emotional_manipulation.append(desc)
        for kw, desc in pack.credential_keywords:
            if _keyword_matches(kw, lower, combined_text):
                credential_requests.append(desc)

    urgency_tactics = list(dict.fromkeys(urgency_tactics))
    secrecy_instructions = list(dict.fromkeys(secrecy_instructions))
    emotional_manipulation = list(dict.fromkeys(emotional_manipulation))
    credential_requests = list(dict.fromkeys(credential_requests))

    secrecy_required = len(secrecy_instructions) > 0
    urgency_level = _level_from_count(len(urgency_tactics), base_high=bool(financial_amount))
    emotional_level = _level_from_count(len(emotional_manipulation), base_high=secrecy_required)

    score = 12
    score += min(30, len(urgency_tactics) * 14)
    score += min(25, len(secrecy_instructions) * 20)
    score += min(20, len(emotional_manipulation) * 10)
    score += min(25, len(credential_requests) * 12)
    if financial_amount:
        score += 14
    if media_result and not transcript.strip() and not media_result.optional_transcript:
        score = max(score, 44 if requested_action_input.strip() else 36)
    score = max(0, min(100, score))

    risk_category = score_to_category(score)
    claimed_identity = (
        claimed_identity_input.strip()
        or _infer_claimed_identity(combined_text, lower)
        or "Unknown / Unspecified Sender"
    )

    if requested_action_input.strip():
        requested_action = requested_action_input.strip()
    elif financial_amount:
        requested_action = f"Transfer {financial_amount}"
    elif credential_requests:
        requested_action = credential_requests[0]
    elif combined_text:
        requested_action = "Unverified high-priority request (review transcript)"
    else:
        requested_action = "Media-only submission pending independent identity verification"

    inconsistencies: list[str] = []
    if secrecy_required and (financial_amount or credential_requests):
        inconsistencies.append(
            "High-value request paired with explicit secrecy instructions, a classic impersonation isolation tactic."
        )
    if urgency_tactics and (financial_amount or credential_requests):
        inconsistencies.append(
            "Artificial urgency prevents standard out-of-band callback verification with the genuine person."
        )
    if media_result and not transcript.strip() and not media_result.optional_transcript:
        inconsistencies.append(
            "Media submitted without spoken transcript; behavioral content requires transcription or live multimodal inspection."
        )

    if score >= 60:
        recommended_action = (
            f"Do NOT fulfill the request ({requested_action}). Trigger a QR Identity Verification Challenge "
            f"and contact {claimed_identity} directly using a previously saved phone number."
        )
    elif score >= 30:
        recommended_action = (
            f"Hold execution and verify {claimed_identity}'s identity independently before taking action."
        )
    else:
        recommended_action = (
            "Low behavioral risk signals detected, but AEGIS never auto-approves unverified requests. "
            "Confirm independently if any sensitive action is involved."
        )

    media_indicators = _build_fallback_media_indicators(media_result)

    english_explanation = (
        f"[{lang_name} Input Analyzed] Claimed identity '{claimed_identity}' requests '{requested_action}'. "
        + (f"Financial exposure identified: {financial_amount}. " if financial_amount else "")
        + (
            "Social-engineering pressure detected (urgency, emotional appeal, and/or secrecy)."
            if (urgency_tactics or secrecy_instructions or emotional_manipulation)
            else "Limited social-engineering markers detected in text."
        )
    )

    return ThreatAnalysisResult(
        claimed_identity=claimed_identity,
        requested_action=requested_action,
        financial_amount=financial_amount,
        urgency_level=urgency_level,  # type: ignore[arg-type]
        urgency_tactics=urgency_tactics,
        emotional_pressure_level=emotional_level,  # type: ignore[arg-type]
        emotional_manipulation=emotional_manipulation,
        secrecy_required=secrecy_required,
        secrecy_instructions=secrecy_instructions,
        credential_or_payment_requests=credential_requests,
        suspicious_inconsistencies=inconsistencies,
        recommended_protective_action=recommended_action,
        risk_score=score,
        risk_category=risk_category,  # type: ignore[arg-type]
        summary=english_explanation,
        transcript_excerpt=(combined_text[:400] if combined_text else ""),
        detected_language=lang_code,
        detected_language_name=lang_name,
        original_transcript=transcript.strip() or (media_result.optional_transcript if media_result else ""),
        english_explanation=english_explanation,
        media_authenticity_indicators=media_indicators,
    )


def _build_fallback_media_indicators(media_result: MediaInspectionResult | None) -> MediaAuthenticityIndicators:
    if not media_result:
        return MediaAuthenticityIndicators(
            media_analyzed=False,
            media_type="none",
            status="not_applicable",
            indicators=[],
            audio_indicators=[],
            visual_indicators=[],
            evidence_limitations=["Transcript-only submission: no audio, video, or image media was attached."],
            frames_extracted=0,
            technical_metadata={},
            disclaimer="Transcript-only submission: no audio or video file was supplied, so synthetic-media indicators do not apply.",
        )

    audio_notes: list[str] = []
    visual_notes: list[str] = []
    if media_result.media_kind == "audio":
        audio_notes = list(media_result.observations) or [
            f"Audio container ({media_result.filename}) validated; acoustic forensics unavailable in deterministic fallback."
        ]
    elif media_result.media_kind == "video":
        visual_notes = list(media_result.observations) or [
            f"Video container ({media_result.filename}) validated; visual deepfake assessment requires multimodal inspection."
        ]
    elif media_result.media_kind == "image":
        visual_notes = list(media_result.observations) or [
            f"Screenshot ({media_result.filename}) validated in memory."
        ]

    limitations = list(media_result.limitations) + [
        "Deterministic fallback cannot transcribe speech or assess synthetic voice/visual artifacts; even AI models cannot conclusively prove deepfakes."
    ]
    return MediaAuthenticityIndicators(
        media_analyzed=True,
        media_type=media_result.media_kind,  # type: ignore[arg-type]
        status="insufficient_evidence",
        indicators=audio_notes + visual_notes,
        audio_indicators=audio_notes,
        visual_indicators=visual_notes,
        evidence_limitations=limitations,
        frames_extracted=len(media_result.extracted_frames),
        technical_metadata=media_result.technical_metadata,
        disclaimer=(
            "AI models cannot conclusively determine whether audio, video, or imagery is a deepfake. "
            "Verify identity independently through the genuine person."
        ),
    )


def _infer_claimed_identity(raw_text: str, lower_text: str) -> str | None:
    for pack in LANGUAGE_PACKS.values():
        for hint, label in pack.identity_hints:
            if hint in lower_text or hint in raw_text:
                return label
    return None
