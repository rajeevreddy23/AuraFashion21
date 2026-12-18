"""Command Center API. Everything under /ops is for admins only, except three small public endpoints:
the app's error reporter, in-app feedback, and /ops/tick (an outside wake-up call guarded by OPS_CRON_SECRET)."""
import asyncio
import hmac
from datetime import timedelta
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..models import User, now
from ..security import client_ip, current_user, hit_or_429, rate_limit, require_role
from . import capture, core, notify, policy, schedule as SCH
from .config import ops_settings
from .models import OpsAction, OpsAgent, OpsBackup, OpsFeedback, OpsIssue, OpsNotification, OpsReport, OpsRun

router = APIRouter(prefix="/ops", tags=["ops"])
admin = require_role("admin")

INTEGRATIONS = [
    ("Website (Vercel)", lambda: bool(ops_settings.site_url), "OPS_SITE_URL"),
    ("This API's public address", lambda: bool(ops_settings.self_url), "OPS_SELF_URL (Render sets RENDER_EXTERNAL_URL)"),
    ("Outside wake-up (GitHub Actions tick)", lambda: bool(ops_settings.cron_secret), "OPS_CRON_SECRET + GitHub secret"),
    ("Razorpay API", lambda: bool(settings.razorpay_key_id and settings.razorpay_key_secret), "RAZORPAY_KEY_ID / _SECRET"),
    ("Razorpay webhooks", lambda: bool(settings.razorpay_webhook_secret), "RAZORPAY_WEBHOOK_SECRET"),
    ("Photo bucket (R2)", lambda: settings.media_in_bucket, "S3_BUCKET, S3_ENDPOINT, keys"),
    ("Telegram alerts", lambda: bool(ops_settings.telegram_token and ops_settings.telegram_chat),
     "OPS_TELEGRAM_BOT_TOKEN + OPS_TELEGRAM_CHAT_ID"),
    ("Webhook alerts (Slack/Discord)", lambda: ops_settings.webhook_url.startswith("https://"), "OPS_ALERT_WEBHOOK_URL"),
    ("Email alerts (Resend)", lambda: bool(ops_settings.resend_key and ops_settings.alert_email),
     "OPS_RESEND_API_KEY + OPS_ALERT_EMAIL"),
    ("GitHub issues", lambda: bool(ops_settings.github_token), "OPS_GITHUB_TOKEN"),
    ("Neon restore points", lambda: bool(ops_settings.neon_api_key), "NEON_API_KEY (not built yet)"),
    ("Google Play Console", lambda: bool(ops_settings.play_service_account), "GOOGLE_PLAY_SERVICE_ACCOUNT_JSON (not built yet)"),
    ("App Store Connect", lambda: bool(ops_settings.appstore_key), "APP_STORE_CONNECT_KEY (not built yet)"),
    ("Content moderation", lambda: False, "no service chosen"),
    ("Support mailbox and store reviews", lambda: False, "no integration built"),
]


def _iso(d):
    return d.isoformat() + "Z" if d else None


def _agent_out(a: OpsAgent, adef) -> dict:
    return {"id": a.id, "number": adef.number, "name": adef.name, "description": adef.description, "watches": adef.watches,
            "enabled": a.enabled, "paused": a.paused, "schedule": a.schedule, "schedule_text": SCH.describe(a.schedule),
            "default_schedule": adef.schedule, "timezone": ops_settings.tz,
            "permissions": [{"key": p.key, "group": p.group, "label": p.label,
                             "on": True if p.group == "A" else bool((a.permissions or {}).get(p.key)) if p.group == "B" else False}
                            for p in adef.permissions],
            "next_run_at": _iso(a.next_run_at), "retry_at": _iso(a.retry_at), "last_run_at": _iso(a.last_run_at),
            "last_success_at": _iso(a.last_success_at), "last_status": a.last_status or "never_run",
            "consecutive_failures": a.consecutive_failures, "missed_runs": a.missed_runs,
            "verified": a.last_success_at is not None}


def _run_out(r: OpsRun, full: bool = False) -> dict:
    out = {"id": r.id, "agent_id": r.agent_id, "trigger": r.trigger, "status": r.status, "attempt": r.attempt,
           "created_at": _iso(r.created_at), "started_at": _iso(r.started_at), "finished_at": _iso(r.finished_at),
           "duration_ms": r.duration_ms, "summary": r.summary, "error": r.error,
           "counts": {s: sum(c["status"] == s for c in (r.checks or [])) for s in core.STATUSES}}
    if full:
        out["checks"], out["log"] = r.checks or [], r.log or []
    return out


def _issue_out(i: OpsIssue) -> dict:
    return {"id": i.id, "agent_id": i.agent_id, "service": i.service, "severity": i.severity, "title": i.title,
            "evidence": i.evidence, "root_cause": i.root_cause, "recommendation": i.recommendation,
            "action_taken": i.action_taken, "verification": i.verification, "status": i.status,
            "correlation_id": i.correlation_id, "occurrences": i.occurrences, "first_seen": _iso(i.first_seen),
            "last_seen": _iso(i.last_seen), "resolved_at": _iso(i.resolved_at), "auto_resolved": i.auto_resolved}


def _action_out(a: OpsAction) -> dict:
    return {"id": a.id, "agent_id": a.agent_id, "issue_id": a.issue_id, "group": a.group, "kind": a.kind,
            "description": a.description, "status": a.status, "result": a.result, "verification": a.verification,
            "decided_by": a.decided_by, "decided_at": _iso(a.decided_at), "executed_at": _iso(a.executed_at),
            "created_at": _iso(a.created_at), "can_execute": a.kind in policy.EXECUTORS}


def _agents(db: Session) -> list[tuple[OpsAgent, object]]:
    defs = core.load_agents()
    core.ensure_agents(db)
    db.commit()
    rows = {a.id: a for a in db.scalars(select(OpsAgent))}
    return [(rows[k], d) for k, d in sorted(defs.items(), key=lambda kv: kv[1].number) if k in rows]


# ------------------------------------------------------------------ admin reads
@router.get("/overview", dependencies=[Depends(rate_limit("read"))])
def overview(db: Session = Depends(get_db), user: User = Depends(admin)):
    agents = _agents(db)
    open_i = list(db.scalars(select(OpsIssue).where(OpsIssue.status != "resolved")))
    sev = {s: sum(i.severity == s for i in open_i) for s in core.SEVERITIES}
    hb = core.get_setting(db, "scheduler_heartbeat") or {}
    ext = core.get_setting(db, "external_tick") or {}
    pending = db.scalar(select(func.count(OpsAction.id)).where(OpsAction.status == "pending_approval")) or 0
    nc = []
    for a, _ in agents:
        last = db.scalar(select(OpsRun).where(OpsRun.agent_id == a.id, OpsRun.status == "succeeded").order_by(OpsRun.finished_at.desc()))
        for c in (last.checks if last else []) or []:
            if c["status"] == "not_connected":
                nc.append({"agent": a.id, "name": c["name"], "detail": c["detail"]})
    paused = core.get_setting(db, "ai_paused") or {}
    return {
        "now": _iso(now()), "timezone": ops_settings.tz, "release": ops_settings.release, "env": settings.env,
        "scheduler": {"enabled": ops_settings.enabled, "heartbeat_at": hb.get("at"), "heartbeat_source": hb.get("source"),
                      "external_tick_at": ext.get("at"), "tick_seconds": ops_settings.tick_seconds,
                      "always_on": False if settings.hosted else None,
                      "note": "The server's free plan sleeps after 15 idle minutes; scheduled runs then wait for the next "
                              "visit or outside wake-up call" if settings.hosted else ""},
        "agents": [{**_agent_out(a, d), "open_issues": sum(i.agent_id == a.id for i in open_i)} for a, d in agents],
        "issues": {"open": len(open_i), "by_severity": sev},
        "pending_approvals": pending, "ai_paused": bool(paused.get("on")),
        "alerts": notify.channels_status(),
        "integrations": [{"name": n, "connected": bool(f()), "needs": need} for n, f, need in INTEGRATIONS],
        "not_connected_checks": nc,
    }


@router.get("/agents/{agent_id}", dependencies=[Depends(rate_limit("read"))])
def agent_detail(agent_id: str, db: Session = Depends(get_db), user: User = Depends(admin)):
    found = next(((a, d) for a, d in _agents(db) if a.id == agent_id), None)
    if not found:
        raise HTTPException(404, "No such agent")
    a, d = found
    runs = list(db.scalars(select(OpsRun).where(OpsRun.agent_id == agent_id).order_by(OpsRun.created_at.desc()).limit(30)))
    latest = next((r for r in runs if r.status in ("succeeded", "failed")), None)
    return {"agent": _agent_out(a, d), "latest": _run_out(latest, True) if latest else None,
            "runs": [_run_out(r) for r in runs],
            "issues": [_issue_out(i) for i in db.scalars(select(OpsIssue).where(OpsIssue.agent_id == agent_id)
                                                         .order_by(OpsIssue.status, OpsIssue.last_seen.desc()).limit(50))],
            "actions": [_action_out(x) for x in db.scalars(select(OpsAction).where(OpsAction.agent_id == agent_id)
                                                           .order_by(OpsAction.created_at.desc()).limit(30))]}


@router.get("/runs/{run_id}", dependencies=[Depends(rate_limit("read"))])
def run_detail(run_id: str, db: Session = Depends(get_db), user: User = Depends(admin)):
    r = db.get(OpsRun, run_id)
    if not r:
        raise HTTPException(404, "No such run")
    return _run_out(r, True)


@router.get("/issues", dependencies=[Depends(rate_limit("read"))])
def issues(status: Literal["open", "resolved", "all"] = "open", db: Session = Depends(get_db), user: User = Depends(admin)):
    q = select(OpsIssue)
    if status == "open":
        q = q.where(OpsIssue.status != "resolved")
    elif status == "resolved":
        q = q.where(OpsIssue.status == "resolved")
    rows = list(db.scalars(q.order_by(OpsIssue.last_seen.desc()).limit(200)))
    rows.sort(key=lambda i: (i.status == "resolved", -core.SEVERITIES.index(i.severity)))
    return [_issue_out(i) for i in rows]


@router.get("/actions", dependencies=[Depends(rate_limit("read"))])
def actions(status: str = "pending_approval", db: Session = Depends(get_db), user: User = Depends(admin)):
    q = select(OpsAction)
    if status != "all":
        q = q.where(OpsAction.status == status)
    return [_action_out(a) for a in db.scalars(q.order_by(OpsAction.created_at.desc()).limit(200))]


@router.get("/reports", dependencies=[Depends(rate_limit("read"))])
def reports(db: Session = Depends(get_db), user: User = Depends(admin)):
    return [{"id": r.id, "kind": r.kind, "period": r.period, "text": r.text, "created_at": _iso(r.created_at)}
            for r in db.scalars(select(OpsReport).order_by(OpsReport.created_at.desc()).limit(60))]


@router.post("/reports/preview", dependencies=[Depends(rate_limit("write"))])
def report_preview(db: Session = Depends(get_db), user: User = Depends(admin)):
    from .agents.orchestrator import build_report
    t = now()
    _, text = build_report(db, "daily", t - timedelta(days=1), t, "last 24 hours (preview)")
    return {"text": text}


@router.get("/notifications", dependencies=[Depends(rate_limit("read"))])
def notifications(db: Session = Depends(get_db), user: User = Depends(admin)):
    return [{"id": n.id, "severity": n.severity, "subject": n.subject, "channels": n.channels, "created_at": _iso(n.created_at)}
            for n in db.scalars(select(OpsNotification).order_by(OpsNotification.created_at.desc()).limit(100))]


@router.get("/feedback", dependencies=[Depends(rate_limit("read"))])
def feedback_list(db: Session = Depends(get_db), user: User = Depends(admin)):
    return [{"id": f.id, "category": f.category, "screen": f.screen, "rating": f.rating, "message": f.message, "ref": f.ref,
             "urgent": f.urgent, "triaged": f.triaged, "draft_reply": f.draft_reply, "created_at": _iso(f.created_at)}
            for f in db.scalars(select(OpsFeedback).order_by(OpsFeedback.urgent.desc(), OpsFeedback.created_at.desc()).limit(100))]


@router.get("/backups", dependencies=[Depends(rate_limit("read"))])
def backups(db: Session = Depends(get_db), user: User = Depends(admin)):
    return [{"id": b.id, "size_bytes": b.size_bytes, "encrypted": b.encrypted, "row_counts": b.row_counts, "status": b.status,
             "verified_at": _iso(b.verified_at), "restore_tested_at": _iso(b.restore_tested_at), "restore_result": b.restore_result,
             "created_at": _iso(b.created_at)} for b in db.scalars(select(OpsBackup).order_by(OpsBackup.created_at.desc()).limit(30))]


# ------------------------------------------------------------------ admin controls
@router.post("/agents/{agent_id}/run", dependencies=[Depends(rate_limit("write"))])
async def run_now(agent_id: str, bg: BackgroundTasks, db: Session = Depends(get_db), user: User = Depends(admin)):
    if agent_id not in core.load_agents():
        raise HTTPException(404, "No such agent")
    _agents(db)
    if db.scalar(select(OpsRun.id).where(OpsRun.agent_id == agent_id, OpsRun.status.in_(["queued", "running"]))):
        raise HTTPException(409, "This agent is already running")
    db.close()  # end this request's read before the run writes from its own thread (SQLite allows one writer)
    run_id = await asyncio.to_thread(core.create_run, agent_id, "manual", f"{agent_id}:manual:{now().isoformat()}:{user.id}")
    if not run_id:
        raise HTTPException(409, "This agent is already running")
    bg.add_task(core.run_agent, agent_id, "manual", "", 1, run_id)  # a real backend job; the page polls its status
    return {"run_id": run_id, "status": "queued"}


@router.post("/agents/{agent_id}/pause", dependencies=[Depends(rate_limit("write"))])
def pause(agent_id: str, db: Session = Depends(get_db), user: User = Depends(admin)):
    a = db.get(OpsAgent, agent_id)
    if not a:
        raise HTTPException(404, "No such agent")
    a.paused = True
    db.commit()
    return {"paused": True}


@router.post("/agents/{agent_id}/resume", dependencies=[Depends(rate_limit("write"))])
def resume(agent_id: str, db: Session = Depends(get_db), user: User = Depends(admin)):
    a = db.get(OpsAgent, agent_id)
    if not a:
        raise HTTPException(404, "No such agent")
    a.paused = False
    a.next_run_at = SCH.next_after(a.schedule, now())
    db.commit()
    return {"paused": False, "next_run_at": _iso(a.next_run_at)}


class ScheduleIn(BaseModel):
    type: Literal["interval", "daily", "weekly"]
    minutes: int | None = None
    at: str | None = Field(default=None, max_length=5)
    day: int | None = None


@router.put("/agents/{agent_id}/schedule", dependencies=[Depends(rate_limit("write"))])
def set_schedule(agent_id: str, body: ScheduleIn, db: Session = Depends(get_db), user: User = Depends(admin)):
    a = db.get(OpsAgent, agent_id)
    if not a:
        raise HTTPException(404, "No such agent")
    try:
        a.schedule = SCH.validate(body.model_dump(exclude_none=True))
    except ValueError as e:
        raise HTTPException(400, str(e))
    a.next_run_at = SCH.next_after(a.schedule, now())
    db.commit()
    return {"schedule": a.schedule, "schedule_text": SCH.describe(a.schedule), "next_run_at": _iso(a.next_run_at)}


class PermissionIn(BaseModel):
    key: str = Field(max_length=40)
    on: bool


@router.put("/agents/{agent_id}/permissions", dependencies=[Depends(rate_limit("write"))])
def set_permission(agent_id: str, body: PermissionIn, db: Session = Depends(get_db), user: User = Depends(admin)):
    adef = core.load_agents().get(agent_id)
    a = db.get(OpsAgent, agent_id)
    if not adef or not a:
        raise HTTPException(404, "No such agent")
    p = next((p for p in adef.permissions if p.key == body.key), None)
    if not p:
        raise HTTPException(400, "Unknown permission")
    if p.group != "B":
        raise HTTPException(400, "Only Group B permissions can be switched; Group A is always on and Group C always needs approval")
    a.permissions = {**(a.permissions or {}), body.key: body.on}
    db.commit()
    return {"permissions": a.permissions}


@router.post("/issues/{issue_id}/ack", dependencies=[Depends(rate_limit("write"))])
def ack(issue_id: str, db: Session = Depends(get_db), user: User = Depends(admin)):
    i = db.get(OpsIssue, issue_id)
    if not i:
        raise HTTPException(404, "No such issue")
    if i.status == "open":
        i.status = "acknowledged"  # acknowledged is not resolved: only a passing check resolves it
    db.commit()
    return _issue_out(i)


@router.post("/actions/{action_id}/approve", dependencies=[Depends(rate_limit("write"))])
def approve(action_id: str, db: Session = Depends(get_db), user: User = Depends(admin)):
    a = db.get(OpsAction, action_id)
    if not a:
        raise HTTPException(404, "No such action")
    if a.status != "pending_approval":
        raise HTTPException(409, f"This action is '{a.status}', not waiting for approval")
    a.status, a.decided_by, a.decided_at = "approved", user.id, now()
    db.flush()
    policy.execute(db, a, db.get(OpsAgent, a.agent_id))
    if a.issue_id:
        i = db.get(OpsIssue, a.issue_id)
        if i:
            i.action_taken = f"{a.description} -> {a.status}: {a.result} (approved by an admin)"[:400]
            if a.verification:
                i.verification = a.verification[:400]
    db.commit()
    return _action_out(a)


@router.post("/actions/{action_id}/reject", dependencies=[Depends(rate_limit("write"))])
def reject(action_id: str, db: Session = Depends(get_db), user: User = Depends(admin)):
    a = db.get(OpsAction, action_id)
    if not a:
        raise HTTPException(404, "No such action")
    if a.status not in ("pending_approval", "blocked", "manual"):
        raise HTTPException(409, f"This action is '{a.status}'")
    a.status, a.decided_by, a.decided_at, a.result = "rejected", user.id, now(), "Rejected by an admin"
    db.commit()
    return _action_out(a)


@router.post("/ai/resume", dependencies=[Depends(rate_limit("write"))])
def ai_resume(db: Session = Depends(get_db), user: User = Depends(admin)):
    core.set_setting(db, "ai_paused", {"on": False, "since": now().isoformat(), "by": user.id})
    db.commit()
    policy.refresh_caches(db)
    return {"ai_paused": False}


@router.post("/test-alert", dependencies=[Depends(rate_limit("write"))])
def test_alert(db: Session = Depends(get_db), user: User = Depends(admin)):
    n = notify.send(db, "low", "Test alert from the Command Center", "If you can read this, alerts reach you.")
    db.commit()
    return {"channels": n.channels}


# ------------------------------------------------------------------ public endpoints
class ClientError(BaseModel):
    name: str = Field(default="Error", max_length=80)
    message: str = Field(default="", max_length=500)
    stack: str = Field(default="", max_length=3000)
    screen: str = Field(default="", max_length=120)
    platform: str = Field(default="", max_length=20)
    release: str = Field(default="", max_length=40)


@router.post("/client-errors", status_code=204)
def client_error(body: ClientError, request: Request, authorization: str = Header(default="")):
    ip = client_ip(request)
    hit_or_429("write", f"clienterr:{ip}")
    capture.record("client_error", body.name, body.message,
                   {"screen": body.screen, "platform": body.platform, "ua": request.headers.get("user-agent", "")[:200],
                    "stack": body.stack, "signed_in": authorization.startswith("Bearer ")},
                   ip=ip, fp=capture.fingerprint("client_error", body.name, body.message[:80], body.screen),
                   release=body.release or None)
    if capture.pending() > 200:
        core.flush_events()
    return None


class FeedbackIn(BaseModel):
    message: str = Field(min_length=3, max_length=2000)
    category: Literal["payment", "login", "privacy", "ai_result", "bug", "slow", "design", "other"] = "other"
    screen: str = Field(default="", max_length=80)
    rating: int | None = Field(default=None, ge=1, le=5)
    ref: str = Field(default="", max_length=32, pattern=r"^[0-9a-f]{0,32}$")  # an AI job id, for "report this result"


@router.post("/feedback", dependencies=[Depends(rate_limit("write"))])
def feedback(body: FeedbackIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    ref = ""
    if body.ref:  # only the user's own job can be referenced
        from ..models import Job
        j = db.get(Job, body.ref)
        ref = j.id if j and j.owner_id == user.id else ""
    f = OpsFeedback(user_id=user.id, category=body.category, screen=body.screen, rating=body.rating,
                    message=capture.scrub(body.message, 2000), ref=ref)
    db.add(f)
    db.commit()
    core.request_run("support", "new feedback", min_gap_minutes=60)
    return {"id": f.id, "received": True}


@router.post("/tick")
async def tick(request: Request, x_ops_cron_secret: str = Header(default="")):
    """Outside wake-up call (e.g. GitHub Actions every hour). Off unless OPS_CRON_SECRET is set."""
    if not ops_settings.cron_secret or not hmac.compare_digest(x_ops_cron_secret.encode(), ops_settings.cron_secret.encode()):
        hit_or_429("auth", client_ip(request))
        raise HTTPException(404, "Not found")
    if not ops_settings.enabled:
        return {"ran": [], "note": "operations system is switched off (OPS_ENABLED=0)"}

    def mark():
        from ..db import SessionLocal
        db = SessionLocal()
        try:
            core.set_setting(db, "external_tick", {"at": now().isoformat(), "source": request.headers.get("x-ops-source", "outside")[:40]})
            db.commit()
        finally:
            db.close()
    await asyncio.to_thread(mark)
    return await core.tick("external")
