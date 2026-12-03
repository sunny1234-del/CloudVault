"""Endpoints for the logged-in user's own account."""

from fastapi import APIRouter, Query, Request, Response
from pydantic import EmailStr

from app.core.cookies import set_refresh_cookie
from app.core.dependencies import CurrentUser, DbSession, client_ip
from app.schemas.common import Message
from app.schemas.user import ChangePasswordRequest, DashboardOut, UserBrief, UserOut, UserUpdate
from app.services import auth_service, sharing_service, user_service

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=UserOut)
def get_me(user: CurrentUser) -> UserOut:
    return UserOut.model_validate(user)


@router.patch("/me", response_model=UserOut)
def update_me(body: UserUpdate, request: Request, user: CurrentUser, db: DbSession) -> UserOut:
    updated = user_service.update_profile(
        db, user, full_name=body.full_name, ip_address=client_ip(request)
    )
    return UserOut.model_validate(updated)


@router.post("/me/change-password", response_model=Message)
def change_password(
    body: ChangePasswordRequest,
    request: Request,
    response: Response,
    user: CurrentUser,
    db: DbSession,
) -> Message:
    new_refresh_token = auth_service.change_password(
        db,
        user=user,
        current_password=body.current_password,
        new_password=body.new_password,
        user_agent=request.headers.get("user-agent"),
        ip_address=client_ip(request),
    )
    # This device gets a fresh session. Every other device is logged out.
    set_refresh_cookie(response, new_refresh_token)
    return Message(message="Password changed. Other devices have been logged out.")


@router.get("/me/dashboard", response_model=DashboardOut)
def get_dashboard(user: CurrentUser, db: DbSession) -> DashboardOut:
    return user_service.get_dashboard(db, user)


@router.get("/lookup", response_model=UserBrief)
def lookup_user(
    user: CurrentUser, db: DbSession, email: EmailStr = Query(..., description="Exact email")
) -> UserBrief:
    return UserBrief.model_validate(sharing_service.lookup_user(db, user, email))
