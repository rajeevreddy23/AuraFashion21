"""Tables for the operations system. Every run, finding, action and notification is kept as an audit trail."""
from datetime import datetime

from sqlalchemy import JSON, Boolean, DateTime, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from ..db import Base
from ..models import now, uid


class OpsAgent(Base):
    __tablename__ = "ops_agents"
    id: Mapped[str] = mapped_column(String(24), primary_key=True)  # uptime, bugs, payments, ...
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    paused: Mapped[bool] = mapped_column(Boolean, default=False)
    schedule: Mapped[dict] = mapped_column(JSON, default=dict)  # {"type": "interval", "minutes": 60} | daily | weekly
    permissions: Mapped[dict] = mapped_column(JSON, default=dict)  # Group B switches the admin changed; unset ones use the permission's default
    state: Mapped[dict] = mapped_column(JSON, default=dict)  # agent memory between runs (last weekly scan, snapshots)
    next_run_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    retry_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    run_requested_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)  # event-triggered extra run
    last_run_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    last_success_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    last_status: Mapped[str] = mapped_column(String(16), default="never")  # never | succeeded | failed | running
    consecutive_failures: Mapped[int] = mapped_column(Integer, default=0)
    missed_runs: Mapped[int] = mapped_column(Integer, default=0)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now, onupdate=now)


class OpsRun(Base):
    __tablename__ = "ops_runs"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    agent_id: Mapped[str] = mapped_column(String(24), index=True)
    # one row per scheduled slot / request: a second worker inserting the same key fails and skips the run
    idem_key: Mapped[str] = mapped_column(String(120), unique=True)
    trigger: Mapped[str] = mapped_column(String(16))  # schedule | manual | event | retry | catch_up
    status: Mapped[str] = mapped_column(String(16), default="queued")  # queued | running | succeeded | failed | skipped
    attempt: Mapped[int] = mapped_column(Integer, default=1)
    worker: Mapped[str] = mapped_column(String(64), default="")
    started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    duration_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    checks: Mapped[list] = mapped_column(JSON, default=list)  # [{name, status, detail, metrics}]
    summary: Mapped[str] = mapped_column(String(400), default="")
    log: Mapped[list] = mapped_column(JSON, default=list)  # short, scrubbed log lines
    error: Mapped[str | None] = mapped_column(String(400), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class OpsIssue(Base):
    __tablename__ = "ops_issues"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    fingerprint: Mapped[str] = mapped_column(String(160), index=True)  # same problem from repeated runs = one issue
    agent_id: Mapped[str] = mapped_column(String(24), index=True)
    service: Mapped[str] = mapped_column(String(60))
    severity: Mapped[str] = mapped_column(String(10))  # critical | high | medium | low
    title: Mapped[str] = mapped_column(String(200))
    evidence: Mapped[dict] = mapped_column(JSON, default=dict)
    root_cause: Mapped[str] = mapped_column(String(600), default="Under investigation")
    recommendation: Mapped[str] = mapped_column(String(1000), default="")
    action_taken: Mapped[str] = mapped_column(String(400), default="None")
    verification: Mapped[str] = mapped_column(String(400), default="Not yet verified")
    status: Mapped[str] = mapped_column(String(16), default="open")  # open | acknowledged | resolved
    correlation_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
    occurrences: Mapped[int] = mapped_column(Integer, default=1)
    first_seen: Mapped[datetime] = mapped_column(DateTime, default=now)
    last_seen: Mapped[datetime] = mapped_column(DateTime, default=now)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    auto_resolved: Mapped[bool] = mapped_column(Boolean, default=False)
    notified_severity: Mapped[str | None] = mapped_column(String(10), nullable=True)
    last_run_id: Mapped[str | None] = mapped_column(String(32), nullable=True)


class OpsAction(Base):
    __tablename__ = "ops_actions"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    idem_key: Mapped[str] = mapped_column(String(160), unique=True)  # the same action is never queued or run twice
    agent_id: Mapped[str] = mapped_column(String(24), index=True)
    issue_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
    group: Mapped[str] = mapped_column(String(1))  # A | B | C
    kind: Mapped[str] = mapped_column(String(40))
    params: Mapped[dict] = mapped_column(JSON, default=dict)
    description: Mapped[str] = mapped_column(String(400))
    # executed | pending_approval | approved | rejected | blocked (permission off) | failed | manual (do it yourself)
    status: Mapped[str] = mapped_column(String(20))
    result: Mapped[str] = mapped_column(String(400), default="")
    verification: Mapped[str] = mapped_column(String(400), default="")
    decided_by: Mapped[str | None] = mapped_column(String(32), nullable=True)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    executed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class OpsLock(Base):
    """Lease lock: a worker holds `name` until expires_at. Works the same on Postgres and SQLite."""
    __tablename__ = "ops_locks"
    name: Mapped[str] = mapped_column(String(80), primary_key=True)
    owner: Mapped[str] = mapped_column(String(80))
    expires_at: Mapped[datetime] = mapped_column(DateTime)


class OpsEvent(Base):
    """Raw signals: server errors, app (browser) errors, security log lines, AI tool calls, denied requests."""
    __tablename__ = "ops_events"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    kind: Mapped[str] = mapped_column(String(20), index=True)  # server_error | client_error | security | ai_call | denied
    name: Mapped[str] = mapped_column(String(80), default="")  # error type / security event / tool
    fingerprint: Mapped[str] = mapped_column(String(64), default="", index=True)
    message: Mapped[str] = mapped_column(String(500), default="")
    detail: Mapped[dict] = mapped_column(JSON, default=dict)
    ip: Mapped[str] = mapped_column(String(64), default="")
    release: Mapped[str] = mapped_column(String(40), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now, index=True)


class OpsReport(Base):
    __tablename__ = "ops_reports"
    __table_args__ = (UniqueConstraint("kind", "period", name="uq_ops_report_period"),)  # one report per period
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    kind: Mapped[str] = mapped_column(String(10))  # daily | weekly | monthly
    period: Mapped[str] = mapped_column(String(24))  # 2026-12-17 | 2026-W51 | 2026-12
    body: Mapped[dict] = mapped_column(JSON, default=dict)
    text: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class OpsNotification(Base):
    __tablename__ = "ops_notifications"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    severity: Mapped[str] = mapped_column(String(10))
    subject: Mapped[str] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(Text, default="")
    channels: Mapped[dict] = mapped_column(JSON, default=dict)  # {"telegram": "sent", "email": "not connected"}
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class OpsBackup(Base):
    __tablename__ = "ops_backups"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    path: Mapped[str] = mapped_column(String(255))
    size_bytes: Mapped[int] = mapped_column(Integer, default=0)
    sha256: Mapped[str] = mapped_column(String(64), default="")
    encrypted: Mapped[bool] = mapped_column(Boolean, default=False)
    row_counts: Mapped[dict] = mapped_column(JSON, default=dict)
    status: Mapped[str] = mapped_column(String(16), default="written")  # written | verified | failed
    verified_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    restore_tested_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    restore_result: Mapped[str] = mapped_column(String(300), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class OpsFeedback(Base):
    """In-app feedback and bug reports from users."""
    __tablename__ = "ops_feedback"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    user_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
    category: Mapped[str] = mapped_column(String(20), default="other")  # set by the user, refined by the agent
    screen: Mapped[str] = mapped_column(String(80), default="")
    rating: Mapped[int | None] = mapped_column(Integer, nullable=True)
    message: Mapped[str] = mapped_column(String(2000))
    ref: Mapped[str] = mapped_column(String(64), default="")  # e.g. the AI job a "report this result" is about
    urgent: Mapped[bool] = mapped_column(Boolean, default=False)
    triaged: Mapped[bool] = mapped_column(Boolean, default=False)
    draft_reply: Mapped[str] = mapped_column(String(2000), default="")  # never sent automatically
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class OpsBlock(Base):
    """IPs blocked by the security agent (Group B, while the block_ip switch is on). Every block expires."""
    __tablename__ = "ops_blocks"
    ip: Mapped[str] = mapped_column(String(64), primary_key=True)
    reason: Mapped[str] = mapped_column(String(200))
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class OpsSetting(Base):
    __tablename__ = "ops_settings"
    key: Mapped[str] = mapped_column(String(60), primary_key=True)
    value: Mapped[dict] = mapped_column(JSON, default=dict)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now, onupdate=now)
