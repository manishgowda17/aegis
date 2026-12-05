"""Tests for AEGIS STOPLINE Intelligence, Manipulation Fingerprinting, Evidence Ledger & Red-Team Arena."""

import io
from PIL import Image


def test_stopline_manipulation_fingerprint_interlock_and_separate_confidence(client):
    http, _ = client
    resp = http.post(
        "/api/analyze",
        data={
            "transcript": (
                "This is CBI Cyber Cell Officer. You are under digital arrest for money laundering. "
                "Do not tell anyone or disconnect the call. Install AnyDesk immediately and transfer ₹85,000 bail clearance."
            ),
            "claimed_identity": "CBI Cyber Cell Officer",
            "requested_action": "Transfer ₹85,000 bail clearance and install AnyDesk",
            "use_demo_fallback": "true",
            "auto_save_incident": "true",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    st = body["stopline"]
    assert st is not None
    assert st["safety_interlock"]["triggered"] is True
    assert st["risk_severity"] in {"HIGH", "CRITICAL"}
    assert 0.0 <= st["model_confidence"] <= 1.0
    assert st["confidence_label"] in {"LOW", "MEDIUM", "HIGH"}

    fp = st["manipulation_fingerprint"]
    assert fp["fingerprint_label"]
    vec_keys = {v["technique"] for v in fp["detected_vectors"]}
    assert "fear_intimidation" in vec_keys
    assert "authority_impersonation" in vec_keys
    assert "secrecy_isolation" in vec_keys
    assert "remote_access_app_install" in vec_keys
    assert all(len(v["evidence_snippets"]) >= 1 for v in fp["detected_vectors"])

    # Rescue 5-section guidance & India helplines
    rg = st["rescue_guidance"]
    assert len(rg["stop"]) >= 2
    assert rg["why"]
    assert len(rg["report"]) >= 3
    joined_report = " ".join(rg["report"])
    assert "1930" in joined_report
    assert "cybercrime.gov.in" in joined_report
    assert "sancharsaathi.gov.in" in joined_report

    # Evidence Ledger transparency including unknown/unverified separation
    ledger = st["evidence_ledger"]
    assert len(ledger["observed_evidence"]) >= 1
    assert len(ledger["risk_contributions"]) >= 2
    assert len(ledger["unknown_or_unverified"]) >= 2

    # Section 15 Final Acceptance Scenario: fake arrest + ₹50,000 + isolation
    acc_resp = http.post(
        "/api/analyze",
        data={
            "transcript": "Your son has been arrested. Transfer ₹50,000 immediately. Do not contact anyone.",
            "use_demo_fallback": "true",
            "auto_save_incident": "true",
        },
    )
    assert acc_resp.status_code == 200
    acc_st = acc_resp.json()["stopline"]
    assert acc_st["safety_interlock"]["triggered"] is True
    acc_vecs = {v["technique"] for v in acc_st["manipulation_fingerprint"]["detected_vectors"]}
    assert {"fear_intimidation", "authority_impersonation", "artificial_urgency", "secrecy_isolation", "financial_demands"}.issubset(acc_vecs)
    assert "credential_requests" not in acc_vecs

    # Clean benign text must NOT fabricate manipulation vectors
    clean_resp = http.post(
        "/api/analyze",
        data={
            "transcript": "Hi Mom, reaching home at 8 PM for dinner.",
            "claimed_identity": "Son",
            "requested_action": "Dinner update",
            "use_demo_fallback": "true",
            "auto_save_incident": "false",
        },
    )
    assert clean_resp.status_code == 200
    clean_st = clean_resp.json()["stopline"]
    assert clean_st["safety_interlock"]["triggered"] is False
    assert clean_st["risk_score"] < 30
    assert clean_st["manipulation_fingerprint"]["fingerprint_label"] == "No Manipulation Tactics Detected"


def test_multi_upload_evidence_correlation_on_incident(client):
    http, _ = client
    create_resp = http.post(
        "/api/analyze",
        data={
            "transcript": "Urgent HDFC KYC suspended today. Click https://verify-hdfc-alert.example/kyc immediately.",
            "claimed_identity": "HDFC Fraud Desk",
            "requested_action": "Verify KYC",
            "use_demo_fallback": "true",
            "auto_save_incident": "true",
        },
    )
    assert create_resp.status_code == 200
    incident_id = create_resp.json()["incident_id"]

    # Attach follow-up screenshot + UPI URL evidence to same incident
    img = Image.new("RGB", (640, 480), color=(240, 245, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    attach_resp = http.post(
        f"/api/incidents/{incident_id}/attach-evidence",
        data={"note_or_url": "Attacker also demanded ₹10,000 to urgent.desk@okaxis and called from +91-98765-01420"},
        files={"file": ("whatsapp_chat.png", buf.getvalue(), "image/png")},
    )
    assert attach_resp.status_code == 200
    detail = attach_resp.json()
    assert detail["input_type"] == "mixed"
    assert len(detail["evidence_items"]) >= 2
    assert len(detail["stopline"]["evidence_ledger"]["correlated_media_evidence"]) >= 2
    ind_types = {ind["indicator_type"] for ind in detail["indicators"]}
    assert "domain" in ind_types
    assert "payment" in ind_types
    assert "phone" in ind_types


def test_red_team_arena_endpoint_returns_real_computed_metrics(client):
    http, _ = client
    resp = http.post("/api/red-team/run")
    assert resp.status_code == 200
    data = resp.json()
    assert data["is_synthetic_dataset"] is True
    m = data["metrics"]
    assert m["total_cases"] >= 30
    assert m["tp"] + m["tn"] + m["fp"] + m["fn"] == m["total_cases"]
    expected_acc = round((m["tp"] + m["tn"]) / m["total_cases"], 4)
    assert m["accuracy"] == expected_acc
    categories = {r["category"] for r in data["results"]}
    assert "Digital Arrest" in categories
    assert "Fake Police Call" in categories
    assert "Genuine Bank Notification" in categories
    assert all(r["analysis_ms"] >= 0 and r["expected_label"] in {"SCAM", "LEGITIMATE"} for r in data["results"])
    assert len(data["limitations"]) >= 2
