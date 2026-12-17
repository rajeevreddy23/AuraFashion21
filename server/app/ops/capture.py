"""Collects raw signals in memory (cheap, never blocks a request) and writes them to ops_events on each scheduler tick.

Sources: ERROR log records (server errors with stack), the security log, AI tool calls, denied requests (401/403)
and errors the app reports from users' browsers. Everything is scrubbed: no tokens, keys, emails or phone numbers."""
import hashlib
import logging
import re
import threading
import traceback
from collections import deque

from .config import ops_settings

_MAX = 5000
_queue: deque = deque(maxlen=_MAX)  # oldest dropped first if the database is unreachable for a long time
_lock = threading.Lock()
dropped = 0

_SCRUB = [
    (re.compile(r"Bearer\s+[A-Za-z0-9._\-]+"), "Bearer [token]"),
    (re.compile(r"eyJ[A-Za-z0-9_\-]{8,}\.[A-Za-z0-9_\-]{8,}\.[A-Za-z0-9_\-]+"), "[jwt]"),
    (re.compile(r"(?i)(sk|pk|rk|rzp)_(live|test)_[A-Za-z0-9]+"), "[key]"),
    (re.compile(r"(?i)(key|secret|token|password|passwd|authorization)(\"?\s*[:=]\s*\"?)[^\s\",&]+"), r"\1\2[hidden]"),
    (re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}"), "[email]"),
    (re.compile(r"(?<!\d)(\+?91[\- ]?)?[6-9]\d{9}(?!\d)"), "[phone]"),
    (re.compile(r"postgres(ql)?(\+\w+)?://\S+"), "[database link]"),
    (re.compile(r"[A-Fa-f0-9]{32,}"), "[id]"),
]


def scrub(text: str, limit: int = 500) -> str:
    out = str(text or "")
    for rx, rep in _SCRUB:
        out = rx.sub(rep, out)
    return out[:limit]


def fingerprint(*parts: str) -> str:
    norm = "|".join(re.sub(r"\d+", "#", scrub(p, 300)) for p in parts)
    return hashlib.sha256(norm.encode()).hexdigest()[:32]


def record(kind: str, name: str = "", message: str = "", detail: dict | None = None, ip: str = "",
           fp: str | None = None, release: str | None = None) -> None:
    global dropped
    item = {"kind": kind[:20], "name": scrub(name, 80), "message": scrub(message), "detail": _scrub_dict(detail or {}),
            "ip": ip[:64], "fingerprint": fp or fingerprint(kind, name, message), "release": (release or ops_settings.release)[:40]}
    with _lock:
        if len(_queue) == _MAX:
            dropped += 1
        _queue.append(item)


def _scrub_dict(d: dict, depth: int = 0) -> dict:
    out = {}
    for k, v in list(d.items())[:30]:
        if isinstance(v, dict) and depth < 2:
            out[str(k)[:40]] = _scrub_dict(v, depth + 1)
        elif isinstance(v, (int, float, bool)) or v is None:
            out[str(k)[:40]] = v
        else:
            out[str(k)[:40]] = scrub(str(v), 1500)
    return out


def drain() -> list[dict]:
    with _lock:
        items = list(_queue)
        _queue.clear()
    return items


def pending() -> int:
    return len(_queue)


class _ErrorHandler(logging.Handler):
    """ERROR and above from the app's loggers become server_error events with a short, scrubbed stack."""

    def emit(self, rec: logging.LogRecord) -> None:
        try:
            if rec.name.startswith("dressmate.security"):
                return
            name, frames, where = "Error", [], ""
            if rec.exc_info and rec.exc_info[0]:
                name = rec.exc_info[0].__name__
                tb = traceback.extract_tb(rec.exc_info[2])[-6:]
                frames = [f"{f.filename.rsplit('/', 2)[-1]}:{f.lineno} {f.name}" for f in tb]
                app_frames = [f for f in tb if "/app/" in f.filename.replace("\\", "/")]
                last = (app_frames or tb or [None])[-1]
                where = f"{last.filename.rsplit('/', 1)[-1]}:{last.name}" if last else ""
                msg = f"{rec.getMessage()} | {rec.exc_info[1]}"
            else:
                msg = rec.getMessage()
            record("server_error", name, msg, {"logger": rec.name, "where": where, "stack": "\n".join(frames)},
                   fp=fingerprint("server_error", name, where or msg))
        except Exception:  # a logging handler must never raise
            pass


_SEC_RX = re.compile(r"^(\w+)(.*)$")


class _SecurityHandler(logging.Handler):
    """Security log lines such as 'signin_failed phone=******1234 ip=1.2.3.4' become security events."""

    def emit(self, rec: logging.LogRecord) -> None:
        try:
            text = rec.getMessage()
            m = _SEC_RX.match(text)
            event = m.group(1) if m else "security"
            fields = dict(re.findall(r"(\w+)=(\S+)", text))
            ip = fields.pop("ip", "")
            record("security", event, text, fields, ip=ip, fp=fingerprint("security", event))
        except Exception:
            pass


_installed = False


def install() -> None:
    global _installed
    if _installed:
        return
    _installed = True
    eh = _ErrorHandler(level=logging.ERROR)
    for name in ("dressmate", "uvicorn.error", "app"):
        logging.getLogger(name).addHandler(eh)
    sh = _SecurityHandler(level=logging.INFO)
    sec = logging.getLogger("dressmate.security")
    sec.addHandler(sh)
    if sec.level == logging.NOTSET or sec.level > logging.WARNING:
        sec.setLevel(logging.WARNING)
