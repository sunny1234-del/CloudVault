"""Admin-only operations: platform statistics, user management, activity log."""

from datetime import timedelta
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.config import MB
from app.core.exceptions import AppError, not_found
from app.core.security import utcnow
from app.models.activity_log import ActivityLog
from app.models.file import File
from app.models.file_share import FileShare
from app.models.user import User
from app.schemas.admin import ActivityOut, AdminStats, AdminUserOut
from app.schemas.user import UserOut
from app.services import activity_service, auth_service, user_service


def get_stats(db: Session) -> AdminStats:
    week_ago = utcnow() - timedelta(days=7)

    def count(statement) -> int:
        return int(db.scalar(statement) or 0)

    return AdminStats(
        total_users=count(select(func.count(User.id))),
        active_users=count(select(func.count(User.id)).where(User.is_active.is_(True))),
        admin_users=count(select(func.count(User.id)).where(User.role == "admin")),
        new_users_7d=count(select(func.count(User.id)).where(User.created_at >= week_ago)),
        total_files=count(select(func.count(File.id)).where(File.deleted_at.is_(None))),
        uploads_7d=count(select(func.count(File.id)).where(File.created_at >= week_ago)),
        total_storage_used_bytes=count(select(func.coalesce(func.sum(User.storage_used_bytes), 0))),
        total_quota_bytes=count(select(func.coalesce(func.sum(User.storage_quota_bytes), 0))),
        total_shares=count(select(func.count(FileShare.id))),
        usage_by_category=user_service.usage_by_category(db),
    )


def _to_admin_user(user: User, file_count: int) -> AdminUserOut:
    return AdminUserOut(
        **UserOut.model_validate(user).model_dump(),
        is_verified=user.is_verified,
        file_count=file_count,
    )


def list_users(
    db: Session,
    *,
    search: str | None,
    status: str | None,
    role: str | None,
    page: int,
    page_size: int,
) -> tuple[list[AdminUserOut], int]:
    filters = []
    if search:
        escaped = search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        pattern = f"%{escaped}%"
        filters.append(
            or_(User.email.ilike(pattern, escape="\\"), User.full_name.ilike(pattern, escape="\\"))
        )
    if status == "active":
        filters.append(User.is_active.is_(True))
    elif status == "inactive":
        filters.append(User.is_active.is_(False))
    if role in ("user", "admin"):
        filters.append(User.role == role)

    total = int(db.scalar(select(func.count(User.id)).where(*filters)) or 0)

    file_counts = (
        select(File.owner_id, func.count(File.id).label("file_count"))
        .where(File.deleted_at.is_(None))
        .group_by(File.owner_id)
        .subquery()
    )
    rows = db.execute(
        select(User, func.coalesce(file_counts.c.file_count, 0))
        .outerjoin(file_counts, file_counts.c.owner_id == User.id)
        .where(*filters)
        .order_by(User.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return [_to_admin_user(user, int(file_count)) for user, file_count in rows], total


def get_user(db: Session, user_id: UUID) -> AdminUserOut:
    user = db.get(User, user_id)
    if user is None:
        raise not_found("User")
    file_count = int(
        db.scalar(
            select(func.count(File.id)).where(File.owner_id == user.id, File.deleted_at.is_(None))
        )
        or 0
    )
    return _to_admin_user(user, file_count)


def update_user(
    db: Session,
    admin: User,
    user_id: UUID,
    *,
    is_active: bool | None,
    role: str | None,
    storage_quota_mb: int | None,
    ip_address: str | None,
) -> AdminUserOut:
    user = db.get(User, user_id)
    if user is None:
        raise not_found("User")

    changes: dict[str, object] = {}

    if is_active is not None and is_active != user.is_active:
        if user.id == admin.id:
            raise AppError(400, "SELF_CHANGE", "You cannot deactivate your own account.")
        user.is_active = is_active
        changes["is_active"] = is_active
        if not is_active:
            # End every session now. The access token stops working at once
            # too, because is_active is checked on every request.
            auth_service.revoke_all_sessions(db, user.id)

    if role is not None and role != user.role:
        if user.id == admin.id:
            raise AppError(400, "SELF_CHANGE", "You cannot change your own role.")
        user.role = role
        changes["role"] = role

    if storage_quota_mb is not None and storage_quota_mb * MB != user.storage_quota_bytes:
        user.storage_quota_bytes = storage_quota_mb * MB
        changes["storage_quota_mb"] = storage_quota_mb

    if changes:
        activity_service.log(
            db, user_id=admin.id, action="admin.user_update", resource_type="user",
            resource_id=user.id, details={"email": user.email, **changes}, ip_address=ip_address,
        )  # fmt: skip
        db.commit()
        db.refresh(user)
    return get_user(db, user.id)


def list_activity(
    db: Session, *, action: str | None, user_id: UUID | None, page: int, page_size: int
) -> tuple[list[ActivityOut], int]:
    filters = []
    if action:
        filters.append(ActivityLog.action.startswith(action, autoescape=True))
    if user_id:
        filters.append(ActivityLog.user_id == user_id)

    total = int(db.scalar(select(func.count(ActivityLog.id)).where(*filters)) or 0)
    logs = db.scalars(
        select(ActivityLog)
        .where(*filters)
        .order_by(ActivityLog.created_at.desc(), ActivityLog.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    items = [
        ActivityOut(
            id=log.id,
            action=log.action,
            resource_type=log.resource_type,
            resource_id=log.resource_id,
            details=log.details,
            ip_address=log.ip_address,
            created_at=log.created_at,
            user_email=log.user.email if log.user else None,
            user_name=log.user.full_name if log.user else None,
        )
        for log in logs
    ]
    return items, total
