"""Add events table and home ground / contact columns on brand_profile

Revision ID: a7b8c9d0e1f2
Revises: f6a7b8c9d0e1
Create Date: 2026-10-03 00:00:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'a7b8c9d0e1f2'
down_revision: Union[str, None] = 'f6a7b8c9d0e1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'events',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('title', sa.String(), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('location', sa.String(), nullable=True),
        sa.Column('starts_on', sa.Date(), nullable=False),
        sa.Column('ends_on', sa.Date(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
    )
    op.execute("ALTER TABLE events ENABLE ROW LEVEL SECURITY")
    op.add_column('brand_profile', sa.Column('ground_name', sa.String(), nullable=True))
    op.add_column('brand_profile', sa.Column('ground_address', sa.String(), nullable=True))
    op.add_column('brand_profile', sa.Column('contact_phone', sa.String(), nullable=True))
    op.add_column('brand_profile', sa.Column('contact_email', sa.String(), nullable=True))


def downgrade() -> None:
    op.drop_column('brand_profile', 'contact_email')
    op.drop_column('brand_profile', 'contact_phone')
    op.drop_column('brand_profile', 'ground_address')
    op.drop_column('brand_profile', 'ground_name')
    op.drop_table('events')
