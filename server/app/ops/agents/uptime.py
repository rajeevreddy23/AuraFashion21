"""AGENT 01: uptime and availability. Real requests against the live website and this API, signed in as the
synthetic monitor account for end-to-end checks (save a design, upload a photo, open the wallet)."""
import io
import re
import time
from datetime import timedelta

from PIL import Image
from sqlalchemy import func, select, text

from ... import pricing, storage
from ... import services as S
from ...config import settings
from ...models import Asset, Design, Job, now
from ...providers import engines_status
from ..config import ops_settings
from ..core import AgentDef, Ctx, Permission, register
from ..probes import http, monitor_headers, monitor_user

SLOW_MS = 3000
# Website screens. The site is a single-page app: these prove the page and its code are served, not that the
# screen draws correctly in a browser. Browser-side failures arrive through the error reporter (Agent 02).
PAGES = [("Login and registration page", "/login"), ("User dashboard (home)", "/home"), ("Design tab", "/design"),
         ("2D drawing canvas (sketch studio)", "/studio/sketch"), ("Virtual try-on upload", "/tryon/upload"),
         ("Wallet page", "/wallet")]


def _jpeg() -> bytes:
    b = io.BytesIO()
    Image.new("RGB", (320, 320), (180, 60, 90)).save(b, "JPEG")
    return b.getvalue()


def run(ctx: Ctx) -> None:
    critical = False
    site = ops_settings.site_url
    # ---- website
    home = http("GET", site + "/")
    if home.ok:
        ctx.check("Website home page", "warn" if home.ms > SLOW_MS else "ok", f"HTTP 200 in {home.ms} ms", {"ms": home.ms},
                  fp="site_down", service="website")
        m = re.search(rb'<script[^>]+src="(/[^"]+\.js)"', home.body)
        if m:
            b = http("GET", site + m.group(1).decode(), timeout=30)
            if b.ok:
                ctx.check("Website app code (main bundle)", "ok", f"{len(b.body) // 1024} KB in {b.ms} ms", {"ms": b.ms},
                          fp="bundle_missing", service="website")
            else:
                ctx.check("Website app code (main bundle)", "fail", b.error, service="website")
                ctx.finding("bundle_missing", "website", "critical", "Website loads but its app code does not",
                            {"url": m.group(1).decode(), "error": b.error}, "The page refers to a script file the host does not serve",
                            "Check the latest Vercel deployment; roll back to the last good one if it is broken.")
                critical = True
        else:
            ctx.check("Website app code (main bundle)", "warn", "No script tag found on the home page", service="website")
    else:
        ctx.check("Website home page", "fail", home.error, service="website")
        ctx.finding("site_down", "website", "critical", "Website is unreachable", {"url": site, "error": home.error,
                    "attempts": home.attempts}, "The website did not answer after retries",
                    "Open the Vercel dashboard for aura-fashion and check the production deployment.")
        critical = True
    for label, path in PAGES:
        p = http("GET", site + path, retries=1)
        fp = "page:" + path
        if p.ok:
            ctx.check(label, "warn" if p.ms > SLOW_MS else "ok", f"Page served in {p.ms} ms (single-page app)", {"ms": p.ms}, fp=fp,
                      service="website")
        else:
            ctx.check(label, "fail", p.error, service="website")
            ctx.finding(fp, "website", "high", f"{label} does not load", {"path": path, "error": p.error})
    ctx.check("Saree design workspace", "not_applicable", "Not built in the app yet", service="studio")
    ctx.check("Gen-Z design workspace", "not_applicable", "Not built in the app yet", service="studio")

    # ---- database, storage, worker (inside this server)
    t0 = time.monotonic()
    try:
        ctx.db.execute(text("SELECT 1"))
        ms = int((time.monotonic() - t0) * 1000)
        ctx.check("Database connection", "warn" if ms > 1000 else "ok", f"{ctx.db.bind.dialect.name} answered in {ms} ms", {"ms": ms},
                  fp="db_down", service="database")
    except Exception as e:
        ctx.check("Database connection", "fail", type(e).__name__, service="database")
        ctx.finding("db_down", "database", "critical", "Database is not answering", {"error": type(e).__name__})
        critical = True
    try:
        t0 = time.monotonic()
        key = storage.put("ops-monitor", f"probe-{int(time.time())}.txt", b"ok", "text/plain")
        good = storage.get(key) == b"ok"
        storage.remove(key)
        ms = int((time.monotonic() - t0) * 1000)
        where = "bucket" if settings.media_in_bucket else "local disk"
        if good:
            ctx.check(f"Photo storage ({where})", "warn" if (settings.hosted and not settings.media_in_bucket) else "ok",
                      f"write, read back and delete in {ms} ms" + ("; local disk is wiped on restart" if settings.hosted and not settings.media_in_bucket else ""),
                      {"ms": ms}, fp="storage_down", service="storage")
        else:
            raise ValueError("read-back mismatch")
    except Exception as e:
        ctx.check("Photo storage", "fail", type(e).__name__, service="storage")
        ctx.finding("storage_down", "storage", "critical", "Photo storage is failing", {"error": type(e).__name__},
                    recommendation="Check the R2 bucket, its token and the S3_* settings on Render.")
        critical = True
    stuck = ctx.db.scalar(select(func.count(Job.id)).where(Job.status == "queued", Job.created_at < now() - timedelta(minutes=5)))
    if stuck:
        ctx.check("AI job worker", "fail", f"{stuck} paid jobs waiting more than 5 minutes", {"stuck": stuck}, service="jobs")
        ctx.finding("job_worker", "jobs", "high", "AI jobs are stuck in the queue", {"queued_over_5_min": stuck},
                    "The background worker that runs try-on and generation jobs is not picking them up",
                    "The agent restarts the worker automatically; if jobs stay stuck, restart the Render service.")
        ctx.action("restart_job_worker", "A", "Restart the background job worker", key=f"worker:{now():%Y%m%d%H}", issue_fp="job_worker")
    else:
        ctx.check("AI job worker", "ok", "No paid job waiting more than 5 minutes", fp="job_worker", service="jobs")

    # ---- this API from outside (the same path the app uses)
    base = ops_settings.self_url
    if not base:
        for name in ("API server", "Sign-in endpoint", "User dashboard API", "Design saving and retrieval", "Image upload",
                     "Wallet API"):
            ctx.check(name, "not_connected", "This server's public address is unknown: set OPS_SELF_URL (Render sets "
                      "RENDER_EXTERNAL_URL by itself)", service="api")
    else:
        api = http("GET", base + "/pricing", timeout=60)  # 60 s: a sleeping free Render server takes ~50 s to wake
        if api.ok:
            ctx.check("API server", "warn" if api.ms > SLOW_MS else "ok", f"HTTP 200 in {api.ms} ms", {"ms": api.ms}, fp="api_down",
                      service="api")
            _end_to_end(ctx, base)
        else:
            ctx.check("API server", "fail", api.error, service="api")
            ctx.finding("api_down", "api", "critical", "API server is not answering", {"url": base, "error": api.error})
            critical = True

    # ---- outside services the app depends on
    fb = http("GET", "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")
    ctx.check("Firebase sign-in keys", "ok" if fb.ok else "fail", f"reachable in {fb.ms} ms" if fb.ok else fb.error,
              fp="firebase_keys", service="auth")
    if not fb.ok:
        ctx.finding("firebase_keys", "auth", "high", "Cannot reach Firebase's sign-in keys", {"error": fb.error},
                    "Sign-in cannot be verified while Google's key server is unreachable from this host")
    ctx.check("OTP delivery and verification", "not_connected",
              "Needs a Firebase test phone number and a test-only sign-in path; a real SMS cannot be sent and read back",
              service="auth")
    if settings.razorpay_key_id and settings.razorpay_key_secret:
        rz = http("GET", "https://api.razorpay.com/v1/payments?count=1", auth=(settings.razorpay_key_id, settings.razorpay_key_secret))
        ctx.check("Razorpay payment gateway", "ok" if rz.ok else "fail", f"API answered in {rz.ms} ms" if rz.ok else rz.error,
                  fp="razorpay_api", service="payments")
        if not rz.ok:
            ctx.finding("razorpay_api", "payments", "high", "Razorpay API is not answering", {"error": rz.error})
    else:
        ctx.check("Razorpay payment gateway", "not_connected", "RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not set", service="payments")
    caps: dict[str, float] = {}
    for p in pricing.JOBS.values():
        caps[p.slot] = max(caps.get(p.slot, 0.0), p.max_provider_usd)
    for e in engines_status(caps):
        name = f"AI engine: {e['label']}"
        if settings.provider_mode != "live":
            ctx.check(name, "warn", "Demo mode (PROVIDER_MODE is not live): results are sample images", service="ai")
        elif e["live"]:
            ctx.check(name, "ok", "Key present: " + ", ".join(e["configured"]), fp="engine:" + e["slot"], service="ai")
        else:
            ctx.check(name, "not_connected", "No engine key set: " + " or ".join(e["env"]), service="ai")
    if critical:  # outage: look again in 5 minutes instead of waiting an hour
        ctx.agent.run_requested_at = now() + timedelta(minutes=5)
        ctx.say("critical failure: extra check booked in 5 minutes")
    fails = sum(c["status"] == "fail" for c in ctx.checks)
    ctx.summary = f"{'OUTAGE: ' if critical else ''}{fails} failing of {len(ctx.checks)} checks"


def _detail(body: bytes) -> str:
    try:
        import json as _j
        return str(_j.loads(body).get("detail", ""))[:120]
    except Exception:
        return ""


def _end_to_end(ctx: Ctx, base: str) -> None:
    db = ctx.db
    h = monitor_headers(db)
    monitor = monitor_user(db)
    db.commit()
    if settings.auth_mode != "firebase":
        ctx.check("Sign-in endpoint", "not_applicable", f"Server uses '{settings.auth_mode}' sign-in, not Firebase", service="auth")
    else:
        bad = http("POST", base + "/auth/firebase", json={"id_token": "not-a-token"}, ok_codes=(401, 400), retries=1)
        said = _detail(bad.body)
        ctx.check("Sign-in endpoint", "ok" if bad.ok else "fail", "Answers and rejects a bad token" if bad.ok else
                  f"Unexpected answer: {bad.error} {said}".strip(), fp="signin", service="auth")
        if not bad.ok:
            ctx.finding("signin", "auth", "critical", "Sign-in endpoint is broken", {"answer": bad.error, "server_said": said},
                        "If the server said 'Auth not configured', FIREBASE_PROJECT_ID is missing on Render")
    me = http("GET", base + "/me", headers=h, retries=1)
    ctx.check("User dashboard API", "ok" if me.ok else "fail", f"{me.ms} ms" if me.ok else me.error, fp="me", service="api")
    if not me.ok:
        ctx.finding("me", "api", "high", "Signed-in users cannot load their account", {"answer": me.error})
    # design save -> read back -> delete
    payload = {"name": "ops probe", "garment_type": "kurti", "data": {"views": {"front": {"layers": [{"id": "l1", "probe": True}]}}}}
    c = http("POST", base + "/designs", json=payload, headers=h, retries=0)
    ok, detail = False, c.error
    if c.ok:
        import json as _j
        d = _j.loads(c.body)
        g = http("GET", f"{base}/designs/{d['id']}", headers=h, retries=1)
        same = g.ok and _j.loads(g.body).get("data") == payload["data"]
        dl = http("DELETE", f"{base}/designs/{d['id']}", headers=h, retries=1)
        ok = bool(same and dl.ok)
        detail = f"saved, read back identical, deleted in {c.ms + g.ms + dl.ms} ms" if ok else \
            ("read-back differs" if g.ok else f"read failed: {g.error}")
        # the probe design is removed for good (it belongs to the monitor account only)
        row = db.get(Design, d["id"])
        if row and row.owner_id == monitor.id:
            db.delete(row)
            db.commit()
    ctx.check("Design saving and retrieval", "ok" if ok else "fail", detail, fp="design_save", service="designs")
    if not ok:
        ctx.finding("design_save", "designs", "high", "Designs cannot be saved or read back", {"detail": detail})
    # image upload -> signed link -> read the image back
    up = http("POST", base + "/uploads?kind=photo", headers=h, files={"file": ("probe.jpg", _jpeg(), "image/jpeg")}, retries=0)
    ok, detail = False, up.error
    if up.ok:
        import json as _j
        aid = _j.loads(up.body)["asset_id"]
        u = http("GET", f"{base}/assets/{aid}/url", headers=h, retries=1)
        if u.ok:
            img = http("GET", base + _j.loads(u.body)["url"], retries=1)
            ok = img.ok and img.body[:2] == b"\xff\xd8"
            detail = f"uploaded, signed link works, JPEG read back ({up.ms + u.ms + img.ms} ms)" if ok else f"read back failed: {img.error}"
        else:
            detail = f"signed link failed: {u.error}"
        a = db.get(Asset, aid)
        if a and a.owner_id == monitor.id:
            S.delete_asset(a)
            db.commit()
    ctx.check("Image upload", "ok" if ok else "fail", detail, fp="upload", service="uploads")
    if not ok:
        ctx.finding("upload", "uploads", "high", "Photo upload is failing", {"detail": detail})
    w = http("GET", base + "/wallet", headers=h, retries=1)
    ctx.check("Wallet API", "ok" if w.ok else "fail", f"{w.ms} ms" if w.ok else w.error, fp="wallet_api", service="payments")
    if not w.ok:
        ctx.finding("wallet_api", "payments", "high", "Wallet cannot be opened", {"answer": w.error})


register(AgentDef(
    id="uptime", number=1, name="Uptime and Availability Monitor",
    description="Checks every hour that the website, its screens, the API, database, photo storage, sign-in, design saving, "
                "uploads, wallet, payment gateway and AI engines answer, and how fast. Books an extra check 5 minutes after an outage.",
    schedule={"type": "interval", "minutes": 60}, fn=run, timeout=240,
    permissions=[Permission("restart_job_worker", "A", "Restart the background job worker when jobs are stuck")],
    watches=["Website and screens", "API", "Database", "Photo storage", "Sign-in", "Design saving", "Uploads", "Wallet",
             "Razorpay", "AI engines"]))
