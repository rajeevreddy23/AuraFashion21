"""The scheduling engine and orchestrator plumbing.

Guarantees:
- Schedules and run history live in the database, so they survive restarts and a restarted server picks up where it
  stopped (a run cut off mid-way is marked interrupted and retried).
- One run per scheduled slot: each run row has a unique idem_key, so two workers (or a tick and the in-process loop)
  racing for the same slot cannot both run it. A lease lock per agent stops overlapping runs.
- Failed runs are retried (2, 10, 30 minutes); after the last retry the orchestrator raises an issue.
- Missed slots (server asleep or down) are counted and caught up once, not replayed one by one.
- Issues are de-duplicated by fingerprint and only resolved when a later check verifies the fix.
"""
import asyncio
import logging
import os
import socket
import time
import uuid
from dataclasses import dataclass, field
from datetime import timedelta
from typing import Callable

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..db import SessionLocal
from ..models import now
from . import capture, notify, schedule as SCH
from .config import ops_settings
from .models import OpsAction, OpsAgent, OpsEvent, OpsIssue, OpsLock, OpsRun, OpsSetting

log = logging.getLogger("dressmate.ops")
WORKER_ID = f"{socket.gethostname()[:30]}:{os.getpid()}:{uuid.uuid4().hex[:6]}"
SEVERITIES = ["low", "medium", "high", "critical"]
RETRY_MINUTES = [2, 10, 30]
STATUSES = ("ok", "warn", "fail", "error", "not_connected", "not_applicable")


# ------------------------------------------------------------------ agent definitions
@dataclass
class Permission:
    key: str
    group: str  # A (always on), B (automatic while its switch is on) or C (always needs approval; listed for transparency)
    label: str
    default_on: bool = False  # Group B: whether the switch is on until an admin changes it


def permission_on(agent: "OpsAgent", adef: "AgentDef | None", key: str) -> bool:
    """A Group B switch: the admin's choice if one was made, otherwise the permission's default."""
    chosen = (agent.permissions or {}).get(key)
    if chosen is not None:
        return bool(chosen)
    p = next((p for p in (adef.permissions if adef else []) if p.key == key), None)
    return bool(p and p.default_on)


@dataclass
class AgentDef:
    id: str
    number: int
    name: str
    description: str
    schedule: dict
    fn: Callable
    timeout: int = 120
    permissions: list[Permission] = field(default_factory=list)
    watches: list[str] = field(default_factory=list)


REGISTRY: dict[str, AgentDef] = {}


def register(a: AgentDef) -> AgentDef:
    REGISTRY[a.id] = a
    return a


def load_agents() -> dict[str, AgentDef]:
    from . import agents  # noqa: F401  (importing registers every agent; Python imports it only once)
    return REGISTRY


# ------------------------------------------------------------------ run context handed to each agent
@dataclass
class Finding:
    fp: str
    service: str
    severity: str
    title: str
    evidence: dict
    root_cause: str = "Under investigation"
    recommendation: str = ""


@dataclass
class ActionReq:
    kind: str
    group: str
    description: str
    key: str
    params: dict = field(default_factory=dict)
    issue_fp: str | None = None


class Ctx:
    def __init__(self, db: Session, agent: OpsAgent, run: OpsRun):
        self.db, self.agent, self.run = db, agent, run
        self.checks: list[dict] = []
        self.findings: list[Finding] = []
        self.cleared: dict[str, str] = {}
        self.actions: list[ActionReq] = []
        self.lines: list[str] = []
        self.state = dict(agent.state or {})
        self.summary = ""

    def say(self, line: str) -> None:
        self.lines.append(f"{now().strftime('%H:%M:%S')} {capture.scrub(line, 300)}")

    def check(self, name: str, status: str, detail: str = "", metrics: dict | None = None, fp: str | None = None,
              service: str = "") -> dict:
        assert status in STATUSES, status
        c = {"name": name, "status": status, "detail": capture.scrub(detail, 400), "metrics": metrics or {},
             "service": service}
        self.checks.append(c)
        if fp and status == "ok":
            self.cleared[fp] = f"Verified: check '{name}' passed at {now().strftime('%Y-%m-%d %H:%M')} UTC"
        self.say(f"[{status}] {name}: {detail}")
        return c

    def finding(self, fp: str, service: str, severity: str, title: str, evidence: dict, root_cause: str = "Under investigation",
                recommendation: str = "") -> None:
        assert severity in SEVERITIES
        self.findings.append(Finding(fp, service, severity, capture.scrub(title, 200), capture._scrub_dict(evidence),
                                     capture.scrub(root_cause, 600), capture.scrub(recommendation, 1000)))

    def clear(self, fp: str, verification: str) -> None:
        self.cleared[fp] = verification

    def action(self, kind: str, group: str, description: str, key: str, params: dict | None = None, issue_fp: str | None = None) -> None:
        self.actions.append(ActionReq(kind, group, description, key, params or {}, issue_fp))


# ------------------------------------------------------------------ settings + locks
def get_setting(db: Session, key: str, default=None):
    row = db.get(OpsSetting, key)
    return row.value if row else default


def set_setting(db: Session, key: str, value) -> None:
    row = db.get(OpsSetting, key)
    if row:
        row.value = value
    else:
        db.add(OpsSetting(key=key, value=value))


def acquire_lock(name: str, ttl_seconds: int, owner: str = WORKER_ID) -> bool:
    db = SessionLocal()
    try:
        exp = now() + timedelta(seconds=ttl_seconds)
        try:
            db.add(OpsLock(name=name, owner=owner, expires_at=exp))
            db.commit()
            return True
        except IntegrityError:
            db.rollback()
        res = db.execute(update(OpsLock).where(OpsLock.name == name, (OpsLock.expires_at < now()) | (OpsLock.owner == owner))
                         .values(owner=owner, expires_at=exp))
        db.commit()
        return res.rowcount == 1
    finally:
        db.close()


def release_lock(name: str, owner: str = WORKER_ID) -> None:
    db = SessionLocal()
    try:
        db.execute(update(OpsLock).where(OpsLock.name == name, OpsLock.owner == owner).values(expires_at=now() - timedelta(seconds=1)))
        db.commit()
    finally:
        db.close()


# ------------------------------------------------------------------ seeding
def ensure_agents(db: Session) -> None:
    """Create a row for every agent the first time; keep the admin's own schedule and permission choices after that."""
    for a in load_agents().values():
        row = db.get(OpsAgent, a.id)
        if row is None:
            first = now() + timedelta(minutes=1) if a.schedule["type"] == "interval" else SCH.next_after(a.schedule, now())
            db.add(OpsAgent(id=a.id, schedule=a.schedule, permissions={p.key: False for p in a.permissions if p.group == "B"},
                            state={}, next_run_at=first))
        else:
            perms = dict(row.permissions or {})
            for p in a.permissions:
                if p.group == "B" and p.key not in perms:
                    perms[p.key] = False
            if perms != row.permissions:
                row.permissions = perms
    db.commit()


# ------------------------------------------------------------------ issues + actions
def _upsert_issues(db: Session, ctx: Ctx) -> list[OpsIssue]:
    to_alert: list[OpsIssue] = []
    seen = set()
    for f in ctx.findings:
        fp = f"{ctx.agent.id}:{f.fp}"[:160]
        if fp in seen:
            continue
        seen.add(fp)
        issue = db.scalar(select(OpsIssue).where(OpsIssue.fingerprint == fp, OpsIssue.status != "resolved"))
        if issue:
            issue.occurrences += 1
            issue.last_seen = now()
            issue.evidence = f.evidence
            issue.last_run_id = ctx.run.id
            if f.recommendation:
                issue.recommendation = f.recommendation
            if f.root_cause and f.root_cause != "Under investigation":
                issue.root_cause = f.root_cause
            if SEVERITIES.index(f.severity) > SEVERITIES.index(issue.severity):
                issue.severity = f.severity  # escalate, never silently downgrade
            issue.title = f.title
        else:
            issue = OpsIssue(fingerprint=fp, agent_id=ctx.agent.id, service=f.service, severity=f.severity, title=f.title,
                             evidence=f.evidence, root_cause=f.root_cause, recommendation=f.recommendation, last_run_id=ctx.run.id)
            db.add(issue)
            db.flush()
        if issue.severity in ("critical", "high") and issue.notified_severity != issue.severity:
            to_alert.append(issue)
    # verified fixes: an open issue whose check passed in this run, and that this run did not report again
    for raw_fp, verification in ctx.cleared.items():
        fp = f"{ctx.agent.id}:{raw_fp}"[:160]
        if fp in seen:
            continue
        for issue in db.scalars(select(OpsIssue).where(OpsIssue.fingerprint == fp, OpsIssue.status != "resolved")):
            issue.status, issue.resolved_at, issue.auto_resolved = "resolved", now(), True
            issue.verification = verification[:400]
            ctx.say(f"resolved after verification: {issue.title}")
    return to_alert


def _issue_id(db: Session, agent_id: str, raw_fp: str | None) -> str | None:
    if not raw_fp:
        return None
    i = db.scalar(select(OpsIssue).where(OpsIssue.fingerprint == f"{agent_id}:{raw_fp}"[:160], OpsIssue.status != "resolved"))
    return i.id if i else None


def _handle_actions(db: Session, ctx: Ctx) -> None:
    from . import policy
    for a in ctx.actions:
        idem = f"{ctx.agent.id}:{a.kind}:{a.key}"[:160]
        if db.scalar(select(OpsAction.id).where(OpsAction.idem_key == idem)):
            continue  # already queued or done: never twice
        row = OpsAction(idem_key=idem, agent_id=ctx.agent.id, issue_id=_issue_id(db, ctx.agent.id, a.issue_fp), group=a.group,
                        kind=a.kind, params=a.params, description=capture.scrub(a.description, 400), status="pending_approval")
        try:
            with db.begin_nested():
                db.add(row)
        except IntegrityError:
            continue
        if a.group == "B" and not permission_on(ctx.agent, load_agents().get(ctx.agent.id), a.kind):
            row.status = "blocked"
            row.result = f"Not done: the '{a.kind}' permission is off for this agent. Turn it on in the Command Center to allow it."
        else:
            policy.place(db, row)
        if row.issue_id and row.status in ("executed", "failed", "blocked"):
            issue = db.get(OpsIssue, row.issue_id)
            if issue:
                issue.action_taken = f"{row.description} -> {row.status}: {row.result}"[:400]
                if row.verification:
                    issue.verification = row.verification[:400]
        ctx.say(f"action {a.kind} (group {a.group}): {row.status}")


def _alert(db: Session, issues: list[OpsIssue]) -> None:
    for i in issues:
        body = (f"Agent: {i.agent_id}\nService: {i.service}\nSeverity: {i.severity}\nDetected: {i.first_seen:%Y-%m-%d %H:%M} UTC\n"
                f"Evidence: {i.evidence}\nRoot cause: {i.root_cause}\nRecommended: {i.recommendation}\nAction taken: {i.action_taken}")
        notify.send(db, i.severity, i.title, body)
        i.notified_severity = i.severity


# ------------------------------------------------------------------ running one agent
def create_run(agent_id: str, trigger: str, idem_key: str, attempt: int = 1) -> str | None:
    """Insert the run row. Returns None when another worker already took this slot (duplicate prevented)."""
    db = SessionLocal()
    try:
        run = OpsRun(agent_id=agent_id, idem_key=idem_key[:120], trigger=trigger, attempt=attempt, status="queued")
        db.add(run)
        db.commit()
        return run.id
    except IntegrityError:
        db.rollback()
        return None
    finally:
        db.close()


def _execute(run_id: str) -> None:
    """Runs in a worker thread with its own database session."""
    db = SessionLocal()
    t0 = time.monotonic()
    try:
        run = db.get(OpsRun, run_id)
        agent = db.get(OpsAgent, run.agent_id)
        adef = load_agents()[run.agent_id]
        run.status, run.started_at, run.worker = "running", now(), WORKER_ID
        agent.last_status, agent.last_run_at = "running", now()
        db.commit()
        ctx = Ctx(db, agent, run)
        error = None
        try:
            adef.fn(ctx)
        except Exception as e:  # the agent itself broke: the run fails and is retried
            db.rollback()
            error = f"{type(e).__name__}: {capture.scrub(str(e), 300)}"
            log.exception("ops agent %s failed", run.agent_id)
        run = db.get(OpsRun, run_id)
        agent = db.get(OpsAgent, run.agent_id)
        if run.status != "running":  # timed out and already closed by the scheduler
            return
        run.duration_ms = int((time.monotonic() - t0) * 1000)
        run.finished_at = now()
        run.checks, run.log = ctx.checks, ctx.lines[-300:]
        if error:
            run.status, run.error = "failed", error[:400]
            _after_failure(db, agent, run, adef)
        else:
            to_alert = _upsert_issues(db, ctx)
            _handle_actions(db, ctx)
            bad = [c for c in ctx.checks if c["status"] in ("fail", "error")]
            nc = [c for c in ctx.checks if c["status"] == "not_connected"]
            run.status = "succeeded"
            run.summary = (ctx.summary or f"{len(ctx.checks)} checks: {len(ctx.checks) - len(bad) - len(nc)} passed or noted, "
                           f"{len(bad)} problems, {len(nc)} not connected")[:400]
            ctx.state.pop("_retry", None)
            agent.state = ctx.state
            agent.last_status, agent.last_success_at, agent.consecutive_failures, agent.retry_at = "succeeded", now(), 0, None
            _alert(db, to_alert)
        db.commit()
    finally:
        db.close()


def _after_failure(db: Session, agent: OpsAgent, run: OpsRun, adef: AgentDef) -> None:
    agent.last_status = "failed"
    agent.consecutive_failures += 1
    if run.attempt <= len(RETRY_MINUTES):
        agent.retry_at = now() + timedelta(minutes=RETRY_MINUTES[run.attempt - 1])
        agent.state = {**(agent.state or {}), "_retry": {"of": run.idem_key, "attempt": run.attempt + 1}}
    else:
        agent.retry_at = None
        fp = f"orchestrator:agent_failing:{agent.id}"
        issue = db.scalar(select(OpsIssue).where(OpsIssue.fingerprint == fp, OpsIssue.status != "resolved"))
        if not issue:
            issue = OpsIssue(fingerprint=fp, agent_id="orchestrator", service=f"agent:{agent.id}", severity="high",
                             title=f"{adef.name} keeps failing", evidence={"last_error": run.error, "attempts": run.attempt},
                             root_cause="The agent itself crashed on every retry; see its run log",
                             recommendation="Open the agent's run log in the Command Center. Fix the cause, then press Run Now.")
            db.add(issue)
            db.flush()
            _alert(db, [issue])


async def run_now(run_id: str, timeout: int) -> None:
    try:
        await asyncio.wait_for(asyncio.to_thread(_execute, run_id), timeout)
    except asyncio.TimeoutError:
        db = SessionLocal()
        try:
            run = db.get(OpsRun, run_id)
            if run and run.status == "running":
                run.status, run.finished_at, run.error = "failed", now(), f"Timed out after {timeout} s"
                agent = db.get(OpsAgent, run.agent_id)
                _after_failure(db, agent, run, load_agents()[run.agent_id])
                db.commit()
        finally:
            db.close()


async def run_agent(agent_id: str, trigger: str, idem_key: str, attempt: int = 1, run_id: str | None = None) -> str | None:
    adef = load_agents()[agent_id]
    lock = f"ops:agent:{agent_id}"
    if not await asyncio.to_thread(acquire_lock, lock, adef.timeout + 60):
        return None  # already running elsewhere
    try:
        run_id = run_id or await asyncio.to_thread(create_run, agent_id, trigger, idem_key, attempt)
        if run_id:
            await run_now(run_id, adef.timeout)
        return run_id
    finally:
        await asyncio.to_thread(release_lock, lock)


# ------------------------------------------------------------------ the tick
def flush_events() -> int:
    items = capture.drain()
    if not items:
        return 0
    db = SessionLocal()
    try:
        db.add_all([OpsEvent(**i) for i in items])
        db.commit()
        return len(items)
    except Exception:
        db.rollback()
        return 0
    finally:
        db.close()


def _recover_interrupted(db: Session) -> None:
    for run in db.scalars(select(OpsRun).where(OpsRun.status.in_(["running", "queued"]))):
        adef = load_agents().get(run.agent_id)
        limit = timedelta(seconds=(adef.timeout if adef else 300) + 300)
        started = run.started_at or run.created_at
        if started < now() - limit:
            run.status, run.finished_at = "failed", now()
            run.error = "Interrupted: the server restarted or the worker stopped before the run finished"
            agent = db.get(OpsAgent, run.agent_id)
            if agent and adef:
                _after_failure(db, agent, run, adef)
    db.commit()


def due_runs(db: Session) -> list[tuple[str, str, str, int]]:
    """(agent_id, trigger, idem_key, attempt) for every run that is due now. Updates next_run_at as it goes."""
    out = []
    t = now()
    for agent in db.scalars(select(OpsAgent).order_by(OpsAgent.id)):
        if agent.id not in load_agents():
            continue
        if agent.run_requested_at and agent.run_requested_at <= t and agent.enabled and not agent.paused:
            out.append((agent.id, "event", f"{agent.id}:event:{agent.run_requested_at.isoformat()}", 1))
            agent.run_requested_at = None
            continue
        if not agent.enabled or agent.paused:
            continue
        if agent.retry_at and agent.retry_at <= t:
            r = (agent.state or {}).get("_retry") or {}
            attempt = int(r.get("attempt", 2))
            out.append((agent.id, "retry", f"{r.get('of', agent.id)}:retry{attempt}", attempt))
            agent.retry_at = None
            continue
        if agent.next_run_at is None:
            agent.next_run_at = SCH.next_after(agent.schedule, t)
            continue
        if agent.next_run_at <= t:
            per = SCH.period(agent.schedule)
            grace = min(per, timedelta(hours=2))
            slot = agent.next_run_at
            if t - slot > grace:  # the server was asleep or down at the scheduled time
                missed = max(1, int((t - slot) / per))
                agent.missed_runs += missed
                capture.record("scheduler", "missed", f"{agent.id} missed {missed} scheduled run(s) since {slot:%Y-%m-%d %H:%M} UTC",
                               {"agent": agent.id, "missed": missed})
                out.append((agent.id, "catch_up", f"{agent.id}:catch_up:{slot.isoformat()}", 1))
            else:
                out.append((agent.id, "schedule", f"{agent.id}:schedule:{slot.isoformat()}", 1))
            agent.next_run_at = SCH.next_after(agent.schedule, t)
    db.commit()
    return out


async def tick(source: str = "loop") -> dict:
    """One pass: store signals, recover cut-off runs, run whatever is due. Safe to call from several places at once."""
    await asyncio.to_thread(flush_events)
    if not await asyncio.to_thread(acquire_lock, "ops:tick", 55):
        return {"ran": [], "note": "another tick is running"}

    def prepare():
        db = SessionLocal()
        try:
            ensure_agents(db)
            _recover_interrupted(db)
            set_setting(db, "scheduler_heartbeat", {"at": now().isoformat(), "source": source, "worker": WORKER_ID})
            db.commit()
            from . import policy
            policy.refresh_caches(db)
            return due_runs(db)
        finally:
            db.close()
    try:
        due = await asyncio.to_thread(prepare)
    finally:
        await asyncio.to_thread(release_lock, "ops:tick")
    ran = []
    for agent_id, trigger, key, attempt in due:
        rid = await run_agent(agent_id, trigger, key, attempt)
        ran.append({"agent": agent_id, "trigger": trigger, "run_id": rid})
    await asyncio.to_thread(flush_events)
    return {"ran": ran}


async def scheduler_loop(stop: asyncio.Event) -> None:
    capture.install()
    while not stop.is_set():
        try:
            await tick("loop")
        except Exception:
            log.warning("ops tick failed", exc_info=True)
        try:
            await asyncio.wait_for(stop.wait(), ops_settings.tick_seconds)
        except asyncio.TimeoutError:
            pass


def request_run(agent_id: str, reason: str, min_gap_minutes: int = 10) -> None:
    """Event trigger (e.g. a payment webhook): ask for an extra run soon, at most once per min_gap_minutes."""
    if not ops_settings.enabled:
        return
    db = SessionLocal()
    try:
        a = db.get(OpsAgent, agent_id)
        if a and not a.run_requested_at and (not a.last_run_at or a.last_run_at < now() - timedelta(minutes=min_gap_minutes)):
            a.run_requested_at = now()
            db.commit()
    except Exception:
        db.rollback()
    finally:
        db.close()
