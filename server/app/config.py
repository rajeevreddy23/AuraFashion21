"""All settings come from environment variables. Secrets are never hard-coded and never sent to the app."""
import os
import secrets


def _env(name: str, default: str = "") -> str:
    return os.environ.get(name, default)


def _normalize_db_url(url: str) -> str:
    """Hosts such as Neon and Render hand out postgres:// or postgresql:// links. SQLAlchemy reads those as the
    psycopg2 driver, which is not installed, so the server would crash on start. Point them at psycopg 3."""
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url


class Settings:
    def __init__(self) -> None:
        self.env = _env("APP_ENV", "dev")  # dev | prod
        self.database_url = _normalize_db_url(_env("DATABASE_URL", "sqlite:///./aura.db"))
        self.media_dir = _env("MEDIA_DIR", "./media")
        # Lasting photo storage on any S3-compatible bucket (Cloudflare R2, AWS S3, Backblaze B2).
        # Without these, photos go to MEDIA_DIR on local disk, which free hosts wipe on every restart.
        self.s3_bucket = _env("S3_BUCKET")
        self.s3_endpoint = _env("S3_ENDPOINT")  # R2: https://<account id>.r2.cloudflarestorage.com
        self.s3_access_key_id = _env("S3_ACCESS_KEY_ID")
        self.s3_secret_access_key = _env("S3_SECRET_ACCESS_KEY")
        self.s3_region = _env("S3_REGION", "auto")
        # JWT for our own sessions. In prod this MUST be set (32+ random bytes).
        self.jwt_secret = _env("JWT_SECRET") or (secrets.token_urlsafe(48) if self.env != "prod" else "")
        self.jwt_ttl_minutes = int(_env("JWT_TTL_MINUTES", "720"))
        # Separate key for signed media URLs, so leaking one does not leak the other.
        self.url_signing_secret = _env("URL_SIGNING_SECRET") or (secrets.token_urlsafe(48) if self.env != "prod" else "")
        self.signed_url_ttl_seconds = int(_env("SIGNED_URL_TTL", "600"))
        # Fernet key (urlsafe base64, 32 bytes) for measurements / addresses at rest.
        self.data_key = _env("DATA_ENCRYPTION_KEY")
        # auth: "dev" accepts OTP 123456 (never in prod); "firebase" verifies Firebase ID tokens.
        self.auth_mode = _env("AUTH_MODE", "dev")
        # Demo sign-in code. On a laptop it defaults to 123456; on a hosted server (Render sets RENDER=true)
        # there is NO default: without DEV_OTP set, demo sign-in is switched off. Never a guessable code online.
        self.dev_otp = _env("DEV_OTP", "" if _env("RENDER", "") else "123456")
        # Running on a real host (Render, Vercel, Fly, or prod): demo shortcuts such as the shared test
        # payment secret are switched off even when APP_ENV is still "dev".
        self.hosted = self.env == "prod" or any(_env(k) for k in ("RENDER", "VERCEL", "FLY_APP_NAME", "K_SERVICE"))
        # Phones allowed to open staff (boutique/admin) accounts through demo sign-in. Empty = none.
        self.dev_staff_phones = {p.strip() for p in _env("DEV_STAFF_PHONES", "").split(",") if p.strip()}
        self.firebase_project_id = _env("FIREBASE_PROJECT_ID")
        # App Check (proves calls come from the real Dressmate site): off | monitor (log only) | enforce (reject)
        self.firebase_project_number = _env("FIREBASE_PROJECT_NUMBER")
        self.appcheck_mode = _env("APPCHECK_MODE", "off")
        # Boutique and admin pages need 2-step login (Firebase TOTP) when on
        self.staff_mfa_required = _env("STAFF_MFA_REQUIRED", "0") == "1"
        # payments
        self.razorpay_key_id = _env("RAZORPAY_KEY_ID")
        self.razorpay_key_secret = _env("RAZORPAY_KEY_SECRET")
        self.razorpay_webhook_secret = _env("RAZORPAY_WEBHOOK_SECRET")
        # AI providers: "mock" until keys are set
        self.provider_mode = _env("PROVIDER_MODE", "mock")  # mock | live
        self.fal_key = _env("FAL_KEY")
        self.pixelapi_key = _env("PIXELAPI_KEY")
        # FASHN direct (api.fashn.ai). When set, design / HD try-on use it before the fal.ai route.
        self.fashn_api_key = _env("FASHN_API_KEY")
        self.fashn_model = _env("FASHN_MODEL", "tryon-v1.6")
        # Any low-cost try-on API, plugged in without code: POST JSON {person_image, garment_image, category}
        # (data URIs) with "Authorization: Bearer <key>", answering {image_url} or {image_base64}.
        self.budget_tryon_url = _env("BUDGET_TRYON_URL")
        self.budget_tryon_key = _env("BUDGET_TRYON_KEY")
        self.budget_tryon_cost_usd = float(_env("BUDGET_TRYON_COST_USD", "0.03") or 0.03)
        # Pro Studio AI integrations (see docs/API_SETUP.md). Each one is off until its key is set.
        self.anthropic_api_key = _env("ANTHROPIC_API_KEY")
        self.anthropic_model = _env("ANTHROPIC_MODEL", "claude-sonnet-5-5")
        self.openai_api_key = _env("OPENAI_API_KEY")
        self.openai_model = _env("OPENAI_MODEL")
        self.openai_base_url = _env("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
        self.meshy_api_key = _env("MESHY_API_KEY")
        self.fal_texture_model = _env("FAL_TEXTURE_MODEL", "fal-ai/flux/dev")
        self.fal_render_model = _env("FAL_RENDER_MODEL", "fal-ai/flux-pro/kontext")
        self.fal_cutout_model = _env("FAL_CUTOUT_MODEL", "fal-ai/birefnet")
        # live AI calls spend the owner's API credit: only signed-in users with the studio unlocked, capped per hour
        # owner's choice (Dec 2026): every premium feature is free for every user; AI spend stays gated below
        self.premium_free = _env("PREMIUM_FREE", "1") == "1"
        self.ai_requires_unlock = _env("AI_REQUIRES_UNLOCK", "1") == "1"
        self.ai_per_hour = int(_env("AI_PER_HOUR", "20"))
        # behind Render/Vercel the client IP is in X-Forwarded-For; only trust it when we know a proxy sets it
        self.trust_proxy = _env("TRUST_PROXY", "0") == "1"
        # how many proxies append to X-Forwarded-For in front of the app (Render: Cloudflare edge + Render = 2)
        self.trust_proxy_hops = max(1, int(_env("TRUST_PROXY_HOPS", "2")))
        self.cors_origins = [o for o in _env("CORS_ORIGINS", "http://localhost:8081").split(",") if o]
        self.max_upload_bytes = int(_env("MAX_UPLOAD_BYTES", str(8 * 1024 * 1024)))
        self.job_timeout_seconds = int(_env("JOB_TIMEOUT_SECONDS", "120"))
        self.result_retention_hours = int(_env("RESULT_RETENTION_HOURS", "24"))

    @property
    def media_in_bucket(self) -> bool:
        return bool(self.s3_bucket and self.s3_endpoint and self.s3_access_key_id and self.s3_secret_access_key)

    def validate(self) -> None:
        if self.env == "prod":
            missing = [n for n, v in {
                "JWT_SECRET": self.jwt_secret, "URL_SIGNING_SECRET": self.url_signing_secret,
                "DATA_ENCRYPTION_KEY": self.data_key, "RAZORPAY_KEY_ID": self.razorpay_key_id,
                "RAZORPAY_KEY_SECRET": self.razorpay_key_secret, "RAZORPAY_WEBHOOK_SECRET": self.razorpay_webhook_secret,
            }.items() if not v]
            if missing:
                raise RuntimeError(f"Missing required secrets in prod: {', '.join(missing)}")
            if self.auth_mode != "firebase":
                raise RuntimeError("AUTH_MODE must be 'firebase' in prod (dev OTP is disabled)")
            if self.appcheck_mode not in ("off", "monitor", "enforce"):
                raise RuntimeError("APPCHECK_MODE must be off, monitor or enforce")
            if self.appcheck_mode != "off" and not self.firebase_project_number:
                raise RuntimeError("APPCHECK_MODE needs FIREBASE_PROJECT_NUMBER")
            if self.database_url.startswith("sqlite"):
                raise RuntimeError("Use PostgreSQL in prod")
            if not self.media_in_bucket:
                raise RuntimeError("Set S3_BUCKET, S3_ENDPOINT, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY in prod: "
                                   "photos on local disk are lost when the server restarts")
            weak = [n for n, v in {"JWT_SECRET": self.jwt_secret, "URL_SIGNING_SECRET": self.url_signing_secret}.items() if len(v) < 32]
            if weak:
                raise RuntimeError(f"Secrets too short (need 32+ random characters): {', '.join(weak)}")
            if self.jwt_secret == self.url_signing_secret:
                raise RuntimeError("JWT_SECRET and URL_SIGNING_SECRET must be different")
            bad = [o for o in self.cors_origins if o == "*" or not o.startswith("https://")]
            if bad:
                raise RuntimeError(f"CORS_ORIGINS in prod must be https:// sites, not: {', '.join(bad)}")


settings = Settings()
