"""Pydantic schemas for the Incident Intelligence Dashboard."""

from pydantic import BaseModel

from app.schemas.incident import IncidentSummary


class RiskDistributionItem(BaseModel):
    category: str
    count: int


class DashboardStatsResponse(BaseModel):
    total_incidents: int
    high_risk_incidents: int
    denied_impersonation_requests: int
    pending_verifications: int
    approved_requests: int
    unverified_or_expired: int
    risk_distribution: list[RiskDistributionItem]
    recent_incidents: list[IncidentSummary]
