from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict

from app.schemas.common import ItemName
from app.schemas.file import FileOut


class FolderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    parent_id: UUID | None
    created_at: datetime
    updated_at: datetime
    deleted_at: datetime | None


class FolderCreate(BaseModel):
    name: ItemName
    parent_id: UUID | None = None


class FolderUpdate(BaseModel):
    """Send ``name`` to rename. Send ``parent_id`` (a folder ID or null for root) to move."""

    name: ItemName | None = None
    parent_id: UUID | None = None


class Breadcrumb(BaseModel):
    id: UUID
    name: str


class FolderTreeItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    parent_id: UUID | None


class FolderContents(BaseModel):
    folder: FolderOut | None
    breadcrumbs: list[Breadcrumb]
    folders: list[FolderOut]
    files: list[FileOut]
    searching: bool


class TrashContents(BaseModel):
    folders: list[FolderOut]
    files: list[FileOut]
    retention_days: int
