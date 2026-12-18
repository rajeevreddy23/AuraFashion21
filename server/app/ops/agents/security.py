"""AGENT 04: security. Reads the server's own security log (failed and locked sign-ins, rate limits, App Check failures,
forged webhooks, refused requests, role changes), checks the production settings, scans the public website code for
leaked secrets, and once a week checks every pinned library against the OSV vulnerability database.
It never changes sign-in policy or rotates secrets; it can block an abusive IP for an hour only if you allow it."""
import json
import re
from collections import Counter
from datetime import timedelta

from sqlalchemy import select

from ...config import settings
from ...models import User, now
from ..config import ops_settings
from ..core import AgentDef, Ctx, Permission, register
from ..models import OpsEvent
from ..probes import http, repo_file

SECRET_PATTERNS = {
    "Anthropic key": r"sk-ant-[A-Za-z0-9_\-]{20,}", "OpenAI key": r"sk-(?:proj-)?[A-Za-z0-9]{32,}",
    "Stripe secret": r"sk_live_[A-Za-z0-9]{16,}", "AWS key": r"AKIA[0-9A-Z]{16}", "GitHub token": r"gh[pousr]_[A-Za-z0-9]{30,}",
    "Private key": r"-----BEGIN (?:RSA |EC )?PRIVATE KEY-----", "Slack token": r"xox[bpas]-[A-Za-z0-9-]{20,}",
    "Replicate token": r"r8_[A-Za-z0-9]{30,}", "Fal key": r"fal_[A-Za-z0-9]{30,}",
}
FAILED_SIGNIN_LIMIT = 10
RATE_LIMIT_BURST = 60


def _bundle(site: str) -> tuple[bytes, str]:
    home = http("GET", site + "/")
    if not home.ok:
        return b"", home.error
    m = re.search(rb'<script[^>]+src="(/[^"]+\.js)"', home.body)
    if not m:
        return b"", "no script on the home page"
    b = http("GET", site + m.group(1).decode(), timeout=30)
    return (b.body, "") if b.ok else (b"", b.error)


def run(ctx: Ctx) -> None:
    db = ctx.db
    t = now()
    since = max(ctx.agent.last_success_at or t - timedelta(days=1), t - timedelta(days=2))
    ev = list(db.scalars(select(OpsEvent).where(OpsEvent.kind.in_(["security", "denied"]), OpsEvent.created_at > since)))
    by = Counter(e.name for e in ev)
    ctx.say(f"{len(ev)} security events since {since:%d %b %H:%M} UTC: {dict(by)}")
    # brute force on sign-in
    fails = Counter(e.ip for e in ev if e.name in ("signin_failed", "signin_locked") and e.ip)
    hot = {ip: n for ip, n in fails.items() if n >= FAILED_SIGNIN_LIMIT}
    if hot:
        ctx.check("Sign-in attacks", "fail", f"{len(hot)} addresses tried {sum(hot.values())} wrong codes", {"addresses": len(hot)},
                  service="auth")
        ctx.finding("signin_bruteforce", "auth", "high", "Repeated failed sign-ins from the same addresses",
                    {"addresses": [{"ip": ip, "failures": n} for ip, n in sorted(hot.items(), key=lambda x: -x[1])[:15]]},
                    "Someone is guessing sign-in codes; the app already locks the phone number after 5 wrong codes",
                    "Allow 'Block an abusive IP for 1 hour' for this agent if this keeps happening.")
        for ip in list(hot)[:10]:
            ctx.action("block_ip", "B", f"Block {ip} for 1 hour after {hot[ip]} failed sign-ins", key=f"{ip}:{t:%Y%m%d%H}",
                       params={"ip": ip, "hours": 1, "reason": f"{hot[ip]} failed sign-ins"}, issue_fp="signin_bruteforce")
    else:
        ctx.check("Sign-in attacks", "ok", f"{sum(fails.values())} failed sign-ins, none repeated {FAILED_SIGNIN_LIMIT}+ times "
                  "from one address", fp="signin_bruteforce", service="auth")
    rl = Counter(e.ip for e in ev if e.name == "rate_limited" and e.ip)
    burst = {ip: n for ip, n in rl.items() if n >= RATE_LIMIT_BURST}
    if burst:
        ctx.check("Request floods", "warn", f"{len(burst)} addresses hit the rate limit {sum(burst.values())} times", service="api")
        ctx.finding("rate_flood", "api", "medium", "Addresses repeatedly hitting the rate limit",
                    {"addresses": [{"ip": ip, "times": n} for ip, n in burst.items()][:15]},
                    "A script or bot is calling the API faster than allowed (the limit already slows it down)")
    else:
        ctx.check("Request floods", "ok", f"{sum(rl.values())} rate-limited requests", fp="rate_flood", service="api")
    forged = by.get("webhook_bad_signature", 0)
    if forged:
        ctx.check("Forged payment webhooks", "fail", f"{forged} payment notifications with a bad signature", service="payments")
        ctx.finding("webhook_forged", "payments", "high", "Someone sent fake Razorpay payment notifications",
                    {"count": forged, "addresses": sorted({e.ip for e in ev if e.name == 'webhook_bad_signature'})[:10]},
                    "The app rejected them (signature check), so nothing was delivered",
                    "No action needed unless they continue; check the webhook secret has not leaked.")
    else:
        ctx.check("Forged payment webhooks", "ok", "None", fp="webhook_forged", service="payments")
    ac = by.get("appcheck_failed", 0)
    ctx.check("App Check (requests not from the real app)", "warn" if ac > 50 else "ok",
              f"{ac} requests failed App Check (mode: {settings.appcheck_mode})", {"count": ac}, service="api")
    denied = [e for e in ev if e.kind == "denied"]
    admin_denied = [e for e in denied if "/admin" in (e.detail or {}).get("path", "") or "/ops" in (e.detail or {}).get("path", "")]
    if len(admin_denied) >= 10:
        ctx.check("Attempts on admin pages", "warn", f"{len(admin_denied)} refused requests to admin endpoints", service="auth")
        ctx.finding("admin_probe", "auth", "medium", "Repeated attempts to open admin endpoints without permission",
                    {"count": len(admin_denied), "addresses": dict(Counter(e.ip for e in admin_denied).most_common(10))})
    else:
        ctx.check("Attempts on admin pages", "ok", f"{len(admin_denied)} refused ({len(denied)} refused requests overall)",
                  fp="admin_probe", service="auth")
    # who holds admin
    admins = sorted(u.id for u in db.scalars(select(User).where(User.roles.like("%admin%"))) if "admin" in u.roles.split(","))
    known = ctx.state.get("admins")
    if known is not None and set(admins) - set(known):
        new = sorted(set(admins) - set(known))
        ctx.check("Admin accounts", "warn", f"{len(new)} new admin accounts since the last check", service="auth")
        ctx.finding(f"new_admin:{','.join(new)}"[:120], "auth", "high", "A new admin account appeared",
                    {"new_admin_user_ids": new, "admins_now": len(admins)},
                    recommendation="Confirm you made this person an admin. If not, remove the role and sign them out "
                                   "(signing out needs your approval).")
        for uid in new:
            ctx.action("revoke_sessions", "C", f"Sign out every session of new admin {uid}", key=f"admin:{uid}",
                       params={"user_id": uid}, issue_fp=f"new_admin:{','.join(new)}"[:120])
    else:
        ctx.check("Admin accounts", "ok", f"{len(admins)} admin accounts, no change", service="auth")
    ctx.state["admins"] = admins
    granted = by.get("role_granted", 0)
    if granted:
        ctx.say(f"{granted} boutique roles granted by admins in this window")
    # production settings
    if settings.env == "prod":
        posture = []
        if settings.appcheck_mode != "enforce":
            posture.append(f"App Check is '{settings.appcheck_mode}', not enforce")
        if not settings.data_key:
            posture.append("measurements are not encrypted (DATA_ENCRYPTION_KEY)")
        if settings.provider_mode != "live":
            posture.append("AI engines in demo mode")
        ctx.check("Production settings", "warn" if posture else "ok", "; ".join(posture) or
                  "Firebase sign-in, Postgres, bucket storage, https-only CORS, strong secrets", service="config")
    else:
        ctx.check("Production settings", "not_applicable", f"This server runs as '{settings.env}', not production", service="config")
    # leaked secrets in the public website code
    body, err = _bundle(ops_settings.site_url)
    if not body:
        ctx.check("Secrets in the website code", "error", f"Could not download the website code: {err}", service="website")
    else:
        text = body.decode("utf-8", "ignore")
        hits = {name: len(re.findall(rx, text)) for name, rx in SECRET_PATTERNS.items()}
        hits = {k: v for k, v in hits.items() if v}
        if hits:
            ctx.check("Secrets in the website code", "fail", f"Found: {', '.join(hits)}", service="website")
            ctx.finding("bundle_secret", "website", "critical", "A secret key is visible in the public website code",
                        {"kinds": hits}, "A server-only key was put in an EXPO_PUBLIC_ variable or in the app's source",
                        "Revoke that key at its provider now, move it to the server, and redeploy "
                        "(rotating needs you; the agent never rotates secrets).")
        else:
            ctx.check("Secrets in the website code", "ok", f"Scanned {len(body) // 1024} KB: no server keys",
                      fp="bundle_secret", service="website")
    # weekly: vulnerable libraries
    last = ctx.state.get("osv_at")
    if not last or last < (t - timedelta(days=6)).isoformat() or ctx.run.trigger == "manual":
        _osv(ctx)
        ctx.state["osv_at"] = t.isoformat()
    else:
        ctx.check("Vulnerable libraries (weekly)", "ok", f"Last checked {last[:16]} UTC; next check within a week", service="code")
    fails_n = sum(c["status"] == "fail" for c in ctx.checks)
    ctx.summary = f"{fails_n} security problems" if fails_n else "No attack pattern or exposed secret found"


def _deps() -> tuple[list[dict], str]:
    out, where = [], []
    req, w = repo_file("server/requirements.txt")
    if req:
        where.append(f"server/requirements.txt from {w}")
        for line in req.decode().splitlines():
            m = re.match(r"^\s*([A-Za-z0-9_.\-]+)(?:\[[^\]]*\])?==([^\s;#]+)", line)
            if m:
                out.append({"package": {"name": m.group(1), "ecosystem": "PyPI"}, "version": m.group(2)})
    lock, w = repo_file("package-lock.json")
    if lock:
        where.append(f"package-lock.json from {w}")
        pk = json.loads(lock).get("packages", {})
        for path, info in pk.items():
            if path.startswith("node_modules/") and info.get("version"):
                out.append({"package": {"name": path.split("node_modules/")[-1], "ecosystem": "npm"}, "version": info["version"]})
    return out, "; ".join(where)


def _osv(ctx: Ctx) -> None:
    deps, where = _deps()
    if not deps:
        ctx.check("Vulnerable libraries (weekly)", "error", "Could not read the dependency lists", service="code")
        return
    vulns: dict[str, list[str]] = {}
    for i in range(0, len(deps), 500):
        chunk = deps[i:i + 500]
        r = http("POST", "https://api.osv.dev/v1/querybatch", json={"queries": chunk}, timeout=40)
        if not r.ok:
            ctx.check("Vulnerable libraries (weekly)", "error", f"OSV database not reachable: {r.error}", service="code")
            return
        for q, res in zip(chunk, json.loads(r.body).get("results", [])):
            ids = [v["id"] for v in res.get("vulns", [])]
            if ids:
                vulns[f"{q['package']['name']}@{q['version']} ({q['package']['ecosystem']})"] = ids[:5]
    if vulns:
        ctx.check("Vulnerable libraries (weekly)", "warn", f"{len(vulns)} of {len(deps)} libraries have known advisories",
                  {"affected": len(vulns), "scanned": len(deps)}, service="code")
        ctx.finding("osv_vulns", "code", "medium", f"{len(vulns)} libraries have published security advisories",
                    {"libraries": dict(list(vulns.items())[:40]), "source": where},
                    "Advisories were published for the pinned versions",
                    "Look up each advisory on osv.dev; update in a branch, run the tests, and deploy only with your approval.")
    else:
        ctx.check("Vulnerable libraries (weekly)", "ok", f"{len(deps)} libraries checked against OSV, no advisories ({where})",
                  fp="osv_vulns", service="code")


register(AgentDef(
    id="security", number=4, name="Security Monitor",
    description="Every day reads failed and locked sign-ins, request floods, App Check failures, forged payment webhooks, "
                "refused admin requests and new admin accounts, checks production settings and scans the public website "
                "code for leaked keys. Once a week checks every library version against the OSV vulnerability database.",
    schedule={"type": "daily", "at": "06:00"}, fn=run, timeout=180,
    permissions=[Permission("block_ip", "B", "Block an address for 1 hour after 10+ failed sign-ins", default_on=True),
                 Permission("revoke_sessions", "C", "Sign out a suspicious account (only after you approve)")],
    watches=["Sign-in attacks", "Rate limits", "App Check", "Webhook forgery", "Admin roles", "Website code", "Libraries"]))
