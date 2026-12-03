"""Sharing files with specific registered users."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import AppError, not_found
from app.models.file import File
from app.models.file_share import FileShare
from app.models.user import User
from app.services import activity_service, file_service


def _find_recipient(db: Session, email: str) -> User:
    recipient = db.scalar(select(User).where(User.email == email.strip().lower()))
    if recipient is None or not recipient.is_active:
        raise AppError(404, "USER_NOT_FOUND", "No active CloudVault user has this email.")
    return recipient


def lookup_user(db: Session, current: User, email: str) -> User:
    """Exact-match lookup only, so the user list cannot be browsed or guessed."""
    recipient = _find_recipient(db, email)
    if recipient.id == current.id:
        raise AppError(400, "SELF_SHARE", "That is your own account.")
    return recipient


def create_share(
    db: Session, user: User, file_id: UUID, *, email: str, permission: str, ip_address: str | None
) -> FileShare:
    file = file_service.get_owned_file(db, user, file_id)
    recipient = _find_recipient(db, email)
    if recipient.id == user.id:
        raise AppError(400, "SELF_SHARE", "You cannot share a file with yourself.")

    share = db.scalar(
        select(FileShare).where(
            FileShare.file_id == file.id, FileShare.shared_with_id == recipient.id
        )
    )
    if share is None:
        share = FileShare(
            file_id=file.id,
            shared_by_id=user.id,
            shared_with_id=recipient.id,
            permission=permission,
        )
        db.add(share)
        action = "share.create"
    else:
        share.permission = permission
        action = "share.update"
    db.flush()
    activity_service.log(
        db, user_id=user.id, action=action, resource_type="file", resource_id=file.id,
        details={"name": file.name, "shared_with": recipient.email, "permission": permission},
        ip_address=ip_address,
    )  # fmt: skip
    db.commit()
    db.refresh(share)
    return share


def list_shares_for_file(db: Session, user: User, file_id: UUID) -> list[FileShare]:
    file = file_service.get_owned_file(db, user, file_id)
    return list(
        db.scalars(
            select(FileShare).where(FileShare.file_id == file.id).order_by(FileShare.created_at)
        )
    )


def _get_share(db: Session, share_id: UUID) -> FileShare:
    share = db.get(FileShare, share_id)
    if share is None:
        raise not_found("Share")
    return share


def update_share(
    db: Session, user: User, share_id: UUID, *, permission: str, ip_address: str | None
) -> FileShare:
    share = _get_share(db, share_id)
    if share.file.owner_id != user.id:
        raise not_found("Share")
    share.permission = permission
    activity_service.log(
        db, user_id=user.id, action="share.update", resource_type="file",
        resource_id=share.file_id,
        details={"shared_with": share.shared_with.email, "permission": permission},
        ip_address=ip_address,
    )  # fmt: skip
    db.commit()
    db.refresh(share)
    return share


def revoke_share(db: Session, user: User, share_id: UUID, *, ip_address: str | None) -> None:
    """The owner can revoke a share. The recipient can remove themselves."""
    share = _get_share(db, share_id)
    if user.id not in (share.file.owner_id, share.shared_with_id):
        raise not_found("Share")
    activity_service.log(
        db, user_id=user.id, action="share.revoke", resource_type="file",
        resource_id=share.file_id, details={"shared_with": share.shared_with.email},
        ip_address=ip_address,
    )  # fmt: skip
    db.delete(share)
    db.commit()


def list_shared_with_me(db: Session, user: User) -> list[FileShare]:
    return list(
        db.scalars(
            select(FileShare)
            .join(File, FileShare.file_id == File.id)
            .where(FileShare.shared_with_id == user.id, File.deleted_at.is_(None))
            .order_by(FileShare.created_at.desc())
        )
    )


def list_shared_by_me(db: Session, user: User) -> list[FileShare]:
    return list(
        db.scalars(
            select(FileShare)
            .join(File, FileShare.file_id == File.id)
            .where(File.owner_id == user.id, File.deleted_at.is_(None))
            .order_by(File.name, File.id, FileShare.created_at)
        )
    )
