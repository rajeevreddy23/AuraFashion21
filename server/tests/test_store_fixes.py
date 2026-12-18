"""The five store fixes: real account deletion, privacy page, real admin figures, Android build numbers, and
'report this result' on AI images. Run from server/:  python -m pytest -q tests/test_store_fixes.py"""
import os
import tempfile

_tmp = tempfile.mkdtemp()
os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("DATABASE_URL", f"sqlite:///{_tmp}/store.db")
os.environ.setdefault("MEDIA_DIR", f"{_tmp}/media")
os.environ.setdefault("AUTH_MODE", "dev")
os.environ.setdefault("PROVIDER_MODE", "mock")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import select  # noqa: E402

from app import services as S  # noqa: E402
from app.db import SessionLocal, init_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Asset, Boutique, CustomRequest, Design, GroupRequest, Job, LedgerEntry, User  # noqa: E402
from app.ops.models import OpsFeedback  # noqa: E402
from app.security import encrypt, issue_token, reset_rate_limits  # noqa: E402

init_db()


@pytest.fixture(scope="module")
def c():
    with TestClient(app) as client:
        yield client


@pytest.fixture(autouse=True)
def _limits():
    reset_rate_limits()


def login(c, phone):
    r = c.post("/auth/login", json={"phone": phone, "otp": "123456"})
    assert r.status_code == 200, r.text
    return {"Authorization": "Bearer " + r.json()["token"]}, r.json()["user"]["id"]


def seed(uid: str) -> dict:
    """A user with a photo file, a design, a custom order, a group request, a job and feedback."""
    db = SessionLocal()
    a = S.save_asset(db, uid, "model", b"\xff\xd8fakejpeg", None, None)
    a.label = "Meera, size M"
    d = Design(owner_id=uid, name="Wedding lehenga", garment_type="lehenga", data={"layers": [1, 2]})
    db.add(d)
    db.flush()
    b = db.scalar(select(Boutique)) or Boutique(name="Test boutique", verified=True)
    db.add(b)
    db.flush()
    r = CustomRequest(user_id=uid, boutique_id=b.id, design_id=d.id, measurements_enc=encrypt('{"bust": 88}'),
                      notes="call me on my other number", design_snapshot={"x": 1}, status="quoted")
    g = GroupRequest(user_id=uid, occasion="wedding", theme_id="t1", style="classic", members=[{"name": "Anu", "age": 9}],
                     deadline="2027-01-10", estimate=100000)
    j = Job(owner_id=uid, kind="generate", status="succeeded", params={"instruction": "red border"}, price=1900, pay_method="wallet")
    f = OpsFeedback(user_id=uid, category="bug", message="my phone 9876543210 crashed")
    db.add_all([r, g, j, f])
    db.commit()
    out = {"asset": a.id, "path": a.path, "design": d.id, "req": r.id, "group": g.id, "job": j.id, "fb": f.id}
    db.close()
    return out


# ------------------------------------------------------------------ 1. account deletion
def test_deletion_needs_sign_in_and_typed_confirmation(c):
    assert c.request("DELETE", "/me", json={"confirm": "DELETE"}).status_code == 401
    h, _ = login(c, "9000000101")
    assert c.request("DELETE", "/me", json={"confirm": "yes"}, headers=h).status_code == 422
    assert c.request("DELETE", "/me", headers=h).status_code == 422


def test_deletion_removes_data_files_and_sessions(c):
    h, uid = login(c, "9000000102")
    ids = seed(uid)
    assert os.path.exists(ids["path"])
    chk = c.get("/me/deletion", headers=h).json()
    assert chk["can_delete"] is True and chk["blockers"] == []
    assert chk["will_remove"] == {"images": 1, "designs": 1, "custom_orders": 1, "group_requests": 1}

    r = c.request("DELETE", "/me", json={"confirm": "DELETE"}, headers=h)
    assert r.status_code == 200, r.text
    assert r.json()["removed"]["files"] == 1
    assert not os.path.exists(ids["path"])                 # the stored photo file itself is gone
    assert c.get("/me", headers=h).status_code == 401      # every session ended
    db = SessionLocal()
    u = db.get(User, uid)
    assert (u.phone, u.email, u.firebase_uid, u.name, u.roles) == (None, None, None, "Deleted account", "deleted")
    a = db.get(Asset, ids["asset"])
    assert a.deleted and a.label == ""
    d = db.get(Design, ids["design"])
    assert d.deleted and d.data == {} and d.name == "Deleted"
    req = db.get(CustomRequest, ids["req"])
    assert req.status == "cancelled" and req.notes == "" and req.design_snapshot == {} and "88" not in req.measurements_enc
    assert db.get(GroupRequest, ids["group"]).members == []
    assert db.get(Job, ids["job"]).params == {}
    fb = db.get(OpsFeedback, ids["fb"])
    assert fb.user_id is None and "9876543210" not in fb.message
    db.close()
    # signing in again with the same phone starts a brand-new, empty account
    h2, uid2 = login(c, "9000000102")
    assert uid2 != uid and c.get("/designs", headers=h2).json() == []


def test_deletion_refuses_while_wallet_holds_money_and_moves_no_money(c):
    h, uid = login(c, "9000000103")
    db = SessionLocal()
    S.ledger_add(db, uid, 5000, "topup", "test-store-del-1")
    db.commit()
    before = db.query(LedgerEntry).filter(LedgerEntry.user_id == uid).count()
    db.close()
    chk = c.get("/me/deletion", headers=h).json()
    assert chk["can_delete"] is False and "₹50.00" in chk["blockers"][0]
    assert c.request("DELETE", "/me", json={"confirm": "DELETE"}, headers=h).status_code == 409
    db = SessionLocal()
    assert db.query(LedgerEntry).filter(LedgerEntry.user_id == uid).count() == before   # no refund, no balance change
    assert db.get(User, uid).phone == "9000000103"                                        # nothing deleted
    db.close()
    assert c.get("/me", headers=h).status_code == 200


def test_deletion_refuses_with_order_in_production(c):
    h, uid = login(c, "9000000104")
    ids = seed(uid)
    db = SessionLocal()
    db.get(CustomRequest, ids["req"]).status = "in_production"
    db.commit()
    db.close()
    chk = c.get("/me/deletion", headers=h).json()
    assert chk["can_delete"] is False and "in progress with a boutique" in chk["blockers"][0]
    assert c.request("DELETE", "/me", json={"confirm": "DELETE"}, headers=h).status_code == 409


def test_staff_cannot_delete_from_the_app(c):
    h, uid = login(c, "9000000105")
    db = SessionLocal()
    u = db.get(User, uid)
    u.roles = "shopper,admin"
    db.commit()
    tok = issue_token(u)
    db.close()
    hs = {"Authorization": "Bearer " + tok}
    assert c.get("/me/deletion", headers=hs).json()["can_delete"] is False
    assert c.request("DELETE", "/me", json={"confirm": "DELETE"}, headers=hs).status_code == 409


# ------------------------------------------------------------------ 3. admin figures are real
def test_admin_stats_are_counted_from_the_database(c):
    h, uid = login(c, "9000000106")
    assert c.get("/admin/stats", headers=h).status_code == 403   # shoppers can't read them
    db = SessionLocal()
    u = db.get(User, uid)
    u.roles = "shopper,admin"
    for st in ("succeeded", "succeeded", "succeeded", "failed"):
        db.add(Job(owner_id=uid, kind="tryon_normal", status=st, params={}, price=900, pay_method="wallet"))
    db.commit()
    tok = issue_token(u)
    db.close()
    s = c.get("/admin/stats", headers={"Authorization": "Bearer " + tok}).json()
    db = SessionLocal()
    done = db.query(Job).filter(Job.status == "succeeded").count()
    failed = db.query(Job).filter(Job.status == "failed").count()
    tryons = db.query(Job).filter(Job.kind.like("tryon_%"), Job.status.in_(("queued", "running", "succeeded", "failed"))).count()
    db.close()
    assert s["tryons_24h"] == tryons >= 4
    assert s["success_rate_24h"] == round(100 * done / (done + failed), 1)
    assert s["open_custom_orders"] >= 1 and s["users"] >= 1


# ------------------------------------------------------------------ 5. report this result
def test_report_ai_result_links_only_own_job(c):
    h, uid = login(c, "9000000107")
    _, other = login(c, "9000000108")
    db = SessionLocal()
    mine = Job(owner_id=uid, kind="tryon_normal", status="succeeded", params={}, price=900, pay_method="wallet")
    theirs = Job(owner_id=other, kind="tryon_normal", status="succeeded", params={}, price=900, pay_method="wallet")
    db.add_all([mine, theirs])
    db.commit()
    mine_id, theirs_id = mine.id, theirs.id
    db.close()
    for ref, expect in ((mine_id, mine_id), (theirs_id, "")):
        r = c.post("/ops/feedback", headers=h, json={"message": "Reported AI result: Poor quality", "category": "ai_result",
                                                     "screen": "tryon/result", "ref": ref})
        assert r.status_code == 200, r.text
        db = SessionLocal()
        assert db.get(OpsFeedback, r.json()["id"]).ref == expect
        db.close()
    assert c.post("/ops/feedback", headers=h, json={"message": "x" * 5, "category": "ai_result", "ref": "../../etc"}).status_code == 422


# ------------------------------------------------------------------ 2, 4, 5 and 1 as the release agent sees them
def test_release_agent_sees_the_store_fixes(monkeypatch):
    from app.ops import core
    from app.ops.agents import release
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    monkeypatch.setattr("app.ops.agents.release.repo_file",
                        lambda rel: (open(os.path.join(root, rel), "rb").read(), "deployed copy")
                        if os.path.exists(os.path.join(root, rel)) else (None, "not found"))
    monkeypatch.setattr("app.ops.agents.release.http", lambda *a, **k: type("R", (), {"ok": False, "error": "offline in test", "body": b""})())
    core.load_agents()
    ctx = core.Ctx.__new__(core.Ctx)
    ctx.checks, ctx.findings, ctx.state, ctx.summary = [], [], {}, ""
    ctx.check = lambda name, status, detail="", **k: ctx.checks.append({"name": name, "status": status, "detail": detail})
    ctx.finding = lambda fp, *a, **k: ctx.findings.append(fp)
    release.run(ctx)
    by = {x["name"]: x["status"] for x in ctx.checks}
    assert by["Account deletion (store requirement)"] == "ok"
    assert by["Privacy policy page"] == "ok"
    assert by["Android version code"] == "ok"
    assert by["Report button on AI results (store requirement)"] == "ok"
    assert ctx.findings == []
