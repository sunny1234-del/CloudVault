"""Amazon S3 storage (Phase 4).

No access keys are configured here. boto3 finds credentials by itself:
on EC2 it uses the instance's IAM role, on your laptop it uses ``aws configure``.
"""

import hashlib
from collections.abc import Iterator
from typing import BinaryIO

from app.storage.base import CHUNK_SIZE, FileTooLargeError, StorageBackend
from app.utils.filenames import content_disposition


class _LimitedHashingReader:
    """Wraps the upload stream to count bytes, hash them and enforce the size limit."""

    def __init__(self, stream: BinaryIO, max_bytes: int) -> None:
        self._stream = stream
        self._max_bytes = max_bytes
        self.size = 0
        self.digest = hashlib.sha256()

    def read(self, amount: int = -1) -> bytes:
        chunk = self._stream.read(amount)
        self.size += len(chunk)
        if self.size > self._max_bytes:
            raise FileTooLargeError
        self.digest.update(chunk)
        return chunk


class S3Storage(StorageBackend):
    name = "s3"

    def __init__(self, bucket: str, region: str) -> None:
        import boto3  # imported here so local development does not need AWS set up
        from botocore.config import Config

        self.bucket = bucket
        self.client = boto3.client(
            "s3",
            region_name=region,
            config=Config(signature_version="s3v4", s3={"addressing_style": "virtual"}),
        )

    def save(self, key: str, stream: BinaryIO, max_bytes: int) -> tuple[int, str]:
        reader = _LimitedHashingReader(stream, max_bytes)
        try:
            self.client.upload_fileobj(
                reader,
                self.bucket,
                key,
                ExtraArgs={"ServerSideEncryption": "AES256"},
            )
        except FileTooLargeError:
            self.delete(key)
            raise
        return reader.size, reader.digest.hexdigest()

    def exists(self, key: str) -> bool:
        from botocore.exceptions import ClientError

        try:
            self.client.head_object(Bucket=self.bucket, Key=key)
            return True
        except ClientError:
            return False

    def open(self, key: str) -> Iterator[bytes]:
        body = self.client.get_object(Bucket=self.bucket, Key=key)["Body"]
        try:
            yield from body.iter_chunks(chunk_size=CHUNK_SIZE)
        finally:
            body.close()

    def delete(self, key: str) -> None:
        self.client.delete_object(Bucket=self.bucket, Key=key)

    def presigned_url(
        self, key: str, filename: str, content_type: str, inline: bool, expires_in: int
    ) -> str | None:
        return self.client.generate_presigned_url(
            "get_object",
            Params={
                "Bucket": self.bucket,
                "Key": key,
                "ResponseContentDisposition": content_disposition(filename, inline=inline),
                "ResponseContentType": content_type,
            },
            ExpiresIn=expires_in,
        )
