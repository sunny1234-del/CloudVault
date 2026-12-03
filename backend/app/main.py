"""CloudVault API entry point.

Run locally from the ``backend`` folder with:
    uvicorn app.main:app --reload
"""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.core.config import settings
from app.core.database import SessionLocal
from app.core.dependencies import DbSession
from app.core.exceptions import register_exception_handlers
from app.middleware.request_logging import RequestLoggingMiddleware
from app.middleware.security_headers import SecurityHeadersMiddleware
from app.routers import admin, auth, files, folders, sharing, users
from app.services import trash_service

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("cloudvault")


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    # On start-up, remove items that have been in Trash longer than the retention period.
    try:
        with SessionLocal() as db:
            trash_service.purge_expired(db)
    except Exception as error:
        logger.warning("Trash clean-up skipped (is the database migrated?): %s", error)
    yield


app = FastAPI(
    title=f"{settings.APP_NAME} API",
    version="1.0.0",
    description="Secure cloud storage: files, folders, sharing and administration.",
    lifespan=lifespan,
    # Interactive API docs are available in development only.
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None,
    openapi_url=None if settings.is_production else "/openapi.json",
)

# Middleware added last runs first. Order from outside in: logging, security headers, CORS.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
    expose_headers=["Content-Disposition"],
)
app.add_middleware(SecurityHeadersMiddleware, enable_hsts=settings.is_production)
app.add_middleware(RequestLoggingMiddleware)

register_exception_handlers(app)

api = APIRouter(prefix=settings.API_PREFIX)
api.include_router(auth.router)
api.include_router(users.router)
api.include_router(files.router)
api.include_router(folders.router)
api.include_router(sharing.router)
api.include_router(admin.router)


@api.get("/health", tags=["System"])
def health(db: DbSession) -> dict[str, str]:
    """Confirms the API is running and can reach the database."""
    db.execute(text("SELECT 1"))
    return {"status": "ok", "environment": settings.APP_ENV}


app.include_router(api)
