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


def issue_token(user: User, mfa: bool = False) -> str:
    """Our session token. `mfa` records that this login used 2-step (needed for staff pages when required)."""
    exp = datetime.now(timezone.utc) + timedelta(minutes=settings.jwt_ttl_minutes)
    return jwt.encode({"sub": user.id, "tv": user.token_version, "exp": exp, "iss": "aura", "mfa": bool(mfa)},
                      settings.jwt_secret, algorithm=ALGO)


def current_user(authorization: str = Header(default=""), db: Session = Depends(get_db)) -> User:
    if not authorization.startswith("Bearer "):
        raise HTTPException(401, "Not signed in")
    try:
        claims = jwt.decode(authorization[7:4096], settings.jwt_secret, algorithms=[ALGO], issuer="aura",
                            options={"require": ["exp", "sub", "iss"]})
    except jwt.PyJWTError:
        raise HTTPException(401, "Session expired")
    user = db.get(User, claims["sub"])
    if not user or user.token_version != claims.get("tv") or user.roles == "deleted":
        raise HTTPException(401, "Session expired")  # revoked by logout-all / role change / password change
    user.session_mfa = bool(claims.get("mfa"))  # plain attribute, not stored
    return user


def require_role(role: str):
    def dep(user: User = Depends(current_user)) -> User:
        if not user.has(role):
            raise HTTPException(403, "Not allowed")
        if settings.staff_mfa_required and role in ("boutique", "admin") and not getattr(user, "session_mfa", False):
            raise HTTPException(403, "Turn on 2-step login to use this")
        return user
    return dep


def verified_user(user: User = Depends(current_user)) -> User:
    """Paying or ordering needs a confirmed contact: a phone (OTP-checked) or a verified email."""
    if not user.phone and not user.email:
        raise HTTPException(403, "Verify your email first")
    return user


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
        claims = jwt.decode(
            id_token, key, algorithms=["RS256"], audience=settings.firebase_project_id,
            issuer=f"https://securetoken.google.com/{settings.firebase_project_id}",
            options={"require": ["exp", "iat", "sub", "aud", "iss"]}, leeway=30,
        )
    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid sign-in")
    # Firebase rules: sub is the user id (non-empty, max 128); auth_time must not be in the future
    if not claims.get("sub") or len(str(claims["sub"])) > 128 or float(claims.get("auth_time", 0)) > time.time() + 60:
        raise HTTPException(401, "Invalid sign-in")
    return claims


# ------------------------------------------------------------------ signed ids (bind a third-party task to its owner)
def sign_owned_id(raw_id: str, user_id: str) -> str:
    sig = hmac.new(settings.url_signing_secret.encode(), f"task|{raw_id}|{user_id}".encode(), hashlib.sha256).hexdigest()[:24]
    return f"{raw_id}.{sig}"


def unsign_owned_id(token: str, user_id: str) -> str | None:
    raw_id, _, sig = token.rpartition(".")
    if not raw_id or not hmac.compare_digest(sign_owned_id(raw_id, user_id), token):
        return None
    return raw_id


# ------------------------------------------------------------------ Firebase App Check
_appcheck_jwks = None


def verify_app_check(token: str) -> dict:
    """Checks an App Check token (header X-Firebase-AppCheck): RS256, our project, not expired. Raises ValueError."""
    global _appcheck_jwks
    if not token or len(token) > 4096:
        raise ValueError("missing")
    if _appcheck_jwks is None:
        _appcheck_jwks = jwt.PyJWKClient("https://firebaseappcheck.googleapis.com/v1/jwks", cache_keys=True, lifespan=21600)
    num = settings.firebase_project_number
    try:
        header = jwt.get_unverified_header(token)
        if header.get("alg") != "RS256" or header.get("typ") != "JWT":
            raise ValueError("bad header")
        key = _appcheck_jwks.get_signing_key_from_jwt(token).key
        return jwt.decode(token, key, algorithms=["RS256"], audience=f"projects/{num}",
                          issuer=f"https://firebaseappcheck.googleapis.com/{num}")
    except jwt.PyJWTError as e:
        raise ValueError(str(e)) from e


# ------------------------------------------------------------------ rate limiting
# In-memory sliding window. With several server instances use Redis instead (same interface).
_hits: dict[str, deque] = defaultdict(deque)
LIMITS = {"auth": (20, 60), "otp_phone": (5, 900), "write": (30, 60), "job": (10, 60), "upload": (20, 60), "read": (120, 60),
          "global": (600, 60)}
_MAX_KEYS = 50_000


def client_ip(request: Request) -> str:
    """Real caller IP, used for rate limits. Behind Render the TCP peer is the proxy.

    Proxies APPEND to X-Forwarded-For, so its first entry is whatever the caller typed and can be faked to dodge
    every per-IP limit. With TRUST_PROXY set we use CF-Connecting-IP (Cloudflare, in front of Render, overwrites
    it) or else the entry TRUST_PROXY_HOPS places from the right (Render: client, Cloudflare edge -> 2)."""
    if settings.trust_proxy:
        cf = request.headers.get("cf-connecting-ip", "").strip()
        if cf:
            return cf[:64]
        hops = [h.strip() for h in request.headers.get("x-forwarded-for", "").split(",") if h.strip()]
        if hops:
            return hops[-min(settings.trust_proxy_hops, len(hops))][:64]
    return request.client.host if request.client else "anon"


def _check(key: str, limit: int, window: int, message: str = "Too many requests") -> None:
    if len(_hits) > _MAX_KEYS:  # memory guard: drop idle buckets
        t0 = time.monotonic()
        for k in [k for k, q in _hits.items() if not q or q[-1] < t0 - 900]:
            _hits.pop(k, None)
    q, t = _hits[key], time.monotonic()
    while q and q[0] < t - window:
        q.popleft()
    if len(q) >= limit:
        raise HTTPException(429, message, headers={"Retry-After": str(window)})
    q.append(t)


def rate_limit(bucket: str):
    def dep(request: Request, authorization: str = Header(default="")):
        limit, window = LIMITS[bucket]
        ip = client_ip(request)
        # Sign-in is limited per IP only: sending a different made-up token each time must not reset the count.
        if bucket == "auth" or not authorization:
            who = ip
        else:
            who = ip + "|" + hashlib.sha256(authorization.encode()).hexdigest()[:20]
        _check(f"{bucket}:{who}", limit, window)
    return dep


def global_limit(request: Request) -> None:
    """Coarse per-IP ceiling across every endpoint (scraping / flooding guard)."""
    limit, window = LIMITS["global"]
    _check(f"global:{client_ip(request)}", limit, window)


def hit_or_429(bucket: str, who: str) -> None:
    """Rate limit on an arbitrary key (e.g. per phone number for OTP guessing)."""
    limit, window = LIMITS[bucket]
    _check(f"{bucket}:{who}", limit, window, "Too many attempts — try again later")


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
