"""
SkillPilot AI — Modular Python FastAPI Backend Service

Exposes:
- GET  /api/roadmap/health  — Safe provider & cache status (no secrets)
- POST /api/roadmap/adapt   — Multi-provider AI roadmap adaptation with caching & retries
- GET  /api/agent/health    — Compatibility health endpoint

All API keys remain strictly server-side via environment variables.
"""

from __future__ import annotations

import os
from typing import Optional

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from services.ai_provider import ProviderError, get_provider_health
from services.roadmap_service import RoadmapAdaptRequest, adapt_student_roadmap

app = FastAPI(
    title="SkillPilot AI Roadmap Adaptation Backend",
    version="2.0.0",
    description="Modular FastAPI backend for multi-provider AI roadmap adaptation with SHA-256 caching and honest error handling.",
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv("FASTAPI_CORS_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-Internal-Secret"],
)


def _verify_internal_secret(x_internal_secret: Optional[str]) -> None:
    expected = os.getenv("FASTAPI_INTERNAL_SECRET", "").strip()
    if expected and x_internal_secret != expected:
        raise HTTPException(status_code=401, detail="Unauthorized internal backend request.")


@app.get("/api/roadmap/health")
async def roadmap_health():
    return {
        "ok": True,
        "service": "skillpilot-fastapi-roadmap",
        **get_provider_health(),
    }


@app.get("/api/agent/health")
async def agent_health():
    return {
        "ok": True,
        "service": "skillpilot-fastapi-roadmap",
        **get_provider_health(),
    }


@app.post("/api/roadmap/adapt")
async def adapt_roadmap(
    payload: RoadmapAdaptRequest,
    x_internal_secret: Optional[str] = Header(default=None),
):
    _verify_internal_secret(x_internal_secret)
    try:
        roadmap, provider_used, cached = await adapt_student_roadmap(payload)
        return {
            "roadmap": roadmap,
            "providerUsed": provider_used,
            "cached": cached,
            "backendEngine": "fastapi",
        }
    except ProviderError as err:
        raise HTTPException(
            status_code=err.status_code,
            detail=err.message,
        ) from err
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Unexpected error adapting roadmap: {str(exc)[:160]}",
        ) from exc
