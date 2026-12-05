"""PART 2: AEGIS Scam DNA — Indicator Extraction, Redaction, Deterministic Weighted Correlation & Campaigns."""

from datetime import datetime, timezone
import json
import re
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.models.db_models import Incident, ScamIndicator
from app.schemas.incident import (
    RelatedIncidentMatch,
    ScamDnaCampaignSchema,
    ScamDnaGraphEdge,
    ScamDnaGraphNode,
    ScamDnaLandscapeResponse,
    ScamIndicatorSchema,
    ScamIntelligenceReport,
)
from app.security.tokens import generate_event_id

URL_RE = re.compile(r"(?:https?://)?\b([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|in|org|net|co\.in|example|xyz|info|bank|io)(?:/[^\s]*)?)", re.IGNORECASE)
PHONE_RE = re.compile(r"(?:\+?\d{1,3}[\s.-]?)?\(?\d{3,5}\)?[\s.-]?\d{3,5}(?:[\s.-]?\d{3,5})?\b")
UPI_RE = re.compile(r"\b([a-z0-9._-]{2,64}@(?:okaxis|okicici|oksbi|okhdfcbank|ybl|paytm|upi|ibl|axl))\b", re.IGNORECASE)

SCAM_PHRASES = [
    "don't tell anyone",
    "do not tell anyone",
    "urgently need",
    "transfer immediately",
    "share otp",
    "read back the 6-digit otp",
    "board meeting",
    "keep this confidential",
    "किसी को मत बताना",
    "तुरंत",
    "ಯಾರಿಗೂ ಹೇಳಬೇಡಿ",
    "ತಕ್ಷಣ",
]


def _utc(dt: datetime | None) -> datetime:
    if dt is None:
        return datetime.now(timezone.utc)
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def _redact_phone(raw_digits: str) -> str:
    if len(raw_digits) >= 8:
        return f"{raw_digits[:2]}XXXX{raw_digits[-4:]}"
    return "REDACTED-NUM"


def _redact_upi(handle: str) -> str:
    local, domain = handle.split("@", 1)
    prefix = local[:3] if len(local) >= 3 else local
    return f"{prefix}***@{domain.lower()}"


def _classify_fraud_category(incident: Incident, analysis: dict) -> str:
    text = f"{incident.title} {incident.requested_action} {incident.transcript_text}".lower()
    if "otp" in text or "password" in text or "pin" in text:
        return "Credential / OTP Harvesting"
    if any(k in text for k in ("ceo", "executive", "director", "vendor", "wire")):
        return "Executive Impersonation Wire Fraud"
    if any(k in text for k in ("upi", "okaxis", "ybl", "paytm")) or UPI_RE.search(text):
        return "UPI Payment Fraud"
    if any(k in text for k in ("father", "mother", "appa", "papa", "trouble", "hospital", "emergency")):
        return "Family Voice-Clone Emergency Scam"
    return f"{incident.risk_category} Social Engineering"


def extract_and_store_indicators(db: Session, incident: Incident) -> list[ScamIndicator]:
    """Extract, normalize, redact, and persist structured Scam DNA indicators for an incident."""
    db.query(ScamIndicator).filter(ScamIndicator.incident_id == incident.id).delete()

    try:
        analysis = json.loads(incident.analysis_json)
    except Exception:
        analysis = {}

    combined = " ".join(
        part
        for part in [
            incident.transcript_text,
            incident.original_transcript,
            incident.requested_action,
            incident.claimed_identity,
        ]
        if part
    )
    lower = combined.lower()

    extracted: list[tuple[str, str, str, bool]] = []  # (type, normalized_value, display_label, is_redacted)

    # 1. Domains / URLs
    for m in URL_RE.finditer(combined):
        host = m.group(1).split("/")[0].lower().strip(".")
        if len(host) >= 4:
            extracted.append(("domain", host, host, False))

    # 2. Payment Identifiers (UPI / Payment handles)
    for m in UPI_RE.finditer(combined):
        upi = m.group(1).lower()
        extracted.append(("payment", upi, _redact_upi(upi), True))

    # 3. Phone Numbers (normalized last 10 digits, masked for display)
    for m in PHONE_RE.finditer(combined):
        digits = re.sub(r"\D", "", m.group(0))
        if len(digits) >= 10:
            norm = digits[-10:]
            extracted.append(("phone", norm, _redact_phone(norm), True))

    # 4. Repeated Scam Phrases
    for phrase in SCAM_PHRASES:
        if phrase in lower or phrase in combined:
            extracted.append(("phrase", phrase, phrase, False))

    # 5. Impersonated Organization / Relationship
    if incident.claimed_identity.strip():
        org_norm = incident.claimed_identity.strip().lower()
        extracted.append(("organization", org_norm, incident.claimed_identity.strip(), False))

    # 6. Fraud Category
    fraud_cat = _classify_fraud_category(incident, analysis)
    extracted.append(("fraud_category", fraud_cat.lower(), fraud_cat, False))

    # 7. Psychological Manipulation Techniques (deterministic cues + STOPLINE fingerprint if stored)
    if analysis.get("urgency_level") in {"HIGH", "CRITICAL"}:
        extracted.append(("manipulation", "urgency_pressure", "Urgency Pressure", False))
    if analysis.get("secrecy_required"):
        extracted.append(("manipulation", "secrecy_isolation", "Secrecy / Isolation Directive", False))
    if analysis.get("emotional_pressure_level") in {"HIGH", "CRITICAL"}:
        extracted.append(("manipulation", "emotional_distress", "Emotional Distress Leverage", False))

    if getattr(incident, "stopline_json", ""):
        try:
            st = json.loads(incident.stopline_json)
            fp = st.get("manipulation_fingerprint") or {}
            for vec in fp.get("detected_vectors", []):
                t_key = vec.get("technique")
                t_label = vec.get("label")
                if t_key and t_label:
                    extracted.append(("manipulation", t_key, t_label, False))
        except Exception:
            pass

    # Deduplicate by (type, value)
    seen: set[tuple[str, str]] = set()
    rows: list[ScamIndicator] = []
    for ind_type, val, disp, redacted in extracted:
        key = (ind_type, val[:240])
        if key in seen:
            continue
        seen.add(key)
        row = ScamIndicator(
            id=generate_event_id(),
            incident_id=incident.id,
            indicator_type=ind_type,
            indicator_value=val[:240],
            display_label=disp[:240],
            is_redacted=redacted,
            created_at=incident.created_at,
        )
        db.add(row)
        rows.append(row)

    db.flush()
    return rows


def _pair_correlation(
    inds_a: list[ScamIndicator], inds_b: list[ScamIndicator]
) -> tuple[int, str, list[str], list[dict[str, str]]]:
    """
    Deterministic weighted correlation engine.
    Language/tactic similarities alone are capped so they cannot falsely imply a confirmed match.
    """
    map_a = {(i.indicator_type, i.indicator_value): i for i in inds_a}
    map_b = {(i.indicator_type, i.indicator_value): i for i in inds_b}
    shared_keys = set(map_a.keys()) & set(map_b.keys())

    score = 0
    has_hard_indicator = False
    reasons: list[str] = []
    shared_items: list[dict[str, str]] = []
    soft_score = 0

    for ind_type, val in sorted(shared_keys):
        ind_obj = map_a[(ind_type, val)]
        if ind_type == "domain":
            score += 45
            has_hard_indicator = True
            reasons.append(f"Exact shared domain: {ind_obj.display_label}")
            shared_items.append({"type": "domain", "label": ind_obj.display_label})
        elif ind_type == "payment":
            score += 45
            has_hard_indicator = True
            reasons.append(f"Exact shared payment identifier: {ind_obj.display_label}")
            shared_items.append({"type": "payment", "label": ind_obj.display_label})
        elif ind_type == "phone":
            score += 40
            has_hard_indicator = True
            reasons.append(f"Exact shared phone indicator: {ind_obj.display_label}")
            shared_items.append({"type": "phone", "label": ind_obj.display_label})
        elif ind_type == "organization":
            soft_score += 14
            reasons.append(f"Matching impersonated identity/org: {ind_obj.display_label}")
            shared_items.append({"type": "organization", "label": ind_obj.display_label})
        elif ind_type == "fraud_category":
            soft_score += 14
            reasons.append(f"Shared fraud category: {ind_obj.display_label}")
            shared_items.append({"type": "fraud_category", "label": ind_obj.display_label})
        elif ind_type in {"phrase", "manipulation"}:
            soft_score += 8
            reasons.append(f"Similar tactic/phrase: {ind_obj.display_label}")
            shared_items.append({"type": ind_type, "label": ind_obj.display_label})

    # Language/manipulation alone capped at 32 so it never falsely triggers Strong/Confirmed match
    total = min(100, score + min(32, soft_score))

    if has_hard_indicator and total >= 55:
        tier = "Confirmed shared indicator"
    elif total >= 45:
        tier = "Strong indicator match"
    elif total >= 24:
        tier = "Potentially related"
    else:
        tier = "Unrelated"

    return total, tier, reasons, shared_items


def correlate_incident(db: Session, incident_id: str) -> ScamIntelligenceReport:
    target = db.get(Incident, incident_id)
    if not target:
        return ScamIntelligenceReport(incident_id=incident_id, related_incidents=[], recurring_patterns=[])

    if not target.indicators:
        extract_and_store_indicators(db, target)
        db.commit()
        db.refresh(target)

    others = (
        db.query(Incident)
        .filter(Incident.id != target.id)
        .order_by(desc(Incident.created_at))
        .limit(60)
        .all()
    )

    matches: list[RelatedIncidentMatch] = []
    pattern_counter: dict[str, int] = {}

    for other in others:
        if not other.indicators:
            extract_and_store_indicators(db, other)
        score, tier, reasons, shared_items = _pair_correlation(target.indicators, other.indicators)
        if tier == "Unrelated":
            continue

        for r in reasons:
            pattern_counter[r] = pattern_counter.get(r, 0) + 1

        matches.append(
            RelatedIncidentMatch(
                incident_id=other.id,
                title=other.title,
                claimed_identity=other.claimed_identity,
                requested_action=other.requested_action,
                financial_amount=other.financial_amount,
                risk_category=other.risk_category,
                verification_status=other.verification_status,
                similarity_score=score,
                confidence_label=tier,
                matching_characteristics=reasons[:5],
                shared_indicator_types=list(dict.fromkeys(item["type"] for item in shared_items)),
            )
        )

    matches.sort(key=lambda m: m.similarity_score, reverse=True)
    recurring = [
        f"{pattern} ({count} correlated incident{'s' if count > 1 else ''})"
        for pattern, count in sorted(pattern_counter.items(), key=lambda x: x[1], reverse=True)
    ]

    return ScamIntelligenceReport(
        incident_id=incident_id,
        related_incidents=matches[:8],
        recurring_patterns=recurring[:6],
    )


def build_scam_dna_landscape(
    db: Session,
    search: str | None = None,
    indicator_type: str | None = None,
    confidence_filter: str | None = None,
) -> ScamDnaLandscapeResponse:
    """Build interactive Scam DNA graph (incidents, domains, phones, payments, campaigns)."""
    incidents = db.query(Incident).order_by(desc(Incident.created_at)).limit(60).all()
    dirty = False
    for inc in incidents:
        if not inc.indicators:
            extract_and_store_indicators(db, inc)
            dirty = True
    if dirty:
        db.commit()
        for inc in incidents:
            db.refresh(inc)

    if search and search.strip():
        q = search.strip().lower()
        incidents = [
            inc
            for inc in incidents
            if q in inc.id.lower()
            or q in inc.title.lower()
            or q in inc.claimed_identity.lower()
            or any(q in ind.display_label.lower() or q in ind.indicator_value.lower() for ind in inc.indicators)
        ]

    # Build pairwise correlations to group into campaigns (connected components on score >= 35)
    adj: dict[str, set[str]] = {inc.id: set() for inc in incidents}
    pair_details: dict[tuple[str, str], tuple[int, str, list[str], list[dict[str, str]]]] = {}

    for i in range(len(incidents)):
        for j in range(i + 1, len(incidents)):
            a, b = incidents[i], incidents[j]
            score, tier, reasons, shared_items = _pair_correlation(a.indicators, b.indicators)
            if confidence_filter and tier.lower() != confidence_filter.lower():
                continue
            if score >= 30:
                adj[a.id].add(b.id)
                adj[b.id].add(a.id)
                pair_details[(a.id, b.id)] = (score, tier, reasons, shared_items)

    # Connected components -> Campaigns
    visited: set[str] = set()
    inc_map = {inc.id: inc for inc in incidents}
    campaigns: list[ScamDnaCampaignSchema] = []
    inc_to_campaign: dict[str, str] = {}
    camp_idx = 1

    for inc in incidents:
        if inc.id in visited or not adj[inc.id]:
            continue
        stack = [inc.id]
        comp: list[str] = []
        while stack:
            cur = stack.pop()
            if cur in visited:
                continue
            visited.add(cur)
            comp.append(cur)
            stack.extend(adj[cur] - visited)

        if len(comp) < 2:
            continue

        camp_id = f"CAMP-{camp_idx:03d}"
        camp_idx += 1
        comp_incidents = [inc_map[cid] for cid in comp]
        for cid in comp:
            inc_to_campaign[cid] = camp_id

        # Aggregate shared indicators and scores
        scores: list[int] = []
        tiers: list[str] = []
        shared_map: dict[tuple[str, str], dict[str, str]] = {}
        reasons_all: list[str] = []
        for (a_id, b_id), (sc, tr, rsn, sh) in pair_details.items():
            if a_id in comp and b_id in comp:
                scores.append(sc)
                tiers.append(tr)
                reasons_all.extend(rsn)
                for item in sh:
                    shared_map[(item["type"], item["label"])] = item

        best_score = max(scores) if scores else 30
        best_tier = (
            "Confirmed shared indicator"
            if "Confirmed shared indicator" in tiers
            else "Strong indicator match"
            if "Strong indicator match" in tiers
            else "Potentially related"
        )
        cats = [
            ind.display_label
            for ci in comp_incidents
            for ind in ci.indicators
            if ind.indicator_type == "fraud_category"
        ]
        main_cat = cats[0] if cats else "Social Engineering"
        first_dt = min(_utc(ci.created_at) for ci in comp_incidents)
        last_dt = max(_utc(ci.created_at) for ci in comp_incidents)
        hard_labels = [v["label"] for (t, _), v in shared_map.items() if t in {"domain", "payment", "phone"}]
        camp_name = (
            f"{main_cat} Cluster ({hard_labels[0]})" if hard_labels else f"{main_cat} Pattern Cluster"
        )

        campaigns.append(
            ScamDnaCampaignSchema(
                campaign_id=camp_id,
                campaign_name=camp_name[:120],
                fraud_category=main_cat,
                confidence_label=best_tier,
                correlation_score=best_score,
                related_incident_ids=comp,
                shared_indicators=list(shared_map.values())[:8],
                first_observed=first_dt,
                latest_observed=last_dt,
                evidence_summary="; ".join(list(dict.fromkeys(reasons_all))[:4]),
                is_simulated=any(ci.is_sample_data for ci in comp_incidents),
            )
        )

    # Build Graph Nodes & Edges (Incidents + Shareable Infrastructure Indicators)
    nodes: list[ScamDnaGraphNode] = []
    edges: list[ScamDnaGraphEdge] = []
    seen_ind_nodes: set[str] = set()
    allowed_ind_types = {"domain", "phone", "payment", "organization"}
    if indicator_type and indicator_type in allowed_ind_types:
        allowed_ind_types = {indicator_type}

    for inc in incidents:
        nodes.append(
            ScamDnaGraphNode(
                id=inc.id,
                kind="incident",
                label=inc.claimed_identity,
                sublabel=inc.requested_action[:48],
                risk_category=inc.risk_category,
                verification_status=inc.verification_status,
                campaign_id=inc_to_campaign.get(inc.id),
                is_simulated=inc.is_sample_data,
                details={
                    "incident_id": inc.id,
                    "title": inc.title,
                    "financial_amount": inc.financial_amount,
                    "risk_score": inc.risk_score,
                    "dna_id": inc.dna_id,
                    "created_at": _utc(inc.created_at).isoformat(),
                },
            )
        )

        for ind in inc.indicators:
            if ind.indicator_type not in allowed_ind_types:
                continue
            ind_node_id = f"IND-{ind.indicator_type}:{ind.indicator_value}"
            if ind_node_id not in seen_ind_nodes:
                seen_ind_nodes.add(ind_node_id)
                nodes.append(
                    ScamDnaGraphNode(
                        id=ind_node_id,
                        kind=ind.indicator_type,  # type: ignore[arg-type]
                        label=ind.display_label,
                        sublabel=ind.indicator_type.upper(),
                        is_simulated=inc.is_sample_data,
                        details={
                            "indicator_type": ind.indicator_type,
                            "display_label": ind.display_label,
                            "is_redacted": ind.is_redacted,
                        },
                    )
                )
            edges.append(
                ScamDnaGraphEdge(
                    source=inc.id,
                    target=ind_node_id,
                    label=ind.indicator_type,
                    weight=3 if ind.indicator_type in {"domain", "payment", "phone"} else 1,
                    match_tier=(
                        "CONFIRMED_SHARED_INDICATOR"
                        if ind.indicator_type in {"domain", "payment", "phone"}
                        else "POTENTIALLY_RELATED"
                    ),
                )
            )

    return ScamDnaLandscapeResponse(
        nodes=nodes,
        edges=edges,
        campaigns=campaigns,
        total_indicators=len(seen_ind_nodes),
        total_incidents=len(incidents),
    )


def get_incident_indicator_schemas(incident: Incident) -> list[ScamIndicatorSchema]:
    return [
        ScamIndicatorSchema(
            id=ind.id,
            incident_id=ind.incident_id,
            indicator_type=ind.indicator_type,
            display_label=ind.display_label,
            is_redacted=ind.is_redacted,
        )
        for ind in incident.indicators
    ]
