"""Database tables. All money is stored in paise (integer) to avoid rounding errors."""
import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


def now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def uid() -> str:
    # random, non-guessable ids (no sequential ids that invite enumeration)
    return uuid.uuid4().hex


class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    phone: Mapped[str | None] = mapped_column(String(20), unique=True, index=True, nullable=True)
    # Firebase sign-in: the Firebase user id is the stable key; email is set for email / Google sign-in.
    firebase_uid: Mapped[str | None] = mapped_column(String(128), unique=True, index=True, nullable=True)
    email: Mapped[str | None] = mapped_column(String(254), unique=True, index=True, nullable=True)
    name: Mapped[str] = mapped_column(String(80), default="")
    roles: Mapped[str] = mapped_column(String(80), default="shopper")  # comma list, set only by server/admin
    boutique_id: Mapped[str | None] = mapped_column(ForeignKey("boutiques.id"), nullable=True)
    studio_unlocked: Mapped[bool] = mapped_column(Boolean, default=False)  # one-time Advanced Studio purchase
    token_version: Mapped[int] = mapped_column(Integer, default=0)  # bump to revoke all sessions
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)

    def has(self, role: str) -> bool:
        return role in self.roles.split(",")


class Boutique(Base):
    __tablename__ = "boutiques"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    name: Mapped[str] = mapped_column(String(120))
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    accepting_custom: Mapped[bool] = mapped_column(Boolean, default=True)


class Design(Base):
    __tablename__ = "designs"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    owner_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    garment_type: Mapped[str] = mapped_column(String(40))
    data: Mapped[dict] = mapped_column(JSON)  # sketch layers, front/back, components, fabric
    visibility: Mapped[str] = mapped_column(String(16), default="private")  # private by default
    version: Mapped[int] = mapped_column(Integer, default=1)  # optimistic locking
    deleted: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now, onupdate=now)


class Asset(Base):
    """Any stored image: user photo, sketch export, generated garment, try-on result."""
    __tablename__ = "assets"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    owner_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    kind: Mapped[str] = mapped_column(String(20))  # photo | model | garment | sketch | generated | tryon
    path: Mapped[str] = mapped_column(String(255))
    mime: Mapped[str] = mapped_column(String(40), default="image/jpeg")
    design_id: Mapped[str | None] = mapped_column(ForeignKey("designs.id"), nullable=True)
    saved: Mapped[bool] = mapped_column(Boolean, default=False)  # user chose to keep it
    label: Mapped[str] = mapped_column(String(60), default="")  # e.g. model name / size, or imported dress title
    source_url: Mapped[str | None] = mapped_column(String(512), nullable=True)  # where an imported dress came from
    consent_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)  # model photos: release confirmed
    expires_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    deleted: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class Job(Base):
    """An expensive asynchronous operation (generation or try-on)."""
    __tablename__ = "jobs"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    owner_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    kind: Mapped[str] = mapped_column(String(24))  # generate | regenerate | tryon_quick | tryon_normal | ...
    status: Mapped[str] = mapped_column(String(16), default="awaiting_payment")
    # awaiting_payment -> queued -> running -> succeeded | failed | cancelled
    design_id: Mapped[str | None] = mapped_column(ForeignKey("designs.id"), nullable=True)
    params: Mapped[dict] = mapped_column(JSON, default=dict)  # view, region, instruction, asset ids
    price: Mapped[int] = mapped_column(Integer)  # paise, fixed by server at creation
    pay_method: Mapped[str] = mapped_column(String(12))  # wallet | razorpay | included
    provider: Mapped[str | None] = mapped_column(String(60), nullable=True)
    output_asset_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
    error: Mapped[str | None] = mapped_column(String(200), nullable=True)  # user-safe message only
    eta_seconds: Mapped[int] = mapped_column(Integer, default=30)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class LedgerEntry(Base):
    """Append-only wallet ledger. Balance = SUM(amount). Rows are never updated or deleted."""
    __tablename__ = "ledger"
    __table_args__ = (UniqueConstraint("kind", "ref", name="uq_ledger_kind_ref"),)  # no double credit/refund
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    amount: Mapped[int] = mapped_column(Integer)  # paise; + credit, - debit
    kind: Mapped[str] = mapped_column(String(16))  # topup | bonus | hold | refund | adjust
    ref: Mapped[str] = mapped_column(String(64))  # payment id / job id
    note: Mapped[str] = mapped_column(String(120), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class Payment(Base):
    __tablename__ = "payments"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    purpose: Mapped[str] = mapped_column(String(20))  # wallet_topup | job | studio_unlock | custom_order
    item_ref: Mapped[str] = mapped_column(String(64))  # pack id / job id / custom request id
    amount: Mapped[int] = mapped_column(Integer)  # paise, computed by server
    status: Mapped[str] = mapped_column(String(12), default="created")  # created | paid | failed | refunded
    gateway_order_id: Mapped[str] = mapped_column(String(64), unique=True)
    gateway_payment_id: Mapped[str | None] = mapped_column(String(64), unique=True, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class WebhookEvent(Base):
    __tablename__ = "webhook_events"
    id: Mapped[str] = mapped_column(String(80), primary_key=True)  # gateway event id: replay protection
    received_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class IdempotencyRecord(Base):
    __tablename__ = "idempotency"
    __table_args__ = (UniqueConstraint("user_id", "key", name="uq_idem_user_key"),)
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    user_id: Mapped[str] = mapped_column(String(32))
    key: Mapped[str] = mapped_column(String(80))
    endpoint: Mapped[str] = mapped_column(String(80))
    response: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class CustomRequest(Base):
    """'Create My Real Dress' — a user design sent to ONE chosen boutique for review and quotation."""
    __tablename__ = "custom_requests"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    boutique_id: Mapped[str] = mapped_column(ForeignKey("boutiques.id"), index=True)
    design_id: Mapped[str] = mapped_column(ForeignKey("designs.id"))
    # Boutique sees a frozen copy, never the user's live private design.
    design_snapshot: Mapped[dict] = mapped_column(JSON, default=dict)
    preview_asset_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
    measurements_enc: Mapped[str] = mapped_column(Text)  # encrypted at rest
    notes: Mapped[str] = mapped_column(String(1000), default="")
    status: Mapped[str] = mapped_column(String(20), default="requested")
    # requested -> quoted | rejected -> accepted -> paid -> in_production -> trial -> delivered | cancelled
    # Material (fabric) — decided by the boutique AFTER the quote is accepted:
    # not_set -> at_boutique (nothing to send)  |  needed -> sent (pickup / self drop) -> received
    material_status: Mapped[str] = mapped_column(String(16), default="not_set")
    material_note: Mapped[str] = mapped_column(String(300), default="")  # e.g. "3.5 m silk + 1 m lining"
    material_method: Mapped[str | None] = mapped_column(String(12), nullable=True)  # pickup | self_drop
    feasible: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    quote_amount: Mapped[int | None] = mapped_column(Integer, nullable=True)  # paise
    ready_by: Mapped[str | None] = mapped_column(String(20), nullable=True)
    boutique_notes: Mapped[str] = mapped_column(String(1000), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now, onupdate=now)


class GroupRequest(Base):
    """Family / group theme outfits: one request for everyone, one theme, one boutique."""
    __tablename__ = "group_requests"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    occasion: Mapped[str] = mapped_column(String(20))
    theme_id: Mapped[str] = mapped_column(String(20))
    style: Mapped[str] = mapped_column(String(12))
    members: Mapped[list] = mapped_column(JSON, default=list)  # [{name, age, outfit}]
    one_fabric: Mapped[bool] = mapped_column(Boolean, default=True)
    deadline: Mapped[str] = mapped_column(String(20))
    notes: Mapped[str] = mapped_column(String(500), default="")
    estimate: Mapped[int] = mapped_column(Integer)  # paise, worked out on the server
    status: Mapped[str] = mapped_column(String(20), default="requested")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
