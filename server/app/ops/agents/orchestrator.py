"""CENTRAL ORCHESTRATOR. Watches the other agents (did each one run on time and succeed?), links problems that
different agents found on the same service at about the same time, keeps the operations tables tidy, and writes the
daily, weekly and monthly reports. It sends a report to the connected alert channels; with none connected the
report is kept in the Command Center only."""
import uuid
from collections import Counter, defaultdict
from datetime import datetime, timedelta

from sqlalchemy import delete, func, select

from .. import notify, schedule as SCH
from ..config import ops_settings
from ..core import SEVERITIES, AgentDef, Ctx, Permission, get_setting, load_agents, register
from ..models import OpsAction, OpsAgent, OpsBackup, OpsEvent, OpsIssue, OpsNotification, OpsReport, OpsRun
from ...models import now

REPORT_AT = (8, 30)  # local time


def _local(dt: datetime) -> datetime:
    from datetime import timezone
    return dt.replace(tzinfo=timezone.utc).astimezone(SCH.tzinfo(ops_settings.tz))


def health(ctx: Ctx) -> None:
    db = ctx.db
    t = now()
    for a in db.scalars(select(OpsAgent).order_by(OpsAgent.id)):
        if a.id == "orchestrator" or a.id not in load_agents():
            continue
        name = load_agents()[a.id].name
        fp = f"stale:{a.id}"
        if not a.enabled or a.paused:
            ctx.check(f"{name}", "warn", "Paused by an admin", service=f"agent:{a.id}")
            continue
        per = SCH.period(a.schedule)
        if a.last_success_at is None:
            ctx.check(name, "warn", "Has not completed a run yet", service=f"agent:{a.id}")
        elif a.last_success_at < t - per * 2 - timedelta(minutes=30):
            ctx.check(name, "fail", f"Last successful run {a.last_success_at:%Y-%m-%d %H:%M} UTC; it should run "
                      f"{SCH.describe(a.schedule)}", service=f"agent:{a.id}")
            ctx.finding(fp, f"agent:{a.id}", "high", f"{name} has stopped running",
                        {"last_success": f"{a.last_success_at:%Y-%m-%d %H:%M} UTC", "missed_runs": a.missed_runs,
                         "last_status": a.last_status},
                        "The server was asleep, down, or the agent keeps failing",
                        "Make sure something wakes the server (the hourly GitHub tick or a paid always-on plan).")
            ctx.action("restart_agent", "A", f"Run {name} again now", key=f"restart:{a.id}:{t:%Y%m%d%H}",
                       params={"agent_id": a.id}, issue_fp=fp)
        else:
            ctx.check(name, "ok", f"Last success {a.last_success_at:%d %b %H:%M} UTC, {a.missed_runs} missed slots so far",
                      {"missed": a.missed_runs}, fp=fp, service=f"agent:{a.id}")
    hb = get_setting(db, "external_tick") or {}
    if hb.get("at"):
        ctx.check("Outside wake-up calls", "ok", f"Last call from {hb.get('source', 'outside')} at {hb['at'][:16]} UTC",
                  service="scheduler")
    else:
        ctx.check("Outside wake-up calls", "not_connected",
                  "Nothing outside wakes the server when it sleeps: set OPS_CRON_SECRET on the server and the same value as "
                  "a GitHub Actions secret (the ops-tick workflow), or move to an always-on plan", service="scheduler")


def correlate(ctx: Ctx) -> None:
    db = ctx.db
    open_issues = list(db.scalars(select(OpsIssue).where(OpsIssue.status != "resolved", OpsIssue.agent_id != "orchestrator",
                                                        OpsIssue.last_seen > now() - timedelta(hours=6))))
    by_service = defaultdict(list)
    for i in open_issues:
        by_service[i.service].append(i)
    linked = 0
    for service, items in by_service.items():
        agents = {i.agent_id for i in items}
        if len(agents) < 2:
            continue
        items.sort(key=lambda i: i.first_seen)
        if (items[-1].first_seen - items[0].first_seen) > timedelta(minutes=60):
            continue
        cid = next((i.correlation_id for i in items if i.correlation_id), None) or uuid.uuid4().hex[:12]
        for i in items:
            i.correlation_id = cid
        linked += 1
        worst = max(items, key=lambda i: SEVERITIES.index(i.severity))
        ctx.finding(f"linked:{cid}", service, worst.severity, f"{len(items)} problems on {service} found by {len(agents)} agents "
                    "at about the same time", {"issues": [f"{i.agent_id}: {i.title}" for i in items], "correlation": cid},
                    f"Likely one cause: the earliest was '{items[0].title}'", "Fix the earliest problem first; the others may "
                    "clear by themselves, and each clears only when its own check passes again.")
    ctx.check("Linked problems", "ok" if not linked else "warn", f"{linked} groups of related problems", service="orchestrator")


def tidy(ctx: Ctx) -> None:
    db = ctx.db
    t = now()
    n1 = db.execute(delete(OpsEvent).where(OpsEvent.created_at < t - timedelta(days=30))).rowcount
    n2 = db.execute(delete(OpsRun).where(OpsRun.finished_at < t - timedelta(days=90))).rowcount
    n3 = db.execute(delete(OpsNotification).where(OpsNotification.created_at < t - timedelta(days=90))).rowcount
    ctx.say(f"tidied operations history: {n1} signals > 30 days, {n2} runs and {n3} alerts > 90 days")


def build_report(db, kind: str, start: datetime, end: datetime, period: str) -> tuple[dict, str]:
    agents = load_agents()
    runs = list(db.scalars(select(OpsRun).where(OpsRun.created_at >= start, OpsRun.created_at < end)))
    rs = Counter((r.agent_id, r.status) for r in runs)
    new = list(db.scalars(select(OpsIssue).where(OpsIssue.first_seen >= start, OpsIssue.first_seen < end)))
    resolved = list(db.scalars(select(OpsIssue).where(OpsIssue.resolved_at >= start, OpsIssue.resolved_at < end)))
    still = list(db.scalars(select(OpsIssue).where(OpsIssue.status != "resolved")))
    acts = list(db.scalars(select(OpsAction).where(OpsAction.created_at >= start, OpsAction.created_at < end)))
    pending = db.scalar(select(func.count(OpsAction.id)).where(OpsAction.status == "pending_approval")) or 0
    nc = set()
    for a in db.scalars(select(OpsAgent)):
        last = db.scalar(select(OpsRun).where(OpsRun.agent_id == a.id, OpsRun.status == "succeeded")
                         .order_by(OpsRun.finished_at.desc()))
        for c in (last.checks if last else []) or []:
            if c["status"] == "not_connected":
                nc.add(c["name"])
    ai = db.scalar(select(OpsRun).where(OpsRun.agent_id == "ai_quality", OpsRun.status == "succeeded")
                   .order_by(OpsRun.finished_at.desc()))
    spend = next((c.get("metrics", {}) for c in (ai.checks if ai else []) or [] if c["name"] == "AI spend"), {})
    bk = db.scalar(select(OpsBackup).order_by(OpsBackup.created_at.desc()))
    body = {
        "period": period, "kind": kind,
        "agents": {aid: {"name": a.name, "succeeded": rs[(aid, "succeeded")], "failed": rs[(aid, "failed")]} for aid, a in agents.items()},
        "issues_new": [{"severity": i.severity, "title": i.title, "agent": i.agent_id} for i in new][:50],
        "issues_resolved": [{"title": i.title, "verification": i.verification} for i in resolved][:50],
        "issues_open": Counter(i.severity for i in still),
        "actions": Counter(f"{a.kind}:{a.status}" for a in acts), "pending_approvals": pending,
        "ai_spend_usd": spend, "backup": {"status": bk.status, "at": f"{bk.created_at:%Y-%m-%d %H:%M}",
                                          "restore": bk.restore_result} if bk else None,
        "not_connected": sorted(nc),
    }
    lines = [f"Dressmate operations report ({kind}, {period})", ""]
    open_c = body["issues_open"]
    lines.append(f"Open problems: {open_c.get('critical', 0)} critical, {open_c.get('high', 0)} high, "
                 f"{open_c.get('medium', 0)} medium, {open_c.get('low', 0)} low. Waiting for your approval: {pending}.")
    lines.append(f"New: {len(new)}. Fixed and verified: {len(resolved)}.")
    for i in new[:10]:
        lines.append(f"- NEW [{i.severity}] {i.title}")
    for i in resolved[:10]:
        lines.append(f"- FIXED {i.title} ({i.verification})")
    fails = [f"{a.name} ({rs[(aid, 'failed')]} failed)" for aid, a in agents.items() if rs[(aid, "failed")]]
    lines.append("Agent runs: " + (", ".join(fails) if fails else "all succeeded") + f"; {len(runs)} runs in total.")
    if spend:
        lines.append(f"AI spend: ${spend.get('today_usd', 0)} in the last day, ${spend.get('month_usd', 0)} this month (estimate).")
    if bk:
        lines.append(f"Latest backup: {bk.status} at {bk.created_at:%Y-%m-%d %H:%M} UTC. {bk.restore_result}")
    if nc:
        lines.append("Not connected: " + ", ".join(sorted(nc)[:15]) + ("…" if len(nc) > 15 else ""))
    return body, "\n".join(lines)


def reports(ctx: Ctx) -> None:
    db = ctx.db
    t = now()
    loc = _local(t)
    if (loc.hour, loc.minute) < REPORT_AT:
        return
    tz = SCH.tzinfo(ops_settings.tz)

    def utc(d: datetime) -> datetime:
        from datetime import timezone
        return d.replace(tzinfo=tz).astimezone(timezone.utc).replace(tzinfo=None)

    today0 = loc.replace(hour=0, minute=0, second=0, microsecond=0, tzinfo=None)
    todo = [("daily", (today0 - timedelta(days=1)).strftime("%Y-%m-%d"), utc(today0 - timedelta(days=1)), utc(today0))]
    if loc.weekday() == 0:
        y, w, _ = (today0 - timedelta(days=7)).isocalendar()
        todo.append(("weekly", f"{y}-W{w:02d}", utc(today0 - timedelta(days=7)), utc(today0)))
    if loc.day == 1:
        prev = (today0 - timedelta(days=1)).replace(day=1)
        todo.append(("monthly", prev.strftime("%Y-%m"), utc(prev), utc(today0)))
    for kind, period, start, end in todo:
        if db.scalar(select(OpsReport.id).where(OpsReport.kind == kind, OpsReport.period == period)):
            continue
        body, text = build_report(db, kind, start, end, period)
        db.add(OpsReport(kind=kind, period=period, body=body, text=text))
        db.flush()
        n = notify.send(db, "low", f"{kind.capitalize()} operations report {period}", text)
        ctx.check(f"{kind.capitalize()} report {period}", "ok", "Written; delivery: " +
                  ", ".join(f"{k} {v}" for k, v in n.channels.items() if k != "note"), service="reports")


def run(ctx: Ctx) -> None:
    health(ctx)
    correlate(ctx)
    tidy(ctx)
    reports(ctx)
    ch = notify.channels_status()
    if not any(ch.values()):
        ctx.check("Alert channels", "not_connected", "No Telegram, webhook or email set: alerts appear in the Command Center only",
                  service="alerts")
    else:
        ctx.check("Alert channels", "ok", "Connected: " + ", ".join(k for k, v in ch.items() if v), service="alerts")
    fails = sum(c["status"] == "fail" for c in ctx.checks)
    ctx.summary = f"{fails} agents behind schedule" if fails else "All agents on schedule"


register(AgentDef(
    id="orchestrator", number=0, name="Central Orchestrator",
    description="Every hour checks that each agent ran on time and succeeded, links problems that several agents found on the "
                "same service, tidies old operations history and writes the daily (08:30), weekly (Monday) and monthly "
                "(1st) reports.",
    schedule={"type": "interval", "minutes": 60}, fn=run, timeout=180, permissions=[Permission("restart_agent", "A", "Ask an agent that stopped running to run again")],
    watches=["Agent health", "Missed schedules", "Linked problems", "Reports", "Alert channels"]))
