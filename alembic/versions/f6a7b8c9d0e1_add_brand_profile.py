"""Add brand_profile table (single-row brand name, bio and photo for the Home header)

Revision ID: f6a7b8c9d0e1
Revises: e5f6a7b8c9d0
Create Date: 2026-10-03 00:00:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'f6a7b8c9d0e1'
down_revision: Union[str, None] = 'e5f6a7b8c9d0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'brand_profile',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('display_name', sa.String(), nullable=True),
        sa.Column('bio', sa.Text(), nullable=True),
        sa.Column('photo_url', sa.String(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
    )
    op.execute("ALTER TABLE brand_profile ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table('brand_profile')
