"""Agents that act on their own: second AI engine try, engine cool-down, agent restart, Group B defaults.
Run from server/:  python -m pytest -q tests/test_autonomy.py"""
import asyncio
import os
import tempfile
from datetime import timedelta

_tmp = tempfile.mkdtemp()
os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("DATABASE_URL", f"sqlite:///{_tmp}/auto.db")
os.environ.setdefault("MEDIA_DIR", f"{_tmp}/media")
os.environ.setdefault("AUTH_MODE", "dev")
os.environ.setdefault("PROVIDER_MODE", "mock")

import pytest  # noqa: E402
from sqlalchemy import select  # noqa: E402

from app import providers as P  # noqa: E402
from app import services as S  # noqa: E402
from app.db import SessionLocal, init_db  # noqa: E402
from app.models import Job, LedgerEntry, User, now  # noqa: E402
from app.ops import core, policy  # noqa: E402
from app.ops.models import OpsAction, OpsAgent, OpsRun  # noqa: E402

init_db()


class Fake(P.Provider):
    def __init__(self, name, fail=False):
        self.name, self.fail, self.cost_usd, self.calls = name, fail, 0.01, 0

    async def run(self, inp):
        self.calls += 1
        if self.fail:
            raise P.ProviderError("engine down")
        return b"\xff\xd8result-from-" + self.name.encode()


@pytest.fixture
def engines(monkeypatch):
    first, second = Fake("fake:first", fail=True), Fake("fake:second")
    monkeypatch.setattr(P.settings, "provider_mode", "live")
    monkeypatch.setitem(P.SLOTS, "garment_generation", [first, second])
    P.COOLDOWN.clear()
    yield first, second
    P.COOLDOWN.clear()


def _user(phone):
    db = SessionLocal()
    u = User(phone=phone, roles="shopper")
    db.add(u)
    db.commit()
    uid = u.id
    db.close()
    return uid


def _job(uid):
    db = SessionLocal()
    S.ledger_add(db, uid, 15, "topup", f"t-{uid}", "test credit")
    S.ledger_add(db, uid, -15, "job", f"j-{uid}", "test charge")
    j = Job(owner_id=uid, kind="generate", status="queued", params={}, price=15, pay_method="wallet")
    db.add(j)
    db.commit()
    jid = j.id
    db.close()
    return jid


# ------------------------------------------------------------------ 1. second engine try
def test_job_moves_to_the_backup_engine_when_the_first_fails(engines):
    first, second = engines
    jid = _job(_user("+919500000001"))
    asyncio.run(S.run_job(jid))
    db = SessionLocal()
    j = db.get(Job, jid)
    assert j.status == "succeeded" and j.provider == "fake:second"
    assert j.params["engine_retry"] == "fake:first"
    assert not db.scalar(select(LedgerEntry).where(LedgerEntry.kind == "refund", LedgerEntry.ref == jid))
    db.close()
    assert first.calls == 1 and second.calls == 1


def test_job_is_refunded_once_when_every_engine_fails(engines):
    first, second = engines
    second.fail = True
    jid = _job(_user("+919500000002"))
    asyncio.run(S.run_job(jid))
    asyncio.run(S.run_job(jid))  # a second worker never refunds twice
    db = SessionLocal()
    assert db.get(Job, jid).status == "failed"
    refunds = list(db.scalars(select(LedgerEntry).where(LedgerEntry.kind == "refund", LedgerEntry.ref == jid)))
    assert len(refunds) == 1 and refunds[0].amount == 15
    db.close()


# ------------------------------------------------------------------ 2. engine cool-down
def test_cool_down_puts_the_healthy_engine_first_and_survives_a_reload(engines):
    db = SessionLocal()
    ok, summary, proof = policy.EXECUTORS["cool_down_engine"](db, {"engine": "fake:first", "minutes": 30})
    db.commit()
    assert ok and proof.startswith("Verified")
    assert [p.name for p in P.candidates("garment_generation", 1.0)] == ["fake:second", "fake:first"]
    P.COOLDOWN.clear()  # another server process: the setting in the database brings it back
    policy.refresh_caches(db)
    assert P.cooled("fake:first")
    db.close()


def test_cool_down_refuses_an_engine_with_no_backup(engines, monkeypatch):
    monkeypatch.setitem(P.SLOTS, "garment_generation", [Fake("fake:alone")])
    db = SessionLocal()
    ok, summary, _ = policy.EXECUTORS["cool_down_engine"](db, {"engine": "fake:alone"})
    assert not ok and "no backup" in summary and not P.cooled("fake:alone")
    db.close()


def test_ai_quality_agent_cools_down_a_failing_engine_by_itself(engines):
    uid = _user("+919500000003")
    db = SessionLocal()
    for _ in range(4):
        db.add(Job(owner_id=uid, kind="generate", status="failed", params={}, price=15, pay_method="wallet",
                   provider="fake:first", created_at=now() - timedelta(minutes=5),
                   started_at=now() - timedelta(minutes=5), finished_at=now() - timedelta(minutes=4)))
    db.add(Job(owner_id=uid, kind="generate", status="succeeded", params={}, price=15, pay_method="wallet",
               provider="fake:second", created_at=now() - timedelta(minutes=5),
               started_at=now() - timedelta(minutes=5), finished_at=now() - timedelta(minutes=4)))
    db.commit()
    core.ensure_agents(db)
    db.get(OpsAgent, "ai_quality").paused = False
    db.commit()
    db.close()
    asyncio.run(core.run_agent("ai_quality", "manual", f"ai_quality:test:{now().timestamp()}"))
    db = SessionLocal()
    a = db.scalar(select(OpsAction).where(OpsAction.kind == "cool_down_engine"))
    assert a is not None and a.group == "A" and a.status == "executed", (a and a.status)
    db.close()
    assert P.cooled("fake:first")


# ------------------------------------------------------------------ 3. Group B switches that start on
def _place_b(agent_id, kind, key, params, switch=None):
    db = SessionLocal()
    core.ensure_agents(db)
    agent = db.get(OpsAgent, agent_id)
    agent.permissions = {} if switch is None else {kind: switch}
    run = OpsRun(agent_id=agent_id, idem_key=f"t:{key}:{now().timestamp()}", trigger="test", status="running")
    db.add(run)
    db.flush()
    ctx = core.Ctx(db, agent, run)
    ctx.action(kind, "B", f"test {kind}", key=key, params=params)
    core._handle_actions(db, ctx)
    db.commit()
    st = db.scalar(select(OpsAction).where(OpsAction.idem_key == f"{agent_id}:{kind}:{key}")).status
    db.close()
    return st


def test_block_ip_runs_by_default_and_stops_when_the_admin_turns_it_off():
    assert _place_b("security", "block_ip", "ip:auto1", {"ip": "198.51.100.7", "hours": 1}) == "executed"
    assert policy.is_blocked("198.51.100.7")
    assert _place_b("security", "block_ip", "ip:auto2", {"ip": "198.51.100.8", "hours": 1}, switch=False) == "blocked"
    assert not policy.is_blocked("198.51.100.8")


def test_github_issue_stays_off_by_default():
    assert _place_b("bugs", "github_issue", "gh:auto1", {"title": "x", "body": "y"}) == "blocked"


# ------------------------------------------------------------------ 4. restart an agent that stopped
def test_orchestrator_restarts_an_agent_that_stopped_running():
    db = SessionLocal()
    core.ensure_agents(db)
    sec = db.get(OpsAgent, "security")
    sec.enabled, sec.paused, sec.run_requested_at = True, False, None
    sec.last_success_at = now() - timedelta(days=3)
    db.get(OpsAgent, "orchestrator").paused = False
    db.commit()
    db.close()
    asyncio.run(core.run_agent("orchestrator", "manual", f"orchestrator:test:{now().timestamp()}"))
    db = SessionLocal()
    a = db.scalar(select(OpsAction).where(OpsAction.kind == "restart_agent",
                                          OpsAction.params["agent_id"].as_string() == "security"))
    assert a is not None and a.status == "executed"
    assert db.get(OpsAgent, "security").run_requested_at is not None
    db.close()


def test_restart_leaves_a_paused_agent_alone():
    db = SessionLocal()
    core.ensure_agents(db)
    db.get(OpsAgent, "payments").paused = True
    db.commit()
    ok, summary, _ = policy.EXECUTORS["restart_agent"](db, {"agent_id": "payments"})
    assert not ok and "paused" in summary
    db.close()
