"""FastAPI application entrypoint for PROJECT AEGIS."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.core.config import get_settings
from app.database.migrations import run_migrations
from app.database.seed import seed_sample_incidents_if_empty
from app.database.session import SessionLocal, engine


@asynccontextmanager
async def lifespan(_: FastAPI):
    run_migrations(engine, SessionLocal)
    db = SessionLocal()
    try:
        seed_sample_incidents_if_empty(db)
    finally:
        db.close()
    yield


settings = get_settings()

app = FastAPI(
    title="PROJECT AEGIS API",
    description="AI-Powered Fraud Shield: QR Identity Verification, Multilingual Threat Intelligence & Evidence Vault",
    version=settings.app_version,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)


@app.get("/")
def root():
    return {
        "name": settings.app_name,
        "version": settings.app_version,
        "tagline": "Your face can be copied. Your voice can be cloned. Your identity must still be verified.",
        "docs": "/docs",
    }
