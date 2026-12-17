"""Shared helpers for the agents: HTTP probes with retries, the synthetic monitor account, repository files."""
import os
import re
import time
from dataclasses import dataclass

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import User
from ..security import issue_token
from .config import ops_settings

MONITOR_EMAIL = "ops-monitor@dressmate.invalid"  # .invalid can never receive mail or belong to a real person
UA = "DressmateOpsMonitor/1.0"


@dataclass
class Probe:
    ok: bool
    status: int | None
    ms: int
    attempts: int
    error: str = ""
    body: bytes = b""
    headers: dict | None = None


def http(method: str, url: str, retries: int = 2, timeout: float = 15, ok_codes: tuple = (200,), **kw) -> Probe:
    """Request with retries on timeouts, connection errors and 5xx (transient). 4xx is an answer, not retried."""
    headers = {"User-Agent": UA, **kw.pop("headers", {})}
    last = Probe(False, None, 0, 0)
    for attempt in range(1, retries + 2):
        t0 = time.monotonic()
        try:
            r = httpx.request(method, url, timeout=timeout, headers=headers, follow_redirects=True, **kw)
            ms = int((time.monotonic() - t0) * 1000)
            last = Probe(r.status_code in ok_codes, r.status_code, ms, attempt, "" if r.status_code in ok_codes else f"HTTP {r.status_code}",
                         r.content[:2_000_000], dict(r.headers))
            if r.status_code < 500:
                return last
        except httpx.TimeoutException:
            last = Probe(False, None, int((time.monotonic() - t0) * 1000), attempt, "timed out")
        except httpx.HTTPError as e:
            last = Probe(False, None, int((time.monotonic() - t0) * 1000), attempt, type(e).__name__)
        if attempt <= retries:
            time.sleep(min(2 * attempt, 5))
    return last


def monitor_user(db: Session) -> User:
    """A real account the uptime agent signs in as for end-to-end checks. It holds no money and no photos it keeps."""
    u = db.scalar(select(User).where(User.email == MONITOR_EMAIL))
    if not u:
        u = User(email=MONITOR_EMAIL, name="Ops monitor", roles="monitor")
        db.add(u)
        db.flush()
    return u


def monitor_headers(db: Session) -> dict:
    h = {"Authorization": "Bearer " + issue_token(monitor_user(db))}
    if ops_settings.cron_secret:
        h["X-Ops-Probe"] = ops_settings.cron_secret  # lets the monitor's own writes through App Check
    return h


def repo_root() -> str | None:
    """The deploy on Render is a full clone of the repo; the server folder sits inside it."""
    here = os.path.dirname(os.path.abspath(__file__))
    root = os.path.abspath(os.path.join(here, "..", "..", ".."))
    return root if os.path.exists(os.path.join(root, "app.json")) else None


def repo_file(rel: str) -> tuple[bytes | None, str]:
    """A file of the app's own repository: from the deployed copy if present, else from the public GitHub repo at the
    running commit (or the default branch). Returns (content, where it came from)."""
    root = repo_root()
    if root:
        p = os.path.join(root, rel)
        if os.path.exists(p):
            with open(p, "rb") as f:
                return f.read(), "deployed copy"
    ref = ops_settings.release if re.fullmatch(r"[0-9a-f]{7,40}", ops_settings.release or "") else "main"
    r = http("GET", f"https://raw.githubusercontent.com/{ops_settings.github_repo}/{ref}/{rel}", retries=1, timeout=20)
    return (r.body, f"GitHub ({ref[:7]})") if r.ok else (None, f"not found ({r.error})")
