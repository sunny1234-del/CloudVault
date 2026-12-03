"""Authentication endpoints: registration, email verification, login and sessions."""
from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response

from app.core.config import settings
from app.core.cookies import clear_refresh_cookie, set_refresh_cookie
from app.core.dependencies import DbSession, client_ip, rate_limit
from app.models.user import User
from app.schemas.auth import (
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResendVerificationRequest,
    ResetPasswordRequest,
    TokenResponse,
    VerifyEmailRequest,
)
from app.schemas.common import Message
from app.schemas.user import UserOut
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])

LoginLimit = Annotated[None, Depends(rate_limit("login", max_requests=10, window_seconds=300))]
RegisterLimit = Annotated[
    None, Depends(rate_limit("register", max_requests=10, window_seconds=3600))
]
ResetLimit = Annotated[None, Depends(rate_limit("reset", max_requests=5, window_seconds=900))]
VerifyLimit = Annotated[
    None, Depends(rate_limit("verify_email", max_requests=10, window_seconds=900))
]
ResendLimit = Annotated[
    None, Depends(rate_limit("resend_verification", max_requests=5, window_seconds=900))
]


def _token_response(user: User, access_token: str) -> TokenResponse:
    return TokenResponse(
        access_token=access_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserOut.model_validate(user),
    )


@router.post("/register", response_model=Message, status_code=201)
def register(
    body: RegisterRequest, request: Request, db: DbSession, _: RegisterLimit
) -> Message:
    auth_service.register(
        db,
        full_name=body.full_name,
        email=body.email,
        password=body.password,
        user_agent=request.headers.get("user-agent"),
        ip_address=client_ip(request),
    )
    return Message(
        message="Account created. Please check your email for the six-digit verification code."
    )


@router.post("/verify-email", response_model=TokenResponse)
def verify_email(
    body: VerifyEmailRequest,
    request: Request,
    response: Response,
    db: DbSession,
    _: VerifyLimit,
) -> TokenResponse:
    user, access_token, refresh_token = auth_service.verify_email_otp(
        db,
        email=body.email,
        otp=body.otp,
        user_agent=request.headers.get("user-agent"),
        ip_address=client_ip(request),
    )
    set_refresh_cookie(response, refresh_token)
    return _token_response(user, access_token)


@router.post("/resend-verification", response_model=Message)
def resend_verification(
    body: ResendVerificationRequest, db: DbSession, _: ResendLimit
) -> Message:
    auth_service.resend_email_verification(db, email=body.email)
    return Message(
        message="If this account requires verification, a new code has been sent."
    )


@router.post("/login", response_model=TokenResponse)
def login(
    body: LoginRequest, request: Request, response: Response, db: DbSession, _: LoginLimit
) -> TokenResponse:
    user, access_token, refresh_token = auth_service.login(
        db,
        email=body.email,
        password=body.password,
        user_agent=request.headers.get("user-agent"),
        ip_address=client_ip(request),
    )
    set_refresh_cookie(response, refresh_token)
    return _token_response(user, access_token)


@router.post("/refresh", response_model=TokenResponse)
def refresh(request: Request, response: Response, db: DbSession) -> TokenResponse:
    user, access_token, refresh_token = auth_service.refresh(
        db,
        raw_token=request.cookies.get(settings.REFRESH_COOKIE_NAME),
        user_agent=request.headers.get("user-agent"),
        ip_address=client_ip(request),
    )
    set_refresh_cookie(response, refresh_token)
    return _token_response(user, access_token)


@router.post("/logout", response_model=Message)
def logout(request: Request, response: Response, db: DbSession) -> Message:
    auth_service.logout(
        db,
        raw_token=request.cookies.get(settings.REFRESH_COOKIE_NAME),
        ip_address=client_ip(request),
    )
    clear_refresh_cookie(response)
    return Message(message="Logged out.")


@router.post("/forgot-password", response_model=Message)
def forgot_password(
    body: ForgotPasswordRequest, request: Request, db: DbSession, _: ResetLimit
) -> Message:
    auth_service.request_password_reset(db, email=body.email, ip_address=client_ip(request))
    return Message(message="If an account exists for this email, a reset link has been sent.")


@router.post("/reset-password", response_model=Message)
def reset_password(
    body: ResetPasswordRequest, request: Request, db: DbSession, _: ResetLimit
) -> Message:
    auth_service.reset_password(
        db, raw_token=body.token, new_password=body.new_password, ip_address=client_ip(request)
    )
    return Message(message="Your password has been reset. You can now log in.")
