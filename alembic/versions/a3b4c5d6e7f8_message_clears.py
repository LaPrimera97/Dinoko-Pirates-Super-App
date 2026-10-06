"""add message_clears

Revision ID: a3b4c5d6e7f8
Revises: f2a3b4c5d6e7
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = 'a3b4c5d6e7f8'
down_revision = 'f2a3b4c5d6e7'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'message_clears',
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('viewer', sa.String(), primary_key=True),
        sa.Column('cleared_at', sa.DateTime(), nullable=False),
    )
    op.execute('ALTER TABLE message_clears ENABLE ROW LEVEL SECURITY')


def downgrade():
    op.drop_table('message_clears')
