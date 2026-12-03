import uuid

from sqlalchemy import CheckConstraint, ForeignKey, Index, String, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.file import File
from app.models.mixins import TimestampMixin
from app.models.user import User


class FileShare(TimestampMixin, Base):
    """Gives one registered user access to one file."""

    __tablename__ = "file_shares"
    __table_args__ = (
        UniqueConstraint("file_id", "shared_with_id", name="uq_file_shares_file_recipient"),
        CheckConstraint("permission IN ('viewer', 'editor')", name="permission_valid"),
        CheckConstraint("shared_by_id <> shared_with_id", name="not_self_share"),
        Index("ix_file_shares_shared_with_id", "shared_with_id"),
        Index("ix_file_shares_shared_by_id", "shared_by_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    file_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("files.id", ondelete="CASCADE"), nullable=False
    )
    shared_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    shared_with_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    permission: Mapped[str] = mapped_column(String(20), nullable=False)

    file: Mapped[File] = relationship(lazy="joined", innerjoin=True)
    shared_with: Mapped[User] = relationship(foreign_keys=[shared_with_id], lazy="joined")
    shared_by: Mapped[User] = relationship(foreign_keys=[shared_by_id], lazy="joined")
