"""gestures given by practitioners: the path of a hand, and what a reviewer decided about it

Revision ID: 0003
Revises: 0002
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "given_gestures",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("simulation_id", sa.String(length=36), nullable=False),
        sa.Column("title", sa.String(length=120), nullable=False),
        sa.Column("note", sa.Text(), nullable=False),
        sa.Column("language", sa.String(length=8), nullable=False),
        sa.Column("maker", sa.String(length=160), nullable=False),
        sa.Column("counts", sa.String(length=8), nullable=False),
        sa.Column("trace", sa.JSON(), nullable=False),
        sa.Column("reading", sa.JSON(), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("review_note", sa.Text(), nullable=False),
        sa.Column("is_sample", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("decided_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint(
            "status IN ('submitted', 'approved', 'declined', 'withdrawn')", name="ck_given_gesture_status"
        ),
        sa.ForeignKeyConstraint(["simulation_id"], ["simulation_definitions.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_given_gestures_simulation_id", "given_gestures", ["simulation_id"])
    op.create_index("ix_given_gestures_status", "given_gestures", ["status"])
    op.create_index("ix_given_gestures_user_id", "given_gestures", ["user_id"])


def downgrade() -> None:
    op.drop_table("given_gestures")
