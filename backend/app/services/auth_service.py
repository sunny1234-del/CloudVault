"""Registration, login, refresh token rotation and password reset."""
import hmac
import logging
import secrets
from datetime import timedelta
from uuid import UUID

from sqlalchemy import desc, select, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import AppError
from app.core.security import (
    create_access_token,
    generate_token,
    hash_password,
    hash_token,
    password_needs_rehash,
    utcnow,
    verify_dummy_password,
    verify_password,
)
from app.models.email_verification import EmailVerification
from app.models.password_reset_token import PasswordResetToken
from app.models.refresh_token import RefreshToken
from app.models.user import User
from app.services import activity_service, settings_service
from app.services.email_service import send_email

logger = logging.getLogger("cloudvault.auth")

# If a just-rotated token is seen again within this window we treat it as a
# harmless race (two browser tabs refreshing together), not as theft.
REUSE_GRACE_SECONDS = 10


def _hash_email_otp(otp: str) -> str:
    """Hash an email OTP using HMAC-SHA256 and the application secret."""
    return hmac.new(
        settings.JWT_SECRET_KEY.encode("utf-8"),
        otp.encode("utf-8"),
        digestmod="sha256",
    ).hexdigest()


def _send_verification_otp(db: Session, user: User) -> None:
    """Create and send a fresh six-digit email verification OTP."""
    otp = f"{secrets.randbelow(1_000_000):06d}"

    # Invalidate every previously issued OTP for this user.
    db.query(EmailVerification).filter(
        EmailVerification.user_id == user.id,
        EmailVerification.used_at.is_(None),
    ).update({"used_at": utcnow()}, synchronize_session=False)

    verification = EmailVerification(
        user_id=user.id,
        otp_hash=_hash_email_otp(otp),
        expires_at=utcnow() + timedelta(minutes=settings.EMAIL_OTP_EXPIRE_MINUTES),
        attempts=0,
    )
    db.add(verification)

    try:
        send_email(
            recipient=user.email,
            subject="Verify your CloudVault email",
            body=(
                f"Hello {user.full_name},\n\n"
                f"Your CloudVault verification code is: {otp}\n\n"
                f"This code expires in {settings.EMAIL_OTP_EXPIRE_MINUTES} minutes.\n"
                "If you did not request this account, you can ignore this email."
            ),
        )
        db.commit()
    except Exception:
        db.rollback()
        raise


def start_email_verification(db: Session, user: User) -> None:
    """Send the first verification OTP for a newly registered account."""
    _send_verification_otp(db, user)


def resend_email_verification(db: Session, *, email: str) -> None:
    """Resend an OTP while enforcing the cooldown."""
    normalized_email = _normalize_email(email)
    user = db.scalar(select(User).where(User.email == normalized_email))

    # Generic response prevents account enumeration.
    if user is None or not user.is_active or user.is_verified:
        return

    latest = db.scalar(
        select(EmailVerification)
        .where(EmailVerification.user_id == user.id)
        .order_by(desc(EmailVerification.created_at))
    )

    if latest is not None:
        elapsed = (utcnow() - latest.created_at).total_seconds()
        if elapsed < settings.EMAIL_OTP_RESEND_COOLDOWN_SECONDS:
            remaining = int(settings.EMAIL_OTP_RESEND_COOLDOWN_SECONDS - elapsed)
            raise AppError(
                429,
                "OTP_RESEND_COOLDOWN",
                f"Please wait {remaining} seconds before requesting another code.",
            )

    _send_verification_otp(db, user)


def verify_email_otp(
    db: Session,
    *,
    email: str,
    otp: str,
    user_agent: str | None,
    ip_address: str | None,
) -> tuple[User, str, str]:
    """Verify the email OTP and create the user's first authenticated session."""
    invalid = AppError(
        400,
        "INVALID_OR_EXPIRED_OTP",
        "The verification code is invalid or has expired.",
    )

    user = db.scalar(
        select(User).where(User.email == _normalize_email(email))
    )

    if user is None or not user.is_active or user.is_verified:
        raise invalid

    verification = db.scalar(
        select(EmailVerification)
        .where(
            EmailVerification.user_id == user.id,
            EmailVerification.used_at.is_(None),
        )
        .order_by(desc(EmailVerification.created_at))
    )

    if verification is None:
        raise invalid

    now = utcnow()

    if verification.expires_at <= now:
        verification.used_at = now
        db.commit()
        raise invalid

    if verification.attempts >= settings.EMAIL_OTP_MAX_ATTEMPTS:
        verification.used_at = now
        db.commit()
        raise invalid

    verification.attempts += 1

    if not hmac.compare_digest(
        verification.otp_hash,
        _hash_email_otp(otp),
    ):
        if verification.attempts >= settings.EMAIL_OTP_MAX_ATTEMPTS:
            verification.used_at = now
        db.commit()
        raise invalid

    verification.used_at = now
    user.is_verified = True
    user.last_login_at = now

    refresh_token = _issue_refresh_token(db, user, user_agent, ip_address)

    activity_service.log(
        db,
        user_id=user.id,
        action="user.email_verified",
        ip_address=ip_address,
    )

    db.commit()
    db.refresh(user)

    return user, create_access_token(str(user.id), user.role), refresh_token


def _invalid_session() -> AppError:
    return AppError(401, "INVALID_REFRESH_TOKEN", "Your session has expired. Please log in again.")


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _issue_refresh_token(
    db: Session, user: User, user_agent: str | None, ip_address: str | None
) -> str:
    raw_token = generate_token()
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=hash_token(raw_token),
            expires_at=utcnow() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
            user_agent=(user_agent or "")[:255] or None,
            ip_address=ip_address,
        )
    )
    return raw_token


def revoke_all_sessions(db: Session, user_id: UUID) -> None:
    db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=utcnow())
    )



def register(
    db: Session,
    *,
    full_name: str,
    email: str,
    password: str,
    user_agent: str | None,
    ip_address: str | None,
) -> User:
    """Create an unverified account or resume existing verification."""
    email = _normalize_email(email)

    existing_user = db.scalar(
        select(User).where(User.email == email)
    )

    if existing_user is not None:
        if (
            existing_user.is_active
            and not existing_user.is_verified
            and verify_password(password, existing_user.password_hash)
        ):
            resend_email_verification(db, email=email)
            return existing_user

        raise AppError(
            409,
            "EMAIL_TAKEN",
            "An account with this email already exists.",
        )

    config = settings_service.get_effective(db)

    user = User(
        email=email,
        full_name=full_name,
        password_hash=hash_password(password),
        role="user",
        is_active=True,
        is_verified=False,
        storage_quota_bytes=config.default_quota_bytes,
        storage_used_bytes=0,
        last_login_at=None,
    )

    db.add(user)
    db.flush()

    activity_service.log(
        db,
        user_id=user.id,
        action="user.register",
        resource_type="user",
        resource_id=user.id,
        ip_address=ip_address,
    )

    start_email_verification(db, user)
    db.refresh(user)
    return user

def login(
    db: Session, *, email: str, password: str, user_agent: str | None, ip_address: str | None
) -> tuple[User, str, str]:
    email = _normalize_email(email)
    user = db.scalar(select(User).where(User.email == email))

    if user is None:
        verify_dummy_password(password)
        password_ok = False
    else:
        password_ok = verify_password(password, user.password_hash)

    if user is None or not password_ok:
        activity_service.log(
            db, user_id=user.id if user else None, action="user.login_failed",
            details={"email": email}, ip_address=ip_address,
        )  # fmt: skip
        db.commit()
        # Same message for "unknown email" and "wrong password".
        raise AppError(401, "INVALID_CREDENTIALS", "Incorrect email or password.")

    if not user.is_active:
        raise AppError(403, "ACCOUNT_DISABLED", "This account has been deactivated.")

    if not user.is_verified:
        raise AppError(
            403,
            "EMAIL_NOT_VERIFIED",
            "Please verify your email address before logging in.",
        )

    if password_needs_rehash(user.password_hash):
        user.password_hash = hash_password(password)
    user.last_login_at = utcnow()
    refresh_token = _issue_refresh_token(db, user, user_agent, ip_address)
    activity_service.log(db, user_id=user.id, action="user.login", ip_address=ip_address)
    db.commit()
    db.refresh(user)
    return user, create_access_token(str(user.id), user.role), refresh_token


def refresh(
    db: Session, *, raw_token: str | None, user_agent: str | None, ip_address: str | None
) -> tuple[User, str, str]:
    """Rotate the refresh token: the old one is revoked and a new pair is issued."""
    if not raw_token:
        raise _invalid_session()

    token = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw_token)))
    if token is None:
        raise _invalid_session()

    now = utcnow()
    if token.revoked_at is not None:
        if (now - token.revoked_at).total_seconds() > REUSE_GRACE_SECONDS:
            # A revoked token was replayed. Assume it was stolen: end every session.
            revoke_all_sessions(db, token.user_id)
            activity_service.log(
                db, user_id=token.user_id, action="user.refresh_token_reuse", ip_address=ip_address
            )
            db.commit()
            logger.warning("Refresh token reuse detected for user %s", token.user_id)
        raise _invalid_session()

    if token.expires_at <= now:
        raise _invalid_session()

    user = db.get(User, token.user_id)
    if user is None or not user.is_active:
        raise _invalid_session()

    token.revoked_at = now
    new_refresh_token = _issue_refresh_token(db, user, user_agent, ip_address)
    db.commit()
    return user, create_access_token(str(user.id), user.role), new_refresh_token


def logout(db: Session, *, raw_token: str | None, ip_address: str | None) -> None:
    if not raw_token:
        return
    token = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw_token)))
    if token is not None and token.revoked_at is None:
        token.revoked_at = utcnow()
        activity_service.log(db, user_id=token.user_id, action="user.logout", ip_address=ip_address)
        db.commit()


def request_password_reset(db: Session, *, email: str, ip_address: str | None) -> None:
    """Create a reset token when the account exists. Never reveals whether it does."""
    user = db.scalar(select(User).where(User.email == _normalize_email(email)))
    if user is None or not user.is_active:
        return

    raw_token = generate_token()
    db.add(
        PasswordResetToken(
            user_id=user.id,
            token_hash=hash_token(raw_token),
            expires_at=utcnow() + timedelta(minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES),
        )
    )
    activity_service.log(
        db, user_id=user.id, action="user.password_reset_requested", ip_address=ip_address
    )
    db.commit()

    reset_link = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?token={raw_token}"
    if settings.is_production:
        # Email delivery (for example Amazon SES) plugs in here. The link is
        # deliberately NOT logged in production.
        logger.info("Password reset requested for user %s", user.id)
    else:
        logger.warning("DEV ONLY - password reset link for %s: %s", user.email, reset_link)


def reset_password(
    db: Session, *, raw_token: str, new_password: str, ip_address: str | None
) -> None:
    invalid = AppError(400, "INVALID_RESET_TOKEN", "This reset link is invalid or has expired.")
    token = db.scalar(
        select(PasswordResetToken).where(PasswordResetToken.token_hash == hash_token(raw_token))
    )
    if token is None or token.used_at is not None or token.expires_at <= utcnow():
        raise invalid

    user = db.get(User, token.user_id)
    if user is None or not user.is_active:
        raise invalid

    user.password_hash = hash_password(new_password)
    token.used_at = utcnow()
    revoke_all_sessions(db, user.id)
    activity_service.log(db, user_id=user.id, action="user.password_reset", ip_address=ip_address)
    db.commit()


def change_password(
    db: Session,
    *,
    user: User,
    current_password: str,
    new_password: str,
    user_agent: str | None,
    ip_address: str | None,
) -> str:
    """Change the password, end every existing session and start a fresh one.

    Returns a new refresh token for the device that made the change, so this
    device stays signed in while all other devices are logged out.
    """
    if not verify_password(current_password, user.password_hash):
        raise AppError(400, "WRONG_PASSWORD", "Your current password is incorrect.")
    if current_password == new_password:
        raise AppError(400, "SAME_PASSWORD", "The new password must be different.")

    user.password_hash = hash_password(new_password)
    revoke_all_sessions(db, user.id)
    refresh_token = _issue_refresh_token(db, user, user_agent, ip_address)
    activity_service.log(db, user_id=user.id, action="user.password_changed", ip_address=ip_address)
    db.commit()
    return refresh_token