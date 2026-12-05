"""Backend tests for Identity Verification Protocol: expiry, denial, approval, replay & session enforcement."""

from datetime import datetime, timedelta, timezone

from app.models.db_models import VerificationChallenge


def _create_sample_incident(test_client, transcript: str, claimed_identity: str = "Father", requested_action: str = "Transfer ₹40,000"):
    resp = test_client.post(
        "/api/analyze",
        data={
            "transcript": transcript,
            "claimed_identity": claimed_identity,
            "requested_action": requested_action,
            "requester_session_id": "victim-browser-session-1",
            "use_demo_fallback": "true",
            "auto_save_incident": "true",
        },
    )
    assert resp.status_code == 200, resp.text
    payload = resp.json()
    assert payload["incident_id"] is not None
    return payload


def test_challenge_denial_and_fraud_warning(client):
    test_client, _ = client
    analyzed = _create_sample_incident(
        test_client,
        "I'm in trouble. I urgently need ₹40,000. Please transfer the money immediately. Don't tell anyone.",
    )
    incident_id = analyzed["incident_id"]

    # Create verification challenge
    ch_resp = test_client.post(
        "/api/verification/create",
        json={"incident_id": incident_id, "requester_session_id": "victim-browser-session-1"},
    )
    assert ch_resp.status_code == 201
    ch = ch_resp.json()
    assert ch["status"] == "PENDING"
    assert ch["is_used"] is False
    assert "₹40,000" in ch["challenge_prompt"]

    # Genuine father denies from separate trusted session
    respond = test_client.post(
        f"/api/verification/{ch['challenge_id']}/respond",
        json={
            "decision": "DENY",
            "responder_session_id": "trusted-father-session-2",
            "responder_label": "Father's Trusted Device",
            "responder_note": "I never called or asked for money.",
        },
    )
    assert respond.status_code == 200
    res_data = respond.json()
    assert res_data["status"] == "DENIED"
    assert res_data["decision"] == "DENY"
    assert res_data["is_used"] is True
    assert res_data["responded_at"] is not None

    # Incident must now show DENIED_IMPERSONATION and prominent fraud warning
    inc = test_client.get(f"/api/incidents/{incident_id}").json()
    assert inc["verification_status"] == "DENIED_IMPERSONATION"
    assert inc["fraud_warning"]["show_warning"] is True
    assert inc["fraud_warning"]["severity"] == "CRITICAL"


def test_challenge_approval_from_independent_session(client):
    test_client, _ = client
    analyzed = _create_sample_incident(
        test_client,
        "Hey, please pay ₹1,200 at the gate for the delivery.",
        claimed_identity="Sister",
        requested_action="Pay ₹1,200 for delivery",
    )
    incident_id = analyzed["incident_id"]

    # Even low-risk requests must remain UNVERIFIED initially (never auto-approved)
    inc_before = test_client.get(f"/api/incidents/{incident_id}").json()
    assert inc_before["verification_status"] == "UNVERIFIED"

    ch = test_client.post(
        "/api/verification/create",
        json={"incident_id": incident_id, "requester_session_id": "victim-browser-session-1"},
    ).json()

    approve_resp = test_client.post(
        f"/api/verification/{ch['challenge_id']}/respond",
        json={
            "decision": "APPROVE",
            "responder_session_id": "trusted-sister-session-2",
            "responder_label": "Sister's Trusted Session",
        },
    )
    assert approve_resp.status_code == 200
    assert approve_resp.json()["status"] == "APPROVED"

    inc_after = test_client.get(f"/api/incidents/{incident_id}").json()
    assert inc_after["verification_status"] == "VERIFIED_APPROVED"
    assert inc_after["fraud_warning"]["show_warning"] is False


def test_challenge_replay_prevention(client):
    test_client, _ = client
    analyzed = _create_sample_incident(
        test_client,
        "Send ₹40,000 right now and don't tell anyone.",
    )
    ch = test_client.post(
        "/api/verification/create",
        json={"incident_id": analyzed["incident_id"], "requester_session_id": "victim-session"},
    ).json()

    first = test_client.post(
        f"/api/verification/{ch['challenge_id']}/respond",
        json={"decision": "DENY", "responder_session_id": "trusted-session"},
    )
    assert first.status_code == 200

    # Replay attempt must fail with 409 Conflict
    second = test_client.post(
        f"/api/verification/{ch['challenge_id']}/respond",
        json={"decision": "APPROVE", "responder_session_id": "another-session"},
    )
    assert second.status_code == 409
    assert second.json()["detail"]["code"] == "CHALLENGE_ALREADY_USED"


def test_challenge_expiry_prevention(client):
    test_client, SessionLocal = client
    analyzed = _create_sample_incident(
        test_client,
        "Urgent transfer of ₹25,000 needed immediately.",
    )
    incident_id = analyzed["incident_id"]
    ch = test_client.post(
        "/api/verification/create",
        json={"incident_id": incident_id, "requester_session_id": "victim-session"},
    ).json()

    # Force expiry in SQLite
    db = SessionLocal()
    record = db.get(VerificationChallenge, ch["challenge_id"])
    record.expires_at = datetime.now(timezone.utc) - timedelta(seconds=10)
    db.commit()
    db.close()

    # Fetching expired challenge marks it EXPIRED
    get_resp = test_client.get(f"/api/verification/{ch['challenge_id']}")
    assert get_resp.status_code == 200
    assert get_resp.json()["status"] == "EXPIRED"
    assert get_resp.json()["seconds_remaining"] == 0

    # Responding to expired challenge must be rejected with 410 Gone
    respond = test_client.post(
        f"/api/verification/{ch['challenge_id']}/respond",
        json={"decision": "APPROVE", "responder_session_id": "trusted-session"},
    )
    assert respond.status_code == 410
    assert respond.json()["detail"]["code"] == "CHALLENGE_EXPIRED"

    # Incident must remain unverified/expired with warning
    inc = test_client.get(f"/api/incidents/{incident_id}").json()
    assert inc["verification_status"] == "EXPIRED_UNVERIFIED"
    assert inc["fraud_warning"]["show_warning"] is True


def test_same_session_cannot_self_verify(client):
    test_client, _ = client
    analyzed = _create_sample_incident(
        test_client,
        "Please transfer ₹15,000 urgently.",
    )
    ch = test_client.post(
        "/api/verification/create",
        json={"incident_id": analyzed["incident_id"], "requester_session_id": "shared-session-xyz"},
    ).json()

    resp = test_client.post(
        f"/api/verification/{ch['challenge_id']}/respond",
        json={"decision": "APPROVE", "responder_session_id": "shared-session-xyz"},
    )
    assert resp.status_code == 403
    assert resp.json()["detail"]["code"] == "INDEPENDENT_SESSION_REQUIRED"
