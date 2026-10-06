"""add messages.thumbnail_url

Revision ID: f2a3b4c5d6e7
Revises: e1f2a3b4c5d6
"""
from alembic import op
import sqlalchemy as sa

revision = 'f2a3b4c5d6e7'
down_revision = 'e1f2a3b4c5d6'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('messages', sa.Column('thumbnail_url', sa.String(), nullable=True))


def downgrade():
    op.drop_column('messages', 'thumbnail_url')
