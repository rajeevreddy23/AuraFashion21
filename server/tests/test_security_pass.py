"""Whole-app security pass (Dec 2026): hosted payment secrets, signed 3D task ids, Firebase claim checks."""
import hashlib
import hmac
import os
import tempfile
import time

_tmp = tempfile.mkdtemp()
os.environ.update(APP_ENV="test", DATABASE_URL=f"sqlite:///{_tmp}/sp.db", MEDIA_DIR=f"{_tmp}/media", AUTH_MODE="dev", PROVIDER_MODE="mock")

import pytest  # noqa: E402
from fastapi import HTTPException  # noqa: E402

from app import services as S  # noqa: E402
from app.config import settings  # noqa: E402
from app.security import sign_owned_id, unsign_owned_id  # noqa: E402


def test_hosted_server_never_uses_the_public_test_secret(monkeypatch):
    monkeypatch.setattr(settings, "hosted", True)
    monkeypatch.setattr(settings, "razorpay_key_secret", "")
    monkeypatch.setattr(settings, "razorpay_webhook_secret", "")
    forged = hmac.new(S.DEV_GATEWAY_SECRET.encode(), b"order_x|pay_x", hashlib.sha256).hexdigest()
    assert S.valid_payment_signature("order_x", "pay_x", forged) is False
    empty = hmac.new(b"", b"order_x|pay_x", hashlib.sha256).hexdigest()
    assert S.valid_payment_signature("order_x", "pay_x", empty) is False
    assert S.valid_webhook_signature(b"{}", hmac.new(b"", b"{}", hashlib.sha256).hexdigest()) is False
    monkeypatch.setattr(settings, "razorpay_key_id", "")
    with pytest.raises(HTTPException) as e:
        S.create_gateway_order(100, "r")
    assert e.value.status_code == 503


def test_laptop_still_uses_test_secret(monkeypatch):
    monkeypatch.setattr(settings, "hosted", False)
    monkeypatch.setattr(settings, "razorpay_key_secret", "")
    good = hmac.new(S.DEV_GATEWAY_SECRET.encode(), b"o|p", hashlib.sha256).hexdigest()
    assert S.valid_payment_signature("o", "p", good) is True


def test_real_secret_wins(monkeypatch):
    monkeypatch.setattr(settings, "razorpay_key_secret", "real-secret-value")
    forged = hmac.new(S.DEV_GATEWAY_SECRET.encode(), b"o|p", hashlib.sha256).hexdigest()
    assert S.valid_payment_signature("o", "p", forged) is False


def test_3d_task_id_is_bound_to_its_owner():
    t = sign_owned_id("abc-123", "user-a")
    assert unsign_owned_id(t, "user-a") == "abc-123"
    assert unsign_owned_id(t, "user-b") is None
    assert unsign_owned_id("abc-123", "user-a") is None
    assert unsign_owned_id("abc-123.deadbeef", "user-a") is None


def test_hosted_flag_follows_render(monkeypatch):
    from app.config import Settings
    monkeypatch.setenv("RENDER", "true")
    monkeypatch.setenv("APP_ENV", "dev")
    assert Settings().hosted is True
    monkeypatch.delenv("RENDER")
    assert Settings().hosted is False


def test_firebase_token_with_future_auth_time_is_refused(monkeypatch):
    import jwt as pyjwt
    from cryptography.hazmat.primitives.asymmetric import rsa
    from app import security as sec
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)

    class FakeJwks:
        def get_signing_key_from_jwt(self, _t):
            return type("K", (), {"key": key.public_key()})()
    monkeypatch.setattr(sec, "_jwks", FakeJwks())
    monkeypatch.setattr(settings, "firebase_project_id", "aura-70a87")
    now = int(time.time())
    base = {"aud": "aura-70a87", "iss": "https://securetoken.google.com/aura-70a87", "sub": "u1", "iat": now, "exp": now + 600}
    ok = pyjwt.encode({**base, "auth_time": now - 5}, key, algorithm="RS256")
    assert sec.verify_firebase_token(ok)["sub"] == "u1"
    future = pyjwt.encode({**base, "auth_time": now + 3600}, key, algorithm="RS256")
    with pytest.raises(HTTPException):
        sec.verify_firebase_token(future)
    no_iat = pyjwt.encode({k: v for k, v in base.items() if k != "iat"}, key, algorithm="RS256")
    with pytest.raises(HTTPException):
        sec.verify_firebase_token(no_iat)
    monkeypatch.setattr(sec, "_jwks", None)
