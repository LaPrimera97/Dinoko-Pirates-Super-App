"""add event poster

Revision ID: c1d2e3f4a5b6
Revises: b0c1d2e3f4a5
"""
from alembic import op
import sqlalchemy as sa

revision = "c1d2e3f4a5b6"
down_revision = "b0c1d2e3f4a5"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("events", sa.Column("poster_url", sa.String(), nullable=True))


def downgrade() -> None:
    op.drop_column("events", "poster_url")
