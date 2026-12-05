"""Idempotent database schema migration runner for SQLite and PostgreSQL."""

from datetime import datetime, timezone
import json
from sqlalchemy import Engine, inspect, text
from sqlalchemy.orm import Session

from app.database.session import Base
from app.models.db_models import Incident, IncidentEvent, RequestDNARecord, SchemaMigration, TrustedContact
from app.security.tokens import generate_event_id, generate_invite_token
from app.services.scam_dna_engine import extract_and_store_indicators


MIGRATIONS: list[tuple[str, str]] = [
    ("001_initial_schema", "Create core incidents and verification_challenges tables"),
    ("002_qr_lock_multilingual_vault", "Add QR pairing, Emergency Lock acknowledgment, multilingual fields, RequestDNA, decisions, events & trusted contacts"),
    ("003_trust_circle_and_scam_dna", "Add Trust Circle invite/auth fields, 3-action verification, and Scam DNA indicators"),
    ("004_stopline_evidence_ledger", "Add STOPLINE manipulation fingerprint, Safety Interlock, Rescue guidance & multi-media evidence ledger columns"),
]


def _ensure_column(engine: Engine, table_name: str, column_name: str, ddl_type: str) -> None:
    inspector = inspect(engine)
    existing_cols = {col["name"] for col in inspector.get_columns(table_name)}
    if column_name in existing_cols:
        return
    with engine.begin() as conn:
        conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {column_name} {ddl_type}"))


def run_migrations(engine: Engine, session_factory) -> list[str]:
    """Create tables, apply any additive column migrations, and record schema versions."""
    Base.metadata.create_all(bind=engine)

    is_sqlite = str(engine.url).startswith("sqlite")
    bool_false = "0" if is_sqlite else "FALSE"
    ts_type = "DATETIME" if is_sqlite else "TIMESTAMPTZ"

    incident_additions = [
        ("original_transcript", "TEXT NOT NULL DEFAULT ''"),
        ("detected_language", "VARCHAR(16) NOT NULL DEFAULT 'en'"),
        ("detected_language_name", "VARCHAR(40) NOT NULL DEFAULT 'English'"),
        (
            "evidence_retention_note",
            "VARCHAR(300) NOT NULL DEFAULT 'Temporary media purged immediately after processing; structured forensic telemetry stored.'",
        ),
        ("lock_acknowledged", f"BOOLEAN NOT NULL DEFAULT {bool_false}"),
        ("lock_acknowledged_at", ts_type),
        ("lock_acknowledged_note", "TEXT"),
        ("stopline_json", "TEXT NOT NULL DEFAULT ''"),
        ("evidence_items_json", "TEXT NOT NULL DEFAULT '[]'"),
    ]
    for col, ddl in incident_additions:
        _ensure_column(engine, "incidents", col, ddl)

    challenge_additions = [
        ("pairing_code", "VARCHAR(64)"),
        ("is_paired", f"BOOLEAN NOT NULL DEFAULT {bool_false}"),
        ("paired_session_id", "VARCHAR(100)"),
        ("paired_device_label", "VARCHAR(150)"),
        ("paired_at", ts_type),
        ("trusted_contact_id", "VARCHAR(36)"),
        ("requesting_user_label", "VARCHAR(120) NOT NULL DEFAULT 'AEGIS User'"),
    ]
    for col, ddl in challenge_additions:
        _ensure_column(engine, "verification_challenges", col, ddl)

    contact_additions = [
        ("email_or_handle", "VARCHAR(150)"),
        ("invite_token", "VARCHAR(64)"),
        ("auth_token_hash", "VARCHAR(128)"),
        ("invite_status", "VARCHAR(24) NOT NULL DEFAULT 'REGISTERED'"),
        ("registered_at", ts_type),
        ("revoked_at", ts_type),
    ]
    for col, ddl in contact_additions:
        _ensure_column(engine, "trusted_contacts", col, ddl)

    applied_now: list[str] = []
    db: Session = session_factory()
    try:
        for version, description in MIGRATIONS:
            existing = db.get(SchemaMigration, version)
            if not existing:
                db.add(
                    SchemaMigration(
                        version=version,
                        description=description,
                        applied_at=datetime.now(timezone.utc),
                    )
                )
                applied_now.append(version)

        for inc in db.query(Incident).all():
            if not db.get(RequestDNARecord, inc.dna_id):
                try:
                    dna_data = json.loads(inc.request_dna_json)
                except Exception:
                    dna_data = {}
                db.add(
                    RequestDNARecord(
                        dna_id=inc.dna_id,
                        incident_id=inc.id,
                        claimed_sender=inc.claimed_identity,
                        requested_action=inc.requested_action,
                        amount_or_sensitive_info=dna_data.get("amount_or_sensitive_info", inc.financial_amount or "None"),
                        urgency_level=dna_data.get("urgency_level", "MEDIUM"),
                        emotional_pressure_level=dna_data.get("emotional_pressure_level", "MEDIUM"),
                        secrecy_requirement=bool(dna_data.get("secrecy_requirement", False)),
                        verification_status=inc.verification_status,
                        dna_json=inc.request_dna_json,
                        created_at=inc.created_at,
                    )
                )
            if not inc.events:
                db.add(
                    IncidentEvent(
                        id=generate_event_id(),
                        incident_id=inc.id,
                        event_type="INCIDENT_CREATED",
                        actor=inc.requester_session_id or "system",
                        summary=f"Incident logged ({inc.risk_category} {inc.risk_score}/100)",
                        metadata_json=json.dumps({"dna_id": inc.dna_id}),
                        created_at=inc.created_at,
                    )
                )
            if not inc.indicators:
                extract_and_store_indicators(db, inc)

        if db.query(TrustedContact).count() == 0:
            now = datetime.now(timezone.utc)
            defaults = [
                ("Father", "Family Primary", "AEGIS Trust Circle", "REGISTERED", True),
                ("Mother", "Family Guardian", "AEGIS Trust Circle", "REGISTERED", True),
                ("Ananya (Sister)", "Family Contact", "AEGIS Trust Circle", "REGISTERED", True),
                ("Vikram Mehta", "Executive Approver", "AEGIS Trust Circle", "INVITED", False),
            ]
            for name, role, channel, inv_status, linked in defaults:
                db.add(
                    TrustedContact(
                        id=generate_event_id(),
                        name=name,
                        relationship_role=role,
                        channel_label=channel,
                        invite_token=generate_invite_token(),
                        invite_status=inv_status,
                        is_verified_prototype=linked,
                        registered_at=now if inv_status == "REGISTERED" else None,
                    )
                )

        db.commit()
    finally:
        db.close()

    return applied_now
