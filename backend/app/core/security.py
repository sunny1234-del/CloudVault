"""Password hashing, JWT access tokens and random token helpers."""

import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import Argon2Error

from app.core.config import settings

_hasher = PasswordHasher()  # Argon2id with the library's recommended parameters

# Used to spend the same time on "unknown email" as on "wrong password",
# so response time does not reveal which emails are registered.
_DUMMY_HASH = _hasher.hash("cloudvault-dummy-password")


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (Argon2Error, ValueError):
        return False


def verify_dummy_password(password: str) -> None:
    verify_password(password, _DUMMY_HASH)


def password_needs_rehash(password_hash: str) -> bool:
    try:
        return _hasher.check_needs_rehash(password_hash)
    except (Argon2Error, ValueError):
        return False


def utcnow() -> datetime:
    return datetime.now(UTC)


def create_access_token(user_id: str, role: str) -> str:
    now = utcnow()
    payload = {
        "sub": user_id,
        "role": role,
        "type": "access",
        "iat": now,
        "exp": now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> dict[str, Any]:
    """Return the token payload. Raises jwt.PyJWTError when invalid or expired."""
    payload = jwt.decode(
        token,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
        options={"require": ["exp", "sub"]},
    )
    if payload.get("type") != "access":
        raise jwt.InvalidTokenError("Wrong token type")
    return payload


def generate_token() -> str:
    """Random URL-safe token (384 bits) for refresh and password reset."""
    return secrets.token_urlsafe(48)


def hash_token(token: str) -> str:
    """Only this hash is stored, so a database leak does not leak usable tokens."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()
