"""Admin endpoints. Every route requires the admin role (checked on the server)."""

from dataclasses import asdict
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request

from app.core.dependencies import AdminUser, DbSession, client_ip, require_admin
from app.schemas.admin import (
    ActivityOut,
    AdminStats,
    AdminUserOut,
    AdminUserUpdate,
    AppSettingsOut,
    AppSettingsUpdate,
)
from app.schemas.common import Page
from app.services import activity_service, admin_service, settings_service

# The router-level dependency protects every route below, including any added later.
router = APIRouter(prefix="/admin", tags=["Admin"], dependencies=[Depends(require_admin)])


@router.get("/stats", response_model=AdminStats)
def get_stats(db: DbSession) -> AdminStats:
    return admin_service.get_stats(db)


@router.get("/users", response_model=Page[AdminUserOut])
def list_users(
    db: DbSession,
    search: str | None = Query(None, max_length=255),
    status: Literal["active", "inactive"] | None = None,
    role: Literal["user", "admin"] | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
) -> Page[AdminUserOut]:
    items, total = admin_service.list_users(
        db,
        search=search.strip() if search else None,
        status=status,
        role=role,
        page=page,
        page_size=page_size,
    )
    return Page[AdminUserOut](items=items, total=total, page=page, page_size=page_size)


@router.get("/users/{user_id}", response_model=AdminUserOut)
def get_user(user_id: UUID, db: DbSession) -> AdminUserOut:
    return admin_service.get_user(db, user_id)


@router.patch("/users/{user_id}", response_model=AdminUserOut)
def update_user(
    user_id: UUID, body: AdminUserUpdate, request: Request, admin: AdminUser, db: DbSession
) -> AdminUserOut:
    return admin_service.update_user(
        db,
        admin,
        user_id,
        is_active=body.is_active,
        role=body.role,
        storage_quota_mb=body.storage_quota_mb,
        ip_address=client_ip(request),
    )


@router.get("/activity", response_model=Page[ActivityOut])
def list_activity(
    db: DbSession,
    action: str | None = Query(None, max_length=64, description="Prefix, e.g. 'file.'"),
    user_id: UUID | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
) -> Page[ActivityOut]:
    items, total = admin_service.list_activity(
        db, action=action, user_id=user_id, page=page, page_size=page_size
    )
    return Page[ActivityOut](items=items, total=total, page=page, page_size=page_size)


@router.get("/settings", response_model=AppSettingsOut)
def get_settings(db: DbSession) -> AppSettingsOut:
    return AppSettingsOut(**asdict(settings_service.get_effective(db)))


@router.put("/settings", response_model=AppSettingsOut)
def update_settings(
    body: AppSettingsUpdate, request: Request, admin: AdminUser, db: DbSession
) -> AppSettingsOut:
    effective = settings_service.update(db, admin, body)
    activity_service.log(
        db, user_id=admin.id, action="admin.settings_update", details=asdict(effective),
        ip_address=client_ip(request),
    )  # fmt: skip
    db.commit()
    return AppSettingsOut(**asdict(effective))
