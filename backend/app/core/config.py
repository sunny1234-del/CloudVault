"""Application settings.

Every value comes from an environment variable (or the local ``.env`` file).
Nothing secret is hardcoded in the code base.
"""

from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

MB = 1024 * 1024


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "CloudVault"
    APP_ENV: str = "development"
    API_PREFIX: str = "/api/v1"

    DATABASE_URL: str
    TEST_DATABASE_URL: str | None = None

    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    PASSWORD_RESET_EXPIRE_MINUTES: int = 30

    # Email SMTP configuration
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""
    SMTP_USE_TLS: bool = True

    # Email verification policy
    EMAIL_OTP_EXPIRE_MINUTES: int = 5
    EMAIL_OTP_MAX_ATTEMPTS: int = 5
    EMAIL_OTP_RESEND_COOLDOWN_SECONDS: int = 60

    CORS_ORIGINS: str = "http://localhost:5173"
    FRONTEND_URL: str = "http://localhost:5173"

    COOKIE_SECURE: bool = False
    COOKIE_SAMESITE: str = "lax"
    REFRESH_COOKIE_NAME: str = "cv_refresh"

    STORAGE_BACKEND: str = "local"
    LOCAL_STORAGE_PATH: str = "./uploads"
    S3_BUCKET_NAME: str = ""
    AWS_REGION: str = "ap-south-1"
    S3_PRESIGNED_URL_EXPIRE_SECONDS: int = 300

    MAX_UPLOAD_SIZE_MB: int = 100
    DEFAULT_USER_QUOTA_MB: int = 5120
    BLOCKED_EXTENSIONS: str = "exe,bat,cmd,sh,msi,com,scr,ps1,vbs,jar"

    TRASH_RETENTION_DAYS: int = 30

    @property
    def is_production(self) -> bool:
        return self.APP_ENV == "production"

    @property
    def is_test(self) -> bool:
        return self.APP_ENV == "test"

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def blocked_extensions(self) -> list[str]:
        return sorted(
            {e.strip().lower().lstrip(".") for e in self.BLOCKED_EXTENSIONS.split(",") if e.strip()}
        )

    @property
    def refresh_cookie_path(self) -> str:
        return f"{self.API_PREFIX}/auth"

    @model_validator(mode="after")
    def _check_production_safety(self) -> "Settings":
        """Refuse to start in production with weak or default settings."""
        if self.is_production:
            if len(self.JWT_SECRET_KEY) < 32 or self.JWT_SECRET_KEY.startswith("change_me"):
                raise ValueError("JWT_SECRET_KEY must be a long random value in production")
            if "*" in self.CORS_ORIGINS:
                raise ValueError("CORS_ORIGINS must not contain a wildcard in production")
            if not self.COOKIE_SECURE:
                raise ValueError("COOKIE_SECURE must be true in production")
        if self.STORAGE_BACKEND not in ("local", "s3"):
            raise ValueError("STORAGE_BACKEND must be 'local' or 's3'")
        if self.STORAGE_BACKEND == "s3" and not self.S3_BUCKET_NAME:
            raise ValueError("S3_BUCKET_NAME is required when STORAGE_BACKEND=s3")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
