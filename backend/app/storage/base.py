"""The storage interface.

Services only talk to this interface. Whether bytes end up on the local disk
or in Amazon S3 is decided by configuration, not by the calling code.
"""

from abc import ABC, abstractmethod
from collections.abc import Iterator
from typing import BinaryIO

CHUNK_SIZE = 1024 * 1024  # 1 MB


class FileTooLargeError(Exception):
    """Raised by ``save`` when the stream is larger than ``max_bytes``."""


class StorageBackend(ABC):
    name: str

    @abstractmethod
    def save(self, key: str, stream: BinaryIO, max_bytes: int) -> tuple[int, str]:
        """Store the stream under ``key``.

        Returns ``(size_in_bytes, sha256_hex)``. Must raise FileTooLargeError
        and leave nothing behind when the stream exceeds ``max_bytes``.
        """

    @abstractmethod
    def exists(self, key: str) -> bool: ...

    @abstractmethod
    def open(self, key: str) -> Iterator[bytes]:
        """Yield the stored bytes in chunks."""

    @abstractmethod
    def delete(self, key: str) -> None:
        """Delete the object. Must not fail when it is already gone."""

    def presigned_url(
        self, key: str, filename: str, content_type: str, inline: bool, expires_in: int
    ) -> str | None:
        """Temporary direct URL, or None when the backend cannot make one."""
        return None
