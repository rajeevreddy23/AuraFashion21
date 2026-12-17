"""Fixes from the Dec 17 audit: refunds that really happen, stuck jobs, late payments, spoofed IPs.
Run from server/:  python -m pytest -q"""
import asyncio
import hashlib
import hmac
import io
import os
import tempfile
from datetime import timedelta

_tmp = tempfile.mkdtemp()
os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("DATABASE_URL", f"sqlite:///{_tmp}/a.db")
os.environ.setdefault("MEDIA_DIR", f"{_tmp}/media")
os.environ.setdefault("AUTH_MODE", "dev")
os.environ.setdefault("PROVIDER_MODE", "mock")

import httpx  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image  # noqa: E402

from app import services as S  # noqa: E402
from app.db import SessionLocal  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Job, Payment, now  # noqa: E402
from app.security import reset_rate_limits  # noqa: E402

SECRET = S.DEV_GATEWAY_SECRET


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
    return {"Authorization": "Bearer " + r.json()["token"]}


def jpg():
    b = io.BytesIO()
    Image.new("RGB", (600, 800), (120, 40, 60)).save(b, "JPEG")
    return b.getvalue()


def upload(c, h, kind):
    r = c.post(f"/uploads?kind={kind}", headers=h, files={"file": ("x.jpg", jpg(), "image/jpeg")})
    assert r.status_code == 200, r.text
    return r.json()["asset_id"]


def pay(c, h, purpose, ref, pid):
    o = c.post("/payments/order", headers=h, json={"purpose": purpose, "item_ref": ref})
    assert o.status_code == 200, o.text
    o = o.json()
    sig = hmac.new(SECRET.encode(), f"{o['gateway_order_id']}|{pid}".encode(), hashlib.sha256).hexdigest()
    return o, c.post("/payments/verify", headers=h, json={"gateway_order_id": o["gateway_order_id"], "gateway_payment_id": pid, "signature": sig})


def test_job_left_running_by_a_restart_is_failed_and_refunded(c):
    a = login(c, "9717000001")
    pay(c, a, "wallet_topup", "pack50", "pay_aud1")
    photo, garment = upload(c, a, "photo"), upload(c, a, "garment")
    j = c.post("/jobs", headers=a, json={"kind": "tryon_normal", "person_asset_id": photo, "garment_asset_id": garment}).json()
    held = c.get("/wallet", headers=a).json()["balance"]
    assert held < 50
    db = SessionLocal()  # simulate the server dying mid-job: status stays "running"
    job = db.get(Job, j["id"])
    job.status, job.started_at = "running", now() - timedelta(hours=1)
    db.commit()
    db.close()
    S.cleanup_expired()
    assert c.get(f"/jobs/{j['id']}", headers=a).json()["status"] == "failed"
    assert c.get("/wallet", headers=a).json()["balance"] == 50
    S.cleanup_expired()  # running it again never refunds twice
    assert c.get("/wallet", headers=a).json()["balance"] == 50


def test_fresh_running_job_is_left_alone(c):
    a = login(c, "9717000002")
    pay(c, a, "wallet_topup", "pack50", "pay_aud2")
    photo, garment = upload(c, a, "photo"), upload(c, a, "garment")
    j = c.post("/jobs", headers=a, json={"kind": "tryon_normal", "person_asset_id": photo, "garment_asset_id": garment}).json()
    db = SessionLocal()
    job = db.get(Job, j["id"])
    job.status, job.started_at = "running", now()
    db.commit()
    db.close()
    S.cleanup_expired()
    assert c.get(f"/jobs/{j['id']}", headers=a).json()["status"] == "running"


def _razorpay_job(c, h):
    from app import pricing
    sk_design = c.post("/designs", headers=h, json={"name": "Late pay", "garment_type": "lehenga", "data": {"views": {}}}).json()
    r = c.post(f"/uploads?kind=sketch&design_id={sk_design['id']}", headers=h, files={"file": ("x.jpg", jpg(), "image/jpeg")})
    j = c.post("/jobs", headers=h, json={"kind": "generate", "pay_method": "razorpay", "design_id": sk_design["id"],
                                         "sketch_asset_id": r.json()["asset_id"]}).json()
    assert j["status"] == "awaiting_payment", j
    assert pricing  # noqa
    return j


def test_payment_after_job_was_cancelled_is_returned(c):
    a = login(c, "9717000003")
    j = _razorpay_job(c, a)
    o = c.post("/payments/order", headers=a, json={"purpose": "job", "item_ref": j["id"]}).json()
    assert c.post(f"/jobs/{j['id']}/cancel", headers=a).json()["status"] == "cancelled"
    sig = hmac.new(SECRET.encode(), f"{o['gateway_order_id']}|pay_late".encode(), hashlib.sha256).hexdigest()
    r = c.post("/payments/verify", headers=a, json={"gateway_order_id": o["gateway_order_id"], "gateway_payment_id": "pay_late", "signature": sig})
    assert r.status_code == 200, r.text
    db = SessionLocal()
    assert db.get(Payment, o["payment_id"]).status == "refunded"
    db.close()
    assert c.get(f"/jobs/{j['id']}", headers=a).json()["status"] == "cancelled"  # nothing ran for it
    # a second verify (or the webhook) for the same payment changes nothing
    c.post("/payments/verify", headers=a, json={"gateway_order_id": o["gateway_order_id"], "gateway_payment_id": "pay_late", "signature": sig})
    db = SessionLocal()
    assert db.get(Payment, o["payment_id"]).status == "refunded"
    db.close()


def test_failed_gateway_refund_is_not_recorded_as_refunded(monkeypatch):
    p = Payment(id="p_x", user_id="u", purpose="job", item_ref="j", amount=1500, gateway_order_id="o", gateway_payment_id="pay_1", status="paid")
    monkeypatch.setattr(S.settings, "razorpay_key_id", "rzp_test_x")
    monkeypatch.setattr(S.settings, "razorpay_key_secret", "s")

    def boom(*a, **k):
        raise httpx.ConnectError("down")
    monkeypatch.setattr(S.httpx, "post", boom)
    S.refund_payment(p)
    assert p.status == "refund_due"

    class Refused:
        status_code = 400
    monkeypatch.setattr(S.httpx, "post", lambda *a, **k: Refused())
    p.status = "paid"
    S.refund_payment(p)
    assert p.status == "refund_due"

    class Ok:
        status_code = 200
    monkeypatch.setattr(S.httpx, "post", lambda *a, **k: Ok())
    p.status = "paid"
    S.refund_payment(p)
    assert p.status == "refunded"


def test_hosted_server_without_keys_never_claims_a_refund(monkeypatch):
    p = Payment(id="p_y", user_id="u", purpose="job", item_ref="j", amount=1500, gateway_order_id="o", gateway_payment_id="pay_2", status="paid")
    monkeypatch.setattr(S.settings, "razorpay_key_id", "")
    monkeypatch.setattr(S.settings, "hosted", True)
    S.refund_payment(p)
    assert p.status == "refund_due"


def test_spoofed_forwarded_for_cannot_dodge_rate_limits(monkeypatch):
    from starlette.requests import Request
    from app import security
    monkeypatch.setattr(security.settings, "trust_proxy", True)
    monkeypatch.setattr(security.settings, "trust_proxy_hops", 2)
    # caller typed "1.1.1.1"; Cloudflare appended the real IP; Render appended the Cloudflare edge
    req = Request({"type": "http", "headers": [(b"x-forwarded-for", b"1.1.1.1, 203.0.113.9, 104.22.17.40")], "client": ("10.0.0.1", 1)})
    assert security.client_ip(req) == "203.0.113.9"
    req = Request({"type": "http", "headers": [(b"x-forwarded-for", b"9.9.9.9, 203.0.113.9, 104.22.17.40"),
                                                 (b"cf-connecting-ip", b"203.0.113.9")], "client": ("10.0.0.1", 1)})
    assert security.client_ip(req) == "203.0.113.9"
    monkeypatch.setattr(security.settings, "trust_proxy", False)
    assert security.client_ip(req) == "10.0.0.1"
