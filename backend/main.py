"""Portal de Convocatorias Publicas de Colombia — API Backend.

FastAPI + SQLAlchemy + SQLite + JWT + SECOP II (datos.gov.co)
"""

import os
from datetime import datetime, timezone

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from database import Base, engine
from routers import auth, bookmarks, convocatorias, saved_searches
from schemas import ErrorResponse, HealthResponse

# ── Crear tablas ─────────────────────────────────────────────────────────────

Base.metadata.create_all(bind=engine)

# ── App ──────────────────────────────────────────────────────────────────────

app = FastAPI(
    title="Portal de Convocatorias Publicas",
    description="API para buscar, filtrar y guardar convocatorias publicas colombianas desde SECOP II",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# ── CORS ─────────────────────────────────────────────────────────────────────

CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://localhost:5173,http://localhost:8000")
origins = [o.strip() for o in CORS_ORIGINS.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Security headers ─────────────────────────────────────────────────────────

@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    return response


# ── Routers ──────────────────────────────────────────────────────────────────

app.include_router(auth.router)
app.include_router(convocatorias.router)
app.include_router(bookmarks.router)
app.include_router(saved_searches.router)


# ── Health ───────────────────────────────────────────────────────────────────

@app.get("/health", response_model=HealthResponse, tags=["health"])
def health():
    return HealthResponse(
        status="ok",
        timestamp=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        services={
            "database": "connected",
            "secop_api": "configured",
        },
        version="1.0.0",
    )


# ── Global exception handler ─────────────────────────────────────────────────

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content=ErrorResponse(
            error="internal_error",
            detail=str(exc),
            timestamp=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        ).model_dump(),
    )
