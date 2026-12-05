"""AEGIS STOPLINE — Scam Manipulation Interruption Engine.

Combines deterministic rule detection over observed evidence with AI-extracted signals.
Never invents manipulation signals absent from the submitted content, separates risk
severity from model confidence, and produces:
- Psychological Manipulation Fingerprint
- 30-Second Safety Interlock intervention state
- Rescue Mode plain-English 5-part guidance (STOP / WHY / NEXT / VERIFY / REPORT)
- Transparent Evidence Ledger
"""

from dataclasses import dataclass
import re
from typing import Iterable

from app.schemas.analysis import (
    EvidenceLedger,
    ManipulationFingerprint,
    ManipulationTechniqueKey,
    ManipulationVector,
    RescueModeGuidance,
    RiskContributionItem,
    SafetyInterlockStatus,
    StoplineAssessment,
    ThreatAnalysisResult,
)
from app.services.media_processor import MediaInspectionResult
from app.services.risk_scorer import AMOUNT_PATTERN, score_to_category


@dataclass(frozen=True)
class TechniqueRule:
    key: ManipulationTechniqueKey
    label: str
    short_tag: str
    base_weight: int
    patterns: tuple[re.Pattern[str], ...]
    explanation_template: str


def _compile_all(terms: Iterable[str]) -> tuple[re.Pattern[str], ...]:
    compiled = []
    for t in terms:
        if any(ord(ch) > 127 for ch in t):
            compiled.append(re.compile(re.escape(t), re.IGNORECASE))
        else:
            compiled.append(re.compile(rf"\b{re.escape(t)}\b", re.IGNORECASE))
    return tuple(compiled)


TECHNIQUE_RULES: tuple[TechniqueRule, ...] = (
    TechniqueRule(
        key="fear_intimidation",
        label="Fear & Intimidation",
        short_tag="Fear",
        base_weight=18,
        patterns=_compile_all(
            [
                "digital arrest",
                "arrested",
                "under arrest",
                "arrest warrant",
                "warrant",
                "detained",
                "custody",
                "jail",
                "kidnapped",
                "legal action",
                "police complaint",
                "fir",
                "non-bailable",
                "money laundering",
                "narcotics",
                "illegal parcel",
                "account will be blocked",
                "account suspended",
                "sim blocked",
                "frozen within",
                "seized",
                "prosecution",
                "court order",
                "penalty",
                "threat",
            ]
        ),
        explanation_template="Uses threats of arrest, legal trouble, or account suspension to trigger panic.",
    ),
    TechniqueRule(
        key="artificial_urgency",
        label="Artificial Urgency",
        short_tag="Urgency",
        base_weight=15,
        patterns=_compile_all(
            [
                "urgent",
                "urgently",
                "immediately",
                "right now",
                "within 15 minutes",
                "within 30 minutes",
                "within 2 hours",
                "before 5pm",
                "today itself",
                "last chance",
                "expire today",
                "act fast",
                "do not hang up",
                "stay on video call",
                "ತಕ್ಷಣ",
                "तुरंत",
                "अभी",
            ]
        ),
        explanation_template="Pressures you to act immediately so you do not have time to double-check.",
    ),
    TechniqueRule(
        key="authority_impersonation",
        label="Authority Impersonation",
        short_tag="Authority",
        base_weight=16,
        patterns=_compile_all(
            [
                "cbi",
                "ncb",
                "trai",
                "rbi",
                "sebi",
                "cyber crime",
                "cyber cell",
                "police",
                "arrested",
                "under arrest",
                "warrant",
                "inspector",
                "superintendent",
                "customs officer",
                "income tax",
                "enforcement directorate",
                "fedex",
                "dhl",
                "hdfc",
                "sbi",
                "icici",
                "axis bank",
                "bank officer",
                "fraud department",
                "compliance team",
                "ceo",
                "director",
            ]
        ),
        explanation_template="Claims or implies law enforcement, bank officials, customs, or senior authority.",
    ),
    TechniqueRule(
        key="secrecy_isolation",
        label="Secrecy & Isolation",
        short_tag="Isolation",
        base_weight=20,
        patterns=_compile_all(
            [
                "don't tell anyone",
                "do not tell anyone",
                "don't contact anyone",
                "do not contact anyone",
                "don't call anyone",
                "do not call anyone",
                "do not call your family",
                "don't call your family",
                "do not inform family",
                "not even your family",
                "do not tell family",
                "keep this confidential",
                "keep this secret",
                "confidential",
                "do not disconnect",
                "stay on the line",
                "stay on skype",
                "stay on whatsapp video",
                "nobody should know",
                "ಯಾರಿಗೂ ಹೇಳಬೇಡಿ",
                "किसी को मत बताना",
            ]
        ),
        explanation_template="Tells you not to talk to family or colleagues so nobody can warn you.",
    ),
    TechniqueRule(
        key="emotional_manipulation",
        label="Emotional Manipulation",
        short_tag="Emotional Manipulation",
        base_weight=15,
        patterns=_compile_all(
            [
                "i'm in trouble",
                "in trouble",
                "accident",
                "hospital",
                "medical emergency",
                "icu",
                "stranded",
                "lost my wallet",
                "phone broken",
                "crying",
                "please help me",
                "save me",
                "ಕಷ್ಟದಲ್ಲಿದ್ದೇನೆ",
                "मुसीबत में",
            ]
        ),
        explanation_template="Triggers fear or empathy for a loved one in sudden crisis.",
    ),
    TechniqueRule(
        key="greed_unrealistic_promises",
        label="Greed & Unrealistic Promises",
        short_tag="Unrealistic Promise",
        base_weight=16,
        patterns=_compile_all(
            [
                "guaranteed return",
                "guaranteed profit",
                "double your money",
                "3x profit",
                "5x profit",
                "daily income",
                "lottery winner",
                "won a prize",
                "jackpot",
                "guaranteed job",
                "guaranteed internship",
                "stipend",
                "zero risk",
                "vip trading group",
                "crypto mining",
            ]
        ),
        explanation_template="Promises unusually high returns, prizes, or easy job/internship payouts.",
    ),
    TechniqueRule(
        key="trust_exploitation",
        label="Trust Exploitation",
        short_tag="Trust Exploitation",
        base_weight=12,
        patterns=_compile_all(
            [
                "father",
                "mother",
                "dad",
                "mom",
                "appa",
                "papa",
                "brother",
                "sister",
                "son",
                "daughter",
                "boss",
                "manager",
                "hr",
                "recruiter",
                "friend",
                "ಅಪ್ಪ",
                "पापा",
            ]
        ),
        explanation_template="Uses a trusted relationship or familiar role to bypass your natural caution.",
    ),
    TechniqueRule(
        key="financial_demands",
        label="Financial Demand",
        short_tag="Financial Pressure",
        base_weight=18,
        patterns=(
            re.compile(r"\b(?:transfer|wire|send|pay|deposit|clearance fee|registration fee|training fee|security deposit|bail|fine|settlement|upi)\b", re.IGNORECASE),
            re.compile(r"\b[a-z0-9._-]{2,64}@(?:okaxis|okicici|oksbi|okhdfcbank|ybl|paytm|upi|ibl|axl)\b", re.IGNORECASE),
            AMOUNT_PATTERN,
        ),
        explanation_template="Pushes you to send money, fees, deposits, or UPI/bank transfers.",
    ),
    TechniqueRule(
        key="credential_requests",
        label="Credential / OTP Request",
        short_tag="Credential Theft",
        base_weight=20,
        patterns=_compile_all(
            [
                "otp",
                "pin",
                "cvv",
                "password",
                "netbanking",
                "passcode",
                "aadhaar",
                "pan card",
                "kyc update",
                "verify kyc",
                "bank details",
                "card number",
                "read back the 6-digit",
                "share code",
            ]
        ),
        explanation_template="Asks for OTPs, PINs, passwords, KYC updates, or identity documents.",
    ),
    TechniqueRule(
        key="remote_access_app_install",
        label="Remote Access / Suspicious App Install",
        short_tag="Remote Access",
        base_weight=22,
        patterns=_compile_all(
            [
                "anydesk",
                "teamviewer",
                "quicksupport",
                "rustdesk",
                "ultraviewer",
                "screen share",
                "share your screen",
                "install app",
                "download apk",
                ".apk",
                "remote support",
            ]
        ),
        explanation_template="Asks you to install a remote-control app or APK that gives an attacker control over your phone or PC.",
    ),
)

BENIGN_GUARD_PATTERNS = _compile_all(
    [
        "never asks for otp",
        "do not share your otp",
        "never ask for pin",
        "did not make this request",
        "no action is needed",
        "if this was you, ignore",
        "for your records only",
        "delivered at your doorstep",
        "out for delivery",
        "order shipped",
        "no payment required",
        "prepaid order",
        "statement is ready",
        "picking up groceries",
        "dinner",
        "meeting at",
        "see you at home",
    ]
)


def _extract_snippet(text: str, match: re.Match[str], window: int = 44) -> str:
    start = max(0, match.start() - window)
    end = min(len(text), match.end() + window)
    excerpt = text[start:end].strip().replace("\n", " ")
    if start > 0:
        excerpt = "..." + excerpt
    if end < len(text):
        excerpt = excerpt + "..."
    return excerpt


def _classify_scam_category(
    corpus_lower: str,
    vectors_by_key: dict[ManipulationTechniqueKey, ManipulationVector],
    risk_score: int,
) -> str:
    if risk_score < 30 and not any(
        k in vectors_by_key
        for k in ("fear_intimidation", "secrecy_isolation", "credential_requests", "remote_access_app_install")
    ):
        return "Routine / Low-Risk Communication"

    if any(w in corpus_lower for w in ("digital arrest", "cbi", "ncb", "cyber cell", "legal warrant", "stay on video", "illegal parcel")):
        return "Digital Arrest / Fake Authority Extortion"
    if "remote_access_app_install" in vectors_by_key:
        return "Remote Access Device Takeover Scam"
    if any(w in corpus_lower for w in ("police", "inspector", "fir", "station", "bail", "arrested", "under arrest", "custody", "warrant")) and "fear_intimidation" in vectors_by_key:
        return "Fake Police / Law Enforcement Impersonation"
    if any(w in corpus_lower for w in ("internship", "job offer", "recruiter", "hr", "stipend", "onboarding", "registration fee")):
        return "Fake Internship / Job Fee Scam"
    if any(w in corpus_lower for w in ("fedex", "dhl", "courier", "customs", "parcel", "delivery fee", "redelivery")):
        return "Fake Courier / Delivery Fee Phishing"
    if any(w in corpus_lower for w in ("investment", "trading", "crypto", "guaranteed return", "profit", "lottery")):
        return "Fake Investment / Greed Scheme"
    if any(w in corpus_lower for w in ("kyc", "account blocked", "account suspended", "hdfc", "sbi", "icici", "bank")) and (
        "credential_requests" in vectors_by_key or "http" in corpus_lower or ".in" in corpus_lower or ".com" in corpus_lower
    ):
        return "Fake Bank KYC & Credential Phishing"
    if "credential_requests" in vectors_by_key:
        return "OTP & Credential Harvesting"
    if any(w in corpus_lower for w in ("hospital", "accident", "in trouble", "father", "mother", "dad", "mom", "appa", "papa")) and (
        "financial_demands" in vectors_by_key or "emotional_manipulation" in vectors_by_key
    ):
        return "Family Emergency / Voice-Clone Impersonation"
    if "authority_impersonation" in vectors_by_key and "financial_demands" in vectors_by_key:
        return "Executive / Authority Payment Fraud"
    return "Social Engineering Impersonation"


def build_stopline_assessment(
    analysis: ThreatAnalysisResult,
    transcript: str = "",
    claimed_identity_input: str = "",
    requested_action_input: str = "",
    analysis_source: str = "gemini",
    media_result: MediaInspectionResult | None = None,
    correlated_media_evidence: list[str] | None = None,
) -> StoplineAssessment:
    """Evaluate all 10 STOPLINE manipulation vectors, separate severity & confidence, and build Interlock/Rescue/Ledger."""
    primary_text = transcript.strip() or analysis.original_transcript.strip() or analysis.transcript_excerpt.strip()
    action_text = requested_action_input.strip() or analysis.requested_action.strip()
    identity_text = claimed_identity_input.strip() or analysis.claimed_identity.strip()
    corpus_parts: list[str] = []
    for part in [primary_text, action_text, identity_text]:
        if part and part.lower() not in (primary_text.lower() if part != primary_text else ""):
            corpus_parts.append(part)
    corpus = " ".join(corpus_parts)
    corpus_lower = corpus.lower()

    # Detect explicit benign protective notices (e.g. genuine bank alert warning user NOT to share OTP)
    benign_matches: list[str] = []
    for pat in BENIGN_GUARD_PATTERNS:
        m = pat.search(corpus)
        if m:
            benign_matches.append(_extract_snippet(corpus, m, window=28))
    benign_matches = list(dict.fromkeys(benign_matches))

    detected_vectors: list[ManipulationVector] = []
    vectors_by_key: dict[ManipulationTechniqueKey, ManipulationVector] = {}
    deterministic_rule_matches: list[str] = []
    risk_contributions: list[RiskContributionItem] = []

    ai_urgency_hit = len(analysis.urgency_tactics) > 0 or analysis.urgency_level in {"HIGH", "CRITICAL"}
    ai_secrecy_hit = analysis.secrecy_required or len(analysis.secrecy_instructions) > 0
    ai_emotional_hit = len(analysis.emotional_manipulation) > 0 or analysis.emotional_pressure_level in {"HIGH", "CRITICAL"}
    actual_cred_terms = ("otp", "pin", "cvv", "password", "passcode", "aadhaar", "pan", "kyc", "login", "card", "security code")
    cred_only_items = [
        item for item in analysis.credential_or_payment_requests if any(t in item.lower() for t in actual_cred_terms)
    ]
    ai_credential_hit = len(cred_only_items) > 0

    for rule in TECHNIQUE_RULES:
        snippets: list[str] = []
        matched_keywords: list[str] = []
        for pat in rule.patterns:
            m = pat.search(corpus)
            if m:
                matched_keywords.append(m.group(0).strip())
                snippets.append(_extract_snippet(corpus, m))
        snippets = list(dict.fromkeys(snippets))[:2]
        rule_matched = len(snippets) > 0

        # Map AI evidence ONLY if grounded in actual analysis lists (never invent absent signals)
        ai_supported = False
        if rule.key == "artificial_urgency" and ai_urgency_hit:
            ai_supported = True
            if not snippets and analysis.urgency_tactics:
                snippets = [analysis.urgency_tactics[0]]
        elif rule.key == "secrecy_isolation" and ai_secrecy_hit:
            ai_supported = True
            if not snippets and analysis.secrecy_instructions:
                snippets = [analysis.secrecy_instructions[0]]
        elif rule.key == "emotional_manipulation" and ai_emotional_hit:
            ai_supported = True
            if not snippets and analysis.emotional_manipulation:
                snippets = [analysis.emotional_manipulation[0]]
        elif rule.key == "credential_requests" and ai_credential_hit:
            ai_supported = True
            if not snippets and cred_only_items:
                snippets = [cred_only_items[0]]

        # Do not falsely flag benign educational warnings like "never asks for OTP" as attacker credential theft
        if rule.key == "credential_requests" and benign_matches and any("otp" in b.lower() or "pin" in b.lower() for b in benign_matches):
            if not any(w in corpus_lower for w in ("share otp", "send otp", "tell me the otp", "enter otp at", "update kyc", "blocked", "verify immediately")):
                rule_matched = False
                ai_supported = False
                snippets = []

        if not (rule_matched or ai_supported):
            continue

        # Hybrid weight: full weight when rule matched, capped partial if only AI cited it cleanly
        pts = rule.base_weight if rule_matched else min(12, rule.base_weight)
        vec = ManipulationVector(
            technique=rule.key,
            label=rule.label,
            severity_contribution=pts,
            evidence_snippets=snippets,
            rule_matched=rule_matched,
            ai_supported=ai_supported,
            plain_explanation=rule.explanation_template,
        )
        detected_vectors.append(vec)
        vectors_by_key[rule.key] = vec

        if rule_matched:
            kw_list = ", ".join(dict.fromkeys(matched_keywords[:3]))
            deterministic_rule_matches.append(f"{rule.label} ({kw_list})")
            risk_contributions.append(
                RiskContributionItem(
                    source="deterministic_rule",
                    signal=rule.label,
                    points=pts,
                    evidence=snippets[0] if snippets else kw_list,
                )
            )
        else:
            risk_contributions.append(
                RiskContributionItem(
                    source="ai_signal",
                    signal=f"{rule.label} (AI observation)",
                    points=pts,
                    evidence=snippets[0] if snippets else "Flagged by structured AI assessment",
                )
            )

    # Family/role mention alone without any coercion, urgency, secrecy, or dangerous ask is neutral context, not Trust Exploitation
    if len(detected_vectors) == 1 and detected_vectors[0].technique == "trust_exploitation":
        detected_vectors.clear()
        vectors_by_key.clear()
        deterministic_rule_matches = [m for m in deterministic_rule_matches if not m.startswith("Trust Exploitation")]
        risk_contributions = [rc for rc in risk_contributions if rc.signal != "Trust Exploitation"]

    # Sort vectors by severity contribution descending for fingerprint generation
    detected_vectors.sort(key=lambda v: v.severity_contribution, reverse=True)

    # Hybrid Risk Calibration (AI cannot single-handedly ignore critical rules or stay critical on clear benign text)
    rule_score_sum = min(98, sum(v.severity_contribution for v in detected_vectors))
    if benign_matches and rule_score_sum <= 25 and not ("secrecy_isolation" in vectors_by_key or "remote_access_app_install" in vectors_by_key):
        # Genuine bank/delivery/family alerts often mention "bank" or "delivery" safely
        final_score = max(5, min(25, rule_score_sum))
        risk_contributions.append(
            RiskContributionItem(
                source="hybrid_calibration",
                signal="Benign / informational safety phrasing observed",
                points=-10,
                evidence=benign_matches[0],
            )
        )
    else:
        # Take a deterministic safety floor when multiple high-severity vectors co-occur
        high_combo_bonus = 0
        if len(detected_vectors) >= 3 and ("financial_demands" in vectors_by_key or "credential_requests" in vectors_by_key or "remote_access_app_install" in vectors_by_key):
            high_combo_bonus = 20 if (
                "secrecy_isolation" in vectors_by_key
                or "fear_intimidation" in vectors_by_key
                or "remote_access_app_install" in vectors_by_key
            ) else 12
            risk_contributions.append(
                RiskContributionItem(
                    source="hybrid_calibration",
                    signal="Multi-vector coercion + dangerous ask combination",
                    points=high_combo_bonus,
                    evidence=f"{len(detected_vectors)} manipulation vectors paired with high-risk demand",
                )
            )
        rule_total = min(99, rule_score_sum + high_combo_bonus)
        # Anchor hybrid score: never drop below deterministic safety floor when rules fire
        if rule_matched_count(detected_vectors) >= 2:
            final_score = max(rule_total, int(round(analysis.risk_score * 0.45 + rule_total * 0.55)))
        elif rule_matched_count(detected_vectors) == 1:
            final_score = max(rule_total, int(round(analysis.risk_score * 0.65 + rule_total * 0.35)))
        else:
            # No deterministic scam rules fired: cap pure AI suspicion so benign messages aren't over-escalated
            final_score = min(analysis.risk_score, 45) if benign_matches else min(analysis.risk_score, 58)

    final_score = max(0, min(100, int(final_score)))
    risk_severity = score_to_category(final_score)

    # Separate Model Confidence calculation (strictly derived from evidence completeness & agreement)
    rule_hits = rule_matched_count(detected_vectors)
    if analysis_source == "gemini" and (rule_hits >= 2 or len(benign_matches) >= 1):
        model_confidence = min(0.96, 0.72 + rule_hits * 0.05)
        confidence_basis = "Strong agreement between live AI semantic extraction and deterministic STOPLINE rules."
    elif rule_hits >= 2:
        model_confidence = min(0.88, 0.66 + rule_hits * 0.05)
        confidence_basis = "Multiple deterministic STOPLINE pattern rules matched concrete text evidence."
    elif rule_hits == 1 or analysis_source == "gemini":
        model_confidence = 0.64
        confidence_basis = "Moderate confidence based on limited text/signal cues; independent human verification advised."
    else:
        model_confidence = 0.42
        confidence_basis = "Low confidence due to short or ambiguous input without explicit manipulation markers."

    model_confidence = round(model_confidence, 2)
    confidence_label = "HIGH" if model_confidence >= 0.80 else ("MEDIUM" if model_confidence >= 0.58 else "LOW")

    # Build Psychological Manipulation Fingerprint (only from detected vectors)
    rule_short_tags = [_short_tag_for(v.technique) for v in detected_vectors]
    if detected_vectors:
        top_tags = rule_short_tags[:3]
        fingerprint_label = " + ".join(top_tags)
        primary_strategy = detected_vectors[0].label
        secondary_signals = [v.label for v in detected_vectors[1:5]]
        if len(detected_vectors) == 1:
            plain_fp_exp = f"This message relies primarily on {primary_strategy.lower()}. {detected_vectors[0].plain_explanation}"
        else:
            plain_fp_exp = (
                f"This message combines {primary_strategy.lower()} with "
                f"{', '.join(s.lower() for s in secondary_signals[:2])} to pressure you into acting before checking."
            )
    else:
        fingerprint_label = "No Manipulation Tactics Detected"
        primary_strategy = "No explicit coercion signal matched"
        secondary_signals = []
        plain_fp_exp = (
            "AEGIS did not detect explicit psychological pressure tactics in the submitted content. "
            "Still avoid sharing OTPs or sending unexpected money without confirming independently."
        )

    scam_category = _classify_scam_category(corpus_lower, vectors_by_key, final_score)
    claimed_identity = analysis.claimed_identity
    requested_action = analysis.requested_action
    financial_amount = analysis.financial_amount

    # Safety Interlock (triggered on HIGH / CRITICAL or dangerous ask without verification)
    interlock_triggered = risk_severity in {"HIGH", "CRITICAL"} or (
        "remote_access_app_install" in vectors_by_key
        or "credential_requests" in vectors_by_key
        or "secrecy_isolation" in vectors_by_key
    )

    what_to_avoid = [
        "Do NOT transfer money, send UPI payments, or buy gift cards.",
        "Do NOT share any OTP, PIN, CVV, password, or bank login link.",
    ]
    if "remote_access_app_install" in vectors_by_key:
        what_to_avoid.insert(0, "Do NOT install AnyDesk, TeamViewer, QuickSupport, or any unknown APK.")
    if "secrecy_isolation" in vectors_by_key:
        what_to_avoid.append("Do NOT follow orders to keep this secret or stay continuously on a call.")

    safest_next_step = (
        f"Pause now, end the call or chat, and contact {claimed_identity} independently using a number "
        "you already saved — or trigger a Trust Circle verification challenge."
    )

    why_dangerous = (
        f"Pattern matches {scam_category} ({fingerprint_label}). Real banks, police, and loved ones never force instant payments or secrecy."
        if interlock_triggered
        else "No high-severity coercion pattern was detected, but unverified requests still require caution."
    )

    safety_interlock = SafetyInterlockStatus(
        triggered=interlock_triggered,
        interlock_title=(
            "STOP & PAUSE — HIGH-RISK MANIPULATION DETECTED"
            if interlock_triggered
            else "NO HIGH-RISK MANIPULATION DETECTED — STAY CAUTIOUS"
        ),
        attacker_ask=requested_action + (f" ({financial_amount})" if financial_amount else ""),
        manipulation_summary=fingerprint_label,
        why_dangerous=why_dangerous,
        what_to_avoid=what_to_avoid,
        safest_next_step=safest_next_step,
        requires_independent_verification=interlock_triggered or risk_severity == "MEDIUM",
    )

    # AEGIS Rescue Mode 5-part plain-English guidance
    rescue_guidance = RescueModeGuidance(
        stop=[
            "Stop sending money or clicking verification links immediately.",
            "Do not read out any OTP, PIN, CVV, or bank password.",
            "Hang up if someone is pressuring you to stay on a video or phone call.",
        ],
        why=(
            f"The sender claims to be {claimed_identity} and asks you to '{requested_action}'. "
            + (
                f"AEGIS found warning signs of {fingerprint_label.lower()}, which scammers use to rush scared or worried people into making mistakes."
                if detected_vectors
                else "Always double-check unexpected payment or account messages directly with the real person or official helpline."
            )
        ),
        next=[
            "Take 30 seconds to breathe — nobody legitimate punishes you for verifying first.",
            "Close any suspicious website or remote-access app immediately.",
            "Save screenshots, phone numbers, UPI IDs, and chat messages as evidence.",
        ],
        verify=[
            f"Call {claimed_identity} on a phone number you ALREADY had saved before today — never the number from this message.",
            "Use AEGIS Trust Circle to ask a trusted family member or colleague to confirm this request from their own device.",
        ],
        report=[
            "Financial fraud or money deducted: Dial 1930 (India National Cyber Crime Helpline) immediately.",
            "File an official cybercrime complaint online at https://cybercrime.gov.in/",
            "Report suspicious scam calls, SMS, or WhatsApp messages at https://sancharsaathi.gov.in/sfc/ (Chakshu).",
        ],
    )

    # Observed evidence (strictly grounded)
    observed_evidence: list[str] = []
    if transcript.strip():
        observed_evidence.append(f'Submitted text ({analysis.detected_language_name}): "{transcript.strip()[:160]}"')
    if media_result:
        observed_evidence.append(
            f"Uploaded {media_result.media_kind}: {media_result.filename} ({media_result.mime_type})"
        )
    for vec in detected_vectors:
        for sn in vec.evidence_snippets[:1]:
            observed_evidence.append(f'[{vec.label}] "{sn}"')
    if not observed_evidence:
        observed_evidence.append(f"Request context: claimed_identity='{claimed_identity}', action='{requested_action}'")

    ai_findings: list[str] = []
    if analysis_source == "gemini":
        ai_findings = list(
            dict.fromkeys(
                analysis.urgency_tactics[:2]
                + analysis.emotional_manipulation[:2]
                + analysis.secrecy_instructions[:2]
                + analysis.credential_or_payment_requests[:2]
                + analysis.suspicious_inconsistencies[:2]
            )
        ) or [analysis.summary]
    else:
        ai_findings = [
            "Gemini live model was not active for this run (deterministic STOPLINE & rule-based scorer active)."
        ]

    recommended_action = (
        f"Safety Interlock active ({risk_severity}): pause action and verify {claimed_identity} out-of-band before doing '{requested_action}'."
        if interlock_triggered
        else analysis.recommended_protective_action
    )

    unknown_or_unverified = [
        f"Sender identity ('{claimed_identity}') has NOT been independently verified via Trust Circle or a saved trusted phone number.",
        "Real-world intent and beneficiary bank/UPI account ownership cannot be verified automatically inside a web app.",
        "Audio/video files alone do not establish acoustic/visual deepfake authenticity without an independent human check.",
    ]
    if analysis_source != "gemini":
        unknown_or_unverified.append(
            "Semantic LLM interpretation was not active for this run (deterministic rule findings only)."
        )

    evidence_ledger = EvidenceLedger(
        observed_evidence=observed_evidence[:8],
        ai_findings=ai_findings[:6],
        deterministic_rule_matches=deterministic_rule_matches or ["No high-risk deterministic manipulation rules triggered."],
        risk_contributions=risk_contributions,
        model_confidence=model_confidence,
        confidence_label=confidence_label,  # type: ignore[arg-type]
        confidence_basis=confidence_basis,
        recommended_action=recommended_action,
        correlated_media_evidence=list(correlated_media_evidence or []),
        unknown_or_unverified=unknown_or_unverified,
    )

    return StoplineAssessment(
        scam_category=scam_category,
        claimed_identity=claimed_identity,
        requested_action=requested_action,
        financial_amount=financial_amount,
        risk_severity=risk_severity,  # type: ignore[arg-type]
        risk_score=final_score,
        model_confidence=model_confidence,
        confidence_label=confidence_label,  # type: ignore[arg-type]
        recommended_next_action=recommended_action,
        manipulation_fingerprint=ManipulationFingerprint(
            fingerprint_label=fingerprint_label,
            primary_strategy=primary_strategy,
            secondary_signals=secondary_signals,
            detected_vectors=detected_vectors,
            plain_english_explanation=plain_fp_exp,
        ),
        safety_interlock=safety_interlock,
        rescue_guidance=rescue_guidance,
        evidence_ledger=evidence_ledger,
    )


def rule_matched_count(vectors: list[ManipulationVector]) -> int:
    return sum(1 for v in vectors if v.rule_matched)


def _short_tag_for(key: ManipulationTechniqueKey) -> str:
    for r in TECHNIQUE_RULES:
        if r.key == key:
            return r.short_tag
    return key
