"""Automated tests for AEGIS Trust Circle (invite, auth, revoke, 3-action) & Scam DNA correlation/campaigns."""

from app.schemas.analysis import VerificationStatus


def test_trust_circle_invite_register_auth_revoke_and_suspicious_report(client):
    test_client, _ = client

    # 1. Create an incident
    analyzed = test_client.post(
        "/api/analyze",
        data={
            "transcript": "I urgently need ₹40,000. Send to urgent.desk@okaxis and don't tell anyone.",
            "claimed_identity": "Father",
            "requested_action": "Transfer ₹40,000",
            "requester_session_id": "victim-tc-1",
            "use_demo_fallback": "true",
            "auto_save_incident": "true",
        },
    ).json()
    inc_id = analyzed["incident_id"]

    # 2. Invite a trusted contact
    invited = test_client.post(
        "/api/trust-circle/contacts",
        json={
            "name": "Ramesh (Father)",
            "relationship_role": "Father",
            "email_or_handle": "ramesh@example.com",
            "is_verified_prototype": False,
        },
    )
    assert invited.status_code == 201
    contact = invited.json()
    assert contact["invite_status"] == "INVITED"
    assert contact["invite_token"].startswith("inv_")

    # 3. Invited contact registers and receives authenticated token
    reg = test_client.post(
        "/api/trust-circle/contacts/register",
        json={"invite_token": contact["invite_token"], "device_label": "Father's iPhone"},
    )
    assert reg.status_code == 200
    reg_data = reg.json()
    auth_token = reg_data["auth_token"]
    assert auth_token.startswith("tc_")
    assert reg_data["contact"]["invite_status"] == "REGISTERED"

    # Reusing the same invite link must be rejected (409)
    reuse_inv = test_client.post(
        "/api/trust-circle/contacts/register",
        json={"invite_token": contact["invite_token"], "device_label": "Stranger"},
    )
    assert reuse_inv.status_code == 409

    # 4. Create request-bound challenge assigned to that trusted contact
    ch = test_client.post(
        "/api/verification/create",
        json={
            "incident_id": inc_id,
            "requester_session_id": "victim-tc-1",
            "trusted_contact_id": contact["id"],
            "requesting_user_label": "Aarav",
        },
    ).json()
    assert ch["trusted_contact_id"] == contact["id"]

    # Unauthenticated response must be rejected (403)
    unauth = test_client.post(
        f"/api/verification/{ch['challenge_id']}/respond",
        json={"decision": "APPROVE", "responder_session_id": "attacker-sess"},
    )
    assert unauth.status_code == 403

    # 5. Authenticated trusted contact reports request as SUSPICIOUS
    suspicious = test_client.post(
        f"/api/verification/{ch['challenge_id']}/respond",
        headers={"X-Trust-Contact-Token": auth_token},
        json={
            "decision": "REPORT_SUSPICIOUS",
            "responder_session_id": "father-device-sess",
            "responder_label": "Ramesh (Father)",
            "responder_note": "Scam attempt using my voice!",
        },
    )
    assert suspicious.status_code == 200
    assert suspicious.json()["status"] == "SUSPICIOUS"
    assert suspicious.json()["decision"] == "REPORT_SUSPICIOUS"

    inc_after = test_client.get(f"/api/incidents/{inc_id}").json()
    assert inc_after["verification_status"] == "REPORTED_SUSPICIOUS"
    assert inc_after["emergency_lock"]["lock_active"] is True

    # 6. Revoking a trusted contact blocks future challenge assignment
    revoked = test_client.post(f"/api/trust-circle/contacts/{contact['id']}/revoke")
    assert revoked.status_code == 200
    assert revoked.json()["invite_status"] == "REVOKED"

    blocked_ch = test_client.post(
        "/api/verification/create",
        json={"incident_id": inc_id, "trusted_contact_id": contact["id"]},
    )
    assert blocked_ch.status_code == 403


def test_scam_dna_indicator_extraction_redaction_and_campaign_correlation(client):
    test_client, _ = client

    # Two incidents sharing exact phishing domain + phone number + payment handle
    r1 = test_client.post(
        "/api/analyze",
        data={
            "transcript": "Urgent alert: Visit verify-hdfc-alert.example or call +91-98765-01420 and pay urgent.desk@okaxis. Share OTP.",
            "claimed_identity": "HDFC Fraud Desk",
            "use_demo_fallback": "true",
            "auto_save_incident": "true",
        },
    ).json()

    r2 = test_client.post(
        "/api/analyze",
        data={
            "transcript": "KYC frozen! Open verify-hdfc-alert.example or call +91-98765-01420 right now to avoid suspension.",
            "claimed_identity": "HDFC Fraud Desk",
            "use_demo_fallback": "true",
            "auto_save_incident": "true",
        },
    ).json()

    # Check redaction of sensitive phone & UPI in stored indicators
    inc1_detail = test_client.get(f"/api/incidents/{r1['incident_id']}").json()
    labels = [ind["display_label"] for ind in inc1_detail["indicators"]]
    assert any("urg***@okaxis" in lbl for lbl in labels)
    assert any("98XXXX1420" in lbl for lbl in labels)
    assert not any("9876501420" in lbl for lbl in labels)

    # Check deterministic correlation & campaigns
    rel = test_client.get(f"/api/incidents/{r2['incident_id']}/related").json()
    assert len(rel["related_incidents"]) >= 1
    top_match = rel["related_incidents"][0]
    assert top_match["incident_id"] == r1["incident_id"]
    assert top_match["confidence_label"] == "Confirmed shared indicator"
    assert top_match["similarity_score"] >= 70

    graph = test_client.get("/api/scam-dna/graph").json()
    assert graph["total_incidents"] >= 2
    assert len(graph["campaigns"]) >= 1
    assert any(c["confidence_label"] == "Confirmed shared indicator" for c in graph["campaigns"])
    assert any(n["kind"] == "domain" for n in graph["nodes"])
    assert any(n["kind"] == "phone" for n in graph["nodes"])
