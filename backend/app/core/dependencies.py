"""Shared FastAPI dependencies: database session, current user, admin check, rate limit."""

import threading
import time
from collections import defaultdict, deque
from collections.abc import Callable, Iterator
from typing import Annotated
from uuid import UUID

import jwt
from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import SessionLocal
from app.core.exceptions import AppError
from app.core.security import decode_access_token
from app.models.user import User


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


DbSession = Annotated[Session, Depends(get_db)]

_bearer = HTTPBearer(auto_error=False)


def get_current_user(
    db: DbSession,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> User:
    """Identify the caller from the access token.

    The user row is loaded on every request, so a deactivated account or a
    changed role takes effect immediately, not when the token expires.
    """
    if credentials is None:
        raise AppError(401, "NOT_AUTHENTICATED", "You are not logged in.")
    try:
        payload = decode_access_token(credentials.credentials)
        user_id = UUID(str(payload["sub"]))
    except (jwt.PyJWTError, ValueError, KeyError):
        raise AppError(401, "INVALID_TOKEN", "Your session is invalid or has expired.") from None

    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise AppError(401, "INVALID_TOKEN", "Your session is invalid or has expired.")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_admin(user: CurrentUser) -> User:
    if user.role != "admin":
        raise AppError(403, "ADMIN_REQUIRED", "Administrator access is required.")
    return user


AdminUser = Annotated[User, Depends(require_admin)]


def client_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


# --- Simple in-memory rate limiter -------------------------------------------
# Good enough for a single server process. With several processes or servers,
# replace it with a shared store such as Redis.

_hits: dict[tuple[str, str], deque[float]] = defaultdict(deque)
_hits_lock = threading.Lock()


def rate_limit(name: str, max_requests: int, window_seconds: int) -> Callable[[Request], None]:
    def dependency(request: Request) -> None:
        if settings.is_test:
            return
        key = (name, client_ip(request) or "unknown")
        now = time.monotonic()
        with _hits_lock:
            hits = _hits[key]
            while hits and now - hits[0] > window_seconds:
                hits.popleft()
            if len(hits) >= max_requests:
                raise AppError(
                    429,
                    "RATE_LIMITED",
                    "Too many attempts. Please wait a few minutes and try again.",
                )
            hits.append(now)

    return dependency
