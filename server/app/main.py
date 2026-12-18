"""Dressmate API. Run: uvicorn app.main:app --reload  (from the server/ folder)."""
import asyncio
import hmac
import json
import logging
from contextlib import asynccontextmanager
from typing import Literal

from starlette.concurrency import run_in_threadpool
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import pricing
from .config import settings
from .db import get_db, init_db
from .models import Asset, Boutique, CustomRequest, Design, GroupRequest, IdempotencyRecord, Job, LedgerEntry, Payment, User, WebhookEvent, uid
from .providers import engines_status, slot_available
from . import garments as G
from .security import (check_media_sig, client_ip, global_limit, hit_or_429, current_user, decrypt, encrypt, issue_token, not_found,
                       rate_limit, require_role, sanitize_image, sign_media, verified_user, verify_app_check, verify_firebase_token)
from . import services as S
from . import account as ACCOUNT
from . import integrations as AI
from .ops import api as OPS, capture as OPS_CAPTURE, core as OPS_CORE, policy as OPS_POLICY
from .ops.config import ops_settings

log = logging.getLogger("dressmate")
sec = logging.getLogger("dressmate.security")  # security events: failed sign-ins, blocks, role changes
settings.validate()
pricing.assert_all_profitable()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    worker = {"stop": asyncio.Event(), "task": None}
    if settings.env != "test":
        worker["task"] = asyncio.create_task(S.worker_loop(worker["stop"]))
    loop = asyncio.get_running_loop()

    async def _restart_worker() -> bool:
        t = worker["task"]
        if t and not t.done():
            worker["stop"].set()
            try:
                await asyncio.wait_for(t, 10)
            except (asyncio.TimeoutError, Exception):  # noqa: BLE001  a stuck worker is cancelled instead
                t.cancel()
        worker["stop"] = asyncio.Event()
        worker["task"] = asyncio.create_task(S.worker_loop(worker["stop"]))
        await asyncio.sleep(0.2)
        return not worker["task"].done()

    # the operations agents run in threads; these let them restart / check the job worker on this event loop
    OPS_POLICY.worker_restart_hook = lambda: asyncio.run_coroutine_threadsafe(_restart_worker(), loop).result(20)
    OPS_POLICY.worker_alive_hook = lambda: bool(worker["task"] and not worker["task"].done())
    ops_stop = asyncio.Event()
    ops_task = asyncio.create_task(OPS_CORE.scheduler_loop(ops_stop)) if ops_settings.enabled else None
    yield
    ops_stop.set()
    worker["stop"].set()
    for t in (ops_task, worker["task"]):
        if t:
            try:
                await asyncio.wait_for(t, 30)
            except asyncio.TimeoutError:
                t.cancel()


app = FastAPI(title="Dressmate API", lifespan=lifespan,
              docs_url=None if settings.env == "prod" else "/docs", redoc_url=None, openapi_url=None if settings.env == "prod" else "/openapi.json")
app.include_router(AI.router)
app.include_router(OPS.router)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_methods=["GET", "POST", "PUT", "DELETE"],
                   allow_headers=["Authorization", "Content-Type", "Idempotency-Key", "X-Firebase-AppCheck"], allow_credentials=False)


# server-to-server calls (Razorpay, the outside ops wake-up) carry their own secret; the error reporter must work even
# when App Check itself is what broke
APPCHECK_EXEMPT = ("/webhooks/", "/ops/tick", "/ops/client-errors")


def _ops_probe(request: Request) -> bool:
    """The uptime agent's own end-to-end calls (design save, upload) carry the ops secret instead of an App Check token."""
    v = request.headers.get("x-ops-probe", "")
    return bool(ops_settings.cron_secret and v and hmac.compare_digest(v.encode(), ops_settings.cron_secret.encode()))


@app.middleware("http")
async def hardening(request: Request, call_next):
    if request.method in ("POST", "PUT", "PATCH"):
        cl = request.headers.get("content-length")
        if cl is None and "chunked" in request.headers.get("transfer-encoding", "").lower():
            return JSONResponse({"detail": "Content-Length required"}, 411)  # no unbounded streaming bodies
        if cl and (not cl.isdigit() or int(cl) > settings.max_upload_bytes + 64_000):
            return JSONResponse({"detail": "Request too large"}, 413)
    if request.method != "OPTIONS" and OPS_POLICY.is_blocked(client_ip(request)):
        return JSONResponse({"detail": "Too many requests"}, 429)  # blocked for a while by the security agent (Group B)
    if request.method != "OPTIONS":
        try:
            global_limit(request)
        except HTTPException as e:
            sec.warning("rate_limited ip=%s path=%s", client_ip(request), request.url.path[:80])
            return JSONResponse({"detail": e.detail}, e.status_code, headers=e.headers)
    if settings.appcheck_mode != "off" and request.method in ("POST", "PUT", "PATCH", "DELETE") \
            and not request.url.path.startswith(APPCHECK_EXEMPT) and not _ops_probe(request):
        try:
            await run_in_threadpool(verify_app_check, request.headers.get("x-firebase-appcheck", ""))
        except ValueError:
            sec.warning("appcheck_failed ip=%s path=%s mode=%s", client_ip(request), request.url.path[:80], settings.appcheck_mode)
            if settings.appcheck_mode == "enforce":
                return JSONResponse({"detail": "Please update the app and try again"}, 401)
    try:
        resp = await call_next(request)
    except Exception:
        log.exception("Unhandled error on %s %s", request.method, request.url.path)  # logged server-side only
        return JSONResponse({"detail": "Server error"}, 500)  # never leak stack traces
    if resp.status_code in (401, 403) and request.method != "OPTIONS":
        OPS_CAPTURE.record("denied", str(resp.status_code), f"{request.method} {request.url.path[:80]}",
                           {"path": request.url.path[:120], "method": request.method}, ip=client_ip(request),
                           fp=OPS_CAPTURE.fingerprint("denied", request.url.path[:80]))
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["X-Frame-Options"] = "DENY"
    resp.headers["Referrer-Policy"] = "no-referrer"
    resp.headers["Content-Security-Policy"] = "default-src 'none'; img-src 'self'; frame-ancestors 'none'"
    resp.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), payment=()"
    resp.headers["Cross-Origin-Opener-Policy"] = "same-origin"
    resp.headers["Cache-Control"] = resp.headers.get("Cache-Control", "no-store")
    if settings.env == "prod":
        resp.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains"
    return resp


def idempotent(db: Session, user: User, key: str | None, endpoint: str, fn):
    """Same Idempotency-Key from the same user returns the first answer instead of doing the work twice."""
    if key:
        if len(key) > 80:
            raise HTTPException(400, "Bad idempotency key")
        prev = db.scalar(select(IdempotencyRecord).where(IdempotencyRecord.user_id == user.id, IdempotencyRecord.key == key))
        if prev:
            if prev.endpoint != endpoint:
                raise HTTPException(409, "Idempotency key reused")
            return prev.response
    result = fn()
    if key:
        db.add(IdempotencyRecord(user_id=user.id, key=key, endpoint=endpoint, response=result))
    db.commit()
    return result


def me_dict(u: User) -> dict:
    return {"id": u.id, "name": u.name, "phone": u.phone, "email": u.email, "roles": u.roles.split(","), "studio_unlocked": u.studio_unlocked,
            "boutique_id": u.boutique_id}


# ================================================================== auth
class DevLogin(BaseModel):
    phone: str = Field(pattern=r"^[6-9]\d{9}$")
    otp: str = Field(min_length=6, max_length=6)


@app.post("/auth/login", dependencies=[Depends(rate_limit("auth"))])
def dev_login(body: DevLogin, request: Request, db: Session = Depends(get_db)):
    if settings.auth_mode != "dev" or settings.env == "prod" or not settings.dev_otp:
        raise HTTPException(404, "Not found")
    try:
        hit_or_429("otp_phone", body.phone)  # 5 tries per phone per 15 min, whatever the IP
    except HTTPException:
        sec.warning("signin_locked phone=%s ip=%s", body.phone[-4:].rjust(10, "*"), client_ip(request))
        raise
    if not hmac.compare_digest(body.otp.encode(), settings.dev_otp.encode()):  # constant-time: no timing leaks
        sec.warning("signin_failed phone=%s ip=%s", body.phone[-4:].rjust(10, "*"), client_ip(request))
        raise HTTPException(401, "Wrong code")
    u = db.scalar(select(User).where(User.phone == body.phone))
    if u and set(u.roles.split(",")) & {"admin", "boutique"} and body.phone not in settings.dev_staff_phones:
        # staff accounts are never opened with the shared demo code
        sec.warning("signin_staff_blocked phone=%s ip=%s", body.phone[-4:].rjust(10, "*"), client_ip(request))
        raise HTTPException(403, "Staff accounts must use staff sign-in")
    u = u or User(phone=body.phone, name="Dressmate user")
    db.add(u)
    db.commit()
    return {"token": issue_token(u), "user": me_dict(u)}


class FirebaseLogin(BaseModel):
    id_token: str = Field(max_length=4096)


@app.post("/auth/firebase", dependencies=[Depends(rate_limit("auth"))])
def firebase_login(body: FirebaseLogin, db: Session = Depends(get_db)):
    """Exchange a Firebase ID token (phone OTP, email + password or Google) for our own session token."""
    claims = verify_firebase_token(body.id_token)
    fb_uid = str(claims.get("sub") or claims.get("user_id") or "")[:128]
    if not fb_uid:
        raise HTTPException(401, "Invalid sign-in")
    raw_phone = claims.get("phone_number") or ""
    phone = raw_phone.removeprefix("+91") if raw_phone.startswith("+91") else ""
    email = (claims.get("email") or "").strip().lower()[:254]
    verified = bool(claims.get("email_verified"))
    if not phone and not email:
        raise HTTPException(400, "Sign in with a phone number, email or Google")
    u = db.scalar(select(User).where(User.firebase_uid == fb_uid))
    if not u and phone:  # Firebase only issues phone_number after the OTP was confirmed
        u = db.scalar(select(User).where(User.phone == phone))
    if not u and email and verified:  # never attach to an existing account through an unverified email
        u = db.scalar(select(User).where(User.email == email))
    if u and u.firebase_uid and u.firebase_uid != fb_uid:
        raise HTTPException(409, "This account is linked to another sign-in")
    if not u:
        u = User(phone=phone or None, name=S.clean_instruction(str(claims.get("name") or ""), 80))
    u.firebase_uid = fb_uid
    if phone and not u.phone:
        u.phone = phone
    if email and verified and not u.email and not db.scalar(select(User).where(User.email == email)):
        u.email = email  # only verified emails are stored, so nobody can squat someone else's address
    if not u.name and claims.get("name"):
        u.name = S.clean_instruction(str(claims["name"]), 80)
    db.add(u)
    db.commit()
    mfa = bool((claims.get("firebase") or {}).get("sign_in_second_factor"))
    out = me_dict(u)
    out["mfa"] = mfa
    out["mfa_required"] = settings.staff_mfa_required and bool({"boutique", "admin"} & set(u.roles.split(",")))
    return {"token": issue_token(u, mfa=mfa), "user": out}  # roles come from our DB, never from the client


@app.post("/auth/logout-all", dependencies=[Depends(rate_limit("write"))])
def logout_all(user: User = Depends(current_user), db: Session = Depends(get_db)):
    user.token_version += 1
    db.add(user)
    db.commit()
    return {"ok": True}


@app.get("/me", dependencies=[Depends(rate_limit("read"))])
def me(user: User = Depends(current_user)):
    return me_dict(user)


# ================================================================== account deletion (store requirement)
class DeleteAccountIn(BaseModel):
    confirm: Literal["DELETE"]  # the user types DELETE in the app; nothing deletes an account by accident


@app.get("/me/deletion", dependencies=[Depends(rate_limit("read"))])
def deletion_check(user: User = Depends(current_user), db: Session = Depends(get_db)):
    """What deleting the account would remove, and anything that has to be finished first."""
    reasons = ACCOUNT.blockers(db, user)
    return {"can_delete": not reasons, "blockers": reasons, "will_remove": ACCOUNT.summary(db, user)}


@app.delete("/me", dependencies=[Depends(rate_limit("write"))])
def delete_me(body: DeleteAccountIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    with S.user_lock(user.id):  # no wallet top-up or job can slip in between the check and the delete
        reasons = ACCOUNT.blockers(db, user)
        if reasons:
            raise HTTPException(409, "Finish the steps shown first")
        return ACCOUNT.delete_account(db, user)


@app.get("/pricing", dependencies=[Depends(rate_limit("read"))])
def price_list():
    data = pricing.public_price_list()
    for k, p in pricing.JOBS.items():
        data["jobs"][k]["available"] = slot_available(p.slot, p.max_provider_usd)
    return data


@app.get("/engines", dependencies=[Depends(rate_limit("read"))])
def engines():
    """Engine (API provider) status for the Connections screen. Names and on/off only — never keys."""
    caps: dict[str, float] = {}
    for p in pricing.JOBS.values():
        caps[p.slot] = max(caps.get(p.slot, 0.0), p.max_provider_usd)
    return {"mode": settings.provider_mode, "engines": engines_status(caps)}


# ================================================================== designs (Phase 1) — private by default
class DesignIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    garment_type: str = Field(pattern=r"^[a-z_]{2,40}$")
    data: dict

    @field_validator("data")
    @classmethod
    def size_ok(cls, v: dict):
        if len(json.dumps(v)) > 1_500_000:
            raise ValueError("Design too large")
        views = v.get("views", {})
        if sum(len(view.get("layers", [])) for view in views.values()) > 60:
            raise ValueError("Too many layers")
        return v


class DesignUpdate(DesignIn):
    version: int  # optimistic lock: stale edits from another device are rejected, not silently lost


def design_out(d: Design) -> dict:
    return {"id": d.id, "name": d.name, "garment_type": d.garment_type, "data": d.data, "version": d.version,
            "visibility": d.visibility, "updated_at": d.updated_at.isoformat()}


@app.get("/designs", dependencies=[Depends(rate_limit("read"))])
def list_designs(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(Design).where(Design.owner_id == user.id, Design.deleted.is_(False)).order_by(Design.updated_at.desc()))
    return [{**design_out(d), "data": None} for d in rows]


@app.post("/designs", dependencies=[Depends(rate_limit("write"))])
def create_design(body: DesignIn, user: User = Depends(current_user), db: Session = Depends(get_db),
                  idem: str | None = Header(default=None, alias="Idempotency-Key")):
    def go():
        count = len(list(db.scalars(select(Design.id).where(Design.owner_id == user.id, Design.deleted.is_(False)))))
        if count >= (500 if (settings.premium_free or user.studio_unlocked) else 20):
            raise HTTPException(403, "Design limit reached")
        d = Design(owner_id=user.id, name=body.name, garment_type=body.garment_type, data=body.data)
        db.add(d)
        db.flush()
        return design_out(d)
    return idempotent(db, user, idem, "create_design", go)


@app.get("/designs/{design_id}", dependencies=[Depends(rate_limit("read"))])
def get_design(design_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    return design_out(S.owned_design(db, user, design_id))


@app.put("/designs/{design_id}", dependencies=[Depends(rate_limit("write"))])
def update_design(design_id: str, body: DesignUpdate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    d = S.owned_design(db, user, design_id)
    if body.version != d.version:
        raise HTTPException(409, "This design was changed on another device")
    d.name, d.garment_type, d.data, d.version = body.name, body.garment_type, body.data, d.version + 1
    db.commit()
    return design_out(d)


@app.delete("/designs/{design_id}", dependencies=[Depends(rate_limit("write"))])
def delete_design(design_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    d = S.owned_design(db, user, design_id)
    d.deleted = True
    for a in db.scalars(select(Asset).where(Asset.design_id == d.id, Asset.deleted.is_(False))):
        S.delete_asset(a)
    db.commit()
    return {"ok": True}


# ================================================================== uploads + media
@app.post("/uploads", dependencies=[Depends(rate_limit("upload"))])
async def upload(kind: Literal["photo", "sketch", "garment"] = Query(...), design_id: str | None = Query(None),
                 file: UploadFile = File(...), user: User = Depends(current_user), db: Session = Depends(get_db)):
    raw = await file.read(settings.max_upload_bytes + 1)
    try:
        clean = sanitize_image(raw, min_side=256 if kind != "sketch" else 128)
    except ValueError as e:
        raise HTTPException(400, str(e))
    if kind == "sketch":
        S.owned_design(db, user, design_id)
    # photos are temporary (deleted after the job or after 24 h); sketches belong to the design
    a = S.save_asset(db, user.id, kind, clean, design_id if kind == "sketch" else None,
                     ttl_hours=24 if kind in ("photo", "garment") else None)
    db.commit()
    out: dict = {"asset_id": a.id}
    if kind == "garment":
        out["analysis"] = G.analyze_image(clean)  # free check before the user pays
    return out


# ================================================================== dresses shared from outside (links / screenshots)
class LinkIn(BaseModel):
    url: str = Field(min_length=10, max_length=2048)


@app.post("/garments/import-link", dependencies=[Depends(rate_limit("upload"))])
def import_link(body: LinkIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Shopping-site link → product image, title and price, stored privately for 24 h (personal try-on only)."""
    try:
        prod, raw = G.import_from_link(body.url)
        clean = sanitize_image(raw)
    except G.ImportError_ as e:
        raise HTTPException(422, str(e))
    except ValueError:
        raise HTTPException(422, "Could not read the dress image — upload a screenshot instead")
    except Exception:
        raise HTTPException(422, "Could not open that link — upload a screenshot instead")
    a = S.save_asset(db, user.id, "garment", clean, ttl_hours=24)
    a.label, a.source_url = S.clean_instruction(prod.title, 60), G.check_url(body.url)[:512]
    db.commit()
    return {"asset_id": a.id, "title": prod.title, "price": prod.price, "currency": prod.currency, "site": prod.site,
            "image_url": sign_media(a.id, user.id), "analysis": G.analyze_image(clean)}


@app.get("/garments/{asset_id}/analysis", dependencies=[Depends(rate_limit("read"))])
def garment_analysis(asset_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    a = S.owned_asset(db, user, asset_id, ("garment", "generated"))
    return G.analyze_image(S.read_asset(a))


# ================================================================== model library (boutiques + paying members)
MODEL_LIMIT = {"boutique": 30, "member": 5}


@app.post("/models", dependencies=[Depends(rate_limit("upload"))])
async def add_model(file: UploadFile = File(...), label: str = Form(..., min_length=1, max_length=60), consent: bool = Form(...),
                    user: User = Depends(current_user), db: Session = Depends(get_db)):
    is_boutique = user.has("boutique")
    if not settings.premium_free and not is_boutique and not S.has_paid(db, user):
        raise HTTPException(402, "Saving models is for members — make any purchase first")
    if not consent:
        raise HTTPException(400, "Confirm the person in the photo agreed (and is 18+)")
    count = len(list(db.scalars(select(Asset.id).where(Asset.owner_id == user.id, Asset.kind == "model", Asset.deleted.is_(False)))))
    if count >= MODEL_LIMIT["boutique" if is_boutique else "member"]:
        raise HTTPException(403, "Model limit reached — delete one first")
    raw = await file.read(settings.max_upload_bytes + 1)
    try:
        clean = sanitize_image(raw, min_side=384)
    except ValueError as e:
        raise HTTPException(400, str(e))
    from .models import now as _now
    a = S.save_asset(db, user.id, "model", clean)
    a.saved, a.label, a.consent_at = True, S.clean_instruction(label, 60), _now()
    db.commit()
    return {"id": a.id, "label": a.label, "url": sign_media(a.id, user.id)}


@app.get("/models", dependencies=[Depends(rate_limit("read"))])
def list_models(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(Asset).where(Asset.owner_id == user.id, Asset.kind == "model", Asset.deleted.is_(False)).order_by(Asset.created_at.desc()))
    return {"can_add": settings.premium_free or user.has("boutique") or S.has_paid(db, user),
            "limit": MODEL_LIMIT["boutique" if user.has("boutique") else "member"],
            "models": [{"id": a.id, "label": a.label, "url": sign_media(a.id, user.id)} for a in rows]}


@app.delete("/models/{asset_id}", dependencies=[Depends(rate_limit("write"))])
def delete_model(asset_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    a = S.owned_asset(db, user, asset_id, ("model",))
    S.delete_asset(a)
    db.commit()
    return {"ok": True}


@app.get("/assets/{asset_id}/url", dependencies=[Depends(rate_limit("read"))])
def asset_url(asset_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    a = db.get(Asset, asset_id)
    if not a or a.deleted or a.owner_id != user.id:
        raise not_found()
    return {"url": sign_media(a.id, user.id)}


@app.post("/assets/{asset_id}/save", dependencies=[Depends(rate_limit("write"))])
def save_result(asset_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    a = S.owned_asset(db, user, asset_id, ("generated", "tryon"))
    a.saved, a.expires_at = True, None
    db.commit()
    return {"ok": True}


@app.get("/media/{asset_id}")
def media(asset_id: str, u: str, e: int, s: str, db: Session = Depends(get_db)):
    if not check_media_sig(asset_id, u, e, s):
        raise HTTPException(403, "Link expired")
    a = db.get(Asset, asset_id)
    if not a or a.deleted:
        raise not_found()
    try:
        data = S.read_asset(a)
    except (FileNotFoundError, OSError):
        raise not_found()
    except Exception:  # noqa: BLE001  bucket errors: answer 404, details only in the server log
        log.exception("media read failed for %s", asset_id)
        raise not_found()
    return Response(content=data, media_type=a.mime, headers={"Cache-Control": "private, max-age=300"})


# ================================================================== jobs: generation + try-on (Phases 2, 3, 6)
class JobIn(BaseModel):
    kind: Literal["generate", "regenerate", "render_photoreal", "tryon_quick", "tryon_normal", "tryon_dual", "tryon_design", "tryon_hd"]
    pay_method: Literal["wallet", "razorpay"] = "wallet"
    design_id: str | None = None
    view: Literal["front", "back"] = "front"
    fabric: str = Field(default="silk", max_length=40)
    lighting: Literal["studio softbox", "e-commerce white", "golden hour", "runway spot", "overcast daylight", "editorial dramatic"] = "studio softbox"
    sketch_asset_id: str | None = None
    source_asset_id: str | None = None
    region: Literal["neckline", "sleeves", "bodice", "skirt", "border", "embroidery", "colour", "dupatta"] | None = None
    instruction: str = Field(default="", max_length=300)
    person_asset_id: str | None = None
    person2_asset_id: str | None = None
    garment_asset_id: str | None = None
    category: Literal["tops", "bottoms", "one-pieces", "auto"] = "auto"
    test_force_fail: bool = False  # honoured only outside prod (lets tests prove refunds work)


def job_out(j: Job, user: User) -> dict:
    out = {"id": j.id, "kind": j.kind, "status": j.status, "price": j.price // 100, "pay_method": j.pay_method,
           "design_id": j.design_id, "eta_seconds": j.eta_seconds, "error": j.error,
           "created_at": j.created_at.isoformat()}
    if j.output_asset_id and j.status == "succeeded":
        out["output_asset_id"] = j.output_asset_id
        out["output_url"] = sign_media(j.output_asset_id, user.id)
    return out


@app.post("/jobs", dependencies=[Depends(rate_limit("job"))])
def create_job(body: JobIn, user: User = Depends(current_user), db: Session = Depends(get_db),
               idem: str | None = Header(default=None, alias="Idempotency-Key")):
    product = pricing.JOBS[body.kind]

    def go():
        if OPS_POLICY.ai_paused():
            raise HTTPException(503, "AI features are paused for a short while. Please try again later.")
        if not slot_available(product.slot, product.max_provider_usd):
            raise HTTPException(503, "This option is temporarily unavailable")
        if S.started_today(db, user.id, body.kind) >= product.daily_cap:
            raise HTTPException(429, "Daily limit reached for this option")
        params: dict = {"view": body.view, "fabric": S.clean_instruction(body.fabric, 40)}
        design_id = None
        # ---- every referenced object must belong to the caller (no IDOR) ----
        if body.kind in ("generate", "render_photoreal"):
            if body.kind == "render_photoreal":
                params["lighting"] = body.lighting
            d = S.owned_design(db, user, body.design_id)
            sk = S.owned_asset(db, user, body.sketch_asset_id, ("sketch",))
            if sk.design_id != d.id:
                raise HTTPException(404, "Not found")
            design_id, params["sketch_asset_id"] = d.id, sk.id
        elif body.kind == "regenerate":
            src = S.owned_asset(db, user, body.source_asset_id, ("generated",))
            if not body.region or not S.clean_instruction(body.instruction):
                raise HTTPException(400, "Choose an area and describe the change")
            design_id = src.design_id
            params.update(source_asset_id=src.id, region=body.region, instruction=S.clean_instruction(body.instruction))
        else:
            # a fresh photo, or a saved model from the caller's OWN model library
            params["person_asset_id"] = S.owned_asset(db, user, body.person_asset_id, ("photo", "model")).id
            if body.kind == "tryon_dual":
                params["person2_asset_id"] = S.owned_asset(db, user, body.person2_asset_id, ("photo", "model")).id if body.person2_asset_id else None
            if body.kind == "tryon_design":
                g = S.owned_asset(db, user, body.garment_asset_id, ("generated",))  # design try-on = user's own generated garment
                design_id = g.design_id
            else:
                g = S.owned_asset(db, user, body.garment_asset_id, ("garment", "generated"))
            params["garment_asset_id"], params["category"] = g.id, body.category
        if body.test_force_fail and settings.env != "prod":
            params["force_fail"] = True
        j = Job(id=uid(), owner_id=user.id, kind=body.kind, design_id=design_id, params=params, price=product.price,
                pay_method=body.pay_method, eta_seconds=product.eta_seconds,
                status="awaiting_payment" if body.pay_method == "razorpay" else "queued")
        db.add(j)
        db.flush()
        if body.pay_method == "wallet":
            with S.user_lock(user.id):
                S.hold_funds(db, user, product.price, j.id)
        return job_out(j, user)
    return idempotent(db, user, idem, "create_job", go)


@app.get("/jobs/{job_id}", dependencies=[Depends(rate_limit("read"))])
def get_job(job_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    j = db.get(Job, job_id)
    if not j or j.owner_id != user.id:
        raise not_found()
    return job_out(j, user)


@app.get("/jobs", dependencies=[Depends(rate_limit("read"))])
def list_jobs(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return [job_out(j, user) for j in db.scalars(select(Job).where(Job.owner_id == user.id).order_by(Job.created_at.desc()).limit(50))]


@app.post("/jobs/{job_id}/cancel", dependencies=[Depends(rate_limit("write"))])
def cancel_job(job_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    j = db.get(Job, job_id)
    if not j or j.owner_id != user.id:
        raise not_found()
    if j.status not in ("queued", "awaiting_payment"):
        raise HTTPException(409, "This job can no longer be cancelled")
    was_paid = j.status == "queued"
    j.status = "cancelled"
    if was_paid:
        S.refund_job(db, j, "Refund: cancelled")
    db.commit()
    return job_out(j, user)


# ================================================================== wallet + payments (Phase 5)
@app.get("/wallet", dependencies=[Depends(rate_limit("read"))])
def wallet(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(LedgerEntry).where(LedgerEntry.user_id == user.id).order_by(LedgerEntry.created_at.desc()).limit(100))
    return {"balance": S.balance(db, user.id) / 100,
            "history": [{"amount": r.amount / 100, "kind": r.kind, "note": r.note, "at": r.created_at.isoformat()} for r in rows]}


@app.get("/payments", dependencies=[Depends(rate_limit("read"))])
def payment_history(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(Payment).where(Payment.user_id == user.id).order_by(Payment.created_at.desc()).limit(100))
    return [{"id": p.id, "purpose": p.purpose, "amount": p.amount / 100, "status": p.status, "at": p.created_at.isoformat()} for p in rows]


class OrderIn(BaseModel):
    purpose: Literal["wallet_topup", "job", "studio_unlock", "custom_order", "fabric_pickup"]
    item_ref: str = Field(default="", max_length=64)


@app.post("/payments/order", dependencies=[Depends(rate_limit("write"))])
def create_payment_order(body: OrderIn, user: User = Depends(verified_user), db: Session = Depends(get_db),
                         idem: str | None = Header(default=None, alias="Idempotency-Key")):
    def go():
        # reuse an unpaid order for the same thing instead of creating duplicates
        existing = db.scalar(select(Payment).where(Payment.user_id == user.id, Payment.purpose == body.purpose,
                                                   Payment.item_ref == body.item_ref, Payment.status == "created"))
        amount = S.amount_for(db, user, body.purpose, body.item_ref)  # server decides the amount
        if existing and existing.amount == amount:
            p = existing
        else:
            p = Payment(user_id=user.id, purpose=body.purpose, item_ref=body.item_ref, amount=amount,
                        gateway_order_id=S.create_gateway_order(amount, f"{body.purpose}:{body.item_ref}"))
            db.add(p)
            db.flush()
        return {"payment_id": p.id, "gateway_order_id": p.gateway_order_id, "amount": p.amount, "currency": "INR",
                "key_id": settings.razorpay_key_id}
    return idempotent(db, user, idem, "payment_order", go)


class VerifyIn(BaseModel):
    gateway_order_id: str = Field(max_length=64)
    gateway_payment_id: str = Field(max_length=64)
    signature: str = Field(max_length=128)


@app.post("/payments/verify", dependencies=[Depends(rate_limit("write"))])
def verify_payment(body: VerifyIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    p = db.scalar(select(Payment).where(Payment.gateway_order_id == body.gateway_order_id))
    if not p or p.user_id != user.id:
        raise not_found()
    if not S.valid_payment_signature(body.gateway_order_id, body.gateway_payment_id, body.signature):
        raise HTTPException(400, "Payment could not be verified")
    if p.gateway_payment_id and p.gateway_payment_id != body.gateway_payment_id:
        raise HTTPException(409, "Payment already recorded")
    p.gateway_payment_id = body.gateway_payment_id
    S.fulfil(db, p)
    db.commit()
    return {"status": p.status}


@app.post("/webhooks/razorpay")
async def razorpay_webhook(request: Request, db: Session = Depends(get_db)):
    raw = await request.body()
    if len(raw) > 256_000:
        raise HTTPException(413, "Too large")
    if not S.valid_webhook_signature(raw, request.headers.get("X-Razorpay-Signature", "")):
        sec.warning("webhook_bad_signature ip=%s", client_ip(request))  # someone forging payment events
        raise HTTPException(400, "Bad signature")
    event_id = request.headers.get("X-Razorpay-Event-Id") or ""
    if not event_id or db.get(WebhookEvent, event_id):
        return {"ok": True}  # replayed or duplicate event: ignore
    try:
        evt = json.loads(raw)
    except ValueError:
        raise HTTPException(400, "Bad payload")
    db.add(WebhookEvent(id=event_id[:128]))
    entity = evt.get("payload", {}).get("payment", {}).get("entity", {})
    p = db.scalar(select(Payment).where(Payment.gateway_order_id == entity.get("order_id", "")))
    if p:
        if evt.get("event") in ("payment.captured", "order.paid") and entity.get("amount") == p.amount \
                and entity.get("currency", "INR") == "INR":
            p.gateway_payment_id = p.gateway_payment_id or entity.get("id")
            S.fulfil(db, p)
        elif evt.get("event") == "payment.failed" and p.status == "created":
            p.status = "failed"
    db.commit()
    await run_in_threadpool(OPS_CORE.request_run, "payments", "razorpay webhook")  # payments agent re-checks soon after
    return {"ok": True}


# ================================================================== Create My Real Dress (Phase 4)
class Measurements(BaseModel):
    bust: float = Field(ge=50, le=200)
    waist: float = Field(ge=40, le=200)
    hips: float = Field(ge=50, le=220)
    shoulder: float = Field(ge=25, le=70)
    length: float = Field(ge=30, le=200)
    height: float = Field(ge=120, le=220)
    unit: Literal["cm"] = "cm"


class CustomIn(BaseModel):
    design_id: str
    boutique_id: str
    preview_asset_id: str | None = None
    measurements: Measurements
    notes: str = Field(default="", max_length=1000)


def custom_out(r: CustomRequest, viewer: User, show_measurements: bool) -> dict:
    out = {"id": r.id, "status": r.status, "boutique_id": r.boutique_id, "design": r.design_snapshot, "notes": r.notes,
           "feasible": r.feasible, "quote": (r.quote_amount or 0) / 100 or None, "ready_by": r.ready_by,
           "boutique_notes": r.boutique_notes, "created_at": r.created_at.isoformat(),
           "material": {"status": r.material_status, "note": r.material_note, "method": r.material_method}}
    if r.preview_asset_id:
        out["preview_url"] = sign_media(r.preview_asset_id, viewer.id)
    if show_measurements:
        out["measurements"] = json.loads(decrypt(r.measurements_enc))
    return out


# ------------------------------------------------------------------ family & group theme outfits
GROUP_OUTFITS = {  # typical stitching price (rupees) per outfit; who may wear it
    "saree": (2200, {"woman"}), "lehenga": (6500, {"woman"}), "anarkali": (3200, {"woman", "girl"}),
    "kurti_set": (1800, {"woman"}), "gown": (3800, {"woman"}), "kurta_pyjama": (1800, {"man"}),
    "sherwani": (7500, {"man"}), "nehru_set": (3200, {"man", "boy"}), "shirt_trouser": (2000, {"man", "boy"}),
    "kids_lehenga": (2600, {"girl"}), "frock": (1400, {"girl", "baby"}), "kids_kurta": (1200, {"boy", "baby"}),
    "romper": (900, {"baby"}),
}
GROUP_THEMES = {"royal", "haldi", "mehendi", "pastel", "navy", "ivory", "lilac", "red"}


class GroupMember(BaseModel):
    name: str = Field(min_length=1, max_length=40)
    age: Literal["woman", "man", "girl", "boy", "baby"]
    outfit: Literal[tuple(GROUP_OUTFITS)]  # type: ignore[valid-type]

    @field_validator("outfit")
    @classmethod
    def _fits(cls, v, info):
        age = info.data.get("age")
        if age and age not in GROUP_OUTFITS[v][1]:
            raise ValueError(f"{v} is not available for {age}")
        return v


class GroupIn(BaseModel):
    occasion: Literal["wedding", "haldi", "mehendi", "sangeet", "festival", "pooja", "birthday", "photoshoot", "friends", "team"]
    themeId: str = Field(max_length=20)
    style: Literal["match", "coordinate"]
    members: list[GroupMember] = Field(min_length=2, max_length=30)
    oneFabric: bool = True
    deadline: Literal["3 weeks", "1 month", "6 weeks", "2 months"]
    notes: str = Field(default="", max_length=500)

    @field_validator("themeId")
    @classmethod
    def _theme(cls, v):
        if v not in GROUP_THEMES:
            raise ValueError("Unknown theme")
        return v


def group_estimate(members: list[GroupMember]) -> int:
    """Server-side price (paise): typical stitching per outfit, less 5% / 10% / 15% for 3+ / 5+ / 8+ people."""
    sub = sum(GROUP_OUTFITS[m.outfit][0] for m in members)
    n = len(members)
    pct = 15 if n >= 8 else 10 if n >= 5 else 5 if n >= 3 else 0
    return (sub - round(sub * pct / 100 / 100) * 100) * 100


def group_out(g: GroupRequest) -> dict:
    return {"id": g.id, "occasion": g.occasion, "themeId": g.theme_id, "style": g.style, "members": g.members,
            "oneFabric": g.one_fabric, "deadline": g.deadline, "notes": g.notes, "estimate": g.estimate / 100,
            "status": g.status, "created_at": g.created_at.isoformat()}


@app.post("/group-requests", dependencies=[Depends(rate_limit("write"))])
def create_group(body: GroupIn, user: User = Depends(verified_user), db: Session = Depends(get_db),
                 idem: str | None = Header(default=None, alias="Idempotency-Key")):
    def go():
        g = GroupRequest(user_id=user.id, occasion=body.occasion, theme_id=body.themeId, style=body.style,
                         members=[{"name": S.clean_instruction(m.name, 40), "age": m.age, "outfit": m.outfit} for m in body.members],
                         one_fabric=body.oneFabric, deadline=body.deadline, notes=S.clean_instruction(body.notes, 500),
                         estimate=group_estimate(body.members))
        db.add(g)
        db.flush()
        return {"ok": True, **group_out(g)}
    return idempotent(db, user, idem, "create_group", go)


@app.get("/group-requests", dependencies=[Depends(rate_limit("read"))])
def my_groups(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return [group_out(g) for g in db.scalars(select(GroupRequest).where(GroupRequest.user_id == user.id))]


@app.get("/boutiques", dependencies=[Depends(rate_limit("read"))])
def boutiques(db: Session = Depends(get_db)):
    return [{"id": b.id, "name": b.name} for b in db.scalars(select(Boutique).where(Boutique.verified.is_(True), Boutique.accepting_custom.is_(True)))]


@app.post("/custom-requests", dependencies=[Depends(rate_limit("write"))])
def create_custom(body: CustomIn, user: User = Depends(verified_user), db: Session = Depends(get_db),
                  idem: str | None = Header(default=None, alias="Idempotency-Key")):
    def go():
        d = S.owned_design(db, user, body.design_id)
        b = db.get(Boutique, body.boutique_id)
        if not b or not b.verified or not b.accepting_custom:
            raise HTTPException(404, "Not found")
        preview = None
        if body.preview_asset_id:
            preview = S.owned_asset(db, user, body.preview_asset_id, ("generated",)).id
            db.get(Asset, preview).saved = True  # keep it while the order is open
        r = CustomRequest(user_id=user.id, boutique_id=b.id, design_id=d.id, preview_asset_id=preview,
                          design_snapshot={"name": d.name, "garment_type": d.garment_type, "data": d.data},
                          measurements_enc=encrypt(body.measurements.model_dump_json()), notes=S.clean_instruction(body.notes, 1000))
        db.add(r)
        db.flush()
        return custom_out(r, user, True)
    return idempotent(db, user, idem, "create_custom", go)


@app.get("/custom-requests", dependencies=[Depends(rate_limit("read"))])
def my_custom(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return [custom_out(r, user, True) for r in db.scalars(select(CustomRequest).where(CustomRequest.user_id == user.id))]


def my_request(db: Session, user: User, rid: str) -> CustomRequest:
    r = db.get(CustomRequest, rid)
    if not r or r.user_id != user.id:
        raise not_found()
    return r


@app.post("/custom-requests/{rid}/accept", dependencies=[Depends(rate_limit("write"))])
def accept_quote(rid: str, user: User = Depends(verified_user), db: Session = Depends(get_db)):
    r = my_request(db, user, rid)
    if r.status != "quoted" or not r.feasible:
        raise HTTPException(409, "No quote to accept")
    r.status = "accepted"  # next step: POST /payments/order {purpose: custom_order, item_ref: rid}
    db.commit()
    return custom_out(r, user, True)


class MaterialSentIn(BaseModel):
    method: Literal["self_drop"]  # courier pickup goes through POST /payments/order {purpose: fabric_pickup}


@app.post("/custom-requests/{rid}/material-sent", dependencies=[Depends(rate_limit("write"))])
def material_sent(rid: str, body: MaterialSentIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    r = my_request(db, user, rid)
    if r.material_status != "needed":
        raise HTTPException(409, "The boutique has not asked for material")
    r.material_status, r.material_method = "sent", body.method
    db.commit()
    return custom_out(r, user, True)


@app.post("/custom-requests/{rid}/cancel", dependencies=[Depends(rate_limit("write"))])
def cancel_custom(rid: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    r = my_request(db, user, rid)
    if r.status not in ("requested", "quoted", "accepted"):
        raise HTTPException(409, "Paid orders are cancelled through support")
    r.status = "cancelled"
    db.commit()
    return custom_out(r, user, True)


# ---- boutique side: a boutique only ever sees requests sent to ITS OWN boutique id
def boutique_request(db: Session, user: User, rid: str) -> CustomRequest:
    r = db.get(CustomRequest, rid)
    if not r or not user.boutique_id or r.boutique_id != user.boutique_id:
        raise not_found()
    return r


@app.get("/boutique/requests", dependencies=[Depends(rate_limit("read"))])
def boutique_requests(user: User = Depends(require_role("boutique")), db: Session = Depends(get_db)):
    if not user.boutique_id:
        return []
    rows = db.scalars(select(CustomRequest).where(CustomRequest.boutique_id == user.boutique_id, CustomRequest.status != "cancelled"))
    return [custom_out(r, user, True) for r in rows]


class QuoteIn(BaseModel):
    feasible: bool
    amount: int | None = Field(default=None, ge=pricing.MIN_CUSTOM_QUOTE_INR, le=pricing.MAX_CUSTOM_QUOTE_INR)
    ready_by: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    notes: str = Field(default="", max_length=1000)


@app.post("/boutique/requests/{rid}/quote", dependencies=[Depends(rate_limit("write"))])
def boutique_quote(rid: str, body: QuoteIn, user: User = Depends(require_role("boutique")), db: Session = Depends(get_db)):
    r = boutique_request(db, user, rid)
    if r.status not in ("requested", "quoted"):
        raise HTTPException(409, "Already accepted by the customer")
    if body.feasible and (not body.amount or not body.ready_by):
        raise HTTPException(400, "Price and ready-by date are required")
    r.feasible, r.boutique_notes = body.feasible, S.clean_instruction(body.notes, 1000)
    r.quote_amount = body.amount * 100 if body.feasible else None
    r.ready_by = body.ready_by
    r.status = "quoted" if body.feasible else "rejected"
    db.commit()
    return custom_out(r, user, True)


class MaterialIn(BaseModel):
    action: Literal["have", "need", "received"]
    note: str = Field(default="", max_length=300)


@app.post("/boutique/requests/{rid}/material", dependencies=[Depends(rate_limit("write"))])
def boutique_material(rid: str, body: MaterialIn, user: User = Depends(require_role("boutique")), db: Session = Depends(get_db)):
    """After the quote is accepted the boutique says whether it already has the material or needs the customer's."""
    r = boutique_request(db, user, rid)
    if r.status not in ("accepted", "paid", "in_production"):
        raise HTTPException(409, "Material is confirmed after the customer accepts the quote")
    if body.action == "received":
        if r.material_status != "sent":
            raise HTTPException(409, "Customer has not sent material yet")
        r.material_status = "received"
    else:
        if r.material_status in ("sent", "received"):
            raise HTTPException(409, "Material already sent by the customer")
        note = S.clean_instruction(body.note, 300)
        if body.action == "need" and len(note) < 3:
            raise HTTPException(400, "Say what material is needed (e.g. 3.5 m silk)")
        r.material_status, r.material_note = ("at_boutique", note) if body.action == "have" else ("needed", note)
    db.commit()
    return custom_out(r, user, True)


@app.post("/boutique/requests/{rid}/status", dependencies=[Depends(rate_limit("write"))])
def boutique_status(rid: str, status: Literal["in_production", "trial", "delivered"], user: User = Depends(require_role("boutique")),
                    db: Session = Depends(get_db)):
    r = boutique_request(db, user, rid)
    allowed = {"paid": "in_production", "in_production": "trial", "trial": "delivered"}
    if allowed.get(r.status) != status:
        raise HTTPException(409, "Invalid step")
    if status == "in_production" and r.material_status not in ("at_boutique", "received"):
        raise HTTPException(409, "Material must be available before stitching starts")
    r.status = status
    db.commit()
    return custom_out(r, user, False)


# ================================================================== admin (role from DB only)
class BoutiqueIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    owner_phone: str = Field(pattern=r"^[6-9]\d{9}$")


@app.post("/admin/boutiques", dependencies=[Depends(rate_limit("write"))])
def admin_create_boutique(body: BoutiqueIn, admin: User = Depends(require_role("admin")), db: Session = Depends(get_db)):
    owner = db.scalar(select(User).where(User.phone == body.owner_phone))
    if not owner:
        raise HTTPException(404, "Owner must sign in once first")
    b = Boutique(name=body.name, verified=True)
    db.add(b)
    db.flush()
    owner.boutique_id = b.id
    if not owner.has("boutique"):
        owner.roles += ",boutique"
    owner.token_version += 1  # force re-login so the new role is picked up
    sec.warning("role_granted user=%s by_admin=%s", owner.id, admin.id)
    db.commit()
    return {"id": b.id}


@app.get("/admin/stats", dependencies=[Depends(rate_limit("read"))])
def admin_stats(admin: User = Depends(require_role("admin")), db: Session = Depends(get_db)):
    """Real counts for the Admin Monitor, straight from the database (replaces the old made-up figures)."""
    from datetime import timedelta
    from sqlalchemy import func
    from .models import now
    day = now() - timedelta(hours=24)
    jobs = dict(db.execute(select(Job.status, func.count(Job.id)).where(Job.created_at > day).group_by(Job.status)).all())
    tryons = db.scalar(select(func.count(Job.id)).where(Job.created_at > day, Job.kind.like("tryon_%"),
                                                       Job.status.in_(("queued", "running", "succeeded", "failed")))) or 0
    done, failed = jobs.get("succeeded", 0), jobs.get("failed", 0)
    open_orders = db.scalar(select(func.count(CustomRequest.id)).where(
        CustomRequest.status.in_(("requested", "quoted", "accepted", "paid", "in_production", "trial")))) or 0
    users = db.scalar(select(func.count(User.id)).where(User.roles != "deleted")) or 0
    return {"tryons_24h": tryons, "ai_jobs_finished_24h": done + failed,
            "success_rate_24h": round(100 * done / (done + failed), 1) if done + failed else None,
            "open_custom_orders": open_orders, "users": users, "measured_at": now().isoformat() + "Z"}
