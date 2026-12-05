"""Scam Pattern Intelligence facade backed by the deterministic Scam DNA correlation engine."""

from sqlalchemy.orm import Session

from app.schemas.incident import ScamIntelligenceReport
from app.services.scam_dna_engine import correlate_incident


def analyze_related_scam_patterns(db: Session, incident_id: str) -> ScamIntelligenceReport:
    return correlate_incident(db, incident_id)
