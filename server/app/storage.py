"""Where photos live. Local disk for development; an S3-compatible bucket (Cloudflare R2, S3, B2) on a real host,
because free hosts such as Render's free plan wipe their disk on every restart and deploy.

An asset's `path` says which: "s3:<key>" for the bucket, anything else is a local file path."""
import os
import threading

from .config import settings

_PREFIX = "s3:"
_client_obj = None
_client_lock = threading.Lock()


def _client():
    global _client_obj
    with _client_lock:
        if _client_obj is None:
            import boto3  # only needed when a bucket is configured
            from botocore.config import Config
            _client_obj = boto3.client(
                "s3", endpoint_url=settings.s3_endpoint, region_name=settings.s3_region,
                aws_access_key_id=settings.s3_access_key_id, aws_secret_access_key=settings.s3_secret_access_key,
                config=Config(signature_version="s3v4", retries={"max_attempts": 3, "mode": "standard"},
                              connect_timeout=5, read_timeout=20))
        return _client_obj


def put(owner_id: str, name: str, data: bytes, mime: str) -> str:
    """Store bytes and return the value to keep in Asset.path."""
    if settings.media_in_bucket:
        key = f"{owner_id}/{name}"
        _client().put_object(Bucket=settings.s3_bucket, Key=key, Body=data, ContentType=mime)
        return _PREFIX + key
    folder = os.path.join(settings.media_dir, owner_id)
    os.makedirs(folder, exist_ok=True)
    path = os.path.join(folder, name)
    with open(path, "wb") as f:
        f.write(data)
    return path


def get(path: str) -> bytes:
    if path.startswith(_PREFIX):
        return _client().get_object(Bucket=settings.s3_bucket, Key=path[len(_PREFIX):])["Body"].read()
    with open(path, "rb") as f:
        return f.read()


def remove(path: str) -> None:
    if path.startswith(_PREFIX):
        _client().delete_object(Bucket=settings.s3_bucket, Key=path[len(_PREFIX):])  # no error if already gone
        return
    try:
        os.remove(path)
    except FileNotFoundError:
        pass
