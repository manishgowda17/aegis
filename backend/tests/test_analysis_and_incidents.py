"""Backend tests for threat analysis, Request DNA, upload validation, and dashboard stats."""

import io
import wave


def _make_valid_wav_bytes() -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(16000)
        wf.writeframes(b"\x00\x00" * 1600)
    return buf.getvalue()


def test_demo_scenario_analysis_and_request_dna(client):
    test_client, _ = client
    resp = test_client.post(
        "/api/analyze",
        data={
            "transcript": "I'm in trouble. I urgently need ₹40,000. Please transfer the money immediately. Don't tell anyone.",
            "claimed_identity": "Father",
            "requested_action": "Transfer ₹40,000",
            "use_demo_fallback": "true",
            "auto_save_incident": "true",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    analysis = data["analysis"]
    dna = data["request_dna"]

    assert analysis["risk_score"] >= 70
    assert analysis["risk_category"] in {"HIGH", "CRITICAL"}
    assert analysis["secrecy_required"] is True
    assert analysis["financial_amount"] == "₹40,000"
    # Transcript-only input must never fabricate media forensic indicators
    assert analysis["media_authenticity_indicators"]["media_analyzed"] is False
    assert analysis["media_authenticity_indicators"]["status"] == "not_applicable"
    assert analysis["media_authenticity_indicators"]["indicators"] == []

    assert dna["dna_id"].startswith("DNA-")
    assert dna["verification_status"] == "UNVERIFIED"
    assert "NOT a biometric" in dna["disclaimer"]


def test_upload_validation_rejects_disallowed_and_accepts_valid_wav(client):
    test_client, _ = client

    # Reject disallowed executable extension
    bad_ext = test_client.post(
        "/api/analyze",
        data={"claimed_identity": "Boss", "use_demo_fallback": "true"},
        files={"file": ("malware.exe", b"MZ\x90\x00test", "application/octet-stream")},
    )
    assert bad_ext.status_code == 400

    # Reject spoofed wav header
    spoofed = test_client.post(
        "/api/analyze",
        data={"claimed_identity": "Boss", "use_demo_fallback": "true"},
        files={"file": ("fake.wav", b"NOT_A_WAV_FILE_CONTENT", "audio/wav")},
    )
    assert spoofed.status_code == 400

    # Accept valid WAV file
    wav_bytes = _make_valid_wav_bytes()
    good = test_client.post(
        "/api/analyze",
        data={"claimed_identity": "Father", "requested_action": "Send ₹40,000", "use_demo_fallback": "true"},
        files={"file": ("father_call.wav", wav_bytes, "audio/wav")},
    )
    assert good.status_code == 200
    payload = good.json()
    assert payload["media_info"]["filename"] == "father_call.wav"
    assert payload["analysis"]["media_authenticity_indicators"]["media_analyzed"] is True
    assert payload["analysis"]["media_authenticity_indicators"]["media_type"] == "audio"


def test_dashboard_stats_and_notify_contacts(client):
    test_client, _ = client
    created = test_client.post(
        "/api/analyze",
        data={
            "transcript": "Urgent! Send ₹40,000 right now and don't tell anyone.",
            "claimed_identity": "Father",
            "use_demo_fallback": "true",
            "auto_save_incident": "true",
        },
    ).json()
    incident_id = created["incident_id"]

    notify_resp = test_client.post(
        f"/api/incidents/{incident_id}/notify-contacts",
        json={"contacts": ["Mother (+91-98XXX-XXXXX)", "Family Security Group"], "note": "Alerted family"},
    )
    assert notify_resp.status_code == 200
    assert len(notify_resp.json()["notified_contacts"]) == 2

    stats = test_client.get("/api/dashboard/stats").json()
    assert stats["total_incidents"] >= 1
    assert stats["high_risk_incidents"] >= 1
    assert len(stats["risk_distribution"]) == 4
