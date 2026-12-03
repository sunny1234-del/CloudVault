"""Runtime settings an admin can change: upload limits, quotas and file type rules.

Values saved in the ``app_settings`` table win. Anything not saved yet falls
back to the defaults from the environment.
"""

from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import MB, settings
from app.core.exceptions import AppError
from app.models.app_setting import AppSetting
from app.models.user import User
from app.schemas.admin import AppSettingsUpdate
from app.utils.filenames import normalize_extension_list


@dataclass(frozen=True)
class EffectiveSettings:
    max_upload_size_mb: int
    default_user_quota_mb: int
    blocked_extensions: list[str]
    allowed_extensions: list[str]

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_size_mb * MB

    @property
    def default_quota_bytes(self) -> int:
        return self.default_user_quota_mb * MB


def get_effective(db: Session) -> EffectiveSettings:
    saved = {row.key: row.value for row in db.scalars(select(AppSetting))}
    return EffectiveSettings(
        max_upload_size_mb=int(saved.get("max_upload_size_mb", settings.MAX_UPLOAD_SIZE_MB)),
        default_user_quota_mb=int(
            saved.get("default_user_quota_mb", settings.DEFAULT_USER_QUOTA_MB)
        ),
        blocked_extensions=list(saved.get("blocked_extensions", settings.blocked_extensions)),
        allowed_extensions=list(saved.get("allowed_extensions", [])),
    )


def update(db: Session, admin: User, data: AppSettingsUpdate) -> EffectiveSettings:
    values = {
        "max_upload_size_mb": data.max_upload_size_mb,
        "default_user_quota_mb": data.default_user_quota_mb,
        "blocked_extensions": normalize_extension_list(data.blocked_extensions),
        "allowed_extensions": normalize_extension_list(data.allowed_extensions),
    }
    for key, value in values.items():
        row = db.get(AppSetting, key)
        if row is None:
            db.add(AppSetting(key=key, value=value, updated_by_id=admin.id))
        else:
            row.value = value
            row.updated_by_id = admin.id
    db.flush()
    return get_effective(db)


def ensure_extension_allowed(config: EffectiveSettings, extension: str) -> None:
    if extension in config.blocked_extensions:
        raise AppError(400, "FILE_TYPE_BLOCKED", f"Files of type .{extension} are not allowed.")
    if config.allowed_extensions and extension not in config.allowed_extensions:
        shown = f".{extension}" if extension else "without an extension"
        raise AppError(400, "FILE_TYPE_BLOCKED", f"Files {shown} are not allowed.")
