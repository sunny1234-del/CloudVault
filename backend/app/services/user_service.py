"""Profile updates and the user dashboard summary."""

from collections import defaultdict
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.file import File
from app.models.file_share import FileShare
from app.models.folder import Folder
from app.models.user import User
from app.schemas.file import FileOut
from app.schemas.user import CategoryUsage, DashboardOut
from app.services import activity_service
from app.utils.filenames import CATEGORIES, category_for


def update_profile(db: Session, user: User, *, full_name: str, ip_address: str | None) -> User:
    user.full_name = full_name
    activity_service.log(db, user_id=user.id, action="user.profile_updated", ip_address=ip_address)
    db.commit()
    db.refresh(user)
    return user


def usage_by_category(db: Session, owner_id: UUID | None = None) -> list[CategoryUsage]:
    """Bytes and file count per category. ``owner_id`` None means the whole platform."""
    statement = (
        select(File.extension, func.count(File.id), func.coalesce(func.sum(File.size_bytes), 0))
        .where(File.deleted_at.is_(None))
        .group_by(File.extension)
    )
    if owner_id is not None:
        statement = statement.where(File.owner_id == owner_id)

    totals: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    for extension, count, size in db.execute(statement):
        bucket = totals[category_for(extension)]
        bucket[0] += int(size)
        bucket[1] += int(count)
    return [
        CategoryUsage(category=category, bytes=totals[category][0], count=totals[category][1])
        for category in CATEGORIES
    ]


def get_dashboard(db: Session, user: User) -> DashboardOut:
    db.refresh(user)
    active_files = (File.owner_id == user.id, File.deleted_at.is_(None))

    total_files = db.scalar(select(func.count(File.id)).where(*active_files)) or 0
    total_folders = (
        db.scalar(
            select(func.count(Folder.id)).where(
                Folder.owner_id == user.id, Folder.deleted_at.is_(None)
            )
        )
        or 0
    )
    shared_with_me = (
        db.scalar(
            select(func.count(FileShare.id))
            .join(File, FileShare.file_id == File.id)
            .where(FileShare.shared_with_id == user.id, File.deleted_at.is_(None))
        )
        or 0
    )
    shared_by_me = (
        db.scalar(
            select(func.count(func.distinct(FileShare.file_id)))
            .join(File, FileShare.file_id == File.id)
            .where(*active_files)
        )
        or 0
    )
    trashed_items = (
        db.scalar(
            select(func.count(File.id)).where(
                File.owner_id == user.id, File.deleted_at.is_not(None)
            )
        )
        or 0
    )
    recent = db.scalars(select(File).where(*active_files).order_by(File.created_at.desc()).limit(8))

    return DashboardOut(
        storage_used_bytes=user.storage_used_bytes,
        storage_quota_bytes=user.storage_quota_bytes,
        total_files=total_files,
        total_folders=total_folders,
        shared_with_me=shared_with_me,
        shared_by_me=shared_by_me,
        trashed_items=trashed_items,
        usage_by_category=usage_by_category(db, user.id),
        recent_files=[FileOut.model_validate(f) for f in recent],
    )
