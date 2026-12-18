"""AGENT 05: AI quality and cost. Measures every AI job and AI tool call from the app's own records: success rate,
timeouts, engine used and what it cost, against the daily and monthly limits you set. Opens a few recent results
to check they are real images, checks that customers' photos are deleted on time and that model photos have consent."""
import io
from collections import Counter, defaultdict
from datetime import timedelta

from PIL import Image, ImageStat
from sqlalchemy import func, select

from ... import pricing, storage
from ...config import settings
from ...models import Asset, Job, LedgerEntry, now
from ...providers import SLOTS
from ..config import ops_settings
from ..core import AgentDef, Ctx, Permission, get_setting, register
from ..models import OpsFeedback

FX_NOTE = "estimated from each engine's listed price per call"


def _engine_costs() -> dict[str, float]:
    out = {}
    for providers in SLOTS.values():
        for p in providers:
            try:
                out[p.name] = float(p.cost_usd)
            except Exception:
                pass
    return out


def _spend(db, since) -> tuple[float, Counter, int]:
    costs = _engine_costs()
    by: Counter = Counter()
    calls = 0
    for j in db.scalars(select(Job).where(Job.started_at > since, Job.provider.is_not(None))):
        c = costs.get(j.provider, pricing.JOBS[j.kind].max_provider_usd if j.kind in pricing.JOBS else 0.0)
        if j.provider == "mock":
            c = 0.0
        n = 2 if j.kind == "tryon_dual" else 1
        by[j.provider] += c * n
        calls += n
    for ref, in db.execute(select(LedgerEntry.ref).where(LedgerEntry.kind == "hold", LedgerEntry.ref.like("ai:%"),
                                                         LedgerEntry.created_at > since)):
        tool = ref.split(":")[1] if ref.count(":") >= 2 else ""
        if tool in pricing.AI_TOOLS:
            by["tool:" + tool] += pricing.AI_TOOLS[tool][2]
            calls += 1
    return sum(by.values()), by, calls


def run(ctx: Ctx) -> None:
    db = ctx.db
    t = now()
    day = t - timedelta(days=1)
    jobs = list(db.scalars(select(Job).where(Job.created_at > day, Job.status.in_(["succeeded", "failed", "running", "queued"]))))
    per = defaultdict(Counter)
    for j in jobs:
        per[j.kind][j.status] += 1
    if not jobs:
        ctx.check("AI jobs in the last 24 h", "ok", "No AI jobs were run", service="ai")
    for kind, c in sorted(per.items()):
        done = c["succeeded"] + c["failed"]
        rate = c["succeeded"] / done if done else 1.0
        st = "fail" if done >= 3 and rate < 0.8 else "warn" if done and rate < 0.95 else "ok"
        ctx.check(f"{kind} success rate", st, f"{c['succeeded']} of {done} succeeded" + (f", {c['queued'] + c['running']} in progress"
                  if c['queued'] + c['running'] else ""), {"rate": round(rate, 3), "done": done}, fp=f"rate:{kind}" if done >= 3 else None,
                  service="ai")
        if st == "fail":
            errs = Counter(j.error for j in jobs if j.kind == kind and j.status == "failed")
            engines = Counter(j.provider for j in jobs if j.kind == kind and j.status == "failed")
            ctx.finding(f"rate:{kind}", "ai", "high", f"{kind} jobs are failing often", {"failed": c["failed"], "done": done,
                        "errors": dict(errs.most_common(5)), "engines": dict(engines)},
                        "The engine returned errors or timed out", "Check the engine's status page and your key's credit; "
                        "customers were refunded automatically.")
    # engines failing right now: put one on a short cool-down so new jobs start on its backup engine (Group A)
    from ... import providers
    hour = t - timedelta(hours=1)
    eng = defaultdict(Counter)
    for j in jobs:
        if j.provider and j.finished_at and j.finished_at > hour and j.status in ("succeeded", "failed"):
            eng[j.provider][j.status] += 1
        retried = (j.params or {}).get("engine_retry")
        if retried and j.finished_at and j.finished_at > hour:
            eng[retried]["failed"] += 1  # the first engine failed and the job moved on
    for name, c in sorted(eng.items()):
        tried = c["succeeded"] + c["failed"]
        if c["failed"] >= 3 and c["failed"] / tried >= 0.5:
            if providers.cooled(name):
                ctx.check(f"Engine {name}", "warn", f"On cool-down: {c['failed']} of {tried} failed in the last hour; "
                          "new jobs start on the backup engine", {"failed": c["failed"], "tried": tried}, service="ai")
            elif providers.has_backup(name):
                ctx.check(f"Engine {name}", "fail", f"{c['failed']} of {tried} failed in the last hour", {"failed": c["failed"], "tried": tried},
                          fp=f"engine:{name}", service="ai")
                ctx.finding(f"engine:{name}", "ai", "high", f"AI engine {name} keeps failing", {"failed": c["failed"], "tried": tried},
                            "The engine is returning errors or timing out",
                            "Handled automatically: new jobs use the backup engine for 30 minutes. Check the engine's status page "
                            "and your credit if it keeps happening.")
                ctx.action("cool_down_engine", "A", f"Send new jobs to the backup engine instead of {name} for 30 minutes",
                           key=f"cool:{name}:{t:%Y%m%d%H}", params={"engine": name, "minutes": 30}, issue_fp=f"engine:{name}")
            else:
                ctx.check(f"Engine {name}", "fail", f"{c['failed']} of {tried} failed in the last hour, and there is no backup engine "
                          "to switch to", {"failed": c["failed"], "tried": tried}, service="ai")
        elif tried:
            ctx.check(f"Engine {name}", "ok", f"{c['succeeded']} of {tried} succeeded in the last hour", {"tried": tried},
                      fp=f"engine:{name}", service="ai")
    timeouts = sum(1 for j in jobs if j.error == "The engine took too long")
    ctx.check("Engine timeouts", "warn" if timeouts >= 3 else "ok", f"{timeouts} jobs timed out after {settings.job_timeout_seconds} s",
              {"timeouts": timeouts}, service="ai")
    durations = [(j.finished_at - j.started_at).total_seconds() for j in jobs if j.status == "succeeded" and j.started_at and j.finished_at]
    if durations:
        durations.sort()
        p50, p95 = durations[len(durations) // 2], durations[int(len(durations) * 0.95) - 1 if len(durations) > 1 else 0]
        ctx.check("Generation time", "warn" if p95 > 90 else "ok", f"median {p50:.0f} s, slowest 5% {p95:.0f} s",
                  {"p50": p50, "p95": p95}, service="ai")
    # spend
    d_usd, d_by, calls = _spend(db, day)
    m_start = t.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    m_usd, _, _ = _spend(db, m_start)
    dl, ml = ops_settings.ai_daily_limit_usd, ops_settings.ai_monthly_limit_usd
    detail = f"${d_usd:.2f} today over {calls} engine calls, ${m_usd:.2f} this month ({FX_NOTE})"
    over = (dl and d_usd > dl) or (ml and m_usd > ml)
    ctx.check("AI spend", "fail" if over else "warn" if (dl and d_usd > dl * 0.8) or (ml and m_usd > ml * 0.8) else "ok",
              detail + (f"; limits ${dl:.0f}/day, ${ml:.0f}/month" if dl or ml else "; no limit set (OPS_AI_DAILY_LIMIT_USD)"),
              {"today_usd": round(d_usd, 3), "month_usd": round(m_usd, 3), "by_engine": {k: round(v, 3) for k, v in d_by.items()}},
              fp="ai_spend" if (dl or ml) else None, service="ai")
    if over:
        ctx.finding("ai_spend", "ai", "high", "AI spend passed your limit", {"today_usd": round(d_usd, 2), "month_usd": round(m_usd, 2),
                    "daily_limit": dl, "monthly_limit": ml, "by_engine": {k: round(v, 2) for k, v in d_by.most_common(6)}},
                    recommendation="New paid AI work is paused automatically while the 'Pause new paid AI work' switch is on; turn the pause off in the Command Center once you have checked the spend.")
        ctx.action("pause_ai_spend", "B", "Pause new paid AI work until you turn it back on", key=f"pause:{t:%Y%m%d}",
                   params={"reason": f"spend ${d_usd:.2f} today / ${m_usd:.2f} month"}, issue_fp="ai_spend")
    paused = get_setting(db, "ai_paused") or {}
    if paused.get("on"):
        ctx.check("AI pause switch", "warn", f"New paid AI work is paused since {paused.get('since', '')[:16]}", service="ai")
    # excessive retries: the same user regenerating the same design many times in a day
    regen = Counter((j.owner_id, j.design_id) for j in jobs if j.kind == "regenerate" and j.design_id)
    heavy = sum(1 for n in regen.values() if n >= 8)
    ctx.check("Repeated regenerations", "warn" if heavy else "ok",
              f"{heavy} designs were regenerated 8+ times today (users not getting what they want)" if heavy
              else "No design regenerated 8+ times today", service="ai")
    # sample outputs
    sample = list(db.scalars(select(Job).where(Job.status == "succeeded", Job.output_asset_id.is_not(None))
                             .order_by(Job.finished_at.desc()).limit(5)))
    bad, checked = [], 0
    for j in sample:
        a = db.get(Asset, j.output_asset_id)
        if not a or a.deleted:
            continue
        try:
            img = Image.open(io.BytesIO(storage.get(a.path)))
            img.load()
            checked += 1
            w, h = img.size
            spread = max(ImageStat.Stat(img.convert("L")).stddev)
            if w < 256 or h < 256 or spread < 3:
                bad.append({"job": j.id, "kind": j.kind, "size": f"{w}x{h}", "blank": spread < 3, "engine": j.provider})
        except Exception as e:
            bad.append({"job": j.id, "kind": j.kind, "error": type(e).__name__})
    if bad:
        ctx.check("Result images", "fail", f"{len(bad)} of {checked or len(sample)} recent results are blank, tiny or unreadable",
                  service="ai")
        ctx.finding("bad_outputs", "ai", "high", "Some AI results are blank or broken images", {"results": bad},
                    "The engine returned an empty or damaged image and the app delivered it")
    else:
        ctx.check("Result images", "ok" if checked else "not_applicable",
                  f"Opened {checked} recent results: real images of normal size" if checked else "No saved result to open",
                  fp="bad_outputs" if checked else None, service="ai")
    # privacy rules for photos
    late = db.scalar(select(func.count(Asset.id)).where(Asset.deleted.is_(False), Asset.saved.is_(False),
                                                       Asset.expires_at.is_not(None), Asset.expires_at < t - timedelta(hours=1))) or 0
    if late:
        ctx.check("Temporary photos deleted on time", "fail", f"{late} photos are past their delete time", service="privacy")
        ctx.finding("retention", "privacy", "high", "Customer photos were kept past their delete time", {"count": late},
                    "The clean-up step is not running", "The agent clears them automatically; check the job worker.")
        ctx.action("clear_expired_temp", "A", "Delete temporary photos past their delete time", key=f"clear:{t:%Y%m%d%H}",
                   issue_fp="retention")
    else:
        ctx.check("Temporary photos deleted on time", "ok", "None past their delete time", fp="retention", service="privacy")
    noconsent = db.scalar(select(func.count(Asset.id)).where(Asset.kind == "model", Asset.deleted.is_(False),
                                                            Asset.consent_at.is_(None))) or 0
    ctx.check("Model photos have consent", "fail" if noconsent else "ok", f"{noconsent} model photos without a recorded release",
              fp="consent" if not noconsent else None, service="privacy")
    if noconsent:
        ctx.finding("consent", "privacy", "high", "Model photos stored without the model's recorded consent", {"count": noconsent},
                    recommendation="Ask the uploader to confirm the release or remove the photos (removal needs your approval).")
    reports = db.scalar(select(func.count(OpsFeedback.id)).where(OpsFeedback.category == "ai_result",
                                                                OpsFeedback.created_at > day)) or 0
    ctx.check("Users reporting bad AI results", "warn" if reports >= 3 else "ok", f"{reports} reports in 24 h", service="ai")
    ctx.check("Content moderation of results", "not_connected",
              "No moderation service is connected; results are not checked for unsafe content", service="ai")
    ctx.check("Age checks on uploaded people", "not_connected",
              "No age-estimation service is connected; the app relies on its upload terms", service="ai")
    fails = sum(c["status"] == "fail" for c in ctx.checks)
    ctx.summary = f"${d_usd:.2f} AI spend today; {fails} quality problems" if fails else f"${d_usd:.2f} AI spend today; results look healthy"


register(AgentDef(
    id="ai_quality", number=5, name="AI Quality and Cost",
    description="Every day measures each AI feature's success rate, timeouts and speed, estimates engine spend against your "
                "limits, opens recent results to check they are real images, and checks photo deletion and model consent.",
    schedule={"type": "daily", "at": "07:30"}, fn=run, timeout=180,
    permissions=[Permission("pause_ai_spend", "B", "Pause new paid AI work when spend passes your limit", default_on=True),
                 Permission("cool_down_engine", "A", "Send jobs to the backup engine for 30 min when one engine keeps failing"),
                 Permission("clear_expired_temp", "A", "Delete temporary photos past their delete time")],
    watches=["AI success rate", "Timeouts", "Spend", "Result images", "Photo retention", "Model consent"]))
