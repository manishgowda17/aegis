"""Digital Evidence Vault export service (structured JSON report & PDF forensic report via fpdf2)."""

from fpdf import FPDF
from fpdf.enums import XPos, YPos

from app.schemas.incident import IncidentDetail, ScamIntelligenceReport


def _ascii_safe(text: str | None) -> str:
    """Convert Unicode text cleanly for built-in PDF Helvetica fonts while preserving readability."""
    if not text:
        return ""
    replacements = {
        "₹": "INR ",
        "—": "-",
        "–": "-",
        "’": "'",
        "‘": "'",
        "“": '"',
        "”": '"',
        "•": "-",
    }
    out = str(text)
    for k, v in replacements.items():
        out = out.replace(k, v)
    return out.encode("latin-1", errors="replace").decode("latin-1")


def build_incident_pdf(incident: IncidentDetail, scam_intel: ScamIntelligenceReport | None = None) -> bytes:
    """Render a clean, structured Digital Forensic Incident Report PDF."""
    pdf = FPDF()
    pdf.set_margins(12, 12, 12)
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()

    # Header bar
    pdf.set_fill_color(11, 25, 44)  # #0B192C Deep Navy
    pdf.rect(0, 0, 210, 28, "F")
    pdf.set_text_color(255, 255, 255)
    pdf.set_font("Helvetica", "B", 14)
    pdf.set_xy(12, 7)
    pdf.cell(0, 7, "PROJECT AEGIS - DIGITAL FORENSIC INCIDENT REPORT", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.set_font("Helvetica", "", 8.5)
    pdf.set_x(12)
    pdf.cell(
        0,
        5,
        _ascii_safe(
            f"Incident ID: {incident.id}  |  Request DNA: {incident.dna_id}  |  Updated: {incident.updated_at.isoformat()}"
        ),
        new_x=XPos.LMARGIN,
        new_y=YPos.NEXT,
    )

    pdf.set_xy(12, 33)
    pdf.set_text_color(30, 41, 59)  # #1E293B

    # Emergency Lock Banner if active
    if incident.emergency_lock.lock_active:
        pdf.set_fill_color(254, 242, 242)
        pdf.set_draw_color(220, 38, 38)
        pdf.set_font("Helvetica", "B", 10.5)
        pdf.set_text_color(185, 28, 28)
        pdf.set_x(12)
        pdf.multi_cell(
            186,
            6.5,
            _ascii_safe(f"EMERGENCY LOCK MODE ACTIVE: {incident.emergency_lock.headline}"),
            border=1,
            fill=True,
        )
        pdf.ln(3)
        pdf.set_text_color(30, 41, 59)

    def section(title: str):
        pdf.set_x(12)
        pdf.set_font("Helvetica", "B", 11)
        pdf.set_text_color(11, 25, 44)
        pdf.cell(186, 7, _ascii_safe(title), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.set_draw_color(226, 232, 240)
        pdf.line(12, pdf.get_y(), 198, pdf.get_y())
        pdf.ln(2)
        pdf.set_font("Helvetica", "", 9.5)
        pdf.set_text_color(30, 41, 59)

    def write_kv(label: str, val: str):
        pdf.set_x(12)
        pdf.set_font("Helvetica", "B", 9.5)
        pdf.cell(52, 5.5, _ascii_safe(f"{label}:"), new_x=XPos.RIGHT, new_y=YPos.TOP)
        pdf.set_font("Helvetica", "", 9.5)
        pdf.multi_cell(134, 5.5, _ascii_safe(val))

    section("1. Incident Summary & Risk Classification")
    rows = [
        ("Title", incident.title),
        ("Claimed Identity", incident.claimed_identity),
        ("Extracted Request", incident.requested_action),
        ("Financial Exposure", incident.financial_amount or "None specified"),
        ("Risk Assessment", f"{incident.risk_category} ({incident.risk_score}/100)"),
        ("Detected Language", f"{incident.detected_language_name} ({incident.detected_language})"),
        ("Verification Status", incident.verification_status),
        ("AI Analysis Source", "Simulated Fallback" if incident.is_simulated else "Gemini AI Engine"),
        ("Evidence Retention", incident.evidence_retention_note),
    ]
    for label, val in rows:
        write_kv(label, str(val))
    pdf.ln(2)

    if incident.original_transcript or incident.transcript_text:
        section("2. Original Communication Transcript")
        pdf.set_x(12)
        pdf.multi_cell(186, 5.5, _ascii_safe(incident.original_transcript or incident.transcript_text))
        pdf.ln(2)

    section("3. Behavioral & Social-Engineering Assessment")
    pdf.set_x(12)
    pdf.multi_cell(186, 5.5, _ascii_safe(incident.analysis.english_explanation or incident.analysis.summary))
    pdf.ln(1)
    for label, items in [
        ("Urgency Tactics", incident.analysis.urgency_tactics),
        ("Emotional Manipulation", incident.analysis.emotional_manipulation),
        ("Secrecy Directives", incident.analysis.secrecy_instructions),
        ("Credential / Payment Requests", incident.analysis.credential_or_payment_requests),
        ("Suspicious Inconsistencies", incident.analysis.suspicious_inconsistencies),
    ]:
        if items:
            pdf.set_x(12)
            pdf.set_font("Helvetica", "B", 9)
            pdf.cell(186, 5.5, _ascii_safe(f"{label}:"), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
            pdf.set_font("Helvetica", "", 9)
            for item in items:
                pdf.set_x(12)
                pdf.multi_cell(186, 5, _ascii_safe(f"  - {item}"))
    pdf.ln(2)

    section("4. Request DNA (Non-Biometric Request Characteristics)")
    pdf.set_x(12)
    pdf.multi_cell(
        186,
        5.5,
        _ascii_safe(
            f"DNA ID: {incident.request_dna.dna_id} | Urgency: {incident.request_dna.urgency_level} | "
            f"Emotional Pressure: {incident.request_dna.emotional_pressure_level} | "
            f"Secrecy Required: {incident.request_dna.secrecy_requirement}\n"
            f"Disclaimer: {incident.request_dna.disclaimer}"
        ),
    )
    pdf.ln(2)

    section("5. Media Evidence & Limitations")
    ma = incident.analysis.media_authenticity_indicators
    pdf.set_x(12)
    pdf.multi_cell(
        186,
        5.5,
        _ascii_safe(
            f"Status: {ma.status} | Media Type: {ma.media_type} | Frames Extracted: {ma.frames_extracted}"
        ),
    )
    for item in ma.audio_indicators + ma.visual_indicators + ma.evidence_limitations:
        pdf.set_x(12)
        pdf.multi_cell(186, 5, _ascii_safe(f"  - {item}"))
    pdf.set_x(12)
    pdf.set_font("Helvetica", "I", 8.5)
    pdf.multi_cell(186, 5, _ascii_safe(ma.disclaimer))
    pdf.ln(2)

    section("6. Verification Challenge History & Recommended Response")
    if not incident.challenges:
        pdf.set_x(12)
        pdf.cell(186, 5.5, "No verification challenges issued.", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    else:
        for ch in incident.challenges:
            pdf.set_x(12)
            pdf.multi_cell(
                186,
                5,
                _ascii_safe(
                    f"- [{ch.short_code}] Status: {ch.status} | Paired: {ch.is_paired} | "
                    f"Decision: {ch.decision or 'NONE'} | Created: {ch.created_at.isoformat()}"
                ),
            )
    pdf.ln(1)
    pdf.set_x(12)
    pdf.set_font("Helvetica", "B", 9.5)
    pdf.multi_cell(186, 5.5, _ascii_safe(f"Recommended Response: {incident.analysis.recommended_protective_action}"))

    if scam_intel and scam_intel.recurring_patterns:
        pdf.ln(2)
        section("7. Related Scam Pattern Intelligence (Non-Attribution)")
        for p in scam_intel.recurring_patterns:
            pdf.set_x(12)
            pdf.multi_cell(186, 5, _ascii_safe(f"  - {p}"))
        pdf.set_x(12)
        pdf.set_font("Helvetica", "I", 8.5)
        pdf.multi_cell(186, 5, _ascii_safe(scam_intel.disclaimer))

    return bytes(pdf.output())
