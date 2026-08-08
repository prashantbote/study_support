"""MinIO object storage helpers."""

import io
from datetime import timedelta

from minio import Minio

from app.core.config import settings

_client: Minio | None = None
_public_client: Minio | None = None


def get_client() -> Minio:
    global _client
    if _client is None:
        _client = Minio(
            settings.minio_endpoint,
            access_key=settings.minio_access_key,
            secret_key=settings.minio_secret_key,
            secure=settings.minio_secure,
        )
    return _client


def _get_public_client() -> Minio:
    """Client configured with the browser-reachable endpoint, for presigned URLs."""
    global _public_client
    if _public_client is None:
        _public_client = Minio(
            settings.minio_public_endpoint,
            access_key=settings.minio_access_key,
            secret_key=settings.minio_secret_key,
            secure=settings.minio_secure,
        )
    return _public_client


def ensure_bucket() -> None:
    client = get_client()
    if not client.bucket_exists(settings.minio_bucket):
        client.make_bucket(settings.minio_bucket)


def presigned_put_url(storage_key: str, expires_minutes: int = 30) -> str:
    return _get_public_client().presigned_put_object(
        settings.minio_bucket, storage_key, expires=timedelta(minutes=expires_minutes)
    )


def put_object(storage_key: str, data: bytes, content_type: str | None = None) -> None:
    get_client().put_object(
        settings.minio_bucket,
        storage_key,
        io.BytesIO(data),
        length=len(data),
        content_type=content_type or "application/octet-stream",
    )


def get_object(storage_key: str) -> bytes:
    response = get_client().get_object(settings.minio_bucket, storage_key)
    try:
        return response.read()
    finally:
        response.close()
        response.release_conn()


def object_exists(storage_key: str) -> bool:
    try:
        get_client().stat_object(settings.minio_bucket, storage_key)
        return True
    except Exception:
        return False
