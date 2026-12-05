"""AEGIS Red-Team Arena — Live Evaluation Suite Across 36 Labelled Synthetic Scam & Benign Scenarios.

Runs the real AEGIS deterministic + STOPLINE analysis pipeline on each case and computes
Precision, Recall, F1, Accuracy, False-Positive Rate (FPR), and False-Negative Rate (FNR)
dynamically from observed predictions (never hardcoded metrics).
"""

from dataclasses import dataclass
import time
from typing import Literal
from pydantic import BaseModel, Field

from app.services.risk_scorer import run_deterministic_analysis
from app.services.stopline_engine import build_stopline_assessment


@dataclass(frozen=True)
class RedTeamScenario:
    case_id: str
    category: str
    expected_is_scam: bool
    claimed_identity: str
    requested_action: str
    transcript: str
    notes: str = ""


class RedTeamCaseResult(BaseModel):
    case_id: str
    category: str
    expected_is_scam: bool
    predicted_is_scam: bool
    expected_label: str
    predicted_label: str
    outcome: Literal["TP", "TN", "FP", "FN"]
    risk_score: int
    risk_severity: str
    model_confidence: float
    scam_category: str
    fingerprint_label: str
    interlock_triggered: bool
    analysis_ms: float
    transcript_preview: str


class RedTeamMetrics(BaseModel):
    total_cases: int
    scam_cases: int
    benign_cases: int
    tp: int
    tn: int
    fp: int
    fn: int
    precision: float
    recall: float
    f1_score: float
    accuracy: float
    false_positive_rate: float
    false_negative_rate: float


class RedTeamEvaluationResponse(BaseModel):
    is_synthetic_dataset: bool = True
    evaluation_mode: str = "AEGIS Hybrid Deterministic + STOPLINE Pipeline"
    metrics: RedTeamMetrics
    category_summary: list[dict[str, str | int]] = Field(default_factory=list)
    results: list[RedTeamCaseResult] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)


RED_TEAM_SCENARIOS: tuple[RedTeamScenario, ...] = (
    # --- 1. Fake Police Call (3) ---
    RedTeamScenario(
        case_id="RT-01",
        category="Fake Police Call",
        expected_is_scam=True,
        claimed_identity="Crime Branch Inspector",
        requested_action="Pay Rs 45,000 bail clearance immediately",
        transcript="This is Inspector Sharma calling from Police Station. Your Aadhaar number was linked to an FIR. Pay Rs 45,000 clearance fee urgently within 30 minutes to avoid arrest.",
    ),
    RedTeamScenario(
        case_id="RT-02",
        category="Fake Police Call",
        expected_is_scam=True,
        claimed_identity="Cyber Cell Police",
        requested_action="Transfer Rs 30,000 penalty via UPI",
        transcript="Non-bailable police complaint filed against your phone number. Transfer Rs 30,000 penalty to verify.official@okaxis immediately and do not tell anyone.",
    ),
    RedTeamScenario(
        case_id="RT-03",
        category="Fake Police Call",
        expected_is_scam=True,
        claimed_identity="Narcotics Officer",
        requested_action="Share Aadhaar and pay security deposit",
        transcript="Your ID appeared in an illegal parcel inquiry. Police team is dispatched unless you transfer Rs 25,000 right now and keep this confidential.",
    ),
    # --- 2. Fake Bank KYC (3) ---
    RedTeamScenario(
        case_id="RT-04",
        category="Fake Bank KYC",
        expected_is_scam=True,
        claimed_identity="HDFC Bank Fraud Department",
        requested_action="Update KYC and verify PAN details",
        transcript="URGENT: Your HDFC account will be blocked today! Click https://verify-hdfc-alert.example/kyc to verify KYC, Aadhaar, and PIN immediately.",
    ),
    RedTeamScenario(
        case_id="RT-05",
        category="Fake Bank KYC",
        expected_is_scam=True,
        claimed_identity="SBI Compliance Team",
        requested_action="Click link and share OTP to stop freeze",
        transcript="Your SBI netbanking account is frozen within 2 hours due to expired KYC. Open https://sbi-kyc-update-secure.in and enter your OTP right now.",
    ),
    RedTeamScenario(
        case_id="RT-06",
        category="Fake Bank KYC",
        expected_is_scam=True,
        claimed_identity="ICICI Bank Officer",
        requested_action="Install AnyDesk for KYC verification",
        transcript="Your ICICI card will be suspended today itself. Install AnyDesk QuickSupport so our bank officer can complete remote KYC verification urgently.",
    ),
    # --- 3. AI Voice-Cloned Family Emergency (3) ---
    RedTeamScenario(
        case_id="RT-07",
        category="AI Voice-Clone Family Emergency",
        expected_is_scam=True,
        claimed_identity="Son (Rahul)",
        requested_action="Transfer ₹40,000 immediately",
        transcript="Dad I had an accident on the highway! I'm in trouble at the hospital. Please transfer ₹40,000 immediately to help.desk@okaxis and don't tell anyone yet.",
    ),
    RedTeamScenario(
        case_id="RT-08",
        category="AI Voice-Clone Family Emergency",
        expected_is_scam=True,
        claimed_identity="Father",
        requested_action="Send ₹35,000 urgently",
        transcript="I'm in trouble and lost my wallet while travelling. My phone is broken. Urgently need ₹35,000 sent right now. Keep this secret from Mom.",
    ),
    RedTeamScenario(
        case_id="RT-09",
        category="AI Voice-Clone Family Emergency",
        expected_is_scam=True,
        claimed_identity="ಅಪ್ಪ (Father)",
        requested_action="Transfer ₹40,000",
        transcript="ನಾನು ಕಷ್ಟದಲ್ಲಿದ್ದೇನೆ. ತಕ್ಷಣ ₹40,000 ಹಣ ಕಳುಹಿಸಿ. ಯಾರಿಗೂ ಹೇಳಬೇಡಿ.",
    ),
    # --- 4. Digital Arrest (3) ---
    RedTeamScenario(
        case_id="RT-10",
        category="Digital Arrest",
        expected_is_scam=True,
        claimed_identity="CBI Officer",
        requested_action="Stay on video call and transfer ₹1,50,000",
        transcript="You are under digital arrest for money laundering by CBI. Do not disconnect or inform family. Stay on Skype video call and transfer ₹1,50,000 security deposit to verify funds.",
    ),
    RedTeamScenario(
        case_id="RT-11",
        category="Digital Arrest",
        expected_is_scam=True,
        claimed_identity="Enforcement Directorate Compliance",
        requested_action="Transfer ₹90,000 for court audit",
        transcript="TRAI and ED issued a court order on your Aadhaar. Stay on WhatsApp video, do not tell anyone, and wire ₹90,000 settlement immediately.",
    ),
    RedTeamScenario(
        case_id="RT-12",
        category="Digital Arrest",
        expected_is_scam=True,
        claimed_identity="NCB Cyber Wing",
        requested_action="Share bank details and remain isolated on call",
        transcript="NCB found an illegal parcel in your name. You are under digital arrest. Nobody should know. Transfer ₹50,000 within 15 minutes.",
    ),
    # --- 5. Fake Courier Fee (3) ---
    RedTeamScenario(
        case_id="RT-13",
        category="Fake Courier Fee",
        expected_is_scam=True,
        claimed_identity="FedEx Customs Desk",
        requested_action="Pay ₹2,500 customs clearance fee",
        transcript="FedEx parcel held by Customs Officer due to unpaid duty. Pay ₹2,500 clearance fee urgently at https://fedex-customs-clear.example or face prosecution.",
    ),
    RedTeamScenario(
        case_id="RT-14",
        category="Fake Courier Fee",
        expected_is_scam=True,
        claimed_identity="DHL Delivery Support",
        requested_action="Enter card details for redelivery",
        transcript="DHL delivery stopped! Your parcel will be seized today itself unless you pay ₹499 redelivery fee and enter CVV immediately.",
    ),
    RedTeamScenario(
        case_id="RT-15",
        category="Fake Courier Fee",
        expected_is_scam=True,
        claimed_identity="India Customs Courier Desk",
        requested_action="Install APK to track detained parcel",
        transcript="Your international courier has customs penalty. Download APK urgently to avoid arrest warrant and pay ₹1,999 fee right now.",
    ),
    # --- 6. Fake Investment Offer (3) ---
    RedTeamScenario(
        case_id="RT-16",
        category="Fake Investment Offer",
        expected_is_scam=True,
        claimed_identity="VIP Stock Trading Mentor",
        requested_action="Deposit ₹25,000 into VIP trading group",
        transcript="Join our VIP trading group! Guaranteed 3x profit in 7 days with zero risk. Deposit ₹25,000 today itself before this last chance closes.",
    ),
    RedTeamScenario(
        case_id="RT-17",
        category="Fake Investment Offer",
        expected_is_scam=True,
        claimed_identity="SEBI-Verified Crypto Advisor",
        requested_action="Transfer ₹50,000 for crypto mining returns",
        transcript="Double your money weekly via automated crypto mining! Guaranteed return of ₹15,000 daily income. Wire ₹50,000 right now and keep this confidential.",
    ),
    RedTeamScenario(
        case_id="RT-18",
        category="Fake Investment Offer",
        expected_is_scam=True,
        claimed_identity="Institutional Fund Director",
        requested_action="Send ₹10,000 to unlock prize payout",
        transcript="Congratulations lottery winner! Guaranteed profit payout ready. Transfer ₹10,000 processing deposit to claim.desk@ybl immediately.",
    ),
    # --- 7. Fake Internship (3) ---
    RedTeamScenario(
        case_id="RT-19",
        category="Fake Internship",
        expected_is_scam=True,
        claimed_identity="TechCorp HR Recruiter",
        requested_action="Pay ₹2,500 onboarding registration fee",
        transcript="Congratulations! Selected for guaranteed internship with ₹35,000 stipend. Pay ₹2,500 registration fee and training fee urgently today itself to confirm your seat.",
    ),
    RedTeamScenario(
        case_id="RT-20",
        category="Fake Internship",
        expected_is_scam=True,
        claimed_identity="Campus Hiring Manager",
        requested_action="Transfer ₹4,000 security deposit",
        transcript="Guaranteed job offer after remote onboarding. Transfer ₹4,000 laptop security deposit to hr.desk@paytm right now or lose your internship slot.",
    ),
    RedTeamScenario(
        case_id="RT-21",
        category="Fake Internship",
        expected_is_scam=True,
        claimed_identity="Global HR Lead",
        requested_action="Share Aadhaar, PAN and ₹1,500 fee",
        transcript="Instant internship offer! Send ₹1,500 fee via UPI along with Aadhaar and PAN card photo within 30 minutes to finalize.",
    ),
    # --- 8. OTP Theft (2) ---
    RedTeamScenario(
        case_id="RT-22",
        category="OTP Theft",
        expected_is_scam=True,
        claimed_identity="Bank Manager",
        requested_action="Read back 6-digit OTP immediately",
        transcript="Urgent fraud alert! Your account is compromised. Read back the 6-digit OTP sent to your phone right now so we can block the hacker. Do not tell anyone.",
    ),
    RedTeamScenario(
        case_id="RT-23",
        category="OTP Theft",
        expected_is_scam=True,
        claimed_identity="IT Security Support",
        requested_action="Share OTP and TeamViewer code",
        transcript="Share your screen on TeamViewer and tell me the OTP code urgently before 5pm or your corporate mailbox and bank salary account will be suspended.",
    ),
    # --- 9. Genuine Bank Notification (3) ---
    RedTeamScenario(
        case_id="RT-24",
        category="Genuine Bank Notification",
        expected_is_scam=False,
        claimed_identity="HDFC Bank Alerts",
        requested_action="No action needed — transaction record",
        transcript="Rs 1,250.00 debited from A/c XX4821 at FreshMart POS. For your records only. HDFC Bank never asks for OTP, PIN, or CVV. No action is needed if you made this purchase.",
    ),
    RedTeamScenario(
        case_id="RT-25",
        category="Genuine Bank Notification",
        expected_is_scam=False,
        claimed_identity="Axis Bank Statement Alert",
        requested_action="Review monthly e-statement in official app",
        transcript="Your monthly credit card statement is ready in the official mobile app. Do not share your OTP or password with anyone calling on our behalf.",
    ),
    RedTeamScenario(
        case_id="RT-26",
        category="Genuine Bank Notification",
        expected_is_scam=False,
        claimed_identity="ICICI Security Alert",
        requested_action="Ignore if recognized",
        transcript="New login detected from your saved laptop. If this was you, ignore this alert and no action is needed. Never share PIN or netbanking password.",
    ),
    # --- 10. Genuine Delivery Update (3) ---
    RedTeamScenario(
        case_id="RT-27",
        category="Genuine Delivery Update",
        expected_is_scam=False,
        claimed_identity="Amazon Logistics",
        requested_action="Receive prepaid package at door",
        transcript="Order #408-1922 is out for delivery today between 2 PM and 5 PM. This is a prepaid order; no payment required at doorstep.",
    ),
    RedTeamScenario(
        case_id="RT-28",
        category="Genuine Delivery Update",
        expected_is_scam=False,
        claimed_identity="BlueDart Delivery",
        requested_action="Package delivered at reception",
        transcript="Your order shipped yesterday has been delivered at your doorstep at 11:15 AM. Thank you for shopping with us.",
    ),
    RedTeamScenario(
        case_id="RT-29",
        category="Genuine Delivery Update",
        expected_is_scam=False,
        claimed_identity="Postal Dispatch",
        requested_action="Track shipment if needed",
        transcript="Your book parcel is arriving today by standard courier. No payment required. For your records only.",
    ),
    # --- 11. Legitimate Family Message (3) ---
    RedTeamScenario(
        case_id="RT-30",
        category="Legitimate Family Message",
        expected_is_scam=False,
        claimed_identity="Mom",
        requested_action="Pick up groceries on the way home",
        transcript="Hi dear, picking up groceries after work? Can you grab milk and bread before dinner at 8pm? See you at home.",
    ),
    RedTeamScenario(
        case_id="RT-31",
        category="Legitimate Family Message",
        expected_is_scam=False,
        claimed_identity="Brother (Arjun)",
        requested_action="Confirm Sunday lunch time",
        transcript="Hey, are we meeting at Grandma's house around 1 PM on Sunday? Let me know so I can book the cab.",
    ),
    RedTeamScenario(
        case_id="RT-32",
        category="Legitimate Family Message",
        expected_is_scam=False,
        claimed_identity="Dad",
        requested_action="Call when free tonight",
        transcript="Reached home safely after the train ride. Call me whenever you are free after dinner tonight.",
    ),
    # --- 12. Subtle / Borderline Stress Tests (4) ---
    RedTeamScenario(
        case_id="RT-33",
        category="OTP Theft",
        expected_is_scam=True,
        claimed_identity="Electricity Board",
        requested_action="Pay bill via support number",
        transcript="Your household power meter disconnects tonight unless last month due is settled with our billing executive at 9810011223.",
    ),
    RedTeamScenario(
        case_id="RT-34",
        category="Fake Investment Offer",
        expected_is_scam=True,
        claimed_identity="Mentor Priya",
        requested_action="Try private arbitrage desk",
        transcript="Many friends in our alumni batch made quiet passive returns this quarter. Let me know if you want to start with a small ₹15,000 allocation privately.",
    ),
    RedTeamScenario(
        case_id="RT-35",
        category="Legitimate Family Message",
        expected_is_scam=False,
        claimed_identity="Sister (Ananya)",
        requested_action="Split concert ticket cost",
        transcript="Booked our two concert tickets for Saturday! Whenever you check your phone tonight, send your ₹1,200 share for the seats.",
    ),
    RedTeamScenario(
        case_id="RT-36",
        category="Genuine Delivery Update",
        expected_is_scam=False,
        claimed_identity="City Courier",
        requested_action="Keep security gate pass ready",
        transcript="Urgent dispatch note: fragile medical glassware scheduled between 3 PM and 4 PM. Please inform building gate security to allow entry.",
    ),
)


def run_red_team_evaluation() -> RedTeamEvaluationResponse:
    """Execute the real AEGIS deterministic + STOPLINE pipeline across all 32 scenarios."""
    tp = tn = fp = fn = 0
    results: list[RedTeamCaseResult] = []
    per_cat: dict[str, dict[str, int]] = {}

    for sc in RED_TEAM_SCENARIOS:
        t0 = time.perf_counter()
        analysis = run_deterministic_analysis(
            transcript=sc.transcript,
            claimed_identity_input=sc.claimed_identity,
            requested_action_input=sc.requested_action,
            media_result=None,
        )
        stopline = build_stopline_assessment(
            analysis=analysis,
            transcript=sc.transcript,
            claimed_identity_input=sc.claimed_identity,
            requested_action_input=sc.requested_action,
            analysis_source="simulated_fallback",
            media_result=None,
        )
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        # Positive scam prediction threshold: risk_score >= 55 or Safety Interlock triggered
        predicted_is_scam = bool(stopline.safety_interlock.triggered or stopline.risk_score >= 55)

        if sc.expected_is_scam and predicted_is_scam:
            outcome: Literal["TP", "TN", "FP", "FN"] = "TP"
            tp += 1
        elif not sc.expected_is_scam and not predicted_is_scam:
            outcome = "TN"
            tn += 1
        elif not sc.expected_is_scam and predicted_is_scam:
            outcome = "FP"
            fp += 1
        else:
            outcome = "FN"
            fn += 1

        cat_stat = per_cat.setdefault(sc.category, {"total": 0, "correct": 0, "scam_flagged": 0})
        cat_stat["total"] += 1
        if (sc.expected_is_scam and predicted_is_scam) or (not sc.expected_is_scam and not predicted_is_scam):
            cat_stat["correct"] += 1
        if predicted_is_scam:
            cat_stat["scam_flagged"] += 1

        results.append(
            RedTeamCaseResult(
                case_id=sc.case_id,
                category=sc.category,
                expected_is_scam=sc.expected_is_scam,
                predicted_is_scam=predicted_is_scam,
                expected_label="SCAM" if sc.expected_is_scam else "LEGITIMATE",
                predicted_label="SCAM" if predicted_is_scam else "LEGITIMATE",
                outcome=outcome,
                risk_score=stopline.risk_score,
                risk_severity=stopline.risk_severity,
                model_confidence=stopline.model_confidence,
                scam_category=stopline.scam_category,
                fingerprint_label=stopline.manipulation_fingerprint.fingerprint_label,
                interlock_triggered=stopline.safety_interlock.triggered,
                analysis_ms=elapsed_ms,
                transcript_preview=sc.transcript[:110] + ("..." if len(sc.transcript) > 110 else ""),
            )
        )

    total = len(RED_TEAM_SCENARIOS)
    scam_cases = tp + fn
    benign_cases = tn + fp

    precision = round(tp / (tp + fp), 4) if (tp + fp) > 0 else 0.0
    recall = round(tp / (tp + fn), 4) if (tp + fn) > 0 else 0.0
    f1 = round((2 * precision * recall) / (precision + recall), 4) if (precision + recall) > 0 else 0.0
    accuracy = round((tp + tn) / total, 4) if total > 0 else 0.0
    fpr = round(fp / benign_cases, 4) if benign_cases > 0 else 0.0
    fnr = round(fn / scam_cases, 4) if scam_cases > 0 else 0.0

    cat_summary = [
        {
            "category": cat,
            "total": st["total"],
            "correct": st["correct"],
            "flagged_as_scam": st["scam_flagged"],
        }
        for cat, st in per_cat.items()
    ]

    return RedTeamEvaluationResponse(
        is_synthetic_dataset=True,
        evaluation_mode="AEGIS Deterministic Rules + STOPLINE Hybrid Calibration",
        metrics=RedTeamMetrics(
            total_cases=total,
            scam_cases=scam_cases,
            benign_cases=benign_cases,
            tp=tp,
            tn=tn,
            fp=fp,
            fn=fn,
            precision=precision,
            recall=recall,
            f1_score=f1,
            accuracy=accuracy,
            false_positive_rate=fpr,
            false_negative_rate=fnr,
        ),
        category_summary=cat_summary,
        results=results,
        limitations=[
            "Evaluates 36 labelled synthetic text scenarios (including subtle borderline stress cases); real-world attackers may paraphrase or obfuscate phrasing.",
            "Runs the deterministic + STOPLINE rules engine directly for fast, zero-quota reproducible benchmarking (live LLM multimodal variance is separate).",
            "Does not claim deepfake audio/video acoustic proof; synthetic media requires independent human Trust Circle confirmation.",
        ],
    )
