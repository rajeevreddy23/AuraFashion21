"""AGENT 03: payments and wallet. Reads the app's own payment, ledger and job records and, where Razorpay keys are set,
compares them with Razorpay's own list. It never refunds, changes a balance or charges anyone: anything that moves money
is placed in Pending approvals (Group C)."""
from datetime import timedelta

from sqlalchemy import func, select

from ... import pricing
from ...config import settings
from ...models import CustomRequest, Job, LedgerEntry, Payment, User, WebhookEvent, now
from ..core import AgentDef, Ctx, Permission, register
from ..probes import http


def _rupees(paise: int) -> str:
    return f"₹{paise / 100:,.2f}"


def run(ctx: Ctx) -> None:
    db = ctx.db
    t = now()
    # 1. paid but not delivered
    undelivered = []
    for p in db.scalars(select(Payment).where(Payment.status == "paid", Payment.paid_at > t - timedelta(days=30))):
        why = None
        if p.purpose == "wallet_topup":
            if not db.scalar(select(func.count(LedgerEntry.id)).where(LedgerEntry.ref == p.id, LedgerEntry.kind == "topup")):
                why = "wallet top-up paid but no credit in the wallet"
        elif p.purpose == "job":
            j = db.get(Job, p.item_ref)
            if not j or j.status == "awaiting_payment":
                why = "AI job paid for but never queued"
        elif p.purpose == "studio_unlock":
            u = db.get(User, p.user_id)
            if u and not u.studio_unlocked:
                why = "Advanced Studio paid for but not unlocked"
        elif p.purpose == "custom_order":
            r = db.get(CustomRequest, p.item_ref)
            if r and r.status == "accepted":
                why = "custom order paid but still shown as unpaid to the boutique"
        if why:
            undelivered.append({"payment": p.id, "purpose": p.purpose, "amount": _rupees(p.amount), "problem": why})
    if undelivered:
        ctx.check("Paid orders delivered", "fail", f"{len(undelivered)} paid orders were not delivered", {"count": len(undelivered)},
                  service="payments")
        ctx.finding("paid_not_delivered", "payments", "critical", "Customers paid but did not receive what they bought",
                    {"items": undelivered[:20]}, "The fulfilment step after payment did not complete for these payments",
                    "Check each payment in Razorpay and deliver or refund it by hand (refunds need your approval).")
    else:
        ctx.check("Paid orders delivered", "ok", "Every paid order in the last 30 days was delivered", fp="paid_not_delivered",
                  service="payments")

    # 2. refunds Razorpay refused
    due = list(db.scalars(select(Payment).where(Payment.status == "refund_due")))
    if due:
        total = sum(p.amount for p in due)
        ctx.check("Refunds owed", "fail", f"{len(due)} refunds totalling {_rupees(total)} are still owed", {"count": len(due)},
                  service="payments")
        ctx.finding("refund_due", "payments", "high", "Refunds owed to customers have not gone through",
                    {"count": len(due), "total": _rupees(total), "payments": [p.id for p in due[:20]]},
                    "Razorpay refused or could not be reached when the refund was attempted",
                    "Approve a retry for each in Pending approvals, or refund it in the Razorpay dashboard.")
        for p in due[:20]:
            ctx.action("retry_refund", "C", f"Retry the {_rupees(p.amount)} refund for payment {p.id} through Razorpay",
                       key=f"refund:{p.id}", params={"payment_id": p.id}, issue_fp="refund_due")
    else:
        ctx.check("Refunds owed", "ok", "No refund is waiting", fp="refund_due", service="payments")

    # 3. failed AI jobs paid from the wallet but not refunded
    unrefunded = []
    for j in db.scalars(select(Job).where(Job.status == "failed", Job.finished_at > t - timedelta(days=30), Job.pay_method == "wallet")):
        if not db.scalar(select(func.count(LedgerEntry.id)).where(LedgerEntry.ref == j.id, LedgerEntry.kind == "refund")):
            unrefunded.append({"job": j.id, "amount": _rupees(j.price)})
    if unrefunded:
        ctx.check("Failed jobs refunded", "fail", f"{len(unrefunded)} failed jobs kept the wallet charge", service="payments")
        ctx.finding("failed_job_charge", "payments", "high", "Failed AI jobs were not refunded to the wallet",
                    {"jobs": unrefunded[:20]}, recommendation="Refund these from the wallet ledger after checking each one "
                    "(needs your approval: a balance change).")
    else:
        ctx.check("Failed jobs refunded", "ok", "Every failed wallet job was refunded", fp="failed_job_charge", service="payments")

    # 4. wallet integrity
    neg = list(db.execute(select(LedgerEntry.user_id, func.sum(LedgerEntry.amount)).group_by(LedgerEntry.user_id)
                          .having(func.sum(LedgerEntry.amount) < 0)))
    if neg:
        ctx.check("Wallet balances", "fail", f"{len(neg)} wallets below zero", service="wallet")
        ctx.finding("negative_balance", "wallet", "critical", "Some wallet balances are below zero",
                    {"wallets": [{"user": u, "balance": _rupees(int(b))} for u, b in neg[:20]]},
                    "Two charges went through at the same time, or a ledger entry was added by hand",
                    "Look at these users' ledger entries; correcting a balance needs your approval.")
    else:
        users = db.scalar(select(func.count(func.distinct(LedgerEntry.user_id)))) or 0
        ctx.check("Wallet balances", "ok", f"{users} wallets, none below zero", fp="negative_balance", service="wallet")
    orphans = db.scalar(select(func.count(LedgerEntry.id)).where(
        LedgerEntry.kind.in_(["topup", "bonus"]),
        ~LedgerEntry.ref.in_(select(Payment.id).where(Payment.status.in_(["paid", "refunded", "refund_due"])))))
    orphans = orphans or 0
    if orphans > 0:
        ctx.check("Wallet credits match payments", "fail", f"{orphans} credits have no matching paid payment", service="wallet")
        ctx.finding("orphan_credit", "wallet", "high", "Wallet credits without a matching payment", {"count": orphans},
                    recommendation="Check these ledger entries: money was added without a recorded payment.")
    else:
        ctx.check("Wallet credits match payments", "ok", "Every top-up credit has a paid payment", fp="orphan_credit", service="wallet")

    # 5. stuck checkouts (informational: users who started paying and stopped)
    stale = db.scalar(select(func.count(Payment.id)).where(Payment.status == "created", Payment.created_at < t - timedelta(hours=2),
                                                           Payment.created_at > t - timedelta(days=1))) or 0
    started = db.scalar(select(func.count(Payment.id)).where(Payment.created_at > t - timedelta(days=1))) or 0
    ctx.check("Unfinished checkouts (24 h)", "warn" if started >= 5 and stale / max(started, 1) > 0.5 else "ok",
              f"{stale} of {started} checkouts started in the last day were never paid", {"stale": stale, "started": started},
              service="payments")
    paid_24 = db.scalar(select(func.coalesce(func.sum(Payment.amount), 0)).where(Payment.status == "paid",
                                                                                Payment.paid_at > t - timedelta(days=1))) or 0
    ctx.check("Revenue in the last 24 h", "ok", f"{_rupees(int(paid_24))} paid", {"paise": int(paid_24)}, service="payments")

    # 6. webhooks
    last = db.scalar(select(func.max(WebhookEvent.received_at)))
    if not settings.razorpay_webhook_secret:
        ctx.check("Razorpay webhooks", "not_connected", "RAZORPAY_WEBHOOK_SECRET not set: payments are confirmed only by the app",
                  service="payments")
    else:
        recent_paid = db.scalar(select(func.count(Payment.id)).where(Payment.status == "paid", Payment.paid_at > t - timedelta(days=2)))
        if recent_paid and (not last or last < t - timedelta(days=2)):
            ctx.check("Razorpay webhooks", "warn", "Payments arrived but no webhook in 2 days: check the webhook URL in Razorpay",
                      fp=None, service="payments")
        else:
            ctx.check("Razorpay webhooks", "ok", f"last received {last:%Y-%m-%d %H:%M} UTC" if last else "none needed yet",
                      fp="webhooks", service="payments")

    # 7. reconcile with Razorpay
    if settings.razorpay_key_id and settings.razorpay_key_secret:
        frm = int((t - timedelta(hours=48)).timestamp())
        r = http("GET", f"https://api.razorpay.com/v1/payments?from={frm}&count=100",
                 auth=(settings.razorpay_key_id, settings.razorpay_key_secret))
        if not r.ok:
            ctx.check("Razorpay reconciliation (48 h)", "error", f"Could not read Razorpay: {r.error}", service="payments")
        else:
            import json
            items = json.loads(r.body).get("items", [])
            missing = []
            for it in items:
                if it.get("status") != "captured":
                    continue
                local = db.scalar(select(Payment).where(Payment.gateway_order_id == it.get("order_id")))
                if not local or local.status not in ("paid", "refunded", "refund_due"):
                    missing.append({"razorpay_payment": it.get("id"), "amount": _rupees(int(it.get("amount", 0))),
                                    "app_status": local.status if local else "no record"})
            if missing:
                ctx.check("Razorpay reconciliation (48 h)", "fail", f"{len(missing)} captured payments not marked paid here",
                          service="payments")
                ctx.finding("reconcile_mismatch", "payments", "critical", "Razorpay took money the app did not record",
                            {"payments": missing[:20]}, "The verify call and the webhook both failed for these payments",
                            "Open each in Razorpay; deliver the item or refund (refunds need your approval).")
            else:
                ctx.check("Razorpay reconciliation (48 h)", "ok", f"{len(items)} Razorpay payments match the app's records",
                          fp="reconcile_mismatch", service="payments")
    else:
        ctx.check("Razorpay reconciliation (48 h)", "not_connected", "RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not set on the server",
                  service="payments")
    ctx.check("Subscriptions and invoices", "not_applicable", "The app sells one-off items and wallet packs, no subscriptions",
              service="payments")
    ctx.check("Pricing covers AI costs", "ok" if _profitable() else "fail", "Every priced job covers its worst-case engine cost",
              service="payments")
    fails = sum(c["status"] == "fail" for c in ctx.checks)
    ctx.summary = f"{fails} money problems found" if fails else "Payments, refunds and wallets are consistent"


def _profitable() -> bool:
    try:
        pricing.assert_all_profitable()
        return True
    except Exception:
        return False


register(AgentDef(
    id="payments", number=3, name="Payments, Wallet and Refunds",
    description="Checks every day, and a few minutes after each Razorpay webhook, that paid orders were delivered, refunds "
                "went through, failed jobs were refunded, wallets add up and Razorpay's records match the app's. "
                "It never moves money: refunds wait for your approval.",
    schedule={"type": "daily", "at": "07:00"}, fn=run, timeout=180,
    permissions=[Permission("retry_refund", "C", "Retry a refund Razorpay refused (only after you approve each one)")],
    watches=["Paid orders", "Refunds", "Wallet ledger", "Razorpay webhooks", "Razorpay reconciliation"]))
