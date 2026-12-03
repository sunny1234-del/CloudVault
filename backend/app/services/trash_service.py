"""Trash: list, empty, and automatic clean-up of old items."""

import logging
from datetime import timedelta
from uuid import UUID

from sqlalchemy import delete, or_, select
from sqlalchemy.orm import Session, aliased

from app.core.config import settings
from app.core.security import utcnow
from app.models.file import File
from app.models.folder import Folder
from app.models.user import User
from app.services import activity_service, file_service, folder_service

logger = logging.getLogger("cloudvault.trash")


def list_trash(db: Session, user: User) -> tuple[list[Folder], list[File]]:
    """Top-level trashed items only.

    Items that went to Trash as part of a trashed folder are not listed one by
    one. They share the folder's ``deleted_at`` timestamp and come back with it.
    """
    parent = aliased(Folder)
    folders = list(
        db.scalars(
            select(Folder)
            .outerjoin(parent, Folder.parent_id == parent.id)
            .where(
                Folder.owner_id == user.id,
                Folder.deleted_at.is_not(None),
                or_(
                    Folder.parent_id.is_(None),
                    parent.deleted_at.is_(None),
                    parent.deleted_at != Folder.deleted_at,
                ),
            )
            .order_by(Folder.deleted_at.desc())
        )
    )
    files = list(
        db.scalars(
            select(File)
            .outerjoin(Folder, File.folder_id == Folder.id)
            .where(
                File.owner_id == user.id,
                File.deleted_at.is_not(None),
                or_(
                    File.folder_id.is_(None),
                    Folder.deleted_at.is_(None),
                    Folder.deleted_at != File.deleted_at,
                ),
            )
            .order_by(File.deleted_at.desc())
        )
    )
    return folders, files


def delete_folder_permanently(
    db: Session, user: User, folder_id: UUID, *, ip_address: str | None
) -> None:
    folder = folder_service.get_owned_folder(db, user, folder_id, include_deleted=True)
    name, deleted_id = folder.name, folder.id
    keys = folder_service.delete_folder_rows(db, user.id, deleted_id)
    file_service.recalculate_usage(db, user.id)
    activity_service.log(
        db, user_id=user.id, action="folder.delete", resource_type="folder",
        resource_id=deleted_id, details={"name": name, "files": len(keys)}, ip_address=ip_address,
    )  # fmt: skip
    db.commit()
    file_service.delete_blobs(keys)


def _purge_user_trash(db: Session, user_id: UUID, older_than_days: int | None = None) -> list[str]:
    """Delete trashed rows for one user (no commit). Returns storage keys to remove."""
    file_filter = [File.owner_id == user_id, File.deleted_at.is_not(None)]
    folder_filter = [Folder.owner_id == user_id, Folder.deleted_at.is_not(None)]
    if older_than_days is not None:
        cutoff = utcnow() - timedelta(days=older_than_days)
        file_filter.append(File.deleted_at < cutoff)
        folder_filter.append(Folder.deleted_at < cutoff)

    keys = list(db.scalars(select(File.storage_key).where(*file_filter)))
    db.execute(delete(File).where(*file_filter))

    for folder_id in list(db.scalars(select(Folder.id).where(*folder_filter))):
        # A parent deleted earlier in this loop may already have removed this row.
        if db.scalar(select(Folder.id).where(Folder.id == folder_id)) is not None:
            keys.extend(folder_service.delete_folder_rows(db, user_id, folder_id))

    file_service.recalculate_usage(db, user_id)
    return keys


def empty_trash(db: Session, user: User, *, ip_address: str | None) -> int:
    keys = _purge_user_trash(db, user.id)
    activity_service.log(
        db, user_id=user.id, action="trash.empty", details={"files": len(keys)},
        ip_address=ip_address,
    )  # fmt: skip
    db.commit()
    file_service.delete_blobs(keys)
    return len(keys)


def purge_expired(db: Session) -> int:
    """Permanently delete items that have been in Trash longer than the retention period."""
    days = settings.TRASH_RETENTION_DAYS
    cutoff = utcnow() - timedelta(days=days)
    owner_ids = set(
        db.scalars(select(File.owner_id).where(File.deleted_at < cutoff).distinct())
    ) | set(db.scalars(select(Folder.owner_id).where(Folder.deleted_at < cutoff).distinct()))

    removed = 0
    for owner_id in owner_ids:
        keys = _purge_user_trash(db, owner_id, older_than_days=days)
        db.commit()
        file_service.delete_blobs(keys)
        removed += len(keys)
    if removed:
        logger.info("Trash clean-up removed %d expired file(s)", removed)
    return removed
