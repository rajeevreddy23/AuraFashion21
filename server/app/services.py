"""Money, storage and job processing. Every money movement goes through this file."""
import asyncio
import hashlib
import hmac
import logging
import re
import threading
from datetime import datetime, timedelta

import httpx
from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from . import pricing, storage
from .config import settings
from .db import SessionLocal
from .models import Asset, CustomRequest, Design, Job, LedgerEntry, Payment, User, now, uid
from .providers import GEN_PROMPT, RENDER_PROMPT, JobInput, ProviderError, candidates

log = logging.getLogger("dressmate")

# ------------------------------------------------------------------ storage
def save_asset(db: Session, owner_id: str, kind: str, data: bytes, design_id: str | None = None,
               ttl_hours: int | None = None) -> Asset:
    a = Asset(id=uid(), owner_id=owner_id, kind=kind, design_id=design_id, mime="image/jpeg",
              expires_at=(now() + timedelta(hours=ttl_hours)) if ttl_hours else None, path="")
    a.path = storage.put(owner_id, f"{a.id}.jpg", data, a.mime)
    db.add(a)
    db.flush()
    return a


def owned_asset(db: Session, user: User, asset_id: str | None, kinds: tuple[str, ...]) -> Asset:
    a = db.get(Asset, asset_id) if asset_id else None
    if not a or a.deleted or a.owner_id != user.id or a.kind not in kinds:
        raise HTTPException(404, "Not found")
    return a


def read_asset(a: Asset) -> bytes:
    return storage.get(a.path)


def delete_asset(a: Asset) -> None:
    a.deleted = True
    try:
        storage.remove(a.path)
    except Exception:  # noqa: BLE001  a storage hiccup must not undo the delete; the row is already marked deleted
        log.warning("could not remove stored file for asset %s", a.id)


def owned_design(db: Session, user: User, design_id: str | None) -> Design:
    d = db.get(Design, design_id) if design_id else None
    if not d or d.deleted or d.owner_id != user.id:
        raise HTTPException(404, "Not found")
    return d


# ------------------------------------------------------------------ wallet ledger
_user_locks: dict[str, threading.Lock] = {}
_locks_guard = threading.Lock()


def user_lock(user_id: str) -> threading.Lock:
    with _locks_guard:
        return _user_locks.setdefault(user_id, threading.Lock())


def balance(db: Session, user_id: str) -> int:
    return int(db.scalar(select(func.coalesce(func.sum(LedgerEntry.amount), 0)).where(LedgerEntry.user_id == user_id)))


def ledger_add(db: Session, user_id: str, amount: int, kind: str, ref: str, note: str = "") -> bool:
    """Insert once. Returns False if this (kind, ref) already exists (duplicate credit/refund blocked)."""
    try:
        with db.begin_nested():
            db.add(LedgerEntry(user_id=user_id, amount=amount, kind=kind, ref=ref, note=note))
        return True
    except IntegrityError:
        return False


def hold_funds(db: Session, user: User, amount: int, job_id: str) -> None:
    # The lock + a row lock (Postgres) stop two parallel requests spending the same rupee twice.
    # FOR NO KEY UPDATE, not FOR UPDATE: inserting a job or ledger row takes a KEY SHARE lock on the user row,
    # which FOR UPDATE waits for. Parallel requests then waited on each other forever (threads frozen).
    db.execute(select(User).where(User.id == user.id).with_for_update(key_share=True))
    if balance(db, user.id) < amount:
        raise HTTPException(402, "Not enough wallet balance")
    ledger_add(db, user.id, -amount, "hold", job_id, "Charged for job")


# ------------------------------------------------------------------ payment gateway (Razorpay)
DEV_GATEWAY_SECRET = "dev_razorpay_secret"  # laptop/tests only, so tests can sign. Public, so NEVER used on a host.


def gateway_secret() -> str:
    return settings.razorpay_key_secret or ("" if settings.hosted else DEV_GATEWAY_SECRET)


def webhook_secret() -> str:
    return settings.razorpay_webhook_secret or ("" if settings.hosted else DEV_GATEWAY_SECRET)


def create_gateway_order(amount: int, receipt: str) -> str:
    if not settings.razorpay_key_id:
        if settings.hosted:  # a hosted server without Razorpay keys must not hand out fake orders
            raise HTTPException(503, "Payments not configured")
        return "order_dev_" + uid()[:16]
    r = httpx.post("https://api.razorpay.com/v1/orders", auth=(settings.razorpay_key_id, settings.razorpay_key_secret),
                   json={"amount": amount, "currency": "INR", "receipt": receipt[:40]}, timeout=15)
    if r.status_code >= 300:
        raise HTTPException(502, "Payment service busy — try again")
    return r.json()["id"]


def valid_payment_signature(order_id: str, payment_id: str, signature: str) -> bool:
    if not gateway_secret():  # an empty key would let anyone compute a "valid" signature
        return False
    good = hmac.new(gateway_secret().encode(), f"{order_id}|{payment_id}".encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(good, signature or "")


def valid_webhook_signature(raw_body: bytes, signature: str) -> bool:
    if not webhook_secret():
        return False
    good = hmac.new(webhook_secret().encode(), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(good, signature or "")


def gateway_refund(p: Payment) -> bool:
    """Ask Razorpay to return the money. True only when the refund was accepted (or there is no live gateway).
    A failed call must never be recorded as refunded: the caller marks the payment "refund_due" instead."""
    if not (settings.razorpay_key_id and p.gateway_payment_id):
        return not settings.hosted  # off-host dev/test: nothing to call; hosted without keys: cannot refund
    try:
        r = httpx.post(f"https://api.razorpay.com/v1/payments/{p.gateway_payment_id}/refund",
                       auth=(settings.razorpay_key_id, settings.razorpay_key_secret), json={"amount": p.amount}, timeout=15)
    except httpx.HTTPError:
        log.warning("refund call failed for payment %s", p.id)
        return False
    if r.status_code >= 300:
        log.warning("refund refused for payment %s (HTTP %s)", p.id, r.status_code)
        return False
    return True


def refund_payment(p: Payment) -> None:
    """Return a gateway payment and record the true outcome."""
    p.status = "refunded" if gateway_refund(p) else "refund_due"


def amount_for(db: Session, user: User, purpose: str, item_ref: str) -> int:
    """The ONLY place an amount to charge is decided. The client never sends a price."""
    if purpose == "wallet_topup":
        if item_ref not in pricing.WALLET_PACKS:
            raise HTTPException(400, "Unknown pack")
        pay, bonus = pricing.WALLET_PACKS[item_ref]
        if balance(db, user.id) + (pay + bonus) * 100 > pricing.MAX_WALLET_BALANCE_INR * 100:
            raise HTTPException(400, "Wallet limit reached")
        return pay * 100
    if purpose == "studio_unlock":
        if user.studio_unlocked:
            raise HTTPException(409, "Already unlocked")
        return pricing.STUDIO_UNLOCK_INR * 100
    if purpose == "job":
        j = db.get(Job, item_ref)
        if not j or j.owner_id != user.id or j.status != "awaiting_payment" or j.pay_method != "razorpay":
            raise HTTPException(404, "Not found")
        return j.price
    if purpose == "fabric_pickup":
        r = db.get(CustomRequest, item_ref)
        if not r or r.user_id != user.id or r.material_status != "needed":
            raise HTTPException(404, "Not found")
        return pricing.FABRIC_PICKUP_INR * 100
    if purpose == "custom_order":
        r = db.get(CustomRequest, item_ref)
        if not r or r.user_id != user.id or r.status != "accepted" or not r.quote_amount:
            raise HTTPException(404, "Not found")
        return r.quote_amount
    raise HTTPException(400, "Unknown purpose")


def fulfil(db: Session, p: Payment) -> None:
    """Deliver what was paid for. Safe to call many times (verify endpoint + webhook both call it)."""
    if p.status == "paid":
        return
    if p.status in ("refunded", "refund_due"):
        return  # already returned: a late verify/webhook must not deliver it again
    p.status, p.paid_at = "paid", now()
    delivered = True
    if p.purpose == "wallet_topup":
        pay, bonus = pricing.WALLET_PACKS[p.item_ref]
        ledger_add(db, p.user_id, pay * 100, "topup", p.id, f"Top-up {p.item_ref}")
        if bonus:
            ledger_add(db, p.user_id, bonus * 100, "bonus", p.id, "Top-up bonus")
    elif p.purpose == "studio_unlock":
        u = db.get(User, p.user_id)
        delivered = not u.studio_unlocked  # a second payment for something already owned goes back
        u.studio_unlocked = True
    elif p.purpose == "job":
        j = db.get(Job, p.item_ref)
        delivered = bool(j and j.status == "awaiting_payment")
        if delivered:
            j.status = "queued"
    elif p.purpose == "fabric_pickup":
        r = db.get(CustomRequest, p.item_ref)
        delivered = bool(r and r.material_status == "needed")
        if delivered:
            r.material_status, r.material_method = "sent", "pickup"  # courier collects from the customer
    elif p.purpose == "custom_order":
        r = db.get(CustomRequest, p.item_ref)
        delivered = bool(r and r.status == "accepted")
        if delivered:
            r.status = "paid"  # boutique now receives the manufacturing request
    if not delivered:
        # paid after the job/order was cancelled or expired: nothing to deliver, so the money goes back
        refund_payment(p)


def refund_job(db: Session, j: Job, reason: str) -> None:
    if j.pay_method == "wallet":
        ledger_add(db, j.owner_id, j.price, "refund", j.id, reason)  # unique(kind, ref): refunds once
    elif j.pay_method == "razorpay":
        p = db.scalar(select(Payment).where(Payment.purpose == "job", Payment.item_ref == j.id, Payment.status == "paid"))
        if p:
            refund_payment(p)


# ------------------------------------------------------------------ text cleaning for prompts
def clean_instruction(text: str, limit: int = 300) -> str:
    text = re.sub(r"[\x00-\x1f\x7f<>{}`]", " ", text or "")
    return re.sub(r"\s+", " ", text).strip()[:limit]


# ------------------------------------------------------------------ job execution (async worker)
def build_input(db: Session, j: Job) -> JobInput:
    p = j.params
    get = lambda k: read_asset(db.get(Asset, p[k])) if p.get(k) else None  # noqa: E731
    if j.kind == "generate":
        return JobInput(sketch=get("sketch_asset_id"),
                        prompt=GEN_PROMPT.format(fabric=p.get("fabric", "silk"), view=p.get("view", "front").title()),
                        extra={"force_fail": p.get("force_fail")})
    if j.kind == "render_photoreal":
        return JobInput(sketch=get("sketch_asset_id"),
                        prompt=RENDER_PROMPT.format(fabric=p.get("fabric", "silk"), view=p.get("view", "front").title(),
                                                    lighting=p.get("lighting", "studio softbox")),
                        extra={"force_fail": p.get("force_fail")})
    if j.kind == "regenerate":
        prompt = (f"Change only the {p.get('region', 'selected area')} of this garment: {p.get('instruction', '')}. "
                  "Keep every other part of the garment, its colours and its silhouette exactly the same.")
        return JobInput(garment=get("source_asset_id"), prompt=prompt, extra={"force_fail": p.get("force_fail")})
    return JobInput(person=get("person_asset_id"), person2=get("person2_asset_id"), garment=get("garment_asset_id"),
                    category=p.get("category", "auto"), extra={"force_fail": p.get("force_fail")})


async def run_job(job_id: str) -> None:
    db = SessionLocal()
    try:
        j = db.get(Job, job_id)
        if not j or j.status != "queued":
            return
        product = pricing.JOBS[j.kind]
        j.status, j.started_at = "running", now()
        db.commit()
        try:
            engines = candidates(product.slot, product.max_provider_usd)
            if not engines:
                raise ProviderError("This option is temporarily unavailable")
            inp = build_input(db, j)
            people = [inp.person, inp.person2] if j.kind == "tryon_dual" and inp.person2 else [inp.person]
            outputs = []
            # Automatic second try: if an engine fails, the job moves to the next engine of the same slot
            # (same price cap, the customer pays nothing extra). Only when every engine failed is the job refunded.
            for n, provider in enumerate(engines[:2]):
                j.provider = provider.name
                db.commit()  # never hold a DB transaction open while waiting on an external engine
                try:
                    outputs = []
                    for person in people:
                        inp.person = person
                        outputs.append(await asyncio.wait_for(provider.run(inp), settings.job_timeout_seconds))
                    break
                except (ProviderError, asyncio.TimeoutError) as e:
                    if n + 1 >= min(2, len(engines)):
                        raise
                    log.info("job %s: engine %s failed (%s), trying %s", j.id, provider.name, type(e).__name__,
                             engines[n + 1].name)
                    j.params = {**j.params, "engine_retry": provider.name}
            out_kind = "generated" if j.kind in ("generate", "regenerate", "render_photoreal") else "tryon"
            # results expire unless the user saves them
            a = save_asset(db, j.owner_id, out_kind, outputs[-1], j.design_id, settings.result_retention_hours)
            j.output_asset_id, j.status, j.finished_at = a.id, "succeeded", now()
        except (ProviderError, asyncio.TimeoutError) as e:
            j.status, j.finished_at = "failed", now()
            j.error = str(e) if isinstance(e, ProviderError) else "The engine took too long"
            refund_job(db, j, "Refund: job failed")
        except Exception:
            j.status, j.finished_at, j.error = "failed", now(), "Something went wrong"
            refund_job(db, j, "Refund: job failed")
        finally:
            # privacy: person photos are deleted as soon as the job ends
            # (saved model photos from the user's / boutique's model library are kept)
            for k in ("person_asset_id", "person2_asset_id"):
                if j.params.get(k):
                    a = db.get(Asset, j.params[k])
                    if a and not a.deleted and a.kind == "photo":
                        delete_asset(a)
            db.commit()
    finally:
        db.close()


async def drain_queue(limit: int = 8) -> int:
    db = SessionLocal()
    try:
        ids = list(db.scalars(select(Job.id).where(Job.status == "queued").order_by(Job.created_at).limit(limit)))
    finally:
        db.close()
    await asyncio.gather(*(run_job(i) for i in ids))
    return len(ids)


def cleanup_expired() -> int:
    """Retention: delete expired results and stale unpaid jobs. Run every few minutes."""
    db = SessionLocal()
    try:
        n = 0
        for a in db.scalars(select(Asset).where(Asset.deleted.is_(False), Asset.saved.is_(False),
                                                Asset.expires_at.is_not(None), Asset.expires_at < now())):
            delete_asset(a)
            n += 1
        cutoff = now() - timedelta(hours=1)
        for j in db.scalars(select(Job).where(Job.status == "awaiting_payment", Job.created_at < cutoff)):
            j.status = "cancelled"
        # a restart or crash mid-job leaves it "running" forever with the money held: fail and refund it
        stuck = now() - timedelta(seconds=settings.job_timeout_seconds * 2 + 300)
        for j in db.scalars(select(Job).where(Job.status == "running", Job.started_at < stuck)):
            j.status, j.finished_at, j.error = "failed", now(), "The engine stopped — your money was returned"
            refund_job(db, j, "Refund: job interrupted")
        db.commit()
        return n
    finally:
        db.close()


async def worker_loop(stop: asyncio.Event) -> None:
    tick = 0
    while not stop.is_set():
        try:
            await drain_queue()
            tick += 1
            if tick % 300 == 1:  # also right after start-up, to recover jobs cut off by a restart
                cleanup_expired()
        except Exception:
            pass  # a bad job must never kill the worker
        await asyncio.sleep(1)


def started_today(db: Session, user_id: str, kind: str) -> int:
    start = datetime.combine(now().date(), datetime.min.time())
    return int(db.scalar(select(func.count(Job.id)).where(
        Job.owner_id == user_id, Job.kind == kind, Job.created_at >= start, Job.status.not_in(["failed", "cancelled"]))))


def has_paid(db: Session, user: User) -> bool:
    """Members who have paid for anything (top-up, try-on, studio, order) may keep a model library."""
    if user.studio_unlocked:
        return True
    return db.scalar(select(func.count(Payment.id)).where(Payment.user_id == user.id, Payment.status == "paid")) > 0
