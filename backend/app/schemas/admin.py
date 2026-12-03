from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.user import CategoryUsage, UserOut


class AdminStats(BaseModel):
    total_users: int
    active_users: int
    admin_users: int
    new_users_7d: int
    total_files: int
    uploads_7d: int
    total_storage_used_bytes: int
    total_quota_bytes: int
    total_shares: int
    usage_by_category: list[CategoryUsage]


class AdminUserOut(UserOut):
    is_verified: bool
    file_count: int


class AdminUserUpdate(BaseModel):
    is_active: bool | None = None
    role: Literal["user", "admin"] | None = None
    storage_quota_mb: int | None = Field(default=None, ge=0, le=1024 * 1024)


class ActivityOut(BaseModel):
    id: int
    action: str
    resource_type: str | None
    resource_id: UUID | None
    details: dict[str, Any] | None
    ip_address: str | None
    created_at: datetime
    user_email: str | None
    user_name: str | None


class AppSettingsOut(BaseModel):
    max_upload_size_mb: int
    default_user_quota_mb: int
    blocked_extensions: list[str]
    allowed_extensions: list[str]


class AppSettingsUpdate(BaseModel):
    max_upload_size_mb: int = Field(ge=1, le=5120)
    default_user_quota_mb: int = Field(ge=1, le=1024 * 1024)
    blocked_extensions: list[str] = Field(default_factory=list, max_length=200)
    allowed_extensions: list[str] = Field(
        default_factory=list,
        max_length=200,
        description="When not empty, only these extensions may be uploaded.",
    )
