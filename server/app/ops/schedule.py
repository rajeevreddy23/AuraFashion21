"""Time-zone aware schedules. Stored per agent as JSON so the admin can change them from the Command Center.

  {"type": "interval", "minutes": 60}
  {"type": "daily", "at": "02:00"}             (in OPS_TZ, Asia/Kolkata by default)
  {"type": "weekly", "day": 0, "at": "10:00"}  (day 0 = Monday)
All database times are naive UTC, like the rest of the app."""
from datetime import datetime, timedelta, timezone

from .config import ops_settings

try:
    from zoneinfo import ZoneInfo
except ImportError:  # pragma: no cover
    ZoneInfo = None  # type: ignore[assignment]

DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def tzinfo(name: str | None = None):
    name = name or ops_settings.tz
    try:
        return ZoneInfo(name)  # type: ignore[misc]
    except Exception:
        # no time-zone database on this machine: India has no daylight saving, so a fixed offset is exact
        return timezone(timedelta(hours=5, minutes=30)) if name == "Asia/Kolkata" else timezone.utc


def validate(s: dict) -> dict:
    t = s.get("type")
    if t == "interval":
        m = int(s.get("minutes", 0))
        if not 5 <= m <= 7 * 24 * 60:
            raise ValueError("Interval must be between 5 minutes and 7 days")
        return {"type": "interval", "minutes": m}
    at = str(s.get("at", ""))
    try:
        hh, mm = (int(x) for x in at.split(":"))
        assert 0 <= hh < 24 and 0 <= mm < 60
    except Exception:
        raise ValueError("Time must look like 09:30")
    if t == "daily":
        return {"type": "daily", "at": f"{hh:02d}:{mm:02d}"}
    if t == "weekly":
        d = int(s.get("day", 0))
        if not 0 <= d <= 6:
            raise ValueError("Day must be 0 (Monday) to 6 (Sunday)")
        return {"type": "weekly", "day": d, "at": f"{hh:02d}:{mm:02d}"}
    raise ValueError("Schedule type must be interval, daily or weekly")


def period(s: dict) -> timedelta:
    if s.get("type") == "interval":
        return timedelta(minutes=int(s["minutes"]))
    return timedelta(days=1) if s.get("type") == "daily" else timedelta(days=7)


def next_after(s: dict, after: datetime) -> datetime:
    """First scheduled time strictly after `after` (naive UTC in, naive UTC out)."""
    if s.get("type") == "interval":
        return after + timedelta(minutes=int(s["minutes"]))
    tz = tzinfo()
    local = after.replace(tzinfo=timezone.utc).astimezone(tz)
    hh, mm = (int(x) for x in s["at"].split(":"))
    cand = local.replace(hour=hh, minute=mm, second=0, microsecond=0)
    if s["type"] == "weekly":
        cand += timedelta(days=(int(s["day"]) - cand.weekday()) % 7)
        while cand <= local:
            cand += timedelta(days=7)
    else:
        while cand <= local:
            cand += timedelta(days=1)
    return cand.astimezone(timezone.utc).replace(tzinfo=None)


def describe(s: dict) -> str:
    if s.get("type") == "interval":
        m = int(s["minutes"])
        return f"Every {m // 60} hours" if m % 60 == 0 and m >= 120 else ("Every hour" if m == 60 else f"Every {m} minutes")
    if s.get("type") == "daily":
        return f"Daily at {s['at']} ({ops_settings.tz})"
    return f"Weekly, {DAYS[int(s['day'])]} at {s['at']} ({ops_settings.tz})"
