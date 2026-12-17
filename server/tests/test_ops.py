"""AURA Autonomous Command Center: scheduler, locks, idempotency, restart recovery, retries, authorization,
action groups, verified auto-resolve, scrubbing, and the agents against a real local database.
Run from server/:  python -m pytest -q tests/test_ops.py"""
import asyncio
import os
import tempfile
from datetime import datetime, timedelta, timezone

_tmp = tempfile.mkdtemp()
os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("DATABASE_URL", f"sqlite:///{_tmp}/ops.db")
os.environ.setdefault("MEDIA_DIR", f"{_tmp}/media")
os.environ.setdefault("AUTH_MODE", "dev")
os.environ.setdefault("PROVIDER_MODE", "mock")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import delete, select  # noqa: E402

from app.db import SessionLocal, init_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models import LedgerEntry, Payment, User, now  # noqa: E402
from app.ops import capture, core, policy  # noqa: E402
from app.ops import schedule as SCH  # noqa: E402
from app.ops.config import ops_settings  # noqa: E402
from app.ops.models import OpsAction, OpsAgent, OpsIssue, OpsLock, OpsRun  # noqa: E402
from app.security import issue_token, reset_rate_limits  # noqa: E402


init_db()


# ------------------------------------------------------------------ fixtures
@pytest.fixture(scope="module")
def c():
    with TestClient(app) as client:
        yield client


@pytest.fixture(autouse=True)
def _limits():
    reset_rate_limits()


def login(c, phone, admin=False):
    r = c.post("/auth/login", json={"phone": phone, "otp": "123456"})
    assert r.status_code == 200, r.text
    if admin:
        db = SessionLocal()
        u = db.scalar(select(User).where(User.phone.like(f"%{phone}")))
        u.roles = "shopper,admin"
        db.commit()
        token = issue_token(u)  # staff use staff sign-in; the test mints the same server-signed token
        db.close()
        return {"Authorization": "Bearer " + token}
    return {"Authorization": "Bearer " + r.json()["token"]}


calls: list[str] = []


def _fake_ok(ctx):
    calls.append(ctx.run.id)
    ctx.check("always passes", "ok", "fine", fp="thing")


def _fake_bad(ctx):
    raise RuntimeError("agent bug")


def _fake_finding(ctx):
    if ctx.state.get("healthy"):
        ctx.check("thing works", "ok", "now fine", fp="thing")
    else:
        ctx.check("thing works", "fail", "broken", fp="thing")
        ctx.finding("thing", "svc", "medium", "Thing is broken", {"n": 1})
    ctx.state["healthy"] = True


core.register(core.AgentDef("t_ok", 90, "Test OK", "test", {"type": "interval", "minutes": 60}, _fake_ok, timeout=10))
core.register(core.AgentDef("t_bad", 91, "Test Bad", "test", {"type": "interval", "minutes": 60}, _fake_bad, timeout=10))
core.register(core.AgentDef("t_find", 92, "Test Finding", "test", {"type": "interval", "minutes": 60}, _fake_finding, timeout=10))


def _db():
    db = SessionLocal()
    core.ensure_agents(db)
    return db


def _clear_runs(agent_id):
    db = SessionLocal()
    db.execute(delete(OpsRun).where(OpsRun.agent_id == agent_id))
    db.commit()
    db.close()


# ------------------------------------------------------------------ schedules
def test_schedule_math_is_timezone_aware():
    ist = SCH.tzinfo("Asia/Kolkata")
    s = SCH.validate({"type": "daily", "at": "07:00"})
    after = datetime(2026, 12, 17, 2, 0, tzinfo=timezone.utc).replace(tzinfo=None)  # 07:30 IST
    nxt = SCH.next_after(s, after)
    local = nxt.replace(tzinfo=timezone.utc).astimezone(ist)
    assert (local.hour, local.minute) == (7, 0) and local.date().day == 18
    w = SCH.validate({"type": "weekly", "day": 0, "at": "10:00"})
    local = SCH.next_after(w, after).replace(tzinfo=timezone.utc).astimezone(ist)
    assert local.weekday() == 0 and local.hour == 10
    assert SCH.period({"type": "interval", "minutes": 180}) == timedelta(hours=3)


@pytest.mark.parametrize("bad", [{"type": "interval", "minutes": 1}, {"type": "daily", "at": "25:00"},
                                 {"type": "weekly", "day": 9, "at": "10:00"}, {"type": "cron"}])
def test_bad_schedules_are_refused(bad):
    with pytest.raises(ValueError):
        SCH.validate(bad)


# ------------------------------------------------------------------ locks and idempotency
def test_lock_is_exclusive_until_released_or_expired():
    assert core.acquire_lock("t:lock", 60, owner="A")
    assert not core.acquire_lock("t:lock", 60, owner="B")
    core.release_lock("t:lock", owner="A")
    assert core.acquire_lock("t:lock", 60, owner="B")
    db = SessionLocal()
    db.get(OpsLock, "t:lock").expires_at = now() - timedelta(seconds=5)  # holder died
    db.commit()
    db.close()
    assert core.acquire_lock("t:lock", 60, owner="C")


def test_same_slot_cannot_run_twice():
    _db().close()
    first = core.create_run("t_ok", "schedule", "t_ok:schedule:slot-1")
    assert first
    assert core.create_run("t_ok", "schedule", "t_ok:schedule:slot-1") is None


def test_concurrent_run_of_same_agent_is_skipped():
    _db().close()
    assert core.acquire_lock("ops:agent:t_ok", 60, owner="other-worker")
    try:
        rid = asyncio.run(core.run_agent("t_ok", "manual", "t_ok:manual:x"))
        assert rid is None  # never two at once
    finally:
        core.release_lock("ops:agent:t_ok", owner="other-worker")


# ------------------------------------------------------------------ scheduler
def test_due_run_executes_and_marks_agent_verified():
    db = _db()
    a = db.get(OpsAgent, "t_ok")
    a.next_run_at, a.paused = now() - timedelta(seconds=5), False
    db.commit()
    db.close()
    before = len(calls)
    out = asyncio.run(core.tick("test"))
    assert any(r["agent"] == "t_ok" and r["trigger"] == "schedule" for r in out["ran"])
    assert len(calls) == before + 1
    db = SessionLocal()
    a = db.get(OpsAgent, "t_ok")
    assert a.last_status == "succeeded" and a.last_success_at and a.next_run_at > now()
    db.close()
    # a second tick right away runs nothing new for it
    out = asyncio.run(core.tick("test"))
    assert not any(r["agent"] == "t_ok" for r in out["ran"])


def test_missed_slots_are_caught_up_once():
    db = _db()
    a = db.get(OpsAgent, "t_ok")
    a.next_run_at, a.missed_runs = now() - timedelta(hours=5), 0
    db.commit()
    db.close()
    out = asyncio.run(core.tick("test"))
    mine = [r for r in out["ran"] if r["agent"] == "t_ok"]
    assert len(mine) == 1 and mine[0]["trigger"] == "catch_up"
    db = SessionLocal()
    assert db.get(OpsAgent, "t_ok").missed_runs >= 4
    db.close()


def test_paused_agent_does_not_run():
    db = _db()
    a = db.get(OpsAgent, "t_ok")
    a.paused, a.next_run_at = True, now() - timedelta(seconds=5)
    db.commit()
    db.close()
    out = asyncio.run(core.tick("test"))
    assert not any(r["agent"] == "t_ok" for r in out["ran"])
    db = SessionLocal()
    a = db.get(OpsAgent, "t_ok")
    a.paused, a.next_run_at = False, now() + timedelta(hours=1)
    db.commit()
    db.close()


def test_restart_recovers_cut_off_runs():
    db = _db()
    db.get(OpsAgent, "t_ok").next_run_at = now() + timedelta(hours=1)
    db.commit()
    db.close()
    rid = core.create_run("t_ok", "schedule", "t_ok:schedule:cut-off")
    db = SessionLocal()
    r = db.get(OpsRun, rid)
    r.status, r.started_at = "running", now() - timedelta(hours=1)  # the server died mid-run
    db.commit()
    db.close()
    asyncio.run(core.tick("test"))
    db = SessionLocal()
    r = db.get(OpsRun, rid)
    assert r.status == "failed" and "Interrupted" in r.error
    assert db.get(OpsAgent, "t_ok").retry_at is not None  # and it is retried
    db.close()


def test_failures_retry_then_raise_an_issue():
    db = _db()
    a = db.get(OpsAgent, "t_bad")
    a.retry_at, a.state, a.consecutive_failures = None, {}, 0
    db.commit()
    db.close()
    asyncio.run(core.run_agent("t_bad", "manual", "t_bad:manual:1"))
    db = SessionLocal()
    a = db.get(OpsAgent, "t_bad")
    assert a.last_status == "failed" and a.retry_at and a.state["_retry"]["attempt"] == 2
    db.close()
    for attempt in (2, 3, 4):
        asyncio.run(core.run_agent("t_bad", "retry", f"t_bad:manual:1:retry{attempt}", attempt))
    db = SessionLocal()
    a = db.get(OpsAgent, "t_bad")
    assert a.retry_at is None and a.consecutive_failures == 4
    issue = db.scalar(select(OpsIssue).where(OpsIssue.fingerprint == "orchestrator:agent_failing:t_bad"))
    assert issue and issue.severity == "high" and issue.status == "open"
    db.close()


def test_issue_is_resolved_only_after_a_passing_check():
    db = _db()
    db.get(OpsAgent, "t_find").state = {}
    db.commit()
    db.close()
    asyncio.run(core.run_agent("t_find", "manual", "t_find:1"))
    db = SessionLocal()
    i = db.scalar(select(OpsIssue).where(OpsIssue.fingerprint == "t_find:thing"))
    assert i.status == "open" and not (i.verification or "").startswith("Verified")
    db.close()
    asyncio.run(core.run_agent("t_find", "manual", "t_find:2"))
    db = SessionLocal()
    i = db.scalar(select(OpsIssue).where(OpsIssue.fingerprint == "t_find:thing"))
    assert i.status == "resolved" and i.auto_resolved and i.verification.startswith("Verified: check 'thing works' passed")
    db.close()


# ------------------------------------------------------------------ authorization
def test_ops_endpoints_need_admin(c):
    assert c.get("/ops/overview").status_code == 401
    shopper = login(c, "9811111111")
    for method, path in [("get", "/ops/overview"), ("get", "/ops/issues"), ("post", "/ops/agents/uptime/run"),
                         ("put", "/ops/agents/uptime/schedule"), ("post", "/ops/actions/x/approve")]:
        r = getattr(c, method)(path, headers=shopper, **({"json": {"type": "daily", "at": "07:00"}} if method == "put" else {}))
        assert r.status_code == 403, (path, r.status_code)


def test_tick_endpoint_hidden_without_the_secret(c, monkeypatch):
    assert c.post("/ops/tick").status_code == 404
    monkeypatch.setattr(ops_settings, "cron_secret", "a-long-test-secret-value-123456")
    assert c.post("/ops/tick", headers={"X-Ops-Cron-Secret": "wrong"}).status_code == 404
    r = c.post("/ops/tick", headers={"X-Ops-Cron-Secret": "a-long-test-secret-value-123456"})
    assert r.status_code == 200  # OPS_ENABLED is off in tests, so it reports that instead of running
    assert "switched off" in r.json().get("note", "")


def test_admin_dashboard_flow(c):
    adm = login(c, "9822222222", admin=True)
    o = c.get("/ops/overview", headers=adm)
    assert o.status_code == 200, o.text
    body = o.json()
    assert {a["id"] for a in body["agents"]} >= {"uptime", "bugs", "payments", "security", "ai_quality", "data_guardian",
                                                   "support", "release", "orchestrator"}
    assert all(i["connected"] in (True, False) for i in body["integrations"])
    # schedules are validated on the server
    assert c.put("/ops/agents/payments/schedule", headers=adm, json={"type": "daily", "at": "99:00"}).status_code == 400
    r = c.put("/ops/agents/payments/schedule", headers=adm, json={"type": "daily", "at": "06:30"})
    assert r.status_code == 200 and "06:30" in r.json()["schedule_text"]
    # only Group B can be switched
    assert c.put("/ops/agents/security/permissions", headers=adm, json={"key": "revoke_sessions", "on": True}).status_code == 400
    assert c.put("/ops/agents/security/permissions", headers=adm, json={"key": "block_ip", "on": True}).status_code == 200
    c.put("/ops/agents/security/permissions", headers=adm, json={"key": "block_ip", "on": False})
    # Run Now really runs on the server: the run row moves to a finished state
    r = c.post("/ops/agents/support/run", headers=adm)
    assert r.status_code == 200
    run = c.get(f"/ops/runs/{r.json()['run_id']}", headers=adm).json()
    assert run["status"] in ("succeeded", "failed") and run["checks"]


# ------------------------------------------------------------------ action groups
def _action(kind, group, params, agent="payments", key=None):
    db = SessionLocal()
    a = OpsAction(idem_key=key or f"{agent}:{kind}:{now().timestamp()}", agent_id=agent, group=group, kind=kind, params=params,
                  description=f"test {kind}", status="pending_approval")
    db.add(a)
    db.flush()
    policy.place(db, a)
    db.commit()
    aid, st = a.id, a.status
    db.close()
    return aid, st


def test_group_b_needs_the_switch():
    _db().close()
    ctx_agent = SessionLocal()
    agent = ctx_agent.get(OpsAgent, "security")
    agent.permissions = {"block_ip": False}
    run = OpsRun(agent_id="security", idem_key=f"t:{now().timestamp()}", trigger="test", status="running")
    ctx_agent.add(run)
    ctx_agent.flush()
    ctx = core.Ctx(ctx_agent, agent, run)
    ctx.action("block_ip", "B", "Block 203.0.113.9", key="ip:test1", params={"ip": "203.0.113.9", "hours": 1})
    core._handle_actions(ctx_agent, ctx)
    ctx_agent.commit()
    a = ctx_agent.scalar(select(OpsAction).where(OpsAction.idem_key == "security:block_ip:ip:test1"))
    assert a.status == "blocked" and not policy.is_blocked("203.0.113.9")
    # the same action is never placed twice
    core._handle_actions(ctx_agent, ctx)
    ctx_agent.commit()
    assert len(list(ctx_agent.scalars(select(OpsAction).where(OpsAction.idem_key == "security:block_ip:ip:test1")))) == 1
    ctx_agent.close()


def test_group_c_waits_then_runs_after_approval(c):
    adm = login(c, "9833333333", admin=True)
    db = SessionLocal()
    u = db.scalar(select(User).where(User.phone.like("%9833333333")))
    p = Payment(user_id=u.id, purpose="job", item_ref="j1", amount=1500, gateway_order_id=f"o_{now().timestamp()}",
                gateway_payment_id=f"pay_{now().timestamp()}", status="refund_due")
    db.add(p)
    db.commit()
    pid = p.id
    db.close()
    aid, st = _action("retry_refund", "C", {"payment_id": pid})
    assert st == "pending_approval"
    db = SessionLocal()
    assert db.get(Payment, pid).status == "refund_due"  # nothing happened on its own
    db.close()
    r = c.post(f"/ops/actions/{aid}/approve", headers=adm)
    assert r.status_code == 200 and r.json()["status"] == "executed", r.text
    assert "refunded" in r.json()["verification"]
    assert c.post(f"/ops/actions/{aid}/approve", headers=adm).status_code == 409  # never twice
    # a Group C step with no executor is left to a person
    _, st = _action("deploy_production", "C", {})
    assert st == "manual"


def test_ai_pause_blocks_new_paid_ai_calls(monkeypatch):
    from fastapi import HTTPException
    from app import integrations
    monkeypatch.setattr(policy, "ai_paused", lambda: True)

    async def go():
        db = SessionLocal()
        try:
            async with integrations.charged(db, User(id="nobody", roles="shopper"), next(iter(integrations.pricing.AI_TOOLS))):
                pass
        finally:
            db.close()
    with pytest.raises(HTTPException) as e:
        asyncio.run(go())
    assert e.value.status_code == 503 and "paused" in e.value.detail


# ------------------------------------------------------------------ privacy
def test_capture_scrubs_secrets_and_contact_details():
    s = capture.scrub("Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc user a.b@example.com phone +91 9876543210 key rzp_live_ABCDEF123456")
    assert "example.com" not in s and "9876543210" not in s and "eyJhbGci" not in s and "rzp_live_ABCDEF" not in s


def test_client_errors_are_recorded_and_scrubbed(c):
    capture.drain()
    r = c.post("/ops/client-errors", json={"name": "TypeError", "message": "boom for me@example.com", "screen": "/studio"})
    assert r.status_code == 204
    items = capture.drain()
    assert items and items[-1]["kind"] == "client_error" and "example.com" not in items[-1]["message"]


# ------------------------------------------------------------------ real agents on the local database
def _run(agent_id):
    db = _db()
    db.get(OpsAgent, agent_id).paused = False
    db.commit()
    db.close()
    rid = asyncio.run(core.run_agent(agent_id, "manual", f"{agent_id}:test:{now().timestamp()}"))
    db = SessionLocal()
    r = db.get(OpsRun, rid)
    out = (r.status, {ch["name"]: ch for ch in r.checks or []}, r.error)
    db.close()
    return out


def test_payments_agent_finds_real_problems():
    db = SessionLocal()
    u = User(email=f"pay{now().timestamp()}@test.invalid", name="P", roles="shopper")
    db.add(u)
    db.flush()
    db.add(LedgerEntry(user_id=u.id, amount=-500, kind="adjust", ref=f"t{now().timestamp()}", note="test overdraw"))
    db.commit()
    db.close()
    status, checks, err = _run("payments")
    assert status == "succeeded", err
    assert checks["Wallet balances"]["status"] == "fail"
    assert any(ch["status"] == "not_connected" for ch in checks.values())  # Razorpay keys are not set in tests
    db = SessionLocal()
    assert db.scalar(select(OpsIssue).where(OpsIssue.agent_id == "payments", OpsIssue.severity == "critical"))
    db.close()


@pytest.mark.parametrize("agent_id", ["bugs", "support", "ai_quality", "data_guardian", "orchestrator"])
def test_local_agents_run_for_real(agent_id):
    status, checks, err = _run(agent_id)
    assert status == "succeeded", err
    assert checks, "an agent must report what it checked"
    assert all(ch["status"] in core.STATUSES for ch in checks.values())


def test_data_guardian_backup_is_encrypted_and_restorable():
    from app.ops.models import OpsBackup
    status, checks, _ = _run("data_guardian")
    assert status == "succeeded"
    db = SessionLocal()
    b = db.scalar(select(OpsBackup).order_by(OpsBackup.created_at.desc()))
    assert b and b.encrypted and b.status == "verified"
    db.close()


def test_uptime_marks_missing_server_address_not_connected(monkeypatch):
    from app.ops import probes
    from app.ops.agents import uptime
    fake = probes.Probe(True, 200, 5, 1, "", b"<html><script src=\"/_expo/static/js/web/entry-abc.js\"></script></html>", {})
    monkeypatch.setattr(uptime, "http", lambda *a, **k: fake)
    monkeypatch.setattr(ops_settings, "self_url", "")
    status, checks, err = _run("uptime")
    assert status == "succeeded", err
    assert any(ch["status"] == "not_connected" for ch in checks.values())
    assert checks["Database connection"]["status"] == "ok"
