from __future__ import annotations

from collections.abc import Generator
from typing import Any, TypeVar

from sqlalchemy import create_engine, event, inspect, select
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import API_ROOT, get_settings


class Base(DeclarativeBase):
    pass


def _normalise(url: str) -> str:
    """Accept the usual postgres:// spelling and use the installed driver."""
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix) :]
    return url


def _build_engine() -> Engine:
    url = _normalise(get_settings().database_url)
    if not url.startswith("sqlite"):
        return create_engine(url, pool_pre_ping=True, pool_size=5, max_overflow=5)
    built = create_engine(url, connect_args={"check_same_thread": False, "timeout": 30})

    @event.listens_for(built, "connect")
    def _pragmas(connection, _record):
        cursor = connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA synchronous=NORMAL")
        cursor.close()

    return built


engine = _build_engine()
SessionLocal = sessionmaker(autoflush=False, bind=engine, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


Row = TypeVar("Row", bound=Base)


def find_or_add(db: Session, model: type[Row], key: dict[str, Any], **first: Any) -> Row:
    """The one row that has this key, written with `first` if there is none yet.

    Two tabs of the same person can look for it at the same moment and both find nothing. The table
    takes it from one of them, and the other reads what was written instead of being refused.
    """
    look = select(model).filter_by(**key)
    row = db.scalar(look)
    if row is None:
        insert = postgresql.insert if db.get_bind().dialect.name == "postgresql" else sqlite.insert
        db.execute(insert(model).values(**key, **first).on_conflict_do_nothing())
        row = db.scalars(look).one()
    return row


def migrate() -> None:
    """Bring the schema to the latest Alembic revision."""
    from alembic import command
    from alembic.config import Config

    cfg = Config(str(API_ROOT / "alembic.ini"))
    cfg.set_main_option("script_location", str(API_ROOT / "migrations"))
    command.upgrade(cfg, "head")


def schema_is_ready() -> bool:
    return inspect(engine).has_table("alembic_version")
