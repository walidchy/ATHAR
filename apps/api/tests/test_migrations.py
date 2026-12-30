"""Changing the schema must not lose what is already kept. Runs on SQLite, where a change can rebuild a table."""

from __future__ import annotations

import os
import re
import subprocess
import sys

from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import JSON, Boolean, DateTime, MetaData, create_engine, func, inspect, select
from sqlalchemy.engine import Engine

from app.core.clock import utcnow
from app.core.config import API_ROOT
from app.core.database import Base
from tests.conftest import ROOT


def alembic(database: str, *command: str) -> None:
    done = subprocess.run(
        [sys.executable, "-m", "alembic", *command],
        cwd=API_ROOT,
        env={**os.environ, "DATABASE_URL": database},
        capture_output=True,
        text=True,
    )
    assert done.returncode == 0, done.stderr[-2000:]


def something(column, allowed: dict[str, str]):
    """Any value the column accepts: what matters is that the row is still there afterwards."""
    if column.name in allowed:
        return allowed[column.name]
    for kind, value in ((JSON, {}), (Boolean, True), (DateTime, utcnow())):
        if isinstance(column.type, kind):
            return value
    return {str: "x", bytes: b"x"}.get(column.type.python_type, 1)


#: Every revision, oldest first: each file is named after its number.
REVISIONS = sorted(path.name[:4] for path in (API_ROOT / "migrations/versions").glob("[0-9]*.py"))


def one_row_each(engine: Engine) -> dict[str, int]:
    """A row in every table that has none, tied to the same ids, as raw SQLite takes them: without checking the ties."""
    tables = MetaData()
    tables.reflect(engine)
    with engine.begin() as db:
        for table in tables.tables.values():
            if not db.scalar(select(func.count()).select_from(table)):
                # "status IN ('draft', 'published')": the first of the values a column is limited to
                checks = [c["sqltext"] for c in inspect(engine).get_check_constraints(table.name)]
                allowed = dict(re.match(r"(\w+) IN \('(\w+)'", check).groups() for check in checks)
                db.execute(table.insert().values({c.name: something(c, allowed) for c in table.columns}))
    return rows(engine)


def rows(engine: Engine) -> dict[str, int]:
    tables = MetaData()
    tables.reflect(engine)
    with engine.connect() as db:
        return {name: db.scalar(select(func.count()).select_from(t)) for name, t in tables.tables.items()}


def test_every_revision_keeps_every_row_in_both_directions():
    database = f"sqlite:///{(ROOT / 'migrating.db').as_posix()}"
    engine = create_engine(database)
    held: dict[str, int] = {}
    for revision in REVISIONS:
        alembic(database, "upgrade", revision)
        # what was kept before this revision is kept after it; a table it adds starts empty, and is filled for the next
        now = rows(engine)
        assert {name: now[name] for name in held} == held
        held = one_row_each(engine)
        assert set(held.values()) == {1}
    assert len(held) > 30
    for revision in reversed(REVISIONS[:-1]):
        alembic(database, "downgrade", revision)
        # going back takes away the tables that came later, and nothing from those that stay
        left = rows(engine)
        assert left and left == {name: held[name] for name in left}
    engine.dispose()


def test_the_revisions_build_the_schema_the_code_expects():
    database = f"sqlite:///{(ROOT / 'fresh.db').as_posix()}"
    alembic(database, "upgrade", "head")
    engine = create_engine(database)
    with engine.connect() as connection:
        context = MigrationContext.configure(connection, opts={"compare_type": True})
        assert compare_metadata(context, Base.metadata) == []
    engine.dispose()
