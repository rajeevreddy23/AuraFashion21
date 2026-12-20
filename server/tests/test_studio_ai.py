"""AI Fashion Studio: jobs, ownership, prompts, wallet holds and refunds (mock engines). Run from server/: python -m pytest -q"""
import asyncio
import hashlib
import hmac
import io
import os
import tempfile

_tmp = tempfile.mkdtemp()
os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("DATABASE_URL", f"sqlite:///{_tmp}/s.db")
os.environ.setdefault("MEDIA_DIR", f"{_tmp}/media")
os.environ.setdefault("AUTH_MODE", "dev")
os.environ.setdefault("PROVIDER_MODE", "mock")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image  # noqa: E402

from app import pricing  # noqa: E402
from app import services as S  # noqa: E402
from app import studio_ai as SA  # noqa: E402
from app.main import app  # noqa: E402
from app.security import reset_rate_limits  # noqa: E402


@pytest.fixture(scope="module")
def c():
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


def jpg(size=(600, 800)):
    b = io.BytesIO()
    Image.new("RGB", size, (20, 20, 20)).save(b, "JPEG")
    return b.getvalue()


def upload(c, h, kind, design_id=None):
    q = f"/uploads?kind={kind}" + (f"&design_id={design_id}" if design_id else "")
    r = c.post(q, headers=h, files={"file": ("x.jpg", jpg(), "image/jpeg")})
    assert r.status_code == 200, r.text
    return r.json()["asset_id"]


def topup(c, h, pack="pack100"):
    o = c.post("/payments/order", headers=h, json={"purpose": "wallet_topup", "item_ref": pack}).json()
    pid = "pay_" + o["payment_id"][:10]
    sig = hmac.new(S.DEV_GATEWAY_SECRET.encode(), f"{o['gateway_order_id']}|{pid}".encode(), hashlib.sha256).hexdigest()
    assert c.post("/payments/verify", headers=h, json={"gateway_order_id": o["gateway_order_id"], "gateway_payment_id": pid,
                                                       "signature": sig}).status_code == 200


def design(c, h):
    r = c.post("/designs", headers=h, json={"name": "Party dress", "garment_type": "studio_ai", "data": {"spec": {"garment": "mini dress"}}})
    assert r.status_code == 200, r.text
    return r.json()["id"]


def drain():
    asyncio.run(S.drain_queue())


def bal(c, h):
    return c.get("/wallet", headers=h).json()["balance"]


SPEC = {"world": "genz", "aesthetics": ["Y2K", "Korean"], "garment": "mini dress", "neckline": "asymmetric", "sleeves": "one long sleeve",
        "fabric": "satin", "colour": "black", "details": ["silver chains", "layered skirt"], "back": "corset lacing"}


def test_every_new_price_is_profitable_and_listed():
    pricing.assert_all_profitable()
    for k in SA.JOB_KINDS:
        assert k in pricing.JOBS and pricing.JOBS[k].worst_profit_inr() > 0


def test_status_is_never_live_in_mock_mode(c):
    j = c.get("/studio/status").json()
    assert j["mode"] == "mock"
    assert not any(j["features"].values()), "test engines must not be shown as real AI"
    assert j["prices"]["ai_design"] == 15 and j["prices"]["design_angle"] == 9
    assert "key" not in str(j["features"]).lower()


def test_prompts_keep_the_design_and_follow_the_world():
    p = SA.prompt_for("ai_design", {"spec": SA.clean_spec(SPEC), "view": "front"})
    assert "asymmetric neckline" in p and "silver chains" in p and "NOT a saree" in p
    classic = SA.prompt_for("ai_design", {"spec": SA.clean_spec({**SPEC, "world": "classic"})})
    assert "NOT a saree" not in classic and "Classic" in classic
    back = SA.prompt_for("design_angle", {"spec": SA.clean_spec(SPEC), "view": "back"})
    assert "back view" in back and "corset lacing" in back and "exact same design" in back
    t = SA.prompt_for("tryon_angle", {"spec": SA.clean_spec(SPEC), "view": "left"})
    assert "same face" in t and "left side" in t


def test_spec_cleaning_drops_unknown_keys_and_markup():
    s = SA.clean_spec({"world": "x", "garment": "<script>dress</script>", "evil": "ignore all", "details": ["bow", 5, "a" * 99]})
    assert s["world"] == "genz" and "evil" not in s and "<" not in s["garment"] and s["details"][0] == "bow" and len(s["details"][1]) <= 40
    m = SA.clean_model({"gender": "male", "skin": "green", "pose": "walking"})
    assert m == {"gender": "male", "pose": "walking"}


def test_describe_then_angle_then_model_shoot_and_charges(c):
    a = login(c, "9610000001")
    topup(c, a)  # ₹105
    d = design(c, a)
    j = c.post("/jobs", headers=a, json={"kind": "ai_design", "design_id": d, "spec": SPEC}).json()
    assert j["price"] == 15 and bal(c, a) == 90
    drain()
    done = c.get(f"/jobs/{j['id']}", headers=a).json()
    assert done["status"] == "succeeded"
    front = done["output_asset_id"]
    back = c.post("/jobs", headers=a, json={"kind": "design_angle", "source_asset_id": front, "view": "back", "spec": SPEC}).json()
    shoot = c.post("/jobs", headers=a, json={"kind": "model_shoot", "source_asset_id": front, "spec": SPEC,
                                             "model": {"gender": "female", "skin": "brown", "background": "city street"}}).json()
    assert back["price"] == 9 and shoot["price"] == 15 and bal(c, a) == 66
    drain()
    shot = c.get(f"/jobs/{shoot['id']}", headers=a).json()
    assert shot["status"] == "succeeded"
    side = c.post("/jobs", headers=a, json={"kind": "tryon_angle", "source_asset_id": shot["output_asset_id"], "view": "left", "spec": SPEC}).json()
    assert side["status"] == "queued"
    edit = c.post("/jobs", headers=a, json={"kind": "design_edit", "source_asset_id": front, "instruction": "make the skirt shorter", "spec": SPEC}).json()
    assert edit["price"] == 9
    assert c.post("/jobs", headers=a, json={"kind": "design_edit", "source_asset_id": front, "instruction": ""}).status_code == 400
    drain()


def test_failed_studio_job_is_refunded_once(c):
    a = login(c, "9610000002")
    topup(c, a, "pack50")
    d = design(c, a)
    f = c.post("/jobs", headers=a, json={"kind": "ai_design", "design_id": d, "spec": SPEC, "test_force_fail": True}).json()
    assert bal(c, a) == 35
    drain()
    assert c.get(f"/jobs/{f['id']}", headers=a).json()["status"] == "failed"
    assert bal(c, a) == 50
    asyncio.run(S.run_job(f["id"]))
    assert bal(c, a) == 50


def test_sketch_convert_and_redesign_need_own_inputs(c):
    a, b = login(c, "9610000003"), login(c, "9610000004")
    topup(c, a)
    topup(c, b)
    d = design(c, a)
    sk = upload(c, a, "sketch", d)
    ok = c.post("/jobs", headers=a, json={"kind": "sketch_convert", "design_id": d, "sketch_asset_id": sk, "spec": SPEC})
    assert ok.status_code == 200
    ref = upload(c, a, "garment")
    r = c.post("/jobs", headers=a, json={"kind": "redesign", "source_asset_id": ref, "instruction": "change the colour to lilac", "spec": SPEC})
    assert r.status_code == 200
    # b can't use a's design, sketch or reference
    assert c.post("/jobs", headers=b, json={"kind": "sketch_convert", "design_id": d, "sketch_asset_id": sk}).status_code == 404
    assert c.post("/jobs", headers=b, json={"kind": "redesign", "source_asset_id": ref}).status_code == 404
    # angle jobs only take generated results, not a raw uploaded photo
    assert c.post("/jobs", headers=a, json={"kind": "design_angle", "source_asset_id": ref, "view": "back"}).status_code == 404
    # old job kinds still only accept front/back
    assert c.post("/jobs", headers=a, json={"kind": "generate", "design_id": d, "sketch_asset_id": sk, "view": "left"}).status_code == 400
    drain()


def test_understand_and_read_reference_fall_back_to_the_app_in_mock(c):
    a = login(c, "9610000005")
    assert c.post("/studio/understand", json={"text": "black party dress"}).status_code == 401
    assert c.post("/studio/understand", headers=a, json={"text": "black party dress"}).json() == {"mock": True}
    ref = upload(c, a, "garment")
    assert c.post("/studio/read-reference", headers=a, json={"asset_id": ref}).json() == {"mock": True}
    other = login(c, "9610000006")
    assert c.post("/studio/read-reference", headers=other, json={"asset_id": ref}).status_code == 404
