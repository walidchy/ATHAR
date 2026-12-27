"""films published elsewhere: our words about them, their place on the shelf, and their last check

Revision ID: 0002
Revises: 0001
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Added in place, not through a batch: a batch rebuilds the table, and dropping the old copy takes
    # along everything that points at a source.
    for column in (
        sa.Column("about", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("subtitles", sa.String(length=16), nullable=False, server_default=""),
        sa.Column("display_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("available", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("checked_at", sa.DateTime(timezone=True), nullable=True),
    ):
        op.add_column("sources", column)


def downgrade() -> None:
    for column in ("checked_at", "available", "display_order", "subtitles", "about"):
        op.drop_column("sources", column)
