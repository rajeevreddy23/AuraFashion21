"""Alerts to the administrator. Every alert is also kept in ops_notifications, so the Command Center shows it
even when no outside channel is connected (and says so instead of claiming it was sent)."""
import logging

import httpx
from sqlalchemy.orm import Session

from .capture import scrub
from .config import ops_settings
from .models import OpsNotification

log = logging.getLogger("dressmate.ops")


def channels_status() -> dict[str, bool]:
    return {"telegram": bool(ops_settings.telegram_token and ops_settings.telegram_chat),
            "webhook": bool(ops_settings.webhook_url.startswith("https://")),
            "email": bool(ops_settings.resend_key and ops_settings.alert_email)}


def _send_telegram(text: str) -> str:
    r = httpx.post(f"https://api.telegram.org/bot{ops_settings.telegram_token}/sendMessage",
                   json={"chat_id": ops_settings.telegram_chat, "text": text[:4000], "disable_web_page_preview": True}, timeout=10)
    return "sent" if r.status_code < 300 else f"failed (HTTP {r.status_code})"


def _send_webhook(text: str) -> str:
    # "text" for Slack-style hooks, "content" for Discord
    r = httpx.post(ops_settings.webhook_url, json={"text": text[:3500], "content": text[:1900]}, timeout=10)
    return "sent" if r.status_code < 300 else f"failed (HTTP {r.status_code})"


def _send_email(subject: str, text: str) -> str:
    r = httpx.post("https://api.resend.com/emails", headers={"Authorization": f"Bearer {ops_settings.resend_key}"},
                   json={"from": ops_settings.alert_from, "to": [ops_settings.alert_email], "subject": subject[:150],
                         "text": text[:20000]}, timeout=15)
    return "sent" if r.status_code < 300 else f"failed (HTTP {r.status_code})"


def send(db: Session, severity: str, subject: str, body: str) -> OpsNotification:
    subject, body = scrub(subject, 200), scrub(body, 20000)
    text = f"[Dressmate {severity.upper()}] {subject}\n\n{body}"
    on = channels_status()
    result: dict[str, str] = {}
    for name, fn in (("telegram", lambda: _send_telegram(text)), ("webhook", lambda: _send_webhook(text)),
                     ("email", lambda: _send_email(f"[Dressmate {severity.upper()}] {subject}", body))):
        if not on[name]:
            result[name] = "not connected"
            continue
        try:
            result[name] = fn()
        except httpx.HTTPError as e:
            result[name] = f"failed ({type(e).__name__})"
    if not any(on.values()):
        result["note"] = "No alert channel connected: shown in the Command Center only"
    n = OpsNotification(severity=severity, subject=subject, body=body, channels=result)
    db.add(n)
    db.flush()
    if any(v.startswith("failed") for v in result.values()):
        log.warning("ops alert delivery failed: %s", {k: v for k, v in result.items() if v.startswith("failed")})
    return n
