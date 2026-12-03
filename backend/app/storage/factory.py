"""Chooses the storage backend from configuration."""

from functools import lru_cache

from app.core.config import settings
from app.storage.base import StorageBackend


@lru_cache
def get_storage() -> StorageBackend:
    if settings.STORAGE_BACKEND == "s3":
        from app.storage.s3 import S3Storage

        return S3Storage(bucket=settings.S3_BUCKET_NAME, region=settings.AWS_REGION)

    from app.storage.local import LocalStorage

    return LocalStorage(settings.LOCAL_STORAGE_PATH)
