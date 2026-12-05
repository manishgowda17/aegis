"""Modular Async + Sync Gemini AI Threat Intelligence Engine (Performance-Optimized + Safe Fallback)."""

import asyncio
from dataclasses import dataclass
from functools import lru_cache
import json
from typing import Literal, Optional

from google import genai
from google.genai import types
from pydantic import BaseModel, Field

from app.core.config import get_settings
from app.schemas.analysis import MediaAuthenticityIndicators, PressureLevel, RiskCategory, ThreatAnalysisResult
from app.services.media_processor import MediaInspectionResult
from app.services.multilingual import detect_language
from app.services.risk_scorer import run_deterministic_analysis, score_to_category


class _GeminiMediaIndicators(BaseModel):
    media_analyzed: bool = False
    media_type: Literal["none", "audio", "video", "image"] = "none"
    status: Literal["not_applicable", "insufficient_evidence", "inconclusive_indicators"] = "not_applicable"
    indicators: list[str] = Field(default_factory=list)
    audio_indicators: list[str] = Field(default_factory=list)
    visual_indicators: list[str] = Field(default_factory=list)
    evidence_limitations: list[str] = Field(default_factory=list)
    disclaimer: str = ""


class _GeminiThreatAnalysis(BaseModel):
    claimed_identity: str
    requested_action: str
    financial_amount: Optional[str] = None
    urgency_level: PressureLevel
    urgency_tactics: list[str] = Field(default_factory=list)
    emotional_pressure_level: PressureLevel
    emotional_manipulation: list[str] = Field(default_factory=list)
    secrecy_required: bool = False
    secrecy_instructions: list[str] = Field(default_factory=list)
    credential_or_payment_requests: list[str] = Field(default_factory=list)
    suspicious_inconsistencies: list[str] = Field(default_factory=list)
    recommended_protective_action: str
    risk_score: int = Field(..., ge=0, le=100)
    risk_category: RiskCategory
    summary: str
    transcript_excerpt: str = ""
    detected_language: str = "en"
    detected_language_name: str = "English"
    original_transcript: str = ""
    english_explanation: str = ""
    media_authenticity_indicators: _GeminiMediaIndicators


class _GeminiTextThreatAnalysis(BaseModel):
    """Streamlined schema for text-only analysis (omits media_authenticity_indicators to cut tokens & latency)."""

    claimed_identity: str
    requested_action: str
    financial_amount: Optional[str] = None
    urgency_level: PressureLevel
    urgency_tactics: list[str] = Field(default_factory=list)
    emotional_pressure_level: PressureLevel
    emotional_manipulation: list[str] = Field(default_factory=list)
    secrecy_required: bool = False
    secrecy_instructions: list[str] = Field(default_factory=list)
    credential_or_payment_requests: list[str] = Field(default_factory=list)
    suspicious_inconsistencies: list[str] = Field(default_factory=list)
    recommended_protective_action: str
    risk_score: int = Field(..., ge=0, le=100)
    risk_category: RiskCategory
    summary: str
    detected_language: str = "en"
    detected_language_name: str = "English"
    english_explanation: str = ""


SYSTEM_INSTRUCTIONS = """You are AEGIS Threat Intelligence Engine for English, Kannada, and Hindi impersonation & social-engineering analysis.
Rules:
1. Never claim conclusive deepfake detection. Separate social-engineering cues from uncertain media observations and evidence_limitations.
2. For Kannada or Hindi inputs, set detected_language/detected_language_name accurately and write concise, clear English in summary and english_explanation.
3. Return ONLY valid JSON matching the schema. Keep list items concise."""


@dataclass
class AnalysisExecutionResult:
    analysis: ThreatAnalysisResult
    analysis_source: Literal["gemini", "simulated_fallback"]
    is_simulated: bool
    fallback_reason: str | None = None


@lru_cache(maxsize=4)
def _get_genai_client(api_key: str) -> genai.Client:
    """Reuse a cached Gemini client instance across requests instead of recreating TLS pools per call."""
    return genai.Client(api_key=api_key)


def _build_gemini_payload(
    transcript: str,
    claimed_identity_input: str,
    requested_action_input: str,
    media_result: MediaInspectionResult | None,
    media_bytes: bytes | None,
) -> tuple[list, type[BaseModel]]:
    prompt_parts = [
        f"Claimed Identity: {claimed_identity_input.strip() or 'Unspecified'}",
        f"Requested Action: {requested_action_input.strip() or 'Unspecified'}",
    ]
    if transcript.strip():
        prompt_parts.append(f"Transcript:\n{transcript.strip()[:6000]}")

    contents: list = []
    if media_result:
        prompt_parts.append(
            f"Attached Media: {media_result.filename} ({media_result.media_kind}, {media_result.mime_type}). "
            "Note only directly observable cues and evidence_limitations."
        )
        if media_result.optional_transcript:
            prompt_parts.append(f"Transcription:\n{media_result.optional_transcript[:4000]}")
        contents.append("\n\n".join(prompt_parts))

        if media_result.media_kind == "image" and media_result.optimized_image_bytes:
            contents.append(
                types.Part.from_bytes(
                    data=media_result.optimized_image_bytes,
                    mime_type=media_result.optimized_image_mime or "image/jpeg",
                )
            )
        elif media_result.media_kind == "video" and (
            media_result.extracted_frames or media_result.extracted_audio_bytes
        ):
            for frame_bytes, frame_mime in media_result.extracted_frames[:4]:
                contents.append(types.Part.from_bytes(data=frame_bytes, mime_type=frame_mime))
            if media_result.extracted_audio_bytes and media_result.extracted_audio_mime:
                contents.append(
                    types.Part.from_bytes(
                        data=media_result.extracted_audio_bytes,
                        mime_type=media_result.extracted_audio_mime,
                    )
                )
        elif media_bytes and len(media_bytes) <= 18 * 1024 * 1024:
            contents.append(types.Part.from_bytes(data=media_bytes, mime_type=media_result.mime_type))

        return contents, _GeminiThreatAnalysis

    contents.append("\n\n".join(prompt_parts))
    return contents, _GeminiTextThreatAnalysis


def _build_gen_config(schema_cls: type[BaseModel]) -> types.GenerateContentConfig:
    return types.GenerateContentConfig(
        system_instruction=SYSTEM_INSTRUCTIONS,
        temperature=0.1,
        max_output_tokens=850,
        response_mime_type="application/json",
        response_schema=schema_cls,
        thinking_config=types.ThinkingConfig(thinking_budget=0),
    )


async def analyze_communication_async(
    transcript: str,
    claimed_identity_input: str,
    requested_action_input: str,
    media_result: MediaInspectionResult | None = None,
    media_bytes: bytes | None = None,
    force_simulated: bool = False,
) -> AnalysisExecutionResult:
    """Non-blocking async threat analysis via Gemini aio client with timeout and safe fallback."""
    settings = get_settings()

    if force_simulated or settings.force_demo_mode or not settings.gemini_api_key.strip():
        reason = (
            "Simulated demo mode selected."
            if force_simulated
            else "FORCE_DEMO_MODE enabled."
            if settings.force_demo_mode
            else "GEMINI_API_KEY is not configured; using deterministic analyzer."
        )
        analysis = run_deterministic_analysis(
            transcript=transcript,
            claimed_identity_input=claimed_identity_input,
            requested_action_input=requested_action_input,
            media_result=media_result,
        )
        return AnalysisExecutionResult(
            analysis=analysis,
            analysis_source="simulated_fallback",
            is_simulated=True,
            fallback_reason=reason,
        )

    try:
        analysis = await asyncio.wait_for(
            _call_gemini_async(
                api_key=settings.gemini_api_key.strip(),
                model_name=settings.gemini_model,
                transcript=transcript,
                claimed_identity_input=claimed_identity_input,
                requested_action_input=requested_action_input,
                media_result=media_result,
                media_bytes=media_bytes,
            ),
            timeout=float(settings.processing_timeout_seconds),
        )
        return AnalysisExecutionResult(
            analysis=analysis,
            analysis_source="gemini",
            is_simulated=False,
            fallback_reason=None,
        )
    except asyncio.TimeoutError:
        analysis = run_deterministic_analysis(
            transcript=transcript,
            claimed_identity_input=claimed_identity_input,
            requested_action_input=requested_action_input,
            media_result=media_result,
        )
        return AnalysisExecutionResult(
            analysis=analysis,
            analysis_source="simulated_fallback",
            is_simulated=True,
            fallback_reason=f"Gemini request timed out after {settings.processing_timeout_seconds}s; switched to fast deterministic fallback.",
        )
    except Exception as exc:
        err_text = str(exc)
        if "429" in err_text or "quota" in err_text.lower() or "resource_exhausted" in err_text.lower():
            reason = "Gemini free-tier API quota exceeded or rate-limited; switched to deterministic fallback."
        else:
            reason = f"Gemini API unavailable ({err_text[:140]}); switched to deterministic fallback."

        analysis = run_deterministic_analysis(
            transcript=transcript,
            claimed_identity_input=claimed_identity_input,
            requested_action_input=requested_action_input,
            media_result=media_result,
        )
        return AnalysisExecutionResult(
            analysis=analysis,
            analysis_source="simulated_fallback",
            is_simulated=True,
            fallback_reason=reason,
        )


def analyze_communication(
    transcript: str,
    claimed_identity_input: str,
    requested_action_input: str,
    media_result: MediaInspectionResult | None = None,
    media_bytes: bytes | None = None,
    force_simulated: bool = False,
) -> AnalysisExecutionResult:
    """Synchronous convenience wrapper for CLI/scripts/tests."""
    return asyncio.run(
        analyze_communication_async(
            transcript=transcript,
            claimed_identity_input=claimed_identity_input,
            requested_action_input=requested_action_input,
            media_result=media_result,
            media_bytes=media_bytes,
            force_simulated=force_simulated,
        )
    )


async def _call_gemini_async(
    api_key: str,
    model_name: str,
    transcript: str,
    claimed_identity_input: str,
    requested_action_input: str,
    media_result: MediaInspectionResult | None,
    media_bytes: bytes | None,
) -> ThreatAnalysisResult:
    client = _get_genai_client(api_key)
    contents, schema_cls = _build_gemini_payload(
        transcript=transcript,
        claimed_identity_input=claimed_identity_input,
        requested_action_input=requested_action_input,
        media_result=media_result,
        media_bytes=media_bytes,
    )
    gen_config = _build_gen_config(schema_cls)

    candidate_models = list(dict.fromkeys([model_name, "gemini-3.1-flash-lite", "gemini-3.5-flash"]))
    response = None
    last_exc: Exception | None = None
    for candidate in candidate_models:
        try:
            response = await client.aio.models.generate_content(
                model=candidate,
                contents=contents,
                config=gen_config,
            )
            break
        except Exception as exc:
            last_exc = exc
            if "404" in str(exc) or "NOT_FOUND" in str(exc):
                continue
            raise
    if response is None:
        raise last_exc or ValueError("No Gemini model responded.")

    raw_text = (response.text or "").strip()
    if not raw_text:
        raise ValueError("Gemini returned an empty response.")

    parsed = json.loads(raw_text)
    if media_result is None and "media_authenticity_indicators" not in parsed:
        parsed["media_authenticity_indicators"] = MediaAuthenticityIndicators().model_dump()
    validated = ThreatAnalysisResult.model_validate(parsed)
    return _enforce_safety_invariants(validated, transcript, claimed_identity_input, media_result)


def _enforce_safety_invariants(
    result: ThreatAnalysisResult,
    transcript: str,
    claimed_identity_input: str,
    media_result: MediaInspectionResult | None,
) -> ThreatAnalysisResult:
    """Enforce non-negotiable safety, multilingual preservation, and anti-hallucination guarantees."""
    if claimed_identity_input.strip() and result.claimed_identity.lower() in {"unknown", "not specified", ""}:
        result.claimed_identity = claimed_identity_input.strip()

    expected_cat = score_to_category(result.risk_score)
    if result.risk_score >= 85 and result.risk_category != "CRITICAL":
        result.risk_category = expected_cat  # type: ignore[assignment]
    elif result.risk_score >= 60 and result.risk_category == "LOW":
        result.risk_category = expected_cat  # type: ignore[assignment]

    if transcript.strip():
        if not result.transcript_excerpt:
            result.transcript_excerpt = transcript.strip()[:400]
        if not result.original_transcript:
            result.original_transcript = transcript.strip()
        lang_code, lang_name = detect_language(transcript)
        if lang_code != "en" and result.detected_language == "en":
            result.detected_language = lang_code
            result.detected_language_name = lang_name

    if not result.english_explanation:
        result.english_explanation = result.summary

    if media_result is None:
        result.media_authenticity_indicators = MediaAuthenticityIndicators(
            media_analyzed=False,
            media_type="none",
            status="not_applicable",
            indicators=[],
            audio_indicators=[],
            visual_indicators=[],
            evidence_limitations=["Transcript-only submission: no audio, video, or screenshot was supplied."],
            frames_extracted=0,
            technical_metadata={},
            disclaimer=(
                "Transcript-only submission: no audio or video file was supplied, so no synthetic-media forensic indicators apply."
            ),
        )
    else:
        ma = result.media_authenticity_indicators
        ma.media_analyzed = True
        ma.media_type = media_result.media_kind  # type: ignore[assignment]
        ma.frames_extracted = len(media_result.extracted_frames)
        ma.technical_metadata = media_result.technical_metadata
        if ma.status == "not_applicable":
            ma.status = "insufficient_evidence"
        combined_limits = list(dict.fromkeys([*ma.evidence_limitations, *media_result.limitations]))
        if not combined_limits:
            combined_limits = ["AI analysis cannot conclusively prove whether media is synthetic or authentic."]
        ma.evidence_limitations = combined_limits
        ma.disclaimer = (
            "AI models cannot conclusively determine whether audio, video, or imagery is a deepfake. "
            "Treat synthetic-media observations as uncertain indicators only; rely on independent out-of-band verification."
        )

    return result
