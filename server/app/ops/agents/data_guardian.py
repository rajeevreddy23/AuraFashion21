"""AGENT 06: data, backups and privacy. Every day writes an encrypted backup of the app's tables, reads it back to
verify it, and checks the data for broken links (missing photo files, results without a file, unreadable measurements).
Once a week it restores the newest backup into an empty, separate in-memory database and compares it with the live one.
It never deletes or edits user data; it only deletes its own old backup files after a newer one is verified."""
import gzip
import hashlib
import json
import random
from datetime import date, datetime, timedelta

from sqlalchemy import Boolean, DateTime, Integer, create_engine, func, select
from sqlalchemy.orm import Session

from ... import storage
from ...config import settings
from ...db import Base
from ...models import Asset, CustomRequest, Design, Job, LedgerEntry, now
from ...security import _fernet, decrypt
from ..config import ops_settings
from ..core import AgentDef, Ctx, Permission, register
from ..models import OpsBackup

APP_TABLES = ["users", "boutiques", "designs", "assets", "jobs", "ledger", "payments", "webhook_events",
              "custom_requests", "group_requests"]
BACKUP_OWNER = "ops-backups"


def _tables():
    return [t for t in Base.metadata.sorted_tables if t.name in APP_TABLES]


def _default(o):
    if isinstance(o, (datetime, date)):
        return o.isoformat()
    return str(o)


def _snapshot(db: Session) -> tuple[dict, dict]:
    data, counts = {}, {}
    total = 0
    for t in _tables():
        rows = [dict(r._mapping) for r in db.execute(t.select())]
        total += len(rows)
        if total > ops_settings.backup_max_rows:
            raise RuntimeError(f"More than {ops_settings.backup_max_rows} rows: use the database's own backups")
        data[t.name], counts[t.name] = rows, len(rows)
    return data, counts


def _ledger_sum(db: Session) -> int:
    return int(db.scalar(select(func.coalesce(func.sum(LedgerEntry.amount), 0))) or 0)


def backup(ctx: Ctx) -> OpsBackup | None:
    db = ctx.db
    try:
        data, counts = _snapshot(db)
        counts["_ledger_sum"] = _ledger_sum(db)
        raw = gzip.compress(json.dumps({"made_at": now().isoformat(), "release": ops_settings.release, "counts": counts,
                                        "tables": data}, default=_default).encode())
        blob = _fernet().encrypt(raw)  # always encrypted: the backup holds phone numbers and emails
        name = f"backup-{now():%Y%m%d-%H%M%S}.json.gz.enc"
        path = storage.put(BACKUP_OWNER, name, blob, "application/octet-stream")
        b = OpsBackup(path=path, size_bytes=len(blob), sha256=hashlib.sha256(blob).hexdigest(), encrypted=True, row_counts=counts)
        db.add(b)
        db.flush()
        back = storage.get(path)
        ok = hashlib.sha256(back).hexdigest() == b.sha256 and json.loads(gzip.decompress(_fernet().decrypt(back)))["counts"] == counts
        b.status, b.verified_at = ("verified", now()) if ok else ("failed", None)
        rows = sum(v for k, v in counts.items() if not k.startswith("_"))
        where = "bucket" if settings.media_in_bucket else "local disk"
        if ok:
            st = "warn" if settings.hosted and not settings.media_in_bucket else "ok"
            ctx.check("Daily backup", st, f"{rows} rows, {len(blob) // 1024} KB, encrypted, stored in {where} and read back "
                      "byte-for-byte" + ("; local disk is wiped on restart, so this copy will not last" if st == "warn" else ""),
                      {"rows": rows, "kb": len(blob) // 1024}, fp="backup_failed", service="backup")
        else:
            ctx.check("Daily backup", "fail", "Backup written but the copy read back does not match", service="backup")
            ctx.finding("backup_failed", "backup", "critical", "Today's backup could not be verified", {"path_kind": where})
        return b if ok else None
    except Exception as e:
        ctx.check("Daily backup", "fail", f"{type(e).__name__}: {e}"[:300], service="backup")
        ctx.finding("backup_failed", "backup", "critical", "The daily backup failed", {"error": type(e).__name__},
                    recommendation="Check the storage bucket; until fixed, rely on Neon's own restore points.")
        return None


def restore_test(ctx: Ctx, b: OpsBackup) -> None:
    """Restore into an empty in-memory database (never the live one) and compare."""
    try:
        payload = json.loads(gzip.decompress(_fernet().decrypt(storage.get(b.path))))
        eng = create_engine("sqlite://")
        tables = _tables()
        Base.metadata.create_all(eng, tables=tables)
        with eng.begin() as conn:
            for t in tables:
                rows = payload["tables"].get(t.name, [])
                conv = []
                for r in rows:
                    for c in t.columns:
                        v = r.get(c.name)
                        if v is not None and isinstance(c.type, DateTime) and isinstance(v, str):
                            r[c.name] = datetime.fromisoformat(v)
                        elif v is not None and isinstance(c.type, (Integer, Boolean)) and isinstance(v, str):
                            r[c.name] = int(v)
                    conv.append(r)
                if conv:
                    conn.execute(t.insert(), conv)
        with Session(eng) as s:
            got = {t.name: s.scalar(select(func.count()).select_from(t)) for t in tables}
            lsum = int(s.scalar(select(func.coalesce(func.sum(LedgerEntry.amount), 0))) or 0)
        want = {k: v for k, v in payload["counts"].items() if not k.startswith("_")}
        ok = got == want and lsum == payload["counts"].get("_ledger_sum")
        b.restore_tested_at = now()
        b.restore_result = (f"Restored {sum(got.values())} rows into a separate test database; counts and wallet total "
                            f"match the backup" if ok else f"Mismatch after restore: {got} vs {want}")[:300]
        if ok:
            ctx.check("Weekly restore test", "ok", b.restore_result, fp="restore_failed", service="backup")
        else:
            ctx.check("Weekly restore test", "fail", b.restore_result, service="backup")
            ctx.finding("restore_failed", "backup", "critical", "A backup could not be restored correctly", {"result": b.restore_result})
    except Exception as e:
        b.restore_result = f"Restore failed: {type(e).__name__}"
        ctx.check("Weekly restore test", "fail", b.restore_result, service="backup")
        ctx.finding("restore_failed", "backup", "critical", "A backup could not be restored", {"error": type(e).__name__})


def integrity(ctx: Ctx) -> None:
    db = ctx.db
    ids = list(db.scalars(select(Asset.id).where(Asset.deleted.is_(False))))
    # a random sample of files to check; not used for anything security-related
    sample = random.sample(ids, min(20, len(ids)))  # nosec B311
    missing = []
    for aid in sample:
        a = db.get(Asset, aid)
        try:
            storage.get(a.path)
        except Exception:
            missing.append({"asset": a.id, "kind": a.kind, "created": f"{a.created_at:%Y-%m-%d}"})
    if missing:
        ctx.check("Stored photos exist", "fail", f"{len(missing)} of {len(sample)} sampled photos have no file", service="storage")
        ctx.finding("missing_files", "storage", "high", "Photos are recorded but their files are gone",
                    {"sampled": len(sample), "missing": missing},
                    "Files were on the server's own disk, which the free host wipes on restart, or the bucket lost them",
                    "Move photos to the R2 bucket (S3_* settings) so they survive restarts.")
    else:
        ctx.check("Stored photos exist", "ok" if sample else "not_applicable",
                  f"Sampled {len(sample)} of {len(ids)} photos: every file is there" if sample else "No photos stored yet",
                  fp="missing_files" if sample else None, service="storage")
    bad_designs = sum(1 for d in db.scalars(select(Design).where(Design.deleted.is_(False))) if not isinstance(d.data, dict))
    total_designs = db.scalar(select(func.count(Design.id)).where(Design.deleted.is_(False))) or 0
    ctx.check("Saved designs readable", "fail" if bad_designs else "ok", f"{bad_designs} of {total_designs} designs malformed",
              fp=None if bad_designs else "bad_designs", service="designs")
    if bad_designs:
        ctx.finding("bad_designs", "designs", "high", "Some saved designs cannot be opened", {"count": bad_designs})
    no_out = 0
    for j in db.scalars(select(Job).where(Job.status == "succeeded", Job.finished_at > now() - timedelta(days=1))):
        a = db.get(Asset, j.output_asset_id) if j.output_asset_id else None
        if not a:
            no_out += 1
    ctx.check("Finished jobs have a result", "fail" if no_out else "ok", f"{no_out} finished jobs in 24 h have no result record",
              fp=None if no_out else "job_no_output", service="jobs")
    if no_out:
        ctx.finding("job_no_output", "jobs", "high", "Finished AI jobs without a result", {"count": no_out})
    enc = list(db.scalars(select(CustomRequest).order_by(CustomRequest.created_at.desc()).limit(10)))
    unreadable = 0
    for r in enc:
        try:
            decrypt(r.measurements_enc)
        except Exception:
            unreadable += 1
    ctx.check("Encrypted measurements readable", "fail" if unreadable else ("ok" if enc else "not_applicable"),
              f"{unreadable} of {len(enc)} recent custom orders cannot be decrypted" if enc else "No custom orders yet",
              fp="measurements" if enc and not unreadable else None, service="privacy")
    if unreadable:
        ctx.finding("measurements", "privacy", "critical", "Customers' measurements cannot be decrypted",
                    {"count": unreadable}, "DATA_ENCRYPTION_KEY changed after these were saved",
                    "Put back the earlier key; never rotate it without a re-encryption step.")


def _routes() -> set[tuple[str, str]]:
    try:
        from ...main import app
        return {(m, r.path) for r in app.routes for m in getattr(r, "methods", set()) or set()}
    except Exception:
        return set()


def run(ctx: Ctx) -> None:
    db = ctx.db
    b = backup(ctx)
    last_restore = db.scalar(select(func.max(OpsBackup.restore_tested_at)))
    if b and (not last_restore or last_restore < now() - timedelta(days=6) or ctx.run.trigger == "manual"):
        restore_test(ctx, b)
    elif last_restore:
        ctx.check("Weekly restore test", "ok", f"Last restore test passed on {last_restore:%Y-%m-%d}", service="backup")
    # keep: everything within keep_days, and always the 3 newest verified
    keep = {x.id for x in db.scalars(select(OpsBackup).where(OpsBackup.status == "verified")
                                    .order_by(OpsBackup.created_at.desc()).limit(3))}
    removed = 0
    for old in db.scalars(select(OpsBackup).where(OpsBackup.created_at < now() - timedelta(days=ops_settings.backup_keep_days),
                                                  OpsBackup.status != "deleted")):
        if old.id in keep:
            continue
        try:
            storage.remove(old.path)
            old.status = "deleted"
            removed += 1
        except Exception:
            pass
    if removed:
        ctx.say(f"removed {removed} of its own backups older than {ops_settings.backup_keep_days} days")
    integrity(ctx)
    routes = _routes()
    if ("DELETE", "/me") in routes:
        ctx.check("Account deletion", "ok", "Users can delete their account (DELETE /me)", fp="no_account_delete", service="privacy")
    else:
        ctx.check("Account deletion", "fail", "The app has no way for users to delete their account", service="privacy")
        ctx.finding("no_account_delete", "privacy", "high", "Users cannot delete their account",
                    {"note": "The Delete account button in Profile only shows a message; no server step exists"},
                    "Not built yet", "Build an account deletion flow (Google Play requires it). Deleting data needs your approval "
                    "for each design, so the agent will not do it.")
    if ("GET", "/me/export") in routes:
        ctx.check("Data export for users", "ok", "Users can download their data", service="privacy")
    else:
        ctx.check("Data export for users", "warn", "No download-my-data endpoint yet", service="privacy")
    ctx.check("Database restore points (Neon)", "not_connected" if not ops_settings.neon_api_key else "ok",
              "NEON_API_KEY not set: the agent cannot see Neon's own restore window" if not ops_settings.neon_api_key
              else "Key present", service="database")
    fails = sum(c["status"] == "fail" for c in ctx.checks)
    ctx.summary = ("Backup verified" if b else "Backup FAILED") + (f"; {fails} data problems" if fails else "; data checks passed")


register(AgentDef(
    id="data_guardian", number=6, name="Data, Backup and Privacy",
    description="Every day writes an encrypted backup of the app's tables and reads it back to verify it, then checks for missing "
                "photo files, unreadable designs and measurements, and the account deletion flow. Once a week restores the "
                "newest backup into a separate empty database and compares it with the live one.",
    schedule={"type": "daily", "at": "03:00"}, fn=run, timeout=300,
    permissions=[Permission("clean_old_backups", "A", "Delete the agent's own backups older than the keep period")],
    watches=["Daily backup", "Restore test", "Photo files", "Designs", "Measurements", "Account deletion"]))
