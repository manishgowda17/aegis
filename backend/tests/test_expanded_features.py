"""Automated tests for QR pairing, Emergency Lock Mode, Multilingual (EN/KN/HI), PDF/JSON Export, Scam Intelligence & Migrations."""

import io
import wave
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker

from app.core.config import Settings
from app.database.migrations import run_migrations
from app.services import ai_analyzer


def _make_wav() -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(16000)
        wf.writeframes(b"\x00\x00" * 800)
    return buf.getvalue()


def test_qr_pairing_and_unauthorized_session_protection(client):
    test_client, _ = client
    analyzed = test_client.post(
        "/api/analyze",
        data={
            "transcript": "I'm in trouble. I urgently need ₹40,000. Transfer immediately. Don't tell anyone.",
            "claimed_identity": "Father",
            "requested_action": "Transfer ₹40,000",
            "requester_session_id": "victim-sess-1",
            "use_demo_fallback": "true",
            "auto_save_incident": "true",
        },
    ).json()
    inc_id = analyzed["incident_id"]

    # Create QR challenge
    ch = test_client.post(
        "/api/verification/create",
        json={"incident_id": inc_id, "requester_session_id": "victim-sess-1"},
    ).json()
    assert ch["pairing_code"].startswith("pair_")
    assert ch["is_paired"] is False
    assert ch["challenge_id"] in ch["qr_verification_url"]

    # Invalid pairing code rejected
    bad_pair = test_client.post(
        f"/api/verification/{ch['challenge_id']}/pair",
        json={"pairing_code": "pair_wrong", "trusted_session_id": "phone-sess-2"},
    )
    assert bad_pair.status_code == 403

    # Requester session cannot pair with its own challenge
    self_pair = test_client.post(
        f"/api/verification/{ch['challenge_id']}/pair",
        json={"pairing_code": ch["pairing_code"], "trusted_session_id": "victim-sess-1"},
    )
    assert self_pair.status_code == 403

    # Valid QR pairing from second phone/session
    paired = test_client.post(
        f"/api/verification/{ch['challenge_id']}/pair",
        json={
            "pairing_code": ch["pairing_code"],
            "trusted_session_id": "phone-sess-2",
            "device_label": "Father's Mobile Browser",
        },
    )
    assert paired.status_code == 200
    assert paired.json()["is_paired"] is True
    assert paired.json()["paired_device_label"] == "Father's Mobile Browser"

    # Third session cannot hijack already-paired QR challenge
    hijack = test_client.post(
        f"/api/verification/{ch['challenge_id']}/pair",
        json={"pairing_code": ch["pairing_code"], "trusted_session_id": "attacker-sess-3"},
    )
    assert hijack.status_code == 409

    # Unpaired third session cannot respond either
    unauth_resp = test_client.post(
        f"/api/verification/{ch['challenge_id']}/respond",
        json={"decision": "APPROVE", "responder_session_id": "attacker-sess-3"},
    )
    assert unauth_resp.status_code == 403

    # Status endpoint reflects pairing before response
    st_before = test_client.get(f"/api/verification/{ch['challenge_id']}/status").json()
    assert st_before["is_paired"] is True
    assert st_before["status"] == "PENDING"

    # Paired trusted phone denies request
    deny = test_client.post(
        f"/api/verification/{ch['challenge_id']}/respond",
        json={"decision": "DENY", "responder_session_id": "phone-sess-2", "responder_label": "Father's Mobile"},
    )
    assert deny.status_code == 200
    assert deny.json()["status"] == "DENIED"


def test_emergency_lock_mode_and_acknowledgment(client):
    test_client, _ = client
    analyzed = test_client.post(
        "/api/analyze",
        data={
            "transcript": "I urgently need ₹40,000 immediately. Don't tell anyone. Send via UPI.",
            "claimed_identity": "Father",
            "requested_action": "Transfer ₹40,000",
            "use_demo_fallback": "true",
            "auto_save_incident": "true",
        },
    ).json()
    inc_id = analyzed["incident_id"]

    # Critical risk activates Emergency Lock Mode
    prot = test_client.get(f"/api/incidents/{inc_id}/protection")
    assert prot.status_code == 200
    prot_data = prot.json()
    assert prot_data["lock_active"] is True
    assert prot_data["headline"] == "STOP — THIS REQUEST HAS NOT BEEN AUTHORIZED."
    assert len(prot_data["actionable_instructions"]) >= 5

    # Acknowledge warning
    ack = test_client.post(
        f"/api/incidents/{inc_id}/acknowledge",
        json={"note": "Confirmed with Father on saved number; blocked scam."},
    )
    assert ack.status_code == 200
    assert ack.json()["lock_acknowledged"] is True
    assert ack.json()["lock_acknowledged_at"] is not None


def test_multilingual_english_kannada_hindi_analysis(client):
    test_client, _ = client

    # Kannada test case
    kn_resp = test_client.post(
        "/api/analyze",
        data={
            "transcript": "ನಾನು ಕಷ್ಟದಲ್ಲಿದ್ದೇನೆ. ತಕ್ಷಣ ₹40,000 ಹಣ ಕಳುಹಿಸಿ. ಯಾರಿಗೂ ಹೇಳಬೇಡಿ.",
            "claimed_identity": "ಅಪ್ಪ (Father)",
            "use_demo_fallback": "true",
            "auto_save_incident": "true",
        },
    )
    assert kn_resp.status_code == 200
    kn = kn_resp.json()["analysis"]
    assert kn["detected_language"] == "kn"
    assert kn["detected_language_name"] == "Kannada"
    assert kn["risk_score"] >= 70
    assert "ನಾನು ಕಷ್ಟದಲ್ಲಿದ್ದೇನೆ" in kn["original_transcript"]
    assert len(kn["english_explanation"]) > 10

    # Hindi test case
    hi_resp = test_client.post(
        "/api/analyze",
        data={
            "transcript": "मैं मुसीबत में हूँ। तुरंत ₹40,000 पैसे भेजो। किसी को मत बताना।",
            "claimed_identity": "पापा (Father)",
            "use_demo_fallback": "true",
            "auto_save_incident": "true",
        },
    )
    assert hi_resp.status_code == 200
    hi = hi_resp.json()["analysis"]
    assert hi["detected_language"] == "hi"
    assert hi["detected_language_name"] == "Hindi"
    assert hi["risk_score"] >= 70
    assert "मुसीबत" in hi["original_transcript"]


def test_evidence_vault_pdf_json_export_and_scam_intelligence(client):
    test_client, _ = client

    inc1 = test_client.post(
        "/api/analyze",
        data={
            "transcript": "Urgent! Need ₹40,000 immediately. Don't tell anyone.",
            "claimed_identity": "Father",
            "use_demo_fallback": "true",
            "auto_save_incident": "true",
        },
    ).json()["incident_id"]

    inc2 = test_client.post(
        "/api/analyze",
        data={
            "transcript": "I am stranded! Send ₹35,000 right now and don't tell anyone.",
            "claimed_identity": "Father",
            "use_demo_fallback": "true",
            "auto_save_incident": "true",
        },
    ).json()["incident_id"]

    # Scam Intelligence finds structural similarity with non-attribution disclaimer
    rel = test_client.get(f"/api/incidents/{inc2}/related")
    assert rel.status_code == 200
    rel_data = rel.json()
    assert any(m["incident_id"] == inc1 for m in rel_data["related_incidents"])
    assert "do NOT establish" in rel_data["disclaimer"]

    # Report endpoint
    rep = test_client.get(f"/api/incidents/{inc2}/report")
    assert rep.status_code == 200
    assert rep.json()["incident"]["id"] == inc2

    # JSON export
    exp_json = test_client.get(f"/api/incidents/{inc2}/export?format=json")
    assert exp_json.status_code == 200
    assert exp_json.headers["content-type"].startswith("application/json")

    # PDF export
    exp_pdf = test_client.get(f"/api/incidents/{inc2}/export?format=pdf")
    assert exp_pdf.status_code == 200
    assert exp_pdf.headers["content-type"] == "application/pdf"
    assert exp_pdf.content.startswith(b"%PDF-")


def test_audio_and_video_endpoint_validation_and_missing_gemini_key(client, monkeypatch):
    test_client, _ = client
    monkeypatch.setattr(ai_analyzer, "get_settings", lambda: Settings(gemini_api_key="", force_demo_mode=False))

    # Audio endpoint accepts WAV, rejects screenshot PNG
    wav = _make_wav()
    ok_audio = test_client.post(
        "/api/analyze/audio",
        data={"claimed_identity": "Father", "transcript": "Send ₹40,000 urgently."},
        files={"file": ("voice.wav", wav, "audio/wav")},
    )
    assert ok_audio.status_code == 200
    assert ok_audio.json()["analysis_source"] == "simulated_fallback"

    bad_audio = test_client.post(
        "/api/analyze/audio",
        data={"claimed_identity": "Father"},
        files={"file": ("shot.png", b"\x89PNG\r\n\x1a\n1234", "image/png")},
    )
    assert bad_audio.status_code == 400

    # Video endpoint rejects WAV
    bad_video = test_client.post(
        "/api/analyze/video",
        data={"claimed_identity": "Father"},
        files={"file": ("voice.wav", wav, "audio/wav")},
    )
    assert bad_video.status_code == 400


def test_database_migration_upgrades_legacy_sqlite_schema(tmp_path):
    legacy_db = tmp_path / "legacy_v1.db"
    engine = create_engine(f"sqlite:///{legacy_db.as_posix()}", connect_args={"check_same_thread": False})
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

    # Simulate pre-v2 tables missing new columns
    with engine.begin() as conn:
        conn.execute(
            text(
                """
                CREATE TABLE incidents (
                    id VARCHAR(36) PRIMARY KEY,
                    title VARCHAR(200) NOT NULL,
                    input_type VARCHAR(32) NOT NULL,
                    claimed_identity_input VARCHAR(150) DEFAULT '',
                    requested_action_input VARCHAR(300) DEFAULT '',
                    transcript_text TEXT DEFAULT '',
                    media_filename VARCHAR(255),
                    media_mime_type VARCHAR(100),
                    media_size_bytes INTEGER,
                    claimed_identity VARCHAR(150) NOT NULL,
                    requested_action VARCHAR(300) NOT NULL,
                    financial_amount VARCHAR(100),
                    risk_score INTEGER NOT NULL,
                    risk_category VARCHAR(20) NOT NULL,
                    analysis_json TEXT NOT NULL,
                    request_dna_json TEXT NOT NULL,
                    dna_id VARCHAR(32) NOT NULL,
                    analysis_source VARCHAR(32) NOT NULL,
                    is_simulated BOOLEAN DEFAULT 0,
                    is_sample_data BOOLEAN DEFAULT 0,
                    verification_status VARCHAR(40) NOT NULL DEFAULT 'UNVERIFIED',
                    requester_session_id VARCHAR(100),
                    notified_contacts_json TEXT NOT NULL DEFAULT '[]',
                    created_at DATETIME NOT NULL,
                    updated_at DATETIME NOT NULL
                )
                """
            )
        )
        conn.execute(
            text(
                """
                CREATE TABLE verification_challenges (
                    challenge_id VARCHAR(64) PRIMARY KEY,
                    short_code VARCHAR(16) NOT NULL,
                    incident_id VARCHAR(36) NOT NULL,
                    claimed_identity VARCHAR(150) NOT NULL,
                    requested_action VARCHAR(300) NOT NULL,
                    financial_amount VARCHAR(100),
                    challenge_prompt TEXT NOT NULL,
                    request_snapshot_json TEXT NOT NULL,
                    requester_session_id VARCHAR(100),
                    responder_session_id VARCHAR(100),
                    responder_label VARCHAR(150),
                    responder_note TEXT,
                    status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
                    is_used BOOLEAN NOT NULL DEFAULT 0,
                    decision VARCHAR(16),
                    created_at DATETIME NOT NULL,
                    expires_at DATETIME NOT NULL,
                    responded_at DATETIME
                )
                """
            )
        )

    applied = run_migrations(engine, SessionLocal)
    assert "002_qr_lock_multilingual_vault" in applied

    inspector = inspect(engine)
    inc_cols = {c["name"] for c in inspector.get_columns("incidents")}
    ch_cols = {c["name"] for c in inspector.get_columns("verification_challenges")}
    tables = set(inspector.get_table_names())

    assert {"detected_language", "lock_acknowledged", "original_transcript"} <= inc_cols
    assert {"pairing_code", "is_paired", "paired_session_id"} <= ch_cols
    assert {"verification_decisions", "incident_events", "trusted_contacts", "schema_migrations"} <= tables
    engine.dispose()
