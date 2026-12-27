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
    with op.batch_alter_table("sources") as table:
        table.add_column(sa.Column("about", sa.JSON(), nullable=False, server_default=sa.text("'{}'")))
        table.add_column(sa.Column("subtitles", sa.String(length=16), nullable=False, server_default=""))
        table.add_column(sa.Column("display_order", sa.Integer(), nullable=False, server_default="0"))
        table.add_column(sa.Column("available", sa.Boolean(), nullable=False, server_default=sa.true()))
        table.add_column(sa.Column("checked_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("sources") as table:
        for column in ("checked_at", "available", "display_order", "subtitles", "about"):
            table.drop_column(column)
