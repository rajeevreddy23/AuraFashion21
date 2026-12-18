from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import settings


class Base(DeclarativeBase):
    pass


_connect_args = {"check_same_thread": False, "timeout": 15} if settings.database_url.startswith("sqlite") else {}
engine = create_engine(settings.database_url, connect_args=_connect_args, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    from . import models  # noqa: F401  (register tables)
    from .ops import models as _ops  # noqa: F401  (operations tables)
    Base.metadata.create_all(engine)
    _upgrade_users()
    _upgrade_ops_feedback()


def _upgrade_users() -> None:
    """Add the Firebase sign-in columns to a users table made before they existed (create_all never alters)."""
    from sqlalchemy import inspect, text
    cols = {c["name"] for c in inspect(engine).get_columns("users")}
    pg = engine.dialect.name == "postgresql"
    with engine.begin() as conn:
        for name, ddl in (("firebase_uid", "VARCHAR(128)"), ("email", "VARCHAR(254)")):
            if name not in cols:
                conn.exec_driver_sql(f"ALTER TABLE users ADD COLUMN {name} {ddl}")
                conn.exec_driver_sql(f"CREATE UNIQUE INDEX IF NOT EXISTS ix_users_{name} ON users ({name})")
        if pg:  # email / Google users have no phone number
            conn.exec_driver_sql("ALTER TABLE users ALTER COLUMN phone DROP NOT NULL")


def _upgrade_ops_feedback() -> None:
    """Add the 'ref' column (the AI job a report is about) to an ops_feedback table made before it existed."""
    from sqlalchemy import inspect
    insp = inspect(engine)
    if "ops_feedback" not in insp.get_table_names():
        return
    if "ref" not in {c["name"] for c in insp.get_columns("ops_feedback")}:
        with engine.begin() as conn:
            conn.exec_driver_sql("ALTER TABLE ops_feedback ADD COLUMN ref VARCHAR(64) DEFAULT '' NOT NULL")


if settings.database_url.startswith("sqlite"):
    # pysqlite needs this so SAVEPOINTs (used for duplicate-safe ledger inserts) behave correctly.
    from sqlalchemy import event

    @event.listens_for(engine, "connect")
    def _sqlite_connect(dbapi_conn, _rec):
        dbapi_conn.isolation_level = None
        dbapi_conn.execute("PRAGMA foreign_keys=ON")

    @event.listens_for(engine, "begin")
    def _sqlite_begin(conn):
        conn.exec_driver_sql("BEGIN IMMEDIATE")  # dev SQLite: serialise writers (Postgres in prod)
