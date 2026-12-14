"""Firebase sign-in exchange: phone, email and Google tokens map to one Dressmate account each. Run from server/."""
import os
import tempfile

_tmp = tempfile.mkdtemp()
os.environ.update(APP_ENV="test", DATABASE_URL=f"sqlite:///{_tmp}/fb.db", MEDIA_DIR=f"{_tmp}/media", AUTH_MODE="dev", PROVIDER_MODE="mock")

import jwt  # noqa: E402
import pytest  # noqa: E402
from fastapi import HTTPException  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import main as M  # noqa: E402
from app.config import settings  # noqa: E402
from app.security import reset_rate_limits, verify_firebase_token  # noqa: E402

TOKENS: dict[str, dict] = {}


@pytest.fixture(scope="module")
def c():
    real = M.verify_firebase_token
    M.verify_firebase_token = lambda t: TOKENS[t] if t in TOKENS else (_ for _ in ()).throw(HTTPException(401, "Invalid sign-in"))
    with TestClient(M.app) as client:
        yield client
    M.verify_firebase_token = real


@pytest.fixture(autouse=True)
def _limits():
    reset_rate_limits()


def sign_in(c, token, **claims):
    TOKENS[token] = claims
    return c.post("/auth/firebase", json={"id_token": token})


def test_phone_sign_in_creates_and_reuses_account(c):
    r = sign_in(c, "p1", sub="uid-phone", phone_number="+919876500001")
    assert r.status_code == 200, r.text
    u = r.json()["user"]
    assert u["phone"] == "9876500001" and u["roles"] == ["shopper"]
    again = sign_in(c, "p1b", sub="uid-phone", phone_number="+919876500001").json()["user"]
    assert again["id"] == u["id"]
    me = c.get("/me", headers={"Authorization": "Bearer " + r.json()["token"]}).json()
    assert me["id"] == u["id"]


def test_existing_demo_phone_account_is_linked(c):
    settings.dev_otp = "123456"
    old = c.post("/auth/login", json={"phone": "9876500002", "otp": "123456"}).json()["user"]
    reset_rate_limits()
    new = sign_in(c, "p2", sub="uid-p2", phone_number="+919876500002").json()["user"]
    assert new["id"] == old["id"]


def test_email_and_google_sign_in(c):
    r = sign_in(c, "e1", sub="uid-email", email="Meera@Example.com", email_verified=False, name="Meera")
    assert r.status_code == 200, r.text
    u = r.json()["user"]
    assert u["phone"] is None and u["name"] == "Meera"
    assert u["email"] is None  # unverified email is not stored as the account email
    g = sign_in(c, "g1", sub="uid-google", email="riya@gmail.com", email_verified=True, name="Riya").json()["user"]
    assert g["email"] == "riya@gmail.com"
    assert sign_in(c, "g1b", sub="uid-google", email="riya@gmail.com", email_verified=True).json()["user"]["id"] == g["id"]


def test_unverified_email_cannot_take_over_account(c):
    victim = sign_in(c, "v1", sub="uid-victim", email="owner@shop.in", email_verified=True).json()["user"]
    attacker = sign_in(c, "a1", sub="uid-attacker", email="owner@shop.in", email_verified=False).json()["user"]
    assert attacker["id"] != victim["id"] and attacker["email"] is None


def test_verified_email_linked_to_other_uid_is_refused(c):
    sign_in(c, "x1", sub="uid-x1", email="same@x.in", email_verified=True)
    r = sign_in(c, "x2", sub="uid-x2", email="same@x.in", email_verified=True)
    assert r.status_code == 409


def test_roles_never_come_from_token(c):
    u = sign_in(c, "r1", sub="uid-r1", phone_number="+919876500003", roles=["admin"], admin=True).json()["user"]
    assert u["roles"] == ["shopper"]


def test_bad_token_and_missing_identity(c):
    assert c.post("/auth/firebase", json={"id_token": "nope"}).status_code == 401
    assert sign_in(c, "n1", sub="uid-n1").status_code == 400


def test_real_verifier_rejects_forged_token(monkeypatch):
    monkeypatch.setattr(settings, "firebase_project_id", "dressmate-test")
    forged = jwt.encode({"sub": "x", "aud": "dressmate-test"}, "secret", algorithm="HS256")
    with pytest.raises(HTTPException) as e:
        verify_firebase_token(forged)
    assert e.value.status_code == 401


def test_unconfigured_project_is_refused(monkeypatch):
    monkeypatch.setattr(settings, "firebase_project_id", "")
    with pytest.raises(HTTPException) as e:
        verify_firebase_token("x")
    assert e.value.status_code == 500


# ---------------------------------------------------------------- security round 2
def auth_hdr(r):
    return {"Authorization": "Bearer " + r.json()["token"]}


def test_unverified_email_cannot_pay_or_order(c):
    r = sign_in(c, "uv1", sub="uid-uv1", email="new@x.in", email_verified=False)
    h = auth_hdr(r)
    assert c.post("/payments/order", json={"purpose": "wallet_topup", "item_ref": "500"}, headers=h).json()["detail"] == "Verify your email first"
    assert c.post("/group-requests", json={}, headers=h).status_code == 403
    assert c.post("/custom-requests/abc/accept", headers=h).status_code == 403
    # after verifying, the next sign-in stores the email and the gate opens
    h2 = auth_hdr(sign_in(c, "uv2", sub="uid-uv1", email="new@x.in", email_verified=True))
    assert c.post("/payments/order", json={"purpose": "wallet_topup", "item_ref": "500"}, headers=h2).status_code != 403


def _make_boutique(uid_sub, phone):
    from app.db import SessionLocal
    from app.models import User
    from sqlalchemy import select
    with SessionLocal() as db:
        u = db.scalar(select(User).where(User.firebase_uid == uid_sub))
        u.roles = "shopper,boutique"
        db.commit()


def test_staff_pages_need_two_step_when_required(c, monkeypatch):
    sign_in(c, "b1", sub="uid-b1", phone_number="+919876500010")
    _make_boutique("uid-b1", "9876500010")
    monkeypatch.setattr(settings, "staff_mfa_required", True)
    plain = sign_in(c, "b2", sub="uid-b1", phone_number="+919876500010")
    assert plain.json()["user"]["mfa_required"] is True and plain.json()["user"]["mfa"] is False
    r = c.get("/boutique/requests", headers=auth_hdr(plain))
    assert r.status_code == 403 and "2-step" in r.json()["detail"]
    two = sign_in(c, "b3", sub="uid-b1", phone_number="+919876500010", firebase={"sign_in_second_factor": "totp"})
    assert c.get("/boutique/requests", headers=auth_hdr(two)).status_code == 200
    monkeypatch.setattr(settings, "staff_mfa_required", False)
    assert c.get("/boutique/requests", headers=auth_hdr(plain)).status_code == 200


def test_logout_all_ends_old_sessions(c):
    old = auth_hdr(sign_in(c, "lo1", sub="uid-lo", phone_number="+919876500011"))
    assert c.post("/auth/logout-all", headers=old).status_code == 200
    assert c.get("/me", headers=old).status_code == 401
    new = auth_hdr(sign_in(c, "lo2", sub="uid-lo", phone_number="+919876500011"))
    assert c.get("/me", headers=new).status_code == 200


def test_app_check_enforce_and_monitor(c, monkeypatch):
    def fake(tok):
        if tok != "good":
            raise ValueError("bad")
        return {}
    monkeypatch.setattr(M, "verify_app_check", fake)
    TOKENS["ac"] = {"sub": "uid-ac", "phone_number": "+919876500012"}
    monkeypatch.setattr(settings, "appcheck_mode", "enforce")
    assert c.post("/auth/firebase", json={"id_token": "ac"}).status_code == 401
    assert c.post("/auth/firebase", json={"id_token": "ac"}, headers={"X-Firebase-AppCheck": "good"}).status_code == 200
    assert c.get("/pricing").status_code == 200  # reads are not blocked
    monkeypatch.setattr(settings, "appcheck_mode", "monitor")
    assert c.post("/auth/firebase", json={"id_token": "ac"}).status_code == 200


def test_real_app_check_verifier_rejects_junk(monkeypatch):
    from app.security import verify_app_check
    monkeypatch.setattr(settings, "firebase_project_number", "402371244007")
    for bad in ["", "x" * 5000, jwt.encode({"sub": "a"}, "k" * 32, algorithm="HS256")]:
        with pytest.raises(ValueError):
            verify_app_check(bad)
