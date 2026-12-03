from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict

from app.schemas.common import FullName, Password
from app.schemas.file import FileOut


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    full_name: str
    role: str
    is_active: bool
    storage_quota_bytes: int
    storage_used_bytes: int
    last_login_at: datetime | None
    created_at: datetime


class UserBrief(BaseModel):
    """The minimum shown to other users (for example in sharing)."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    full_name: str


class UserUpdate(BaseModel):
    full_name: FullName


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: Password


class CategoryUsage(BaseModel):
    category: str
    bytes: int
    count: int


class DashboardOut(BaseModel):
    storage_used_bytes: int
    storage_quota_bytes: int
    total_files: int
    total_folders: int
    shared_with_me: int
    shared_by_me: int
    trashed_items: int
    usage_by_category: list[CategoryUsage]
    recent_files: list[FileOut]
