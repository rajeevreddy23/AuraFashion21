"""AGENT 02: bugs and errors. Groups real error reports (server exceptions, and errors the app reports from users'
browsers and phones) by fingerprint, works out how often each happens, whether it is new and since which release,
and which screen and device it hits. A bug counts as fixed only after 24 hours with no new occurrence."""
from collections import Counter, defaultdict
from datetime import timedelta

from sqlalchemy import func, select

from ...models import Job, now
from ..config import ops_settings
from ..core import AgentDef, Ctx, Permission, register
from ..models import OpsEvent, OpsIssue

WINDOW_H = 3


def _device(ua: str) -> str:
    u = (ua or "").lower()
    if "android" in u:
        return "Android"
    if "iphone" in u or "ipad" in u:
        return "iPhone/iPad"
    if "mobile" in u:
        return "Other phone"
    return "Desktop" if u else "Unknown"


def run(ctx: Ctx) -> None:
    db = ctx.db
    t = now()
    since = ctx.agent.last_success_at or t - timedelta(hours=WINDOW_H)
    since = max(since, t - timedelta(days=2))
    events = list(db.scalars(select(OpsEvent).where(OpsEvent.kind.in_(["server_error", "client_error"]),
                                                    OpsEvent.created_at > since).order_by(OpsEvent.created_at)))
    groups: dict[str, list[OpsEvent]] = defaultdict(list)
    for e in events:
        groups[e.fingerprint].append(e)
    srv = sum(e.kind == "server_error" for e in events)
    cli = len(events) - srv
    ctx.check("Server errors", "ok" if srv == 0 else "warn", f"{srv} since {since:%d %b %H:%M} UTC", {"count": srv}, service="api")
    ctx.check("App errors on users' devices", "ok" if cli == 0 else "warn", f"{cli} reported by the app", {"count": cli},
              service="app")
    for fp, evs in sorted(groups.items(), key=lambda kv: -len(kv[1]))[:25]:
        first_ever = db.scalar(select(func.min(OpsEvent.created_at)).where(OpsEvent.fingerprint == fp))
        is_new = first_ever >= since
        e0 = evs[-1]
        releases = Counter(e.release or "unknown" for e in evs)
        screens = Counter((e.detail or {}).get("screen", "") for e in evs if e.kind == "client_error")
        devices = Counter(_device((e.detail or {}).get("ua", "")) for e in evs if e.kind == "client_error")
        users = len({(e.detail or {}).get("user") for e in evs if (e.detail or {}).get("user")})
        n = len(evs)
        sev = "high" if (e0.kind == "server_error" and n >= 5) or n >= 20 else "medium" if n >= 3 or is_new else "low"
        where = (e0.detail or {}).get("where") or (screens.most_common(1)[0][0] if screens else "")
        title = f"{'Server' if e0.kind == 'server_error' else 'App'} error: {e0.name} {('in ' + where) if where else ''}".strip()
        ctx.finding("err:" + fp, "api" if e0.kind == "server_error" else "app", sev, title,
                    {"occurrences_this_window": n, "first_seen_ever": f"{first_ever:%Y-%m-%d %H:%M} UTC",
                     "new": is_new, "message": e0.message, "releases": dict(releases), "screens": dict(screens),
                     "devices": dict(devices), "users_affected": users, "stack": (e0.detail or {}).get("stack", "")[:1200]},
                    "New since release " + (e0.release or "unknown") if is_new else "Seen before this window",
                    "Open the stack trace below; the top app frame is where it fails.")
        if ops_settings.github_token and is_new and sev in ("high", "medium"):
            ctx.action("github_issue", "B", f"Open a GitHub issue for: {title}", key=f"gh:{fp}",
                       params={"title": f"[ops] {title}"[:200],
                               "body": f"Seen {n} times since {since:%Y-%m-%d %H:%M} UTC.\n\nMessage: {e0.message}\n\n"
                                       f"Releases: {dict(releases)}\nScreens: {dict(screens)}\nDevices: {dict(devices)}\n\n"
                                       f"```\n{(e0.detail or {}).get('stack', '')[:3000]}\n```\n\nOpened by the Dressmate ops agent."},
                       issue_fp="err:" + fp)
    # verified fixes: an open bug with no occurrence for 24 h
    quiet_since = t - timedelta(hours=24)
    for issue in db.scalars(select(OpsIssue).where(OpsIssue.agent_id == "bugs", OpsIssue.status != "resolved",
                                                   OpsIssue.fingerprint.like("bugs:err:%"))):
        fp = issue.fingerprint.split("bugs:err:", 1)[1]
        if fp in groups:
            continue
        last = db.scalar(select(func.max(OpsEvent.created_at)).where(OpsEvent.fingerprint == fp))
        if last is None or last < quiet_since:
            ctx.clear("err:" + fp, f"Verified: no occurrence since {last:%Y-%m-%d %H:%M} UTC (24 h quiet)" if last
                      else "Verified: no occurrence recorded")
    # AI job failures (the engines' own errors)
    jobs = db.execute(select(Job.status, func.count()).where(Job.finished_at > since).group_by(Job.status)).all()
    st = dict(jobs)
    failed, ok = st.get("failed", 0), st.get("succeeded", 0)
    total = failed + ok
    if total and failed / total > 0.2 and failed >= 3:
        ctx.check("AI job failures", "fail", f"{failed} of {total} jobs failed", {"failed": failed, "total": total}, service="jobs")
        ctx.finding("job_failures", "jobs", "high", "Many AI jobs are failing", {"failed": failed, "total": total},
                    recommendation="See the AI agent's report for which engine fails; customers were refunded automatically.")
    else:
        ctx.check("AI job failures", "ok", f"{failed} of {total} jobs failed" if total else "No jobs finished in this window",
                  {"failed": failed, "total": total}, fp="job_failures" if total >= 3 else None, service="jobs")
    ctx.check("Error reporting from the app", "ok" if cli or db.scalar(select(func.count(OpsEvent.id)).where(
        OpsEvent.kind == "client_error")) else "warn",
        "Errors from users' devices are arriving" if cli else
        "No app error has ever arrived: fine if nothing broke, but the reporter only works once the app has the API address",
        service="app")
    ctx.check("Automatic fix branches and tests", "not_connected",
              "Not built: fixes are proposed in the issue, never pushed by the agent", service="code")
    if not ops_settings.github_token:
        ctx.check("GitHub issues for new bugs", "not_connected", "OPS_GITHUB_TOKEN not set", service="code")
    ctx.summary = f"{len(groups)} distinct errors, {len(events)} occurrences since {since:%d %b %H:%M} UTC"


register(AgentDef(
    id="bugs", number=2, name="Bug and Error Detection",
    description="Every 3 hours groups server errors and errors reported from users' devices, says how often each happens, "
                "whether it is new, on which release, screen and device, and keeps AI job failures in view. "
                "A bug is marked fixed only after 24 hours with no new occurrence.",
    schedule={"type": "interval", "minutes": 180}, fn=run, timeout=120,
    permissions=[Permission("github_issue", "B", "Open a GitHub issue for each new bug")],
    watches=["Server errors", "App errors on devices", "AI job failures"]))
