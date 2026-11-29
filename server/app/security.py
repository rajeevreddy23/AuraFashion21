"""Authentication, authorisation helpers, rate limiting, signed URLs, encryption and image sanitising."""
import base64
import hashlib
import hmac
import io
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone

import jwt
from cryptography.fernet import Fernet
from fastapi import Depends, Header, HTTPException, Request
from PIL import Image, ImageOps
from sqlalchemy.orm import Session

from .config import settings
from .db import get_db
from .models import User

# ------------------------------------------------------------------ sessions (our own short JWT)
ALGO = "HS256"


def issue_token(user: User) -> str:
    exp = datetime.now(timezone.utc) + timedelta(minutes=settings.jwt_ttl_minutes)
    return jwt.encode({"sub": user.id, "tv": user.token_version, "exp": exp, "iss": "aura"}, settings.jwt_secret, algorithm=ALGO)


def current_user(authorization: str = Header(default=""), db: Session = Depends(get_db)) -> User:
    if not authorization.startswith("Bearer "):
        raise HTTPException(401, "Not signed in")
    try:
        claims = jwt.decode(authorization[7:], settings.jwt_secret, algorithms=[ALGO], issuer="aura")
    except jwt.PyJWTError:
        raise HTTPException(401, "Session expired")
    user = db.get(User, claims["sub"])
    if not user or user.token_version != claims.get("tv"):
        raise HTTPException(401, "Session expired")  # revoked by logout-all / role change
    return user


def require_role(role: str):
    def dep(user: User = Depends(current_user)) -> User:
        if not user.has(role):
            raise HTTPException(403, "Not allowed")
        return user
    return dep


def not_found() -> HTTPException:
    # Same answer for "does not exist" and "belongs to someone else": no id enumeration.
    return HTTPException(404, "Not found")


# ------------------------------------------------------------------ Firebase ID token check (prod auth)
_jwks = None


def verify_firebase_token(id_token: str) -> dict:
    global _jwks
    if not settings.firebase_project_id:
        raise HTTPException(500, "Auth not configured")
    if _jwks is None:
        _jwks = jwt.PyJWKClient("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")
    try:
        key = _jwks.get_signing_key_from_jwt(id_token).key
        return jwt.decode(
            id_token, key, algorithms=["RS256"], audience=settings.firebase_project_id,
            issuer=f"https://securetoken.google.com/{settings.firebase_project_id}",
        )
    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid sign-in")


# ------------------------------------------------------------------ rate limiting
# In-memory sliding window. With several server instances use Redis instead (same interface).
_hits: dict[str, deque] = defaultdict(deque)
LIMITS = {"auth": (20, 60), "otp_phone": (5, 900), "write": (30, 60), "job": (10, 60), "upload": (20, 60), "read": (120, 60)}


def rate_limit(bucket: str):
    def dep(request: Request, authorization: str = Header(default="")):
        limit, window = LIMITS[bucket]
        who = authorization[-24:] if authorization else (request.client.host if request.client else "anon")
        key = f"{bucket}:{who}"
        q, t = _hits[key], time.monotonic()
        while q and q[0] < t - window:
            q.popleft()
        if len(q) >= limit:
            raise HTTPException(429, "Too many requests")
        q.append(t)
    return dep


def hit_or_429(bucket: str, who: str) -> None:
    """Rate limit on an arbitrary key (e.g. per phone number for OTP guessing)."""
    limit, window = LIMITS[bucket]
    q, t = _hits[f"{bucket}:{who}"], time.monotonic()
    while q and q[0] < t - window:
        q.popleft()
    if len(q) >= limit:
        raise HTTPException(429, "Too many attempts — try again later")
    q.append(t)


def reset_rate_limits() -> None:
    _hits.clear()


# ------------------------------------------------------------------ signed media URLs
def sign_media(asset_id: str, user_id: str, ttl: int | None = None) -> str:
    exp = int(time.time()) + (ttl or settings.signed_url_ttl_seconds)
    sig = hmac.new(settings.url_signing_secret.encode(), f"{asset_id}|{user_id}|{exp}".encode(), hashlib.sha256).hexdigest()
    return f"/media/{asset_id}?u={user_id}&e={exp}&s={sig}"


def check_media_sig(asset_id: str, user_id: str, exp: int, sig: str) -> bool:
    if exp < time.time():
        return False
    good = hmac.new(settings.url_signing_secret.encode(), f"{asset_id}|{user_id}|{exp}".encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(good, sig)


# ------------------------------------------------------------------ encryption at rest (measurements)
def _fernet() -> Fernet:
    key = settings.data_key
    if not key:  # dev only: derive from JWT secret so data survives restarts in one run
        key = base64.urlsafe_b64encode(hashlib.sha256(("dev-" + settings.jwt_secret).encode()).digest()).decode()
    return Fernet(key.encode())


def encrypt(text: str) -> str:
    return _fernet().encrypt(text.encode()).decode()


def decrypt(token: str) -> str:
    return _fernet().decrypt(token.encode()).decode()


# ------------------------------------------------------------------ image sanitising
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}


def sanitize_image(raw: bytes, max_side: int = 2048, min_side: int = 256) -> bytes:
    """Check real file type from the bytes (not the name), drop EXIF/GPS, re-encode. Raises ValueError."""
    if len(raw) > settings.max_upload_bytes:
        raise ValueError("Image too large")
    try:
        Image.MAX_IMAGE_PIXELS = 40_000_000  # decompression-bomb guard
        img = Image.open(io.BytesIO(raw))
        if img.format not in ALLOWED_FORMATS:
            raise ValueError("Only JPEG, PNG or WEBP images")
        img.load()
    except ValueError:
        raise
    except Exception:
        raise ValueError("Not a valid image")
    img = ImageOps.exif_transpose(img).convert("RGB")
    if min(img.size) < min_side:
        raise ValueError("Image resolution too low")
    img.thumbnail((max_side, max_side))
    out = io.BytesIO()
    img.save(out, "JPEG", quality=90)  # fresh file: no metadata carried over
    return out.getvalue()
