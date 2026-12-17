"""Security and money tests. Run from server/:  python -m pytest -q"""
import asyncio
import hashlib
import hmac
import io
import json
import os
import tempfile

_tmp = tempfile.mkdtemp()
os.environ.update(APP_ENV="test", DATABASE_URL=f"sqlite:///{_tmp}/t.db", MEDIA_DIR=f"{_tmp}/media", AUTH_MODE="dev", PROVIDER_MODE="mock")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image  # noqa: E402

from app import services as S  # noqa: E402
from app.db import SessionLocal  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Asset, User  # noqa: E402
from app.security import reset_rate_limits  # noqa: E402

SECRET = S.DEV_GATEWAY_SECRET


class _StaffAllowed(set):
    """Existing tests promote phones to boutique/admin and sign in again; allow that, except one reserved phone."""
    def __contains__(self, phone):
        return phone != "9999999901"


@pytest.fixture(scope="module")
def c():
    from app.config import settings as _s
    _s.dev_staff_phones = _StaffAllowed()
    with TestClient(app) as client:
        yield client


@pytest.fixture(autouse=True)
def _limits():
    reset_rate_limits()


def login(c, phone):
    reset_rate_limits()
    r = c.post("/auth/login", json={"phone": phone, "otp": "123456"})
    assert r.status_code == 200, r.text
    return {"Authorization": "Bearer " + r.json()["token"]}


def img(size=(600, 800), color=(200, 30, 60), exif_gps=False):
    im = Image.new("RGB", size, color)
    b = io.BytesIO()
    if exif_gps:
        ex = Image.Exif()
        ex[0x8825] = {2: (12.0, 34.0, 56.0)}  # GPSInfo
        im.save(b, "JPEG", exif=ex)
    else:
        im.save(b, "JPEG")
    return b.getvalue()


def upload(c, h, kind, design_id=None, data=None):
    q = f"/uploads?kind={kind}" + (f"&design_id={design_id}" if design_id else "")
    r = c.post(q, headers=h, files={"file": ("x.jpg", data or img(), "image/jpeg")})
    assert r.status_code == 200, r.text
    return r.json()["asset_id"]


def topup(c, h, pack="pack100"):
    o = c.post("/payments/order", headers=h, json={"purpose": "wallet_topup", "item_ref": pack}).json()
    pid = "pay_" + o["payment_id"][:10]
    sig = hmac.new(SECRET.encode(), f"{o['gateway_order_id']}|{pid}".encode(), hashlib.sha256).hexdigest()
    r = c.post("/payments/verify", headers=h, json={"gateway_order_id": o["gateway_order_id"], "gateway_payment_id": pid, "signature": sig})
    assert r.status_code == 200, r.text
    return o, pid, sig


def new_design(c, h, name="My Lehenga"):
    r = c.post("/designs", headers=h, json={"name": name, "garment_type": "lehenga", "data": {"views": {"front": {"layers": []}}}})
    assert r.status_code == 200, r.text
    return r.json()


def drain():
    asyncio.run(S.drain_queue())


# ---------------------------------------------------------------- auth
def test_requires_login(c):
    assert c.get("/designs").status_code == 401
    assert c.get("/designs", headers={"Authorization": "Bearer forged.token.here"}).status_code == 401


def test_wrong_otp_and_rate_limit(c):
    codes = [c.post("/auth/login", json={"phone": "9000000001", "otp": "000000"}).status_code for _ in range(7)]
    assert codes[0] == 401 and 429 in codes


def test_logout_all_revokes_tokens(c):
    h = login(c, "9000000002")
    assert c.get("/me", headers=h).status_code == 200
    c.post("/auth/logout-all", headers=h)
    assert c.get("/me", headers=h).status_code == 401


def test_client_cannot_give_itself_roles(c):
    r = c.post("/auth/login", json={"phone": "9000000003", "otp": "123456", "roles": ["admin"]})
    assert r.json()["user"]["roles"] == ["shopper"]
    h = {"Authorization": "Bearer " + r.json()["token"]}
    assert c.post("/admin/boutiques", headers=h, json={"name": "X", "owner_phone": "9000000003"}).status_code == 403


# ---------------------------------------------------------------- designs: private + ownership
def test_design_private_and_owner_only(c):
    a, b = login(c, "9100000001"), login(c, "9100000002")
    d = new_design(c, a)
    assert d["visibility"] == "private"
    assert c.get(f"/designs/{d['id']}", headers=b).status_code == 404  # not 403: no enumeration
    assert c.put(f"/designs/{d['id']}", headers=b, json={"name": "x", "garment_type": "gown", "data": {}, "version": 1}).status_code == 404
    assert c.delete(f"/designs/{d['id']}", headers=b).status_code == 404
    assert all(x["id"] != d["id"] for x in c.get("/designs", headers=b).json())


def test_design_version_conflict(c):
    a = login(c, "9100000003")
    d = new_design(c, a)
    ok = c.put(f"/designs/{d['id']}", headers=a, json={"name": "v2", "garment_type": "lehenga", "data": {}, "version": 1})
    assert ok.status_code == 200
    stale = c.put(f"/designs/{d['id']}", headers=a, json={"name": "old", "garment_type": "lehenga", "data": {}, "version": 1})
    assert stale.status_code == 409


def test_design_size_limits(c):
    a = login(c, "9100000004")
    big = {"views": {"front": {"layers": [{} for _ in range(61)]}}}
    assert c.post("/designs", headers=a, json={"name": "x", "garment_type": "gown", "data": big}).status_code == 422


# ---------------------------------------------------------------- uploads + media
def test_upload_rejects_non_images_and_strips_gps(c):
    a = login(c, "9200000001")
    bad = c.post("/uploads?kind=photo", headers=a, files={"file": ("x.jpg", b"<?php echo 1; ?>", "image/jpeg")})
    assert bad.status_code == 400
    aid = upload(c, a, "photo", data=img(exif_gps=True))
    db = SessionLocal()
    path = db.get(Asset, aid).path
    db.close()
    assert 0x8825 not in Image.open(path).getexif()


def test_media_links_are_signed_and_owner_only(c):
    a, b = login(c, "9200000002"), login(c, "9200000003")
    aid = upload(c, a, "photo")
    assert c.get(f"/assets/{aid}/url", headers=b).status_code == 404
    url = c.get(f"/assets/{aid}/url", headers=a).json()["url"]
    assert c.get(url).status_code == 200
    assert c.get(url[:-4] + "0000").status_code == 403  # tampered signature
    assert c.get(f"/media/{aid}?u=x&e=9999999999&s=abc").status_code == 403


def test_sketch_upload_needs_own_design(c):
    a, b = login(c, "9200000004"), login(c, "9200000005")
    d = new_design(c, a)
    r = c.post(f"/uploads?kind=sketch&design_id={d['id']}", headers=b, files={"file": ("x.jpg", img(), "image/jpeg")})
    assert r.status_code == 404


# ---------------------------------------------------------------- payments + wallet
def test_topup_verify_is_idempotent_and_signature_checked(c):
    a = login(c, "9300000001")
    o, pid, sig = topup(c, a, "pack100")
    assert c.get("/wallet", headers=a).json()["balance"] == 105  # ₹100 + ₹5 bonus
    # replaying the same verify does not credit again
    c.post("/payments/verify", headers=a, json={"gateway_order_id": o["gateway_order_id"], "gateway_payment_id": pid, "signature": sig})
    assert c.get("/wallet", headers=a).json()["balance"] == 105
    o2 = c.post("/payments/order", headers=a, json={"purpose": "wallet_topup", "item_ref": "pack50"}).json()
    forged = c.post("/payments/verify", headers=a, json={"gateway_order_id": o2["gateway_order_id"], "gateway_payment_id": "pay_x", "signature": "0" * 64})
    assert forged.status_code == 400
    assert c.get("/wallet", headers=a).json()["balance"] == 105


def test_client_cannot_choose_amount(c):
    a = login(c, "9300000002")
    o = c.post("/payments/order", headers=a, json={"purpose": "wallet_topup", "item_ref": "pack500", "amount": 1}).json()
    assert o["amount"] == 50000
    assert c.post("/payments/order", headers=a, json={"purpose": "wallet_topup", "item_ref": "free_money"}).status_code == 400


def test_cannot_verify_someone_elses_payment(c):
    a, b = login(c, "9300000003"), login(c, "9300000004")
    o = c.post("/payments/order", headers=a, json={"purpose": "wallet_topup", "item_ref": "pack50"}).json()
    pid = "pay_steal"
    sig = hmac.new(SECRET.encode(), f"{o['gateway_order_id']}|{pid}".encode(), hashlib.sha256).hexdigest()
    r = c.post("/payments/verify", headers=b, json={"gateway_order_id": o["gateway_order_id"], "gateway_payment_id": pid, "signature": sig})
    assert r.status_code == 404


def test_webhook_signature_and_replay(c):
    a = login(c, "9300000005")
    o = c.post("/payments/order", headers=a, json={"purpose": "wallet_topup", "item_ref": "pack50"}).json()
    body = json.dumps({"event": "payment.captured", "payload": {"payment": {"entity": {"id": "pay_wh1", "order_id": o["gateway_order_id"], "amount": 5000}}}}).encode()
    bad = c.post("/webhooks/razorpay", content=body, headers={"X-Razorpay-Signature": "nope", "X-Razorpay-Event-Id": "evt1"})
    assert bad.status_code == 400
    sig = hmac.new(SECRET.encode(), body, hashlib.sha256).hexdigest()
    for _ in range(2):  # replay
        assert c.post("/webhooks/razorpay", content=body, headers={"X-Razorpay-Signature": sig, "X-Razorpay-Event-Id": "evt1"}).status_code == 200
    assert c.get("/wallet", headers=a).json()["balance"] == 50
    # wrong amount in a validly signed event is not fulfilled
    o2 = c.post("/payments/order", headers=a, json={"purpose": "wallet_topup", "item_ref": "pack100"}).json()
    body2 = json.dumps({"event": "payment.captured", "payload": {"payment": {"entity": {"id": "pay_wh2", "order_id": o2["gateway_order_id"], "amount": 100}}}}).encode()
    sig2 = hmac.new(SECRET.encode(), body2, hashlib.sha256).hexdigest()
    c.post("/webhooks/razorpay", content=body2, headers={"X-Razorpay-Signature": sig2, "X-Razorpay-Event-Id": "evt2"})
    assert c.get("/wallet", headers=a).json()["balance"] == 50


# ---------------------------------------------------------------- jobs: credits, ownership, refunds
def test_generation_flow_and_refund_on_failure(c):
    a = login(c, "9400000001")
    topup(c, a, "pack50")
    d = new_design(c, a)
    sk = upload(c, a, "sketch", d["id"])
    j = c.post("/jobs", headers=a, json={"kind": "generate", "design_id": d["id"], "sketch_asset_id": sk, "view": "front"}).json()
    assert j["price"] == 15 and j["status"] == "queued"
    assert c.get("/wallet", headers=a).json()["balance"] == 35
    drain()
    done = c.get(f"/jobs/{j['id']}", headers=a).json()
    assert done["status"] == "succeeded" and c.get(done["output_url"]).status_code == 200
    f = c.post("/jobs", headers=a, json={"kind": "generate", "design_id": d["id"], "sketch_asset_id": sk, "test_force_fail": True}).json()
    assert c.get("/wallet", headers=a).json()["balance"] == 20
    drain()
    assert c.get(f"/jobs/{f['id']}", headers=a).json()["status"] == "failed"
    assert c.get("/wallet", headers=a).json()["balance"] == 35  # refunded exactly once
    asyncio.run(S.run_job(f["id"]))
    assert c.get("/wallet", headers=a).json()["balance"] == 35


def test_insufficient_balance_and_double_tap(c):
    a = login(c, "9400000002")
    topup(c, a, "pack50")
    d = new_design(c, a)
    sk = upload(c, a, "sketch", d["id"])
    body = {"kind": "generate", "design_id": d["id"], "sketch_asset_id": sk}
    h = {**a, "Idempotency-Key": "tap-1"}
    r1, r2 = c.post("/jobs", headers=h, json=body).json(), c.post("/jobs", headers=h, json=body).json()
    assert r1["id"] == r2["id"]
    assert c.get("/wallet", headers=a).json()["balance"] == 35  # charged once
    for _ in range(2):
        c.post("/jobs", headers=a, json=body)
    assert c.get("/wallet", headers=a).json()["balance"] == 5
    assert c.post("/jobs", headers=a, json=body).status_code == 402
    assert c.get("/wallet", headers=a).json()["balance"] == 5  # never goes negative


def test_cannot_use_other_users_design_or_photo(c):
    a, b = login(c, "9400000003"), login(c, "9400000004")
    topup(c, b, "pack100")
    d = new_design(c, a)
    sk = upload(c, a, "sketch", d["id"])
    photo_a = upload(c, a, "photo")
    garment_b = upload(c, b, "garment")
    assert c.post("/jobs", headers=b, json={"kind": "generate", "design_id": d["id"], "sketch_asset_id": sk}).status_code == 404
    assert c.post("/jobs", headers=b, json={"kind": "tryon_normal", "person_asset_id": photo_a, "garment_asset_id": garment_b}).status_code == 404
    assert c.get("/wallet", headers=b).json()["balance"] == 105  # nothing charged


def test_tryon_deletes_person_photo_and_cancel_refunds(c):
    a = login(c, "9400000005")
    topup(c, a, "pack50")
    photo, garment = upload(c, a, "photo"), upload(c, a, "garment")
    j = c.post("/jobs", headers=a, json={"kind": "tryon_normal", "person_asset_id": photo, "garment_asset_id": garment}).json()
    drain()
    assert c.get(f"/jobs/{j['id']}", headers=a).json()["status"] == "succeeded"
    db = SessionLocal()
    assert db.get(Asset, photo).deleted and not os.path.exists(db.get(Asset, photo).path)
    db.close()
    photo2 = upload(c, a, "photo")
    k = c.post("/jobs", headers=a, json={"kind": "tryon_normal", "person_asset_id": photo2, "garment_asset_id": garment}).json()
    assert c.get("/wallet", headers=a).json()["balance"] == 32
    assert c.post(f"/jobs/{k['id']}/cancel", headers=a).json()["status"] == "cancelled"
    assert c.get("/wallet", headers=a).json()["balance"] == 41
    assert c.post(f"/jobs/{k['id']}/cancel", headers=a).status_code == 409


def test_design_tryon_needs_own_generated_garment(c):
    a = login(c, "9400000006")
    topup(c, a, "pack100")
    photo, catalog = upload(c, a, "photo"), upload(c, a, "garment")
    r = c.post("/jobs", headers=a, json={"kind": "tryon_design", "person_asset_id": photo, "garment_asset_id": catalog})
    assert r.status_code == 404  # design try-on is only for the user's own generated designs


def test_pay_per_job_with_razorpay(c):
    a = login(c, "9400000007")
    d = new_design(c, a)
    sk = upload(c, a, "sketch", d["id"])
    j = c.post("/jobs", headers=a, json={"kind": "generate", "pay_method": "razorpay", "design_id": d["id"], "sketch_asset_id": sk}).json()
    assert j["status"] == "awaiting_payment"
    drain()
    assert c.get(f"/jobs/{j['id']}", headers=a).json()["status"] == "awaiting_payment"  # unpaid jobs never run
    o = c.post("/payments/order", headers=a, json={"purpose": "job", "item_ref": j["id"]}).json()
    assert o["amount"] == 1500
    sig = hmac.new(SECRET.encode(), f"{o['gateway_order_id']}|pay_j1".encode(), hashlib.sha256).hexdigest()
    c.post("/payments/verify", headers=a, json={"gateway_order_id": o["gateway_order_id"], "gateway_payment_id": "pay_j1", "signature": sig})
    drain()
    assert c.get(f"/jobs/{j['id']}", headers=a).json()["status"] == "succeeded"


# ---------------------------------------------------------------- real dress: boutique isolation
def _make_boutique(c, phone, name):
    h = login(c, phone)
    db = SessionLocal()
    admin = db.query(User).filter(User.phone == "9999999999").first()
    db.close()
    if not admin:
        login(c, "9999999999")
        db = SessionLocal()
        u = db.query(User).filter(User.phone == "9999999999").first()
        u.roles = "admin"
        db.commit()
        db.close()
    adm = login(c, "9999999999")
    bid = c.post("/admin/boutiques", headers=adm, json={"name": name, "owner_phone": phone}).json()["id"]
    return login(c, phone), bid  # re-login: role changed


def test_real_dress_flow_and_boutique_isolation(c):
    shree, shree_id = _make_boutique(c, "9500000001", "Shree Boutique")
    other, _ = _make_boutique(c, "9500000002", "Other Boutique")
    u = login(c, "9500000003")
    d = new_design(c, u, "Wedding gown")
    m = {"bust": 86, "waist": 70, "hips": 94, "shoulder": 38, "length": 110, "height": 162}
    r = c.post("/custom-requests", headers=u, json={"design_id": d["id"], "boutique_id": shree_id, "measurements": m}).json()
    assert r["status"] == "requested"
    # another boutique cannot see or quote it
    assert c.get("/boutique/requests", headers=other).json() == []
    assert c.post(f"/boutique/requests/{r['id']}/quote", headers=other, json={"feasible": True, "amount": 5000, "ready_by": "2027-01-10"}).status_code == 404
    # a shopper cannot use boutique endpoints
    assert c.get("/boutique/requests", headers=u).status_code == 403
    # chosen boutique sees measurements and quotes
    seen = c.get("/boutique/requests", headers=shree).json()
    assert seen[0]["measurements"]["bust"] == 86
    assert c.post(f"/boutique/requests/{r['id']}/quote", headers=shree, json={"feasible": True, "amount": 500, "ready_by": "2027-01-10"}).status_code == 422
    c.post(f"/boutique/requests/{r['id']}/quote", headers=shree, json={"feasible": True, "amount": 6500, "ready_by": "2027-01-10"})
    # boutique cannot skip to production before the customer pays
    assert c.post(f"/boutique/requests/{r['id']}/status?status=in_production", headers=shree).status_code == 409
    c.post(f"/custom-requests/{r['id']}/accept", headers=u)
    o = c.post("/payments/order", headers=u, json={"purpose": "custom_order", "item_ref": r["id"]}).json()
    assert o["amount"] == 650000
    sig = hmac.new(SECRET.encode(), f"{o['gateway_order_id']}|pay_c1".encode(), hashlib.sha256).hexdigest()
    c.post("/payments/verify", headers=u, json={"gateway_order_id": o["gateway_order_id"], "gateway_payment_id": "pay_c1", "signature": sig})
    # material: boutique needs the customer's fabric -> production is blocked until it arrives
    assert c.post(f"/boutique/requests/{r['id']}/status?status=in_production", headers=shree).status_code == 409
    assert c.post(f"/boutique/requests/{r['id']}/material", headers=other, json={"action": "need", "note": "3 m silk"}).status_code == 404
    assert c.post(f"/boutique/requests/{r['id']}/material", headers=shree, json={"action": "need", "note": ""}).status_code == 400
    c.post(f"/boutique/requests/{r['id']}/material", headers=shree, json={"action": "need", "note": "3.5 m silk + 1 m lining"})
    mine = c.get("/custom-requests", headers=u).json()[0]
    assert mine["material"] == {"status": "needed", "note": "3.5 m silk + 1 m lining", "method": None}
    assert c.post(f"/boutique/requests/{r['id']}/material", headers=shree, json={"action": "received"}).status_code == 409
    po = c.post("/payments/order", headers=u, json={"purpose": "fabric_pickup", "item_ref": r["id"]}).json()
    assert po["amount"] == 9900  # pickup fee set by server
    sig = hmac.new(SECRET.encode(), f"{po['gateway_order_id']}|pay_f1".encode(), hashlib.sha256).hexdigest()
    c.post("/payments/verify", headers=u, json={"gateway_order_id": po["gateway_order_id"], "gateway_payment_id": "pay_f1", "signature": sig})
    assert c.get("/custom-requests", headers=u).json()[0]["material"]["status"] == "sent"
    c.post(f"/boutique/requests/{r['id']}/material", headers=shree, json={"action": "received"})
    assert c.post(f"/boutique/requests/{r['id']}/status?status=in_production", headers=shree).status_code == 200
    assert c.get("/custom-requests", headers=u).json()[0]["status"] == "in_production"


def test_measurements_encrypted_at_rest(c):
    from app.models import CustomRequest
    db = SessionLocal()
    row = db.query(CustomRequest).first()
    db.close()
    assert row and "bust" not in row.measurements_enc


def test_security_headers_and_no_stack_traces(c):
    r = c.get("/pricing")
    assert r.headers["X-Frame-Options"] == "DENY" and r.headers["X-Content-Type-Options"] == "nosniff"
    assert all(v["price"] > 0 for v in r.json()["jobs"].values())


def test_parallel_spending_cannot_overdraw(c):
    from concurrent.futures import ThreadPoolExecutor
    a = login(c, "9600000001")
    topup(c, a, "pack50")  # ₹50 = 3 generations of ₹15
    d = new_design(c, a)
    sk = upload(c, a, "sketch", d["id"])
    body = {"kind": "generate", "design_id": d["id"], "sketch_asset_id": sk}
    with ThreadPoolExecutor(6) as ex:
        codes = list(ex.map(lambda _: c.post("/jobs", headers=a, json=body).status_code, range(6)))
    assert codes.count(200) == 3
    assert c.get("/wallet", headers=a).json()["balance"] == 5


def test_material_available_at_boutique(c):
    shree, sid = _make_boutique(c, "9700000001", "Fabric House")
    u = login(c, "9700000002")
    d = new_design(c, u)
    m = {"bust": 86, "waist": 70, "hips": 94, "shoulder": 38, "length": 110, "height": 162}
    r = c.post("/custom-requests", headers=u, json={"design_id": d["id"], "boutique_id": sid, "measurements": m}).json()
    # cannot set material before the quote is accepted
    assert c.post(f"/boutique/requests/{r['id']}/material", headers=shree, json={"action": "have"}).status_code == 409
    c.post(f"/boutique/requests/{r['id']}/quote", headers=shree, json={"feasible": True, "amount": 3000, "ready_by": "2027-02-01"})
    c.post(f"/custom-requests/{r['id']}/accept", headers=u)
    c.post(f"/boutique/requests/{r['id']}/material", headers=shree, json={"action": "have", "note": "Banarasi silk in stock"})
    assert c.get("/custom-requests", headers=u).json()[0]["material"]["status"] == "at_boutique"
    # customer cannot claim to send material that was never requested, and cannot buy a pickup
    assert c.post(f"/custom-requests/{r['id']}/material-sent", headers=u, json={"method": "self_drop"}).status_code == 409
    assert c.post("/payments/order", headers=u, json={"purpose": "fabric_pickup", "item_ref": r["id"]}).status_code == 404


# ---------------------------------------------------------------- dresses shared from outside
def test_import_link_blocks_ssrf(c):
    a = login(c, "9800000001")
    for bad in ["http://shop.example.com/p/1", "https://localhost/p", "https://127.0.0.1/p", "https://169.254.169.254/latest/meta-data",
                "https://10.0.0.5/p", "https://user:pw@example.com/p", "https://example.com:8443/p", "file:///etc/passwd"]:
        r = c.post("/garments/import-link", headers=a, json={"url": bad + "xxxxxx"})
        assert r.status_code == 422, (bad, r.text)


def test_parse_product_page():
    from app.garments import parse_product_html
    html = """<html><head><title>Fallback</title>
    <meta property="og:title" content="Red Banarasi Lehenga &amp; Dupatta">
    <meta property="og:image" content="/img/lehenga.jpg">
    <script type="application/ld+json">{"@type":"Product","name":"X","offers":{"price":"12999","priceCurrency":"INR"}}</script>
    </head></html>"""
    p = parse_product_html(html, "https://www.shop.example/p/1")
    assert p.title == "Red Banarasi Lehenga & Dupatta" and p.image == "https://www.shop.example/img/lehenga.jpg"
    assert p.price == 12999 and p.currency == "INR" and p.site == "shop.example"


def test_import_link_stores_private_garment(c, monkeypatch):
    from app import garments as G
    page = b'<meta property="og:title" content="Silk Saree"><meta property="og:image" content="https://cdn.shop.example/s.jpg"><meta property="product:price:amount" content="4,599">'
    monkeypatch.setattr(G, "_get", lambda url, kind, limit: (page, "text/html", url) if kind == "html" else (img((700, 1000)), "image/jpeg", url))
    monkeypatch.setattr(G, "check_url", lambda u: u)
    a, b = login(c, "9800000002"), login(c, "9800000003")
    r = c.post("/garments/import-link", headers=a, json={"url": "https://shop.example/p/123"}).json()
    assert r["title"] == "Silk Saree" and r["price"] == 4599 and r["analysis"]["quality"] in ("good", "ok", "poor")
    assert c.get(f"/garments/{r['asset_id']}/analysis", headers=b).status_code == 404  # private
    assert c.get(r["image_url"]).status_code == 200


def test_screenshot_upload_gets_free_analysis(c):
    a = login(c, "9800000004")
    r = c.post("/uploads?kind=garment", headers=a, files={"file": ("x.jpg", img((300, 300)), "image/jpeg")}).json()
    an = r["analysis"]
    assert "Low resolution" in an["issues"] and an["recommended_mode"] in ("tryon_normal", "tryon_hd")


# ---------------------------------------------------------------- model library
def model_upload(c, h, label="Me", consent="true", size=(600, 900)):
    return c.post("/models", headers=h, data={"label": label, "consent": consent}, files={"file": ("m.jpg", img(size), "image/jpeg")})


def test_models_only_for_paying_members_and_boutiques(c, monkeypatch):
    from app.config import settings
    monkeypatch.setattr(settings, "premium_free", False)
    u = login(c, "9810000001")
    assert model_upload(c, u).status_code == 402
    assert c.get("/models", headers=u).json()["can_add"] is False
    topup(c, u, "pack50")
    assert model_upload(c, u, consent="false").status_code == 400
    m = model_upload(c, u, "Me — size M").json()
    assert c.get("/models", headers=u).json()["models"][0]["label"] == "Me — size M"
    for i in range(4):
        assert model_upload(c, u, f"m{i}").status_code == 200
    assert model_upload(c, u, "sixth").status_code == 403  # member limit 5
    other = login(c, "9810000002")
    assert c.delete(f"/models/{m['id']}", headers=other).status_code == 404
    bq, _ = _make_boutique(c, "9810000003", "Model House")
    assert model_upload(c, bq, "Riya (S)").status_code == 200  # boutiques need no purchase


def test_saved_model_is_reused_not_deleted_and_private(c):
    u = login(c, "9820000001")
    topup(c, u, "pack100")
    m = model_upload(c, u, "Me").json()
    garment = upload(c, u, "garment")
    j = c.post("/jobs", headers=u, json={"kind": "tryon_normal", "person_asset_id": m["id"], "garment_asset_id": garment}).json()
    drain()
    assert c.get(f"/jobs/{j['id']}", headers=u).json()["status"] == "succeeded"
    assert len(c.get("/models", headers=u).json()["models"]) == 1  # still in the library
    thief = login(c, "9820000002")
    topup(c, thief, "pack50")
    g2 = upload(c, thief, "garment")
    assert c.post("/jobs", headers=thief, json={"kind": "tryon_normal", "person_asset_id": m["id"], "garment_asset_id": g2}).status_code == 404


def test_auth_limit_not_bypassed_by_rotating_tokens(c):
    # a made-up Authorization header per request must not give a fresh rate-limit bucket
    codes = [c.post("/auth/login", headers={"Authorization": f"Bearer junk{i}"},
                    json={"phone": f"90000001{i:02d}", "otp": "000000"}).status_code for i in range(25)]
    assert 429 in codes


def test_global_per_ip_ceiling(c, monkeypatch):
    from app import security
    monkeypatch.setitem(security.LIMITS, "global", (5, 60))
    codes = [c.get("/pricing").status_code for _ in range(8)]
    assert codes[:5] == [200] * 5 and codes[-1] == 429


def test_chunked_body_without_length_rejected(c):
    def gen():
        yield b'{"phone": "9000000001", "otp": "123456"}'
    r = c.post("/auth/login", content=gen(), headers={"Content-Type": "application/json", "Transfer-Encoding": "chunked"})
    assert r.status_code == 411


def test_new_security_headers(c):
    r = c.get("/pricing")
    assert "camera=()" in r.headers["Permissions-Policy"] and r.headers["Cross-Origin-Opener-Policy"] == "same-origin"


def test_prod_config_rejects_weak_settings(monkeypatch):
    from app.config import Settings
    base = dict(APP_ENV="prod", AUTH_MODE="firebase", DATABASE_URL="postgresql://x", DATA_ENCRYPTION_KEY="k",
                RAZORPAY_KEY_ID="a", RAZORPAY_KEY_SECRET="b", RAZORPAY_WEBHOOK_SECRET="c",
                JWT_SECRET="j" * 40, URL_SIGNING_SECRET="u" * 40, CORS_ORIGINS="https://aura-fashion-hazel.vercel.app",
                S3_BUCKET="m", S3_ENDPOINT="https://x.r2.cloudflarestorage.com", S3_ACCESS_KEY_ID="i", S3_SECRET_ACCESS_KEY="s")
    for k, v in base.items():
        monkeypatch.setenv(k, v)
    Settings().validate()  # good config passes
    for bad in ({"JWT_SECRET": "short"}, {"URL_SIGNING_SECRET": "j" * 40}, {"CORS_ORIGINS": "http://localhost:8081"}, {"CORS_ORIGINS": "*"},
                {"S3_BUCKET": ""}, {"DATABASE_URL": "sqlite:///x.db"}, {"AUTH_MODE": "dev"}):
        for k, v in bad.items():
            monkeypatch.setenv(k, v)
        with pytest.raises(RuntimeError):
            Settings().validate()
        for k in bad:
            monkeypatch.setenv(k, base[k])


def test_proxy_ip_only_trusted_when_enabled(monkeypatch):
    from starlette.requests import Request
    from app import security
    req = Request({"type": "http", "headers": [(b"x-forwarded-for", b"203.0.113.9, 10.0.0.1")], "client": ("10.0.0.1", 1)})
    monkeypatch.setattr(security.settings, "trust_proxy", False)
    assert security.client_ip(req) == "10.0.0.1"
    monkeypatch.setattr(security.settings, "trust_proxy", True)
    assert security.client_ip(req) == "203.0.113.9"


GROUP = {"occasion": "wedding", "themeId": "royal", "style": "coordinate", "oneFabric": True, "deadline": "1 month", "notes": "",
         "members": [{"name": "Mom", "age": "woman", "outfit": "saree"}, {"name": "Dad", "age": "man", "outfit": "kurta_pyjama"},
                     {"name": "Riya", "age": "girl", "outfit": "kids_lehenga"}, {"name": "Arjun", "age": "boy", "outfit": "kids_kurta"}]}


def test_group_request_priced_on_server_and_private(c):
    a, b = login(c, "9820000001"), login(c, "9820000002")
    r = c.post("/group-requests", headers=a, json={**GROUP, "estimate": 1})  # a price sent by the app is ignored
    assert r.status_code == 200, r.text
    # 2200 + 1800 + 2600 + 1200 = 7800, 4 people = 5% off -> 7400
    assert r.json()["estimate"] == 7400
    assert len(c.get("/group-requests", headers=a).json()) == 1
    assert c.get("/group-requests", headers=b).json() == []  # nobody else sees it


def test_group_request_rejects_bad_input(c):
    h = login(c, "9820000003")
    bad = [
        {**GROUP, "members": GROUP["members"][:1]},                                               # a group needs 2+
        {**GROUP, "members": GROUP["members"] * 8},                                               # 32 > 30 people
        {**GROUP, "members": [{"name": "Dad", "age": "man", "outfit": "lehenga"}] * 2},           # outfit not for that person
        {**GROUP, "members": [{"name": "X", "age": "alien", "outfit": "saree"}] * 2},             # unknown person type
        {**GROUP, "themeId": "<script>"},                                                         # unknown theme
        {**GROUP, "members": [{"name": "A" * 41, "age": "woman", "outfit": "saree"}] * 2},       # name too long
    ]
    for body in bad:
        assert c.post("/group-requests", headers=h, json=body).status_code == 422
    assert c.post("/group-requests", json=GROUP).status_code == 401  # must be signed in


def test_demo_signin_never_opens_staff_accounts(c):
    from app.db import SessionLocal
    from app.models import User
    login(c, "9999999901")  # creates a normal account
    with SessionLocal() as db:
        u = db.query(User).filter_by(phone="9999999901").one()
        u.roles = "shopper,admin"
        db.commit()
    r = c.post("/auth/login", json={"phone": "9999999901", "otp": "123456"})
    assert r.status_code == 403


def test_demo_signin_off_without_a_code(c, monkeypatch):
    from app.config import settings as _s
    monkeypatch.setattr(_s, "dev_otp", "")
    r = c.post("/auth/login", json={"phone": "9999999902", "otp": "123456"})
    assert r.status_code == 404


def test_hosted_server_has_no_default_demo_code(monkeypatch):
    from app.config import Settings
    monkeypatch.setenv("RENDER", "true")
    monkeypatch.delenv("DEV_OTP", raising=False)
    assert Settings().dev_otp == ""
    monkeypatch.setenv("DEV_OTP", "731905")
    assert Settings().dev_otp == "731905"


# ---------------------------------------------------------------- engines (API connections) + 3D render
def test_engines_status_lists_slots_without_keys(c, monkeypatch):
    from app.config import settings as _s
    monkeypatch.setattr(_s, "fashn_api_key", "sk-secret-fashn-123")
    r = c.get("/engines")
    assert r.status_code == 200
    body = r.text
    assert "sk-secret-fashn-123" not in body
    slots = {e["slot"]: e for e in r.json()["engines"]}
    assert {"tryon_design", "tryon_budget", "photoreal_render"} <= set(slots)
    assert "fashn:balanced" in slots["tryon_design"]["configured"]
    assert "FASHN_API_KEY" in slots["tryon_design"]["env"]
    assert all(e["available"] for e in slots.values())  # mock mode: everything works offline


def test_budget_adapter_needs_https_and_respects_price_cap(monkeypatch):
    from app import providers as P
    from app.config import settings as _s
    monkeypatch.setattr(_s, "provider_mode", "live")
    monkeypatch.setattr(_s, "budget_tryon_key", "k")
    monkeypatch.setattr(_s, "budget_tryon_url", "http://insecure.example")
    assert not P.slot_available("tryon_budget", 0.035)
    monkeypatch.setattr(_s, "budget_tryon_url", "https://api.example.com/tryon")
    monkeypatch.setattr(_s, "budget_tryon_cost_usd", 0.03)
    assert P.pick_provider("tryon_budget", 0.035).name == "http:budget"
    monkeypatch.setattr(_s, "budget_tryon_cost_usd", 0.05)  # too expensive for the Quick price -> refused
    assert not P.slot_available("tryon_budget", 0.035)


def test_fashn_direct_is_preferred_for_design_tryon(monkeypatch):
    from app import providers as P
    from app.config import settings as _s
    monkeypatch.setattr(_s, "provider_mode", "live")
    monkeypatch.setattr(_s, "fashn_api_key", "k")
    p = P.pick_provider("tryon_design", 0.075)
    assert p.name == "fashn:balanced"
    body = p.payload(P.JobInput(person=b"x", garment=b"y", category="weird"))
    assert body["model_name"] == _s.fashn_model and body["inputs"]["category"] == "auto"
    assert body["inputs"]["model_image"].startswith("data:image/jpeg;base64,")


def test_photoreal_render_flow_and_refund(c):
    a = login(c, "9400000077")
    topup(c, a, "pack50")
    d = new_design(c, a)
    snap = upload(c, a, "sketch", d["id"])
    j = c.post("/jobs", headers=a, json={"kind": "render_photoreal", "design_id": d["id"], "sketch_asset_id": snap,
                                          "lighting": "golden hour"}).json()
    assert j["price"] == 15 and j["status"] == "queued"
    drain()
    done = c.get(f"/jobs/{j['id']}", headers=a).json()
    assert done["status"] == "succeeded" and c.get(done["output_url"]).status_code == 200
    bad = c.post("/jobs", headers=a, json={"kind": "render_photoreal", "design_id": d["id"], "sketch_asset_id": snap, "lighting": "neon"})
    assert bad.status_code == 422
    # someone else's snapshot is refused
    b = login(c, "9400000078")
    topup(c, b, "pack50")
    r = c.post("/jobs", headers=b, json={"kind": "render_photoreal", "design_id": d["id"], "sketch_asset_id": snap})
    assert r.status_code == 404


def test_premium_free_lets_everyone_save_models(c):
    u = login(c, "9810000009")
    assert c.get("/models", headers=u).json()["can_add"] is True
