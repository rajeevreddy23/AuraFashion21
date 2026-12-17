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


# ------------------------------------------------------------------ lasting data (Dec 17, part 2)
def test_postgres_links_from_neon_or_render_use_the_installed_driver():
    from app.config import _normalize_db_url
    assert _normalize_db_url("postgres://u:p@h/db?sslmode=require") == "postgresql+psycopg://u:p@h/db?sslmode=require"
    assert _normalize_db_url("postgresql://u:p@h/db") == "postgresql+psycopg://u:p@h/db"
    assert _normalize_db_url("postgresql+psycopg://u@h/db") == "postgresql+psycopg://u@h/db"
    assert _normalize_db_url("sqlite:///./aura.db") == "sqlite:///./aura.db"


class _FakeBucket:
    """Stands in for an S3/R2 client: keeps objects in memory."""
    def __init__(self):
        self.objects = {}

    def put_object(self, Bucket, Key, Body, ContentType):
        self.objects[(Bucket, Key)] = Body

    def get_object(self, Bucket, Key):
        return {"Body": io.BytesIO(self.objects[(Bucket, Key)])}

    def delete_object(self, Bucket, Key):
        self.objects.pop((Bucket, Key), None)


def test_photos_go_to_the_bucket_when_one_is_set(c, monkeypatch):
    from app import storage
    bucket = _FakeBucket()
    monkeypatch.setattr(storage.settings, "s3_bucket", "dressmate-media")
    monkeypatch.setattr(storage.settings, "s3_endpoint", "https://acct.r2.cloudflarestorage.com")
    monkeypatch.setattr(storage.settings, "s3_access_key_id", "id")
    monkeypatch.setattr(storage.settings, "s3_secret_access_key", "secret")
    monkeypatch.setattr(storage, "_client", lambda: bucket)
    a = login(c, "9717000004")
    asset_id = upload(c, a, "photo")
    with SessionLocal() as db:
        from app.models import Asset
        row = db.get(Asset, asset_id)
        assert row.path.startswith("s3:") and not os.path.exists(row.path)  # nothing on the local disk
        assert len(bucket.objects) == 1
    url = c.get(f"/assets/{asset_id}/url", headers=a).json()["url"]
    r = c.get(url[url.index("/media/"):])  # the signed media link serves the photo from the bucket
    assert r.status_code == 200 and r.content[:2] == b"\xff\xd8"
    with SessionLocal() as db:
        S.delete_asset(db.get(Asset, asset_id))
        db.commit()
    assert bucket.objects == {}  # deleting the photo removes it from the bucket too
    assert c.get(url[url.index("/media/"):]).status_code == 404


def test_photos_stay_on_disk_without_a_bucket(c):
    a = login(c, "9717000005")
    asset_id = upload(c, a, "photo")
    with SessionLocal() as db:
        from app.models import Asset
        row = db.get(Asset, asset_id)
        assert not row.path.startswith("s3:") and os.path.exists(row.path)


def test_wallet_row_lock_does_not_block_job_inserts():
    """On Postgres, FOR UPDATE on the user row waits for every open job/ledger insert (they hold KEY SHARE),
    while those requests wait for the app lock: parallel wallet try-ons froze. FOR NO KEY UPDATE avoids that."""
    from sqlalchemy.dialects import postgresql
    seen = []

    class Db:
        def execute(self, stmt):
            seen.append(str(stmt.compile(dialect=postgresql.dialect())))

        def scalar(self, *_a, **_k):
            return 10_000

    S.hold_funds.__globals__["ledger_add"], orig = (lambda *a, **k: True), S.ledger_add
    try:
        S.hold_funds(Db(), type("U", (), {"id": "u1"})(), 500, "j1")
    finally:
        S.hold_funds.__globals__["ledger_add"] = orig
    assert seen and seen[0].endswith("FOR NO KEY UPDATE")
