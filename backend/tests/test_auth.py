import re
from datetime import datetime, timedelta, timezone

from app.core.database import SessionLocal
from app.core.config import settings
from app.models.email_verification import EmailVerification
from app.models.user import User
from tests.conftest import API, make_client, register, _EMAIL_OUTBOX


def test_health(client):
    response = client.get(f"{API}/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_register_login_and_me(client):
    headers = register(client, "alice@example.com", "Alice")
    me = client.get(f"{API}/users/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "alice@example.com"
    assert me.json()["role"] == "user"

    login = make_client().post(
        f"{API}/auth/login",
        json={"email": "ALICE@example.com", "password": "Password123"},
    )
    assert login.status_code == 200
    assert "access_token" in login.json()


def test_register_rejects_duplicate_email_and_weak_password(client):
    register(client, "alice@example.com")

    duplicate = client.post(
        f"{API}/auth/register",
        json={
            "full_name": "Alice",
            "email": "alice@example.com",
            "password": "Password123",
        },
    )
    assert duplicate.status_code == 409
    assert duplicate.json()["code"] == "EMAIL_TAKEN"

    weak = client.post(
        f"{API}/auth/register",
        json={
            "full_name": "Weak",
            "email": "weak@example.com",
            "password": "short",
        },
    )
    assert weak.status_code == 422
    assert weak.json()["code"] == "VALIDATION_ERROR"


def test_login_with_wrong_password_gives_generic_error(client):
    register(client, "alice@example.com")

    wrong = client.post(
        f"{API}/auth/login",
        json={"email": "alice@example.com", "password": "WrongPass1"},
    )
    unknown = client.post(
        f"{API}/auth/login",
        json={"email": "nobody@example.com", "password": "WrongPass1"},
    )

    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json()["detail"] == unknown.json()["detail"]


def test_protected_route_requires_token(client):
    assert client.get(f"{API}/users/me").status_code == 401

    bad = client.get(
        f"{API}/users/me",
        headers={"Authorization": "Bearer not-a-token"},
    )
    assert bad.status_code == 401


def test_refresh_rotates_token_and_logout_ends_session(client):
    register(client, "alice@example.com")

    first_cookie = client.cookies.get("cv_refresh")
    assert first_cookie

    refreshed = client.post(f"{API}/auth/refresh")
    assert refreshed.status_code == 200
    assert client.cookies.get("cv_refresh") != first_cookie

    assert client.post(f"{API}/auth/logout").status_code == 200
    assert client.post(f"{API}/auth/refresh").status_code == 401


def test_refresh_without_cookie_fails(client):
    assert client.post(f"{API}/auth/refresh").status_code == 401


def test_change_password(client):
    headers = register(client, "alice@example.com")

    wrong = client.post(
        f"{API}/users/me/change-password",
        headers=headers,
        json={
            "current_password": "Nope12345",
            "new_password": "NewPassword1",
        },
    )
    assert wrong.status_code == 400

    changed = client.post(
        f"{API}/users/me/change-password",
        headers=headers,
        json={
            "current_password": "Password123",
            "new_password": "NewPassword1",
        },
    )
    assert changed.status_code == 200

    old = make_client().post(
        f"{API}/auth/login",
        json={"email": "alice@example.com", "password": "Password123"},
    )
    new = make_client().post(
        f"{API}/auth/login",
        json={"email": "alice@example.com", "password": "NewPassword1"},
    )

    assert old.status_code == 401
    assert new.status_code == 200


def test_forgot_password_never_reveals_accounts(client):
    register(client, "alice@example.com")

    known = client.post(
        f"{API}/auth/forgot-password",
        json={"email": "alice@example.com"},
    )
    unknown = client.post(
        f"{API}/auth/forgot-password",
        json={"email": "ghost@example.com"},
    )

    assert known.status_code == unknown.status_code == 200
    assert known.json() == unknown.json()

    bad_token = client.post(
        f"{API}/auth/reset-password",
        json={"token": "invalid", "new_password": "NewPassword1"},
    )
    assert bad_token.status_code == 400


def _register_without_verifying(client, email):
    """Create an unverified account and retrieve its test OTP."""
    response = client.post(
        f"{API}/auth/register",
        json={
            "full_name": "OTP Test User",
            "email": email,
            "password": "Password123",
        },
    )
    assert response.status_code == 201, response.text

    email_body = _EMAIL_OUTBOX.pop(email.lower())
    match = re.search(r"verification code is: (\d{6})", email_body)
    assert match is not None

    return match.group(1)


def test_unverified_user_cannot_login(client):
    email = "unverified@example.com"
    otp = _register_without_verifying(client, email)

    login = client.post(
        f"{API}/auth/login",
        json={"email": email, "password": "Password123"},
    )
    assert login.status_code == 403
    assert login.json()["code"] == "EMAIL_NOT_VERIFIED"

    verified = client.post(
        f"{API}/auth/verify-email",
        json={"email": email, "otp": otp},
    )
    assert verified.status_code == 200
    assert "access_token" in verified.json()


def test_invalid_otp_is_rejected(client):
    email = "invalidotp@example.com"
    _register_without_verifying(client, email)

    response = client.post(
        f"{API}/auth/verify-email",
        json={"email": email, "otp": "000000"},
    )

    assert response.status_code == 400
    assert response.json()["code"] == "INVALID_OR_EXPIRED_OTP"


def test_expired_otp_is_rejected(client):
    email = "expired@example.com"
    otp = _register_without_verifying(client, email)

    with SessionLocal() as db:
        user = db.query(User).filter_by(email=email).one()

        verification = (
            db.query(EmailVerification)
            .filter_by(user_id=user.id)
            .one()
        )

        verification.expires_at = (
            datetime.now(timezone.utc) - timedelta(minutes=1)
        )
        db.commit()

    response = client.post(
        f"{API}/auth/verify-email",
        json={"email": email, "otp": otp},
    )

    assert response.status_code == 400
    assert response.json()["code"] == "INVALID_OR_EXPIRED_OTP"


def test_otp_maximum_attempts_are_enforced(client):
    email = "attempts@example.com"
    otp = _register_without_verifying(client, email)

    for _ in range(settings.EMAIL_OTP_MAX_ATTEMPTS):
        response = client.post(
            f"{API}/auth/verify-email",
            json={"email": email, "otp": "000000"},
        )
        assert response.status_code == 400

    final_attempt = client.post(
        f"{API}/auth/verify-email",
        json={"email": email, "otp": otp},
    )

    assert final_attempt.status_code == 400


def test_otp_resend_cooldown_is_enforced(client):
    email = "resend@example.com"
    _register_without_verifying(client, email)

    response = client.post(
        f"{API}/auth/resend-verification",
        json={"email": email},
    )

    assert response.status_code == 429
    assert response.json()["code"] == "OTP_RESEND_COOLDOWN"