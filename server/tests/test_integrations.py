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
