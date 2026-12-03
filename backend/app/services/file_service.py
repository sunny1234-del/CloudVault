"""File business rules: upload, list, access checks, rename, move, trash, delete."""

import logging
from collections.abc import Iterable
from typing import BinaryIO, Literal
from uuid import UUID, uuid4

from sqlalchemy import Select, delete, func, select, update
from sqlalchemy.orm import Session

from app.core.exceptions import AppError, not_found
from app.core.security import utcnow
from app.models.file import File
from app.models.file_share import FileShare
from app.models.folder import Folder
from app.models.user import User
from app.services import activity_service, folder_service, settings_service
from app.storage.base import FileTooLargeError
from app.storage.factory import get_storage
from app.utils.filenames import (
    CATEGORY_EXTENSIONS,
    get_extension,
    guess_mime_type,
    sanitize_name,
    split_name,
)

logger = logging.getLogger("cloudvault.files")

AccessLevel = Literal["owner", "editor", "viewer"]
SortBy = Literal["name", "size", "date"]
SortOrder = Literal["asc", "desc"]


# --- Access control -----------------------------------------------------------


def get_file_access(
    db: Session, user: User, file_id: UUID, *, include_deleted: bool = False
) -> tuple[File, AccessLevel]:
    """The single place that decides who may touch a file.

    Returns the file and the caller's access level. Raises 404 when the caller
    has no access at all, so the existence of the file is never revealed.
    """
    file = db.get(File, file_id)
    if file is None:
        raise not_found("File")

    if file.owner_id == user.id:
        if file.deleted_at is not None and not include_deleted:
            raise not_found("File")
        return file, "owner"

    if file.deleted_at is not None:
        raise not_found("File")

    permission = db.scalar(
        select(FileShare.permission).where(
            FileShare.file_id == file.id, FileShare.shared_with_id == user.id
        )
    )
    if permission == "editor":
        return file, "editor"
    if permission == "viewer":
        return file, "viewer"
    raise not_found("File")


def get_owned_file(
    db: Session, user: User, file_id: UUID, *, include_deleted: bool = False
) -> File:
    file, level = get_file_access(db, user, file_id, include_deleted=include_deleted)
    if level != "owner":
        raise AppError(403, "OWNER_REQUIRED", "Only the owner of this file can do that.")
    return file


def require_edit_access(db: Session, user: User, file_id: UUID) -> tuple[File, AccessLevel]:
    file, level = get_file_access(db, user, file_id)
    if level == "viewer":
        raise AppError(403, "EDIT_NOT_ALLOWED", "You only have view access to this file.")
    return file, level


# --- Helpers ------------------------------------------------------------------


def file_name_exists(
    db: Session, owner_id: UUID, folder_id: UUID | None, name: str, exclude_id: UUID | None = None
) -> bool:
    statement = select(File.id).where(
        File.owner_id == owner_id,
        File.deleted_at.is_(None),
        File.name == name,
        File.folder_id.is_(None) if folder_id is None else File.folder_id == folder_id,
    )
    if exclude_id is not None:
        statement = statement.where(File.id != exclude_id)
    return db.scalar(statement.limit(1)) is not None


def unique_file_name(db: Session, owner_id: UUID, folder_id: UUID | None, name: str) -> str:
    """Return ``name`` or 'report (1).pdf', 'report (2).pdf' ... when it is taken."""
    stem, suffix = split_name(name)
    candidate = name
    counter = 1
    while file_name_exists(db, owner_id, folder_id, candidate):
        tail = f" ({counter}){suffix}"
        candidate = stem[: 255 - len(tail)] + tail
        counter += 1
    return candidate


def recalculate_usage(db: Session, user_id: UUID) -> None:
    """Set the user's storage total to the real sum of their files (no commit)."""
    total = db.scalar(
        select(func.coalesce(func.sum(File.size_bytes), 0)).where(File.owner_id == user_id)
    )
    db.execute(update(User).where(User.id == user_id).values(storage_used_bytes=int(total or 0)))


def delete_blobs(keys: Iterable[str]) -> None:
    """Remove stored bytes. Called only after the database transaction committed."""
    storage = get_storage()
    for key in keys:
        try:
            storage.delete(key)
        except Exception:
            logger.exception("Could not delete stored object %s", key)


def _escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def apply_filters(statement: Select, search: str | None, category: str | None) -> Select:
    if search:
        statement = statement.where(File.name.ilike(f"%{_escape_like(search)}%", escape="\\"))
    if category in CATEGORY_EXTENSIONS:
        statement = statement.where(File.extension.in_(CATEGORY_EXTENSIONS[category]))
    elif category == "other":
        known = set().union(*CATEGORY_EXTENSIONS.values())
        statement = statement.where(File.extension.not_in(known))
    return statement


def apply_sort(statement: Select, sort_by: SortBy, order: SortOrder) -> Select:
    column = {
        "name": func.lower(File.name),
        "size": File.size_bytes,
        "date": File.created_at,
    }[sort_by]
    return statement.order_by(column.desc() if order == "desc" else column.asc(), File.id)


# --- Upload -------------------------------------------------------------------


def upload_file(
    db: Session,
    user: User,
    *,
    filename: str | None,
    stream: BinaryIO,
    folder_id: UUID | None,
    ip_address: str | None,
) -> File:
    config = settings_service.get_effective(db)
    name = sanitize_name(filename)
    extension = get_extension(name)
    settings_service.ensure_extension_allowed(config, extension)

    if folder_id is not None:
        folder_service.get_owned_folder(db, user, folder_id)

    db.refresh(user)
    remaining = user.storage_quota_bytes - user.storage_used_bytes
    if remaining <= 0:
        raise AppError(413, "QUOTA_EXCEEDED", "Your storage is full.")
    max_bytes = min(config.max_upload_bytes, remaining)

    storage = get_storage()
    storage_key = f"{user.id}/{uuid4().hex}"
    try:
        size, checksum = storage.save(storage_key, stream, max_bytes)
    except FileTooLargeError:
        if remaining < config.max_upload_bytes:
            raise AppError(
                413, "QUOTA_EXCEEDED", "Not enough storage space left for this file."
            ) from None
        raise AppError(
            413,
            "FILE_TOO_LARGE",
            f"This file is larger than the {config.max_upload_size_mb} MB limit.",
        ) from None

    try:
        file = File(
            owner_id=user.id,
            folder_id=folder_id,
            name=unique_file_name(db, user.id, folder_id, name),
            extension=extension,
            mime_type=guess_mime_type(name),
            size_bytes=size,
            storage_key=storage_key,
            storage_backend=storage.name,
            checksum_sha256=checksum,
        )
        db.add(file)
        db.flush()
        # Atomic quota update: succeeds only if the file still fits. This is
        # safe even when two uploads finish at the same moment.
        result = db.execute(
            update(User)
            .where(
                User.id == user.id,
                User.storage_used_bytes + size <= User.storage_quota_bytes,
            )
            .values(storage_used_bytes=User.storage_used_bytes + size)
        )
        if result.rowcount == 0:
            raise AppError(413, "QUOTA_EXCEEDED", "Not enough storage space left for this file.")
        activity_service.log(
            db, user_id=user.id, action="file.upload", resource_type="file", resource_id=file.id,
            details={"name": file.name, "size_bytes": size}, ip_address=ip_address,
        )  # fmt: skip
        db.commit()
    except BaseException:
        # The database step failed: remove the bytes so nothing is orphaned.
        db.rollback()
        delete_blobs([storage_key])
        raise
    db.refresh(file)
    return file


def replace_content(
    db: Session, user: User, file_id: UUID, *, stream: BinaryIO, ip_address: str | None
) -> File:
    """Upload new content for an existing file (owner or editor)."""
    file, _ = require_edit_access(db, user, file_id)
    config = settings_service.get_effective(db)
    owner = db.get(User, file.owner_id)
    if owner is None:
        raise not_found("File")
    db.refresh(owner)

    old_key, old_size = file.storage_key, file.size_bytes
    # The quota belongs to the owner. The old content's space is freed by the swap.
    available = owner.storage_quota_bytes - owner.storage_used_bytes + old_size
    if available <= 0:
        raise AppError(413, "QUOTA_EXCEEDED", "The owner's storage is full.")
    max_bytes = min(config.max_upload_bytes, available)

    storage = get_storage()
    new_key = f"{owner.id}/{uuid4().hex}"
    try:
        size, checksum = storage.save(new_key, stream, max_bytes)
    except FileTooLargeError:
        raise AppError(
            413, "FILE_TOO_LARGE", "The new content is too large for this file's limits."
        ) from None

    try:
        file.storage_key = new_key
        file.storage_backend = storage.name
        file.size_bytes = size
        file.checksum_sha256 = checksum
        db.execute(
            update(User)
            .where(User.id == owner.id)
            .values(storage_used_bytes=User.storage_used_bytes - old_size + size)
        )
        activity_service.log(
            db, user_id=user.id, action="file.replace", resource_type="file", resource_id=file.id,
            details={"name": file.name, "size_bytes": size}, ip_address=ip_address,
        )  # fmt: skip
        db.commit()
    except BaseException:
        db.rollback()
        delete_blobs([new_key])
        raise
    delete_blobs([old_key])
    db.refresh(file)
    return file


# --- Listing ------------------------------------------------------------------


def list_files(
    db: Session,
    user: User,
    *,
    folder_id: UUID | None,
    all_folders: bool,
    search: str | None,
    category: str | None,
    sort_by: SortBy,
    order: SortOrder,
    page: int,
    page_size: int,
) -> tuple[list[File], int]:
    base = select(File).where(File.owner_id == user.id, File.deleted_at.is_(None))
    if not all_folders:
        if folder_id is None:
            base = base.where(File.folder_id.is_(None))
        else:
            folder_service.get_owned_folder(db, user, folder_id)
            base = base.where(File.folder_id == folder_id)
    base = apply_filters(base, search, category)

    total = db.scalar(select(func.count()).select_from(base.order_by(None).subquery())) or 0
    items = list(
        db.scalars(apply_sort(base, sort_by, order).offset((page - 1) * page_size).limit(page_size))
    )
    return items, total


# --- Rename and move ----------------------------------------------------------


def update_file(
    db: Session,
    user: User,
    file_id: UUID,
    *,
    fields_set: set[str],
    name: str | None,
    folder_id: UUID | None,
    ip_address: str | None,
) -> File:
    file, level = require_edit_access(db, user, file_id)
    new_name = file.name
    new_folder_id = file.folder_id

    if "name" in fields_set and name is not None:
        new_name = sanitize_name(name)
        config = settings_service.get_effective(db)
        settings_service.ensure_extension_allowed(config, get_extension(new_name))

    if "folder_id" in fields_set:
        if level != "owner":
            raise AppError(403, "OWNER_REQUIRED", "Only the owner can move this file.")
        new_folder_id = folder_id
        if folder_id is not None:
            folder_service.get_owned_folder(db, user, folder_id)

    if (new_name, new_folder_id) == (file.name, file.folder_id):
        return file
    if file_name_exists(db, file.owner_id, new_folder_id, new_name, exclude_id=file.id):
        raise AppError(409, "NAME_CONFLICT", "A file with this name already exists there.")

    action = "file.move" if new_folder_id != file.folder_id else "file.rename"
    file.name = new_name
    file.extension = get_extension(new_name)
    file.mime_type = guess_mime_type(new_name)
    file.folder_id = new_folder_id
    activity_service.log(
        db, user_id=user.id, action=action, resource_type="file", resource_id=file.id,
        details={"name": new_name}, ip_address=ip_address,
    )  # fmt: skip
    db.commit()
    db.refresh(file)
    return file


# --- Trash, restore, permanent delete -----------------------------------------


def trash_file(db: Session, user: User, file_id: UUID, *, ip_address: str | None) -> None:
    file = get_owned_file(db, user, file_id)
    file.deleted_at = utcnow()
    activity_service.log(
        db, user_id=user.id, action="file.trash", resource_type="file", resource_id=file.id,
        details={"name": file.name}, ip_address=ip_address,
    )  # fmt: skip
    db.commit()


def restore_file(db: Session, user: User, file_id: UUID, *, ip_address: str | None) -> File:
    file = get_owned_file(db, user, file_id, include_deleted=True)
    if file.deleted_at is None:
        return file

    # If the original folder is gone or still in Trash, restore to the root.
    if file.folder_id is not None:
        folder = db.get(Folder, file.folder_id)
        if folder is None or folder.deleted_at is not None:
            file.folder_id = None

    file.name = unique_file_name(db, user.id, file.folder_id, file.name)
    file.deleted_at = None
    activity_service.log(
        db, user_id=user.id, action="file.restore", resource_type="file", resource_id=file.id,
        details={"name": file.name}, ip_address=ip_address,
    )  # fmt: skip
    db.commit()
    db.refresh(file)
    return file


def delete_file_permanently(
    db: Session, user: User, file_id: UUID, *, ip_address: str | None
) -> None:
    file = get_owned_file(db, user, file_id, include_deleted=True)
    key, name, deleted_id = file.storage_key, file.name, file.id
    db.execute(delete(File).where(File.id == deleted_id))
    recalculate_usage(db, user.id)
    activity_service.log(
        db, user_id=user.id, action="file.delete", resource_type="file", resource_id=deleted_id,
        details={"name": name}, ip_address=ip_address,
    )  # fmt: skip
    db.commit()
    delete_blobs([key])
