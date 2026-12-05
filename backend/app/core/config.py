"""Application configuration for PROJECT AEGIS backend (local SQLite & production PostgreSQL/Supabase)."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent.parent
ROOT_DIR = BASE_DIR.parent


def normalize_database_url(raw_url: str) -> str:
    """Normalize Render/Supabase postgres:// URLs for SQLAlchemy + psycopg v3."""
    url = (raw_url or "").strip()
    if not url:
        return f"sqlite:///{(BASE_DIR / 'aegis.db').as_posix()}"
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://") :]
    if url.startswith("postgresql://") and "+psycopg" not in url and "+psycopg2" not in url:
        return "postgresql+psycopg://" + url[len("postgresql://") :]
    return url


class Settings(BaseSettings):
    """Typed settings loaded from environment variables or .env files."""

    app_name: str = "PROJECT AEGIS"
    app_version: str = "2.0.0"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.1-flash-lite"
    database_url: str = f"sqlite:///{(BASE_DIR / 'aegis.db').as_posix()}"
    challenge_ttl_seconds: int = 300
    max_upload_mb: int = 25
    processing_timeout_seconds: int = 15
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,https://aegis-17.netlify.app"
    allowed_origins: str = ""
    frontend_base_url: str = ""
    force_demo_mode: bool = False
    enable_rate_limit: bool = True
    rate_limit_per_minute: int = 60
    upload_dir: Path = BASE_DIR / "uploads"

    model_config = SettingsConfigDict(
        env_file=[str(ROOT_DIR / ".env"), str(BASE_DIR / ".env")],
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def normalized_database_url(self) -> str:
        return normalize_database_url(self.database_url)

    @property
    def cors_origin_list(self) -> List[str]:
        combined = ",".join(part for part in [self.cors_origins, self.allowed_origins] if part and part.strip())
        origins = [origin.strip().rstrip("/") for origin in combined.split(",") if origin.strip()]
        for required_origin in ("https://aegis-17.netlify.app", "http://localhost:5173"):
            if required_origin not in origins:
                origins.append(required_origin)
        return list(dict.fromkeys(origins))

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    return settings
