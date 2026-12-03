"""Import every model here so Alembic and ``Base.metadata`` can see all tables."""

from app.models.activity_log import ActivityLog
from app.models.app_setting import AppSetting
from app.models.email_verification import EmailVerification
from app.models.file import File
from app.models.file_share import FileShare
from app.models.folder import Folder
from app.models.password_reset_token import PasswordResetToken
from app.models.refresh_token import RefreshToken
from app.models.user import User

__all__ = [
    "ActivityLog",
    "AppSetting",
    "EmailVerification",
    "File",
    "FileShare",
    "Folder",
    "PasswordResetToken",
    "RefreshToken",
    "User",
]
