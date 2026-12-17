"""AGENT 07: UX and customer support. Sorts the feedback users send from the app by topic and urgency and writes a
reply draft for each (never sent: replies go out only when you send them), and finds the screens where users hit
the most errors. Store reviews and the support mailbox are not connected yet."""
import re
from collections import Counter
from datetime import timedelta

from sqlalchemy import func, select

from ...models import Payment, now
from ..core import AgentDef, Ctx, register
from ..models import OpsEvent, OpsFeedback

TOPICS = [
    ("payment", r"refund|charged|deduct|money|payment|paid|wallet|razorpay|upi|debited|₹|rs\.?\s*\d"),
    ("login", r"login|log in|sign ?in|otp|code|verify|account locked"),
    ("privacy", r"delete (my )?(account|data|photo)|privacy|remove my|my photos"),
    ("ai_result", r"try ?-?on|result|looks? (bad|wrong|weird|fake)|ugly|blur|distort|generat"),
    ("bug", r"crash|error|bug|not working|doesn.?t work|stuck|freez|blank|white screen|broken"),
    ("slow", r"slow|loading|takes? (too )?long|lag"),
    ("design", r"design|sketch|canvas|pattern|saree|lehenga|studio|layer"),
]
URGENT = r"refund|charged twice|deduct|debited|money (gone|lost)|fraud|stolen|hack|delete my (account|data)|legal|lawyer|police|harass"
DRAFTS = {
    "payment": "Thanks for letting us know. I've checked your payment and {next}. If anything still looks wrong, reply with the "
               "date and amount and we'll sort it out.",
    "login": "Sorry you're having trouble signing in. Please check the code is the latest one we sent; codes stop working after "
             "a few minutes. If it still fails, reply here and we'll look into your account.",
    "privacy": "Thanks for your request. We'll confirm here once your data has been removed.",
    "ai_result": "Thanks for the feedback on your result. Try a well-lit, front-facing photo with the full outfit visible; if it "
                 "still looks wrong, reply and we'll check it.",
    "bug": "Thanks for reporting this. We've logged it with the details from your device and are working on a fix.",
    "slow": "Thanks for telling us. We're looking at why it was slow for you.",
    "design": "Thanks for the feedback on the design studio. We've passed it to the team.",
    "other": "Thanks for writing to us. We've read your message and will get back to you.",
}


def classify(text: str, given: str = "") -> tuple[str, bool]:
    t = (text or "").lower()
    topic = next((name for name, rx in TOPICS if re.search(rx, t)), given if given in DRAFTS else "other")
    return topic, bool(re.search(URGENT, t))


def run(ctx: Ctx) -> None:
    db = ctx.db
    t = now()
    new = list(db.scalars(select(OpsFeedback).where(OpsFeedback.triaged.is_(False)).order_by(OpsFeedback.created_at).limit(500)))
    urgent = []
    for f in new:
        topic, is_urgent = classify(f.message, f.category)
        f.category, f.urgent, f.triaged = topic, is_urgent, True
        nxt = "it is being looked into"
        if topic == "payment" and f.user_id:
            last = db.scalar(select(Payment).where(Payment.user_id == f.user_id).order_by(Payment.created_at.desc()))
            if last:
                nxt = {"paid": "it went through", "refunded": "it was refunded to your original payment method",
                       "refund_due": "a refund is owed to you and is being processed",
                       "created": "it did not complete, so you were not charged by us"}.get(last.status, "it is being looked into")
        f.draft_reply = DRAFTS[topic].format(next=nxt)
        if is_urgent:
            urgent.append({"feedback": f.id, "topic": topic, "screen": f.screen, "when": f"{f.created_at:%Y-%m-%d %H:%M} UTC"})
    ctx.check("New feedback sorted", "ok", f"{len(new)} new messages sorted; reply drafts written (not sent)",
              {"new": len(new)}, service="support")
    if urgent:
        ctx.check("Urgent messages", "warn", f"{len(urgent)} need a person today", service="support")
        ctx.finding(f"urgent:{t:%Y%m%d}", "support", "high", f"{len(urgent)} urgent customer messages", {"messages": urgent[:20]},
                    "Customers wrote about money, account deletion or safety",
                    "Read each in the Command Center and reply yourself; drafts are ready but are never sent automatically.")
    else:
        ctx.check("Urgent messages", "ok", "None", service="support")
    week = t - timedelta(days=7)
    topics = Counter(c for c, in db.execute(select(OpsFeedback.category).where(OpsFeedback.created_at > week)))
    if topics:
        ctx.check("Feedback topics (7 days)", "ok", ", ".join(f"{k} {v}" for k, v in topics.most_common()), dict(topics),
                  service="support")
    avg = db.scalar(select(func.avg(OpsFeedback.rating)).where(OpsFeedback.created_at > week, OpsFeedback.rating.is_not(None)))
    if avg is not None:
        ctx.check("Average rating (7 days)", "warn" if avg < 3.5 else "ok", f"{avg:.1f} of 5", {"avg": round(float(avg), 2)},
                  service="support")
    errs = Counter((e.detail or {}).get("screen", "unknown") for e in db.scalars(
        select(OpsEvent).where(OpsEvent.kind == "client_error", OpsEvent.created_at > t - timedelta(days=1))))
    if errs:
        top = errs.most_common(5)
        ctx.check("Screens where users hit errors (24 h)", "warn" if top[0][1] >= 10 else "ok",
                  ", ".join(f"{s}: {n}" for s, n in top), dict(top), service="app")
        if top[0][1] >= 10:
            ctx.finding(f"ux:{top[0][0]}"[:100], "app", "medium", f"Users keep hitting errors on {top[0][0]}",
                        {"errors_24h": top[0][1]}, recommendation="See the Bug agent's report for the error itself.")
    else:
        ctx.check("Screens where users hit errors (24 h)", "ok", "No errors reported from users' devices", service="app")
    ctx.check("Play Store and App Store reviews", "not_connected",
              "Needs a Google Play service account (GOOGLE_PLAY_SERVICE_ACCOUNT_JSON); the app is not on the App Store", service="support")
    ctx.check("Support mailbox", "not_connected", "No support email is connected to the server", service="support")
    ctx.summary = f"{len(new)} new messages, {len(urgent)} urgent"


register(AgentDef(
    id="support", number=7, name="UX and Customer Support",
    description="Every day sorts the feedback users send from the app by topic and urgency, writes a reply draft for each "
                "(never sent automatically) and finds the screens where users hit the most errors.",
    schedule={"type": "daily", "at": "09:00"}, fn=run, timeout=120, permissions=[],
    watches=["In-app feedback", "Urgent messages", "Error-prone screens", "Store reviews", "Support email"]))
