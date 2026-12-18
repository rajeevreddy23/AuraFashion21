"""What the agents may do on their own.

Group A (safe, automatic): retry checks, restart the job worker, clear expired temporary files, put a failing AI engine
         on a 30-minute cool-down so jobs use the backup engine, restart an agent that stopped running, reports, alerts.
Group B (automatic while its switch is on; each agent's switches can be turned off in the Command Center):
         block an abusive IP for an hour and pause new paid AI work when the spend limit is passed (both on by default),
         open a GitHub issue for a new bug (off by default: the repository is public).
Group C (never on its own): anything that moves money, deletes or changes user records, changes sign-in policy,
         deploys code or publishes the app. Those wait in Pending approvals; a few can be carried out from there
         after an admin approves (revoke a user's sessions, retry a refund that Razorpay refused), the rest are
         marked "do it yourself" with the exact step.
Every action is written to ops_actions with its result and a verification line."""
import logging
from datetime import timedelta
from typing import Callable

import httpx
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import Asset, Payment, User, now
from .config import ops_settings
from .models import OpsAction, OpsAgent, OpsBlock

log = logging.getLogger("dressmate.ops")

GROUP_A = {"restart_job_worker", "clear_expired_temp", "cool_down_engine", "restart_agent"}
GROUP_B = {"block_ip", "pause_ai_spend", "github_issue"}
GROUP_C_EXECUTABLE = {"revoke_sessions", "retry_refund"}

# set by main.py: restarts the background job worker and says whether it is alive afterwards
worker_restart_hook: Callable[[], bool] | None = None
worker_alive_hook: Callable[[], bool] | None = None

_blocked: dict[str, object] = {}
_ai_paused = False


def refresh_caches(db: Session) -> None:
    global _blocked, _ai_paused
    _blocked = {b.ip: b.expires_at for b in db.scalars(select(OpsBlock).where(OpsBlock.expires_at > now()))}
    from .core import get_setting
    _ai_paused = bool((get_setting(db, "ai_paused") or {}).get("on"))
    _load_cooldowns(get_setting(db, "engine_cooldown") or {})


def _load_cooldowns(raw: dict) -> None:
    from datetime import datetime
    from .. import providers
    fresh = {}
    for name, until in raw.items():
        try:
            t = datetime.fromisoformat(until)
        except (TypeError, ValueError):
            continue
        if t > now():
            fresh[name] = t
    providers.COOLDOWN.clear()
    providers.COOLDOWN.update(fresh)


def is_blocked(ip: str) -> bool:
    exp = _blocked.get(ip)
    return bool(exp and exp > now())


def ai_paused() -> bool:
    return _ai_paused


# ------------------------------------------------------------------ executors: (ok, result, verification)
def _restart_job_worker(db: Session, p: dict):
    if not worker_restart_hook:
        return False, "No job worker in this process (separate runner or tests)", ""
    alive = worker_restart_hook()
    return alive, "Job worker restarted" if alive else "Restart attempted, worker not running", \
        f"Verified: worker task {'alive' if alive else 'NOT alive'} after restart"


def _clear_expired_temp(db: Session, p: dict):
    from .. import services as S
    n = S.cleanup_expired()
    left = db.scalar(select(func.count(Asset.id)).where(Asset.deleted.is_(False), Asset.saved.is_(False),
                                                       Asset.expires_at.is_not(None), Asset.expires_at < now()))
    return left == 0, f"Removed {n} expired temporary files", f"Verified: {left} expired temporary files left"


def _cool_down_engine(db: Session, p: dict):
    from .. import providers
    from .core import get_setting, set_setting
    name, minutes = str(p["engine"])[:80], max(5, min(int(p.get("minutes", 30)), 120))
    if not providers.has_backup(name):
        return False, f"Not done: {name} has no backup engine, so cooling it down would stop the feature", ""
    until = now() + timedelta(minutes=minutes)
    raw = {k: v for k, v in (get_setting(db, "engine_cooldown") or {}).items() if k != name}
    raw[name] = until.isoformat()
    set_setting(db, "engine_cooldown", raw)
    db.flush()
    _load_cooldowns(raw)
    ok = providers.cooled(name)
    return ok, f"New jobs go to the backup engine first; {name} is used again after {until:%H:%M} UTC", \
        f"Verified: {name} is {'on' if ok else 'NOT on'} cool-down until {until:%Y-%m-%d %H:%M} UTC"


def _restart_agent(db: Session, p: dict):
    from .models import OpsAgent as _A
    a = db.get(_A, str(p["agent_id"]))
    if not a:
        return False, "Agent not found", ""
    if not a.enabled or a.paused:
        return False, "Not done: an admin paused this agent", ""
    a.run_requested_at = now()
    db.flush()
    return True, f"Asked {a.id} to run again now", f"Verified: run requested at {a.run_requested_at:%H:%M} UTC; the scheduler starts it on its next tick"


def _block_ip(db: Session, p: dict):
    ip, hours = str(p["ip"])[:64], int(p.get("hours", 1))
    row = db.get(OpsBlock, ip)
    exp = now() + timedelta(hours=hours)
    if row:
        row.expires_at, row.reason = exp, str(p.get("reason", ""))[:200]
    else:
        db.add(OpsBlock(ip=ip, reason=str(p.get("reason", ""))[:200], expires_at=exp))
    db.flush()
    _blocked[ip] = exp
    return True, f"Blocked {ip} for {hours} h", f"Verified: block active until {exp:%Y-%m-%d %H:%M} UTC" if is_blocked(ip) else "Block not active"


def _pause_ai(db: Session, p: dict):
    global _ai_paused
    from .core import set_setting
    set_setting(db, "ai_paused", {"on": True, "since": now().isoformat(), "reason": str(p.get("reason", ""))[:200]})
    db.flush()
    _ai_paused = True
    return True, "New paid AI work paused (users see 'temporarily unavailable')", "Verified: AI pause flag is on"


def _github_issue(db: Session, p: dict):
    if not ops_settings.github_token:
        return False, "GitHub token not set (OPS_GITHUB_TOKEN)", ""
    r = httpx.post(f"https://api.github.com/repos/{ops_settings.github_repo}/issues",
                   headers={"Authorization": f"Bearer {ops_settings.github_token}", "Accept": "application/vnd.github+json"},
                   json={"title": str(p["title"])[:200], "body": str(p["body"])[:20000], "labels": ["ops-agent"]}, timeout=15)
    if r.status_code >= 300:
        return False, f"GitHub refused (HTTP {r.status_code})", ""
    num = r.json().get("number")
    return True, f"Opened GitHub issue #{num}", f"Verified: GitHub returned issue #{num}"


def _revoke_sessions(db: Session, p: dict):
    u = db.get(User, p["user_id"])
    if not u:
        return False, "User not found", ""
    before = u.token_version
    u.token_version += 1
    db.flush()
    return True, "All of this user's sessions were signed out", f"Verified: session version {before} -> {u.token_version}"


def _retry_refund(db: Session, p: dict):
    from .. import services as S
    pay = db.get(Payment, p["payment_id"])
    if not pay or pay.status != "refund_due":
        return False, f"Nothing to do: payment is now '{pay.status if pay else 'missing'}'", ""
    S.refund_payment(pay)
    db.flush()
    return pay.status == "refunded", f"Razorpay {'accepted' if pay.status == 'refunded' else 'refused again'} the refund", \
        f"Verified: payment status is now '{pay.status}'"


EXECUTORS: dict[str, Callable] = {
    "restart_job_worker": _restart_job_worker, "clear_expired_temp": _clear_expired_temp,
    "cool_down_engine": _cool_down_engine, "restart_agent": _restart_agent,
    "block_ip": _block_ip, "pause_ai_spend": _pause_ai, "github_issue": _github_issue,
    "revoke_sessions": _revoke_sessions, "retry_refund": _retry_refund,
}


def execute(db: Session, a: OpsAction, agent: OpsAgent | None = None) -> None:
    fn = EXECUTORS.get(a.kind)
    if not fn:
        a.status, a.result = "manual", "No automatic step exists for this: do it by hand as described"
        return
    if a.group == "C" and a.status != "approved":
        a.status = "pending_approval"
        return
    try:
        with db.begin_nested():
            ok, result, verification = fn(db, a.params)
    except Exception as e:
        ok, result, verification = False, f"Failed: {type(e).__name__}", ""
        log.warning("ops action %s failed", a.kind, exc_info=True)
    a.status = "executed" if ok else "failed"
    a.result, a.verification, a.executed_at = result[:400], verification[:400], now()


def place(db: Session, a: OpsAction) -> None:
    """New action from an agent: decide by group."""
    if a.group == "C":
        a.status = "pending_approval" if a.kind in GROUP_C_EXECUTABLE else "manual"
        if a.status == "manual":
            a.result = "Needs you: this is not something the agents do. Follow the step described."
        return
    execute(db, a)
