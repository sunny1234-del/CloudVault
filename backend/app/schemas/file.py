from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, computed_field

from app.schemas.common import ItemName
from app.utils.filenames import category_for, preview_kind_for


class FileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    extension: str
    mime_type: str
    size_bytes: int
    folder_id: UUID | None
    owner_id: UUID
    created_at: datetime
    updated_at: datetime
    deleted_at: datetime | None

    @computed_field  # type: ignore[prop-decorator]
    @property
    def category(self) -> str:
        return category_for(self.extension)

    @computed_field  # type: ignore[prop-decorator]
    @property
    def preview_kind(self) -> str | None:
        """image, pdf, text, audio, video, or null when no inline preview is allowed."""
        return preview_kind_for(self.extension)


class FileUpdate(BaseModel):
    """Send ``name`` to rename. Send ``folder_id`` (a folder ID or null for root) to move."""

    name: ItemName | None = None
    folder_id: UUID | None = None


class UploadFailure(BaseModel):
    name: str
    detail: str
    code: str


class UploadResult(BaseModel):
    uploaded: list[FileOut]
    failed: list[UploadFailure]


class FileLink(BaseModel):
    """Direct temporary URL (S3). ``url`` is null when the API serves the bytes itself."""

    url: str | None
    expires_in: int | None
