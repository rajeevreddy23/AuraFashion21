"""Settings for the operations system. Every integration is optional: without its setting the Command Center shows
NOT CONNECTED for it instead of pretending the check ran."""
import os

from ..config import settings as app_settings


def _env(name: str, default: str = "") -> str:
    return os.environ.get(name, default).strip()


def _float(name: str) -> float | None:
    try:
        v = _env(name)
        return float(v) if v else None
    except ValueError:
        return None


class OpsSettings:
    def __init__(self) -> None:
        self.enabled = _env("OPS_ENABLED", "0" if app_settings.env == "test" else "1") == "1"
        self.tz = _env("OPS_TZ", "Asia/Kolkata")
        # the public website (Vercel) and this API's own public address (Render sets RENDER_EXTERNAL_URL itself)
        self.site_url = _env("OPS_SITE_URL", "https://aura-fashion-hazel.vercel.app").rstrip("/")
        self.self_url = (_env("OPS_SELF_URL") or _env("RENDER_EXTERNAL_URL")).rstrip("/")
        # shared secret for /ops/tick (an outside scheduler such as GitHub Actions wakes the server) and for the
        # monitor's own test calls through App Check. Empty = /ops/tick is switched off.
        self.cron_secret = _env("OPS_CRON_SECRET")
        self.release = (_env("RENDER_GIT_COMMIT") or _env("OPS_RELEASE") or "local")[:12]
        # alerts
        self.telegram_token = _env("OPS_TELEGRAM_BOT_TOKEN")
        self.telegram_chat = _env("OPS_TELEGRAM_CHAT_ID")
        self.webhook_url = _env("OPS_ALERT_WEBHOOK_URL")  # Slack / Discord / any JSON webhook
        self.resend_key = _env("OPS_RESEND_API_KEY")
        self.alert_email = _env("OPS_ALERT_EMAIL")
        self.alert_from = _env("OPS_ALERT_FROM", "Dressmate Ops <onboarding@resend.dev>")
        # GitHub (repo is public, so reading needs no token; issues need one)
        self.github_repo = _env("OPS_GITHUB_REPO", "rajeevreddy23/AuraFashion21")
        self.github_token = _env("OPS_GITHUB_TOKEN")
        # AI spend limits in US dollars (estimates from the engine prices in providers.py / pricing.py)
        self.ai_daily_limit_usd = _float("OPS_AI_DAILY_LIMIT_USD")
        self.ai_monthly_limit_usd = _float("OPS_AI_MONTHLY_LIMIT_USD")
        # backups
        self.backup_max_rows = int(_env("OPS_BACKUP_MAX_ROWS", "300000"))
        self.backup_keep_days = int(_env("OPS_BACKUP_KEEP_DAYS", "30"))
        # outside services with no integration yet: shown as NOT CONNECTED until their keys exist
        self.neon_api_key = _env("NEON_API_KEY")
        self.render_api_key = _env("RENDER_API_KEY")
        self.play_service_account = _env("GOOGLE_PLAY_SERVICE_ACCOUNT_JSON")
        self.appstore_key = _env("APP_STORE_CONNECT_KEY")
        self.sentry_dsn = _env("SENTRY_DSN")
        self.tick_seconds = int(_env("OPS_TICK_SECONDS", "30"))


ops_settings = OpsSettings()
