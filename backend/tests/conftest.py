"""Test setup.

Tests run against the separate TEST database (TEST_DATABASE_URL), never the
development one. Files are written to a temporary folder that is deleted
afterwards.

Run from the ``backend`` folder:  pytest
"""

import os
import re
import shutil
import tempfile
from collections.abc import Iterator

import pytest
from dotenv import dotenv_values

# --- Point the app at the test database BEFORE any app module is imported ----
_env = {**dotenv_values(".env"), **os.environ}
_test_db_url = _env.get("TEST_DATABASE_URL")
if not _test_db_url:
    pytest.exit("TEST_DATABASE_URL is not set. Add it to backend/.env (see .env.example).", 2)

_storage_dir = tempfile.mkdtemp(prefix="cloudvault-tests-")
os.environ["APP_ENV"] = "test"
os.environ["DATABASE_URL"] = _test_db_url
os.environ["STORAGE_BACKEND"] = "local"
os.environ["LOCAL_STORAGE_PATH"] = _storage_dir
os.environ["COOKIE_SECURE"] = "false"
os.environ["MAX_UPLOAD_SIZE_MB"] = "5"
os.environ["DEFAULT_USER_QUOTA_MB"] = "10"
os.environ.setdefault("JWT_SECRET_KEY", "test-secret-key-that-is-long-enough-for-hs256")

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

import app.models  # noqa: E402, F401
from app.core.database import Base, SessionLocal, engine  # noqa: E402
from app.main import app as fastapi_app  # noqa: E402
from app.models.user import User  # noqa: E402
from app.services import auth_service  # noqa: E402

# Capture verification emails during tests instead of sending real emails.
_EMAIL_OUTBOX: dict[str, str] = {}


def _capture_test_email(*, recipient: str, subject: str, body: str) -> None:
    _EMAIL_OUTBOX[recipient.lower()] = body


auth_service.send_email = _capture_test_email

API = "/api/v1"


@pytest.fixture(scope="session", autouse=True)
def _database() -> Iterator[None]:
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)
    shutil.rmtree(_storage_dir, ignore_errors=True)


@pytest.fixture(autouse=True)
def _clean_tables() -> Iterator[None]:
    yield
    table_names = ", ".join(f'"{table.name}"' for table in Base.metadata.sorted_tables)
    with engine.begin() as connection:
        connection.execute(text(f"TRUNCATE {table_names} RESTART IDENTITY CASCADE"))


def make_client() -> TestClient:
    """A separate client per user, so each keeps its own cookies."""
    return TestClient(fastapi_app, base_url="http://testserver")


@pytest.fixture
def client() -> TestClient:
    return make_client()


def register(client: TestClient, email: str, name: str = "Test User") -> dict:
    """Register and verify a user, then return authenticated headers."""

    normalized_email = email.strip().lower()

    response = client.post(
        f"{API}/auth/register",
        json={
            "full_name": name,
            "email": normalized_email,
            "password": "Password123",
        },
    )
    assert response.status_code == 201, response.text

    # Retrieve the OTP from the captured test email.
    email_body = _EMAIL_OUTBOX.pop(normalized_email, None)
    assert email_body is not None, "Verification email was not generated."

    match = re.search(r"verification code is: (\d{6})", email_body)
    assert match is not None, "Six-digit OTP was not found in the email."

    otp = match.group(1)

    # Verify the account and obtain its access token.
    verification_response = client.post(
        f"{API}/auth/verify-email",
        json={"email": normalized_email, "otp": otp},
    )
    assert verification_response.status_code == 200, verification_response.text

    return {
        "Authorization": (
            f"Bearer {verification_response.json()['access_token']}"
        )
    }


@pytest.fixture
def alice(client: TestClient) -> dict:
    return register(client, "alice@example.com", "Alice Owner")


@pytest.fixture
def bob() -> dict:
    return register(make_client(), "bob@example.com", "Bob Other")


@pytest.fixture
def admin() -> dict:
    headers = register(make_client(), "admin@example.com", "Admin User")
    with SessionLocal() as db:
        user = db.query(User).filter(User.email == "admin@example.com").one()
        user.role = "admin"
        db.commit()
    return headers


def upload(client: TestClient, headers: dict, name: str = "notes.txt", content: bytes = b"hello",
           folder_id: str | None = None):  # fmt: skip
    data = {"folder_id": folder_id} if folder_id else {}
    return client.post(
        f"{API}/files/upload",
        headers=headers,
        files=[("files", (name, content, "application/octet-stream"))],
        data=data,
    )