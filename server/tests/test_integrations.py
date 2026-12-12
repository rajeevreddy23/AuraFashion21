"""Pro Studio integration endpoints in mock mode. Run from server/:  python -m pytest -q"""
import base64
import io
import os
import tempfile

_tmp = tempfile.mkdtemp()
os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("DATABASE_URL", f"sqlite:///{_tmp}/i.db")
os.environ.setdefault("MEDIA_DIR", f"{_tmp}/media")
os.environ.setdefault("AUTH_MODE", "dev")
os.environ.setdefault("PROVIDER_MODE", "mock")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image  # noqa: E402

from app.main import app  # noqa: E402
from app.security import reset_rate_limits  # noqa: E402


@pytest.fixture(scope="module")
def c():
    with TestClient(app) as client:
        yield client


@pytest.fixture(autouse=True)
def _limits():
    reset_rate_limits()


def token(c, phone="9876500011"):
    r = c.post("/auth/login", json={"phone": phone, "otp": "123456"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


def png_uri(size=128):
    b = io.BytesIO()
    Image.new("RGB", (size, size), (150, 30, 50)).save(b, "PNG")
    return "data:image/png;base64," + base64.b64encode(b.getvalue()).decode()


def test_status_lists_every_integration_without_secrets(c):
    j = c.get("/integrations/status").json()
    assert j["mode"] == "mock"
    ids = [i["id"] for i in j["items"]]
    assert ids == ["fal", "llm", "meshy"]
    assert all(i["configured"] in (True, False) for i in j["items"])
    assert "key" not in str({k: v for i in j["items"] for k, v in i.items() if k not in ("env", "purpose", "name")}).lower()


def test_ai_needs_sign_in(c):
    assert c.post("/ai/texture", json={"prompt": "paisley zari"}).status_code == 401


def test_mock_texture_render_cutout_assistant_and_3d(c):
    h = token(c)
    t = c.post("/ai/texture", json={"prompt": "emerald paisley zari"}, headers=h).json()
    assert t["mock"] and t["image"].startswith("data:image/png;base64,")
    again = c.post("/ai/texture", json={"prompt": "emerald paisley zari"}, headers=h).json()
    assert again["image"] == t["image"], "mock prints are deterministic"
    r = c.post("/ai/render", json={"image": png_uri(), "scene": "palace"}, headers=h).json()
    assert r["mock"] and r["image"].startswith("data:image/jpeg")
    assert c.post("/ai/render", json={"image": png_uri(), "scene": "moon"}, headers=h).status_code == 422
    assert c.post("/ai/cutout", json={"image": png_uri()}, headers=h).json()["mock"]
    assert c.post("/ai/assistant", json={"text": "red bridal lehenga"}, headers=h).json() == {"spec": {}, "mock": True}
    s = c.post("/ai/image-to-3d", json={"image": png_uri()}, headers=h).json()
    assert s["task_id"] == "mock"
    assert c.get("/ai/image-to-3d/mock", headers=h).json()["status"] == "SUCCEEDED"
    assert c.get("/ai/image-to-3d/bad%20id", headers=h).status_code == 400


def test_rejects_non_image_data(c):
    h = token(c)
    assert c.post("/ai/render", json={"image": "data:text/html;base64,PGI+"}, headers=h).status_code == 400
    bad = "data:image/png;base64," + base64.b64encode(b"not an image").decode()
    assert c.post("/ai/cutout", json={"image": bad}, headers=h).status_code == 400


def test_pattern_from_photo_mock_and_live_vision(c, monkeypatch):
    h = token(c)
    assert c.post("/ai/pattern-from-photo", json={"image": png_uri()}).status_code == 401
    assert c.post("/ai/pattern-from-photo", json={"image": png_uri()}, headers=h).json() == {"spec": {}, "mock": True}
    assert c.post("/ai/pattern-from-photo", json={"image": "data:text/html;base64,PGI+"}, headers=h).status_code == 400

    from app import integrations as I
    from app.config import settings
    sent = {}

    async def fake(system, jpeg, text):
        sent["jpeg"] = jpeg
        return {"type": "lehenga", "silhouette": "flared", "kali_count": 12}

    monkeypatch.setattr(settings, "provider_mode", "live")
    monkeypatch.setattr(settings, "anthropic_api_key", "test-key")
    monkeypatch.setattr(settings, "ai_requires_unlock", False)
    monkeypatch.setattr(I, "llm_vision_json", fake)
    assert c.post("/ai/pattern-from-photo", json={"image": png_uri()}, headers=h).status_code == 402, "live AI is paid per use"
    from app import services as S
    from app.db import SessionLocal
    me = c.get("/me", headers=h).json()["id"]
    with SessionLocal() as db:
        S.ledger_add(db, me, 2000, "topup", "test-topup-ai")
        db.commit()
    r = c.post("/ai/pattern-from-photo", json={"image": png_uri()}, headers=h).json()
    assert r == {"spec": {"type": "lehenga", "silhouette": "flared", "kali_count": 12}, "mock": False}
    assert sent["jpeg"][:2] == b"\xff\xd8", "the provider gets a re-encoded JPEG, never the raw upload"
    with SessionLocal() as db:
        assert S.balance(db, me) == 2000 - 600

    async def broken(system, jpeg, text):
        raise I.HTTPException(502, "The photo reader is unavailable")

    monkeypatch.setattr(I, "llm_vision_json", broken)
    assert c.post("/ai/pattern-from-photo", json={"image": png_uri()}, headers=h).status_code == 502
    with SessionLocal() as db:
        assert S.balance(db, me) == 1400, "a failed AI call is refunded"


def test_ai_tool_prices_always_profit():
    from app import pricing
    assert all(pricing.ai_tool_profit_inr(t) > 0 for t in pricing.AI_TOOLS)
    assert pricing.public_price_list()["ai_tools"]["image_to_3d"]["price"] == 99
