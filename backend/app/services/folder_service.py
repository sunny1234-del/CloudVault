"""Folder business rules: create, rename, move, breadcrumbs, trash and restore.

Every query is filtered by ``owner_id``. A folder that belongs to somebody
else is reported as "not found", so its existence is never revealed.
"""

from uuid import UUID

from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session

from app.core.exceptions import AppError, not_found
from app.core.security import utcnow
from app.models.file import File
from app.models.folder import Folder
from app.models.user import User
from app.services import activity_service
from app.utils.filenames import sanitize_name

MAX_DEPTH = 50


def get_owned_folder(
    db: Session, user: User, folder_id: UUID, *, include_deleted: bool = False
) -> Folder:
    folder = db.get(Folder, folder_id)
    if folder is None or folder.owner_id != user.id:
        raise not_found("Folder")
    if folder.deleted_at is not None and not include_deleted:
        raise not_found("Folder")
    return folder


def folder_name_exists(
    db: Session, owner_id: UUID, parent_id: UUID | None, name: str, exclude_id: UUID | None = None
) -> bool:
    statement = select(Folder.id).where(
        Folder.owner_id == owner_id,
        Folder.deleted_at.is_(None),
        Folder.name == name,
        Folder.parent_id.is_(None) if parent_id is None else Folder.parent_id == parent_id,
    )
    if exclude_id is not None:
        statement = statement.where(Folder.id != exclude_id)
    return db.scalar(statement.limit(1)) is not None


def unique_folder_name(db: Session, owner_id: UUID, parent_id: UUID | None, name: str) -> str:
    """Return ``name`` or 'name (1)', 'name (2)' ... when it is already taken."""
    candidate = name
    counter = 1
    while folder_name_exists(db, owner_id, parent_id, candidate):
        suffix = f" ({counter})"
        candidate = name[: 255 - len(suffix)] + suffix
        counter += 1
    return candidate


def get_descendant_ids(db: Session, owner_id: UUID, folder_id: UUID) -> list[UUID]:
    """IDs of every folder below ``folder_id`` (children, grandchildren, ...)."""
    found: list[UUID] = []
    frontier = [folder_id]
    while frontier:
        children = list(
            db.scalars(
                select(Folder.id).where(Folder.owner_id == owner_id, Folder.parent_id.in_(frontier))
            )
        )
        found.extend(children)
        frontier = children
    return found


def get_breadcrumbs(db: Session, folder: Folder | None) -> list[Folder]:
    """Path from the top-level folder down to ``folder``."""
    path: list[Folder] = []
    current = folder
    while current is not None and len(path) < MAX_DEPTH:
        path.append(current)
        current = db.get(Folder, current.parent_id) if current.parent_id else None
    path.reverse()
    return path


def _depth(db: Session, folder: Folder | None) -> int:
    return len(get_breadcrumbs(db, folder))


def create_folder(
    db: Session, user: User, *, name: str, parent_id: UUID | None, ip_address: str | None
) -> Folder:
    name = sanitize_name(name, "Folder")
    parent = get_owned_folder(db, user, parent_id) if parent_id else None
    if _depth(db, parent) >= MAX_DEPTH:
        raise AppError(400, "TOO_DEEP", "Folders cannot be nested any deeper.")
    if folder_name_exists(db, user.id, parent_id, name):
        raise AppError(409, "NAME_CONFLICT", "A folder with this name already exists here.")

    folder = Folder(owner_id=user.id, parent_id=parent_id, name=name)
    db.add(folder)
    db.flush()
    activity_service.log(
        db, user_id=user.id, action="folder.create", resource_type="folder",
        resource_id=folder.id, details={"name": name}, ip_address=ip_address,
    )  # fmt: skip
    db.commit()
    db.refresh(folder)
    return folder


def list_tree(db: Session, user: User) -> list[Folder]:
    return list(
        db.scalars(
            select(Folder)
            .where(Folder.owner_id == user.id, Folder.deleted_at.is_(None))
            .order_by(func.lower(Folder.name))
        )
    )


def list_child_folders(
    db: Session, user: User, parent_id: UUID | None, search: str | None = None
) -> list[Folder]:
    statement = select(Folder).where(Folder.owner_id == user.id, Folder.deleted_at.is_(None))
    if search:
        escaped = search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        statement = statement.where(Folder.name.ilike(f"%{escaped}%", escape="\\"))
    elif parent_id is None:
        statement = statement.where(Folder.parent_id.is_(None))
    else:
        statement = statement.where(Folder.parent_id == parent_id)
    return list(db.scalars(statement.order_by(func.lower(Folder.name)).limit(1000)))


def update_folder(
    db: Session,
    user: User,
    folder_id: UUID,
    *,
    fields_set: set[str],
    name: str | None,
    parent_id: UUID | None,
    ip_address: str | None,
) -> Folder:
    folder = get_owned_folder(db, user, folder_id)
    new_name = folder.name
    new_parent_id = folder.parent_id

    if "name" in fields_set and name is not None:
        new_name = sanitize_name(name, "Folder")

    if "parent_id" in fields_set:
        new_parent_id = parent_id
        if parent_id is not None:
            parent = get_owned_folder(db, user, parent_id)
            if parent.id == folder.id or parent.id in get_descendant_ids(db, user.id, folder.id):
                raise AppError(400, "INVALID_MOVE", "A folder cannot be moved into itself.")

    if (new_name, new_parent_id) == (folder.name, folder.parent_id):
        return folder
    if folder_name_exists(db, user.id, new_parent_id, new_name, exclude_id=folder.id):
        raise AppError(409, "NAME_CONFLICT", "A folder with this name already exists there.")

    action = "folder.move" if new_parent_id != folder.parent_id else "folder.rename"
    folder.name = new_name
    folder.parent_id = new_parent_id
    activity_service.log(
        db, user_id=user.id, action=action, resource_type="folder",
        resource_id=folder.id, details={"name": new_name}, ip_address=ip_address,
    )  # fmt: skip
    db.commit()
    db.refresh(folder)
    return folder


def trash_folder(db: Session, user: User, folder_id: UUID, *, ip_address: str | None) -> None:
    """Move a folder and everything inside it to Trash.

    Every item trashed by this action gets the *same* timestamp. Restore uses
    that timestamp to bring back exactly the items this action removed, and
    not items the user had already trashed separately before.
    """
    folder = get_owned_folder(db, user, folder_id)
    now = utcnow()
    folder_ids = [folder.id, *get_descendant_ids(db, user.id, folder.id)]

    db.execute(
        update(Folder)
        .where(Folder.id.in_(folder_ids), Folder.deleted_at.is_(None))
        .values(deleted_at=now)
    )
    db.execute(
        update(File)
        .where(File.folder_id.in_(folder_ids), File.deleted_at.is_(None))
        .values(deleted_at=now)
    )
    activity_service.log(
        db, user_id=user.id, action="folder.trash", resource_type="folder",
        resource_id=folder.id, details={"name": folder.name}, ip_address=ip_address,
    )  # fmt: skip
    db.commit()


def restore_folder(db: Session, user: User, folder_id: UUID, *, ip_address: str | None) -> Folder:
    folder = get_owned_folder(db, user, folder_id, include_deleted=True)
    if folder.deleted_at is None:
        return folder
    stamp = folder.deleted_at

    # If the original parent is gone or still in Trash, restore to the root.
    if folder.parent_id is not None:
        parent = db.get(Folder, folder.parent_id)
        if parent is None or parent.deleted_at is not None:
            folder.parent_id = None

    folder.name = unique_folder_name(db, user.id, folder.parent_id, folder.name)
    descendant_ids = get_descendant_ids(db, user.id, folder.id)
    if descendant_ids:
        db.execute(
            update(Folder)
            .where(Folder.id.in_(descendant_ids), Folder.deleted_at == stamp)
            .values(deleted_at=None)
        )
    db.execute(
        update(File)
        .where(File.folder_id.in_([folder.id, *descendant_ids]), File.deleted_at == stamp)
        .values(deleted_at=None)
    )
    folder.deleted_at = None
    activity_service.log(
        db, user_id=user.id, action="folder.restore", resource_type="folder",
        resource_id=folder.id, details={"name": folder.name}, ip_address=ip_address,
    )  # fmt: skip
    db.commit()
    db.refresh(folder)
    return folder


def delete_folder_rows(db: Session, user_id: UUID, folder_id: UUID) -> list[str]:
    """Delete a folder with all contents from the database (no commit).

    Returns the storage keys of the removed files so the caller can delete
    the bytes after the transaction has committed.
    """
    folder_ids = [folder_id, *get_descendant_ids(db, user_id, folder_id)]
    keys = list(db.scalars(select(File.storage_key).where(File.folder_id.in_(folder_ids))))
    db.execute(delete(File).where(File.folder_id.in_(folder_ids)))
    # Child folders are removed by the ON DELETE CASCADE foreign key.
    db.execute(delete(Folder).where(Folder.id == folder_id))
    return keys
