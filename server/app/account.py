"""Account deletion: the signed-in user deletes their own account and data (Google Play and App Store require it).

The user confirms it themselves in the app (they type DELETE). Nothing here moves money:
- an account that still holds wallet money, an order a boutique is working on, or an AI job in progress is not deleted;
  the user is told what to finish first (a refund always goes through a person, never automatically);
- payment and wallet records are kept for tax and accounting, but they no longer point to a name, phone or email.

What is removed: every photo, model photo, sketch and AI result (the files themselves), designs, saved measurements,
notes, family member names in group requests, the user's feedback text, and the sign-in link (phone, email, Firebase id).
All sessions end at once."""
import logging

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from . import services as S
from .models import Asset, CustomRequest, Design, GroupRequest, IdempotencyRecord, Job, User
from .security import encrypt

log = logging.getLogger("aura.account")

# a boutique has started work or been paid: deleting would strand a real order
ORDER_IN_PROGRESS = ("accepted", "paid", "in_production", "trial")
ORDER_CANCELLABLE = ("requested", "quoted")


def blockers(db: Session, user: User) -> list[str]:
    """Reasons the account can't be deleted yet, in plain words. Empty list means it can."""
    out = []
    if user.has("admin") or user.has("boutique"):
        out.append("Staff and boutique accounts are closed by the Dressmate team, not from the app.")
    bal = S.balance(db, user.id)
    if bal > 0:
        out.append(f"Your wallet still holds ₹{bal / 100:,.2f}. Ask for a refund through 'Report a problem' first, "
                   "because deleting the account would lose it.")
    n = db.scalar(select(func.count(CustomRequest.id)).where(CustomRequest.user_id == user.id,
                                                             CustomRequest.status.in_(ORDER_IN_PROGRESS))) or 0
    if n:
        out.append(f"{n} custom dress order{'s are' if n > 1 else ' is'} in progress with a boutique. "
                   "Finish or cancel it through support first.")
    busy = db.scalar(select(func.count(Job.id)).where(Job.owner_id == user.id, Job.status.in_(("queued", "running")))) or 0
    if busy:
        out.append("An AI image is still being made. Wait a minute for it to finish.")
    return out


def summary(db: Session, user: User) -> dict:
    """What deletion would remove, so the user sees it before confirming."""
    assets = db.scalar(select(func.count(Asset.id)).where(Asset.owner_id == user.id, Asset.deleted.is_(False))) or 0
    designs = db.scalar(select(func.count(Design.id)).where(Design.owner_id == user.id, Design.deleted.is_(False))) or 0
    orders = db.scalar(select(func.count(CustomRequest.id)).where(CustomRequest.user_id == user.id)) or 0
    groups = db.scalar(select(func.count(GroupRequest.id)).where(GroupRequest.user_id == user.id)) or 0
    return {"images": assets, "designs": designs, "custom_orders": orders, "group_requests": groups}


def delete_account(db: Session, user: User) -> dict:
    """Caller has already checked blockers() is empty and the user typed DELETE. Commits."""
    from .ops.models import OpsFeedback  # ops tables are optional at import time
    counts = summary(db, user)
    removed_files = 0
    for a in db.scalars(select(Asset).where(Asset.owner_id == user.id)):
        if not a.deleted:
            S.delete_asset(a)  # removes the stored file (bucket or disk)
            removed_files += 1
        a.label, a.source_url, a.saved = "", None, False
    for d in db.scalars(select(Design).where(Design.owner_id == user.id)):
        d.deleted, d.name, d.data = True, "Deleted", {}
    for j in db.scalars(select(Job).where(Job.owner_id == user.id)):
        j.params = {}  # held asset ids and written instructions
        if j.status == "awaiting_payment":
            j.status = "cancelled"
    for r in db.scalars(select(CustomRequest).where(CustomRequest.user_id == user.id)):
        if r.status in ORDER_CANCELLABLE:
            r.status = "cancelled"
        r.measurements_enc, r.notes, r.design_snapshot = encrypt("{}"), "", {}
    for g in db.scalars(select(GroupRequest).where(GroupRequest.user_id == user.id)):
        g.members, g.notes = [], ""  # names and ages of family members
        if g.status == "requested":
            g.status = "cancelled"
    for f in db.scalars(select(OpsFeedback).where(OpsFeedback.user_id == user.id)):
        f.user_id, f.message, f.draft_reply = None, "[deleted with the account]", ""
    for rec in db.scalars(select(IdempotencyRecord).where(IdempotencyRecord.user_id == user.id)):
        db.delete(rec)
    # the row stays so kept payment and wallet records still add up, but nothing in it identifies the person
    user.phone = user.email = user.firebase_uid = None
    user.name, user.roles, user.studio_unlocked, user.boutique_id = "Deleted account", "deleted", False, None
    user.token_version += 1  # every session on every device ends now
    db.commit()
    log.info("account_deleted files=%d designs=%d", removed_files, counts["designs"])
    return {"deleted": True, "removed": {**counts, "files": removed_files}}
